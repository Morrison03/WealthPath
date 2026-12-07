using System.Diagnostics;
using WealthPath.Application.Interfaces;
using WealthPath.Application.Models;

namespace WealthPath.Application.Services;

/// <summary>
/// Performs reproducible retirement savings simulations using
/// lognormal investment growth, statistical analysis, and
/// configurable sequential or parallel execution.
/// </summary>
public sealed class MonteCarloSimulationService
    : IMonteCarloSimulationService
{
    private readonly IRetirementProjectionService _projectionService;

    private const int MaximumSimulationCount = 20_000;

    /// <summary>
    /// Initializes the simulation engine with the existing
    /// retirement projection service.
    /// </summary>
    public MonteCarloSimulationService(
        IRetirementProjectionService projectionService)
    {
        _projectionService = projectionService;
    }

    /// <summary>
    /// Executes independent retirement simulations and summarizes
    /// their annual balance distributions and target probabilities.
    /// </summary>
    public MonteCarloSimulationResponse Simulate(
        MonteCarloSimulationOptions options,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(options);

        cancellationToken.ThrowIfCancellationRequested();

        ValidateOptions(options);

        // Reuse financial validation and employer contribution rules.
        RetirementProjectionResponse baseline =
            _projectionService.Calculate(options.Plan);

        int years = baseline.YearsUntilRetirement;

        double initialSavings =
            (double)options.Plan.CurrentSavings;

        double monthlyContribution =
            (double)options.Plan.MonthlyContribution
            + (double)baseline.MonthlyEmployerContribution;

        double expectedAnnualReturn =
            (double)(options.Plan.AnnualReturnPercent / 100m);

        double annualVolatility =
            (double)(options.AnnualVolatilityPercent / 100m);

        double savingsTarget = (double)options.SavingsTarget;

        double meanGrossReturn = 1.0 + expectedAnnualReturn;

        // Calibrate the lognormal distribution to the expected
        // arithmetic return and annual return standard deviation.
        double relativeVolatility =
            annualVolatility / meanGrossReturn;

        double logVariance = Math.Log(
            1.0 + relativeVolatility * relativeVolatility
        );

        double logStandardDeviation = Math.Sqrt(logVariance);

        double logMean =
            Math.Log(meanGrossReturn) - logVariance / 2.0;

        // Each year contains one balance from every simulation.
        var balancesByYear = new double[years + 1][];

        for (int year = 0; year <= years; year++)
        {
            balancesByYear[year] =
                new double[options.SimulationCount];
        }

        Array.Fill(balancesByYear[0], initialSavings);

        var stopwatch = Stopwatch.StartNew();

        if (options.UseParallel)
        {
            ExecuteParallel(
                options,
                years,
                initialSavings,
                monthlyContribution,
                logMean,
                logStandardDeviation,
                balancesByYear,
                cancellationToken
            );
        }
        else
        {
            ExecuteSequential(
                options,
                years,
                initialSavings,
                monthlyContribution,
                logMean,
                logStandardDeviation,
                balancesByYear,
                cancellationToken
            );
        }

        stopwatch.Stop();

        double pathGenerationMilliseconds =
            stopwatch.Elapsed.TotalMilliseconds;

        var annualPercentiles =
            new List<MonteCarloPercentiles>(years + 1);

        for (int year = 0; year <= years; year++)
        {
            cancellationToken.ThrowIfCancellationRequested();

            double[] balances = balancesByYear[year];

            Array.Sort(balances);

            annualPercentiles.Add(
                new MonteCarloPercentiles(
                    options.Plan.CurrentAge + year,
                    RoundCurrency(CalculatePercentile(balances, 0.10)),
                    RoundCurrency(CalculatePercentile(balances, 0.25)),
                    RoundCurrency(CalculatePercentile(balances, 0.50)),
                    RoundCurrency(CalculatePercentile(balances, 0.75)),
                    RoundCurrency(CalculatePercentile(balances, 0.90))
                )
            );
        }

        double[] finalBalances = balancesByYear[years];

        int successfulSimulations = finalBalances.Count(
            balance => RoundCurrency(balance) >= savingsTarget
        );

        double successProbability =
            successfulSimulations
            / (double)options.SimulationCount
            * 100.0;

        double meanFinalBalance = finalBalances.Average();

        return new MonteCarloSimulationResponse(
            options.SimulationCount,
            options.Seed,
            options.UseParallel,
            options.SavingsTarget,
            options.Plan.AnnualReturnPercent,
            options.AnnualVolatilityPercent,
            successfulSimulations,
            Math.Round(successProbability, 4),
            RoundCurrency(meanFinalBalance),
            annualPercentiles[^1],
            annualPercentiles.AsReadOnly(),
            Math.Round(pathGenerationMilliseconds, 3)
        );
    }

    /// <summary>
    /// Executes all simulations sequentially on the calling thread.
    /// </summary>
    private static void ExecuteSequential(
        MonteCarloSimulationOptions options,
        int years,
        double initialSavings,
        double monthlyContribution,
        double logMean,
        double logStandardDeviation,
        double[][] balancesByYear,
        CancellationToken cancellationToken)
    {
        for (int simulationIndex = 0;
             simulationIndex < options.SimulationCount;
             simulationIndex++)
        {
            cancellationToken.ThrowIfCancellationRequested();

            RunSimulation(
                simulationIndex,
                options.Seed,
                years,
                initialSavings,
                monthlyContribution,
                logMean,
                logStandardDeviation,
                balancesByYear,
                cancellationToken
            );
        }
    }

    /// <summary>
    /// Distributes independent simulations across available
    /// processor threads using bounded parallel execution.
    /// </summary>
    private static void ExecuteParallel(
        MonteCarloSimulationOptions options,
        int years,
        double initialSavings,
        double monthlyContribution,
        double logMean,
        double logStandardDeviation,
        double[][] balancesByYear,
        CancellationToken cancellationToken)
    {
        var parallelOptions = new ParallelOptions
        {
            CancellationToken = cancellationToken,

            MaxDegreeOfParallelism = Math.Min(
                Environment.ProcessorCount,
                4
            )
        };

        Parallel.For(
            0,
            options.SimulationCount,
            parallelOptions,
            simulationIndex =>
            {
                RunSimulation(
                    simulationIndex,
                    options.Seed,
                    years,
                    initialSavings,
                    monthlyContribution,
                    logMean,
                    logStandardDeviation,
                    balancesByYear,
                    cancellationToken
                );
            }
        );
    }

    /// <summary>
    /// Calculates one hypothetical retirement savings path.
    /// Each simulation owns its random generator and output index.
    /// </summary>
    private static void RunSimulation(
        int simulationIndex,
        int baseSeed,
        int years,
        double initialSavings,
        double monthlyContribution,
        double logMean,
        double logStandardDeviation,
        double[][] balancesByYear,
        CancellationToken cancellationToken)
    {
        int simulationSeed = CreateSimulationSeed(
            baseSeed,
            simulationIndex
        );

        var random = new Random(simulationSeed);

        double balance = initialSavings;

        for (int year = 1; year <= years; year++)
        {
            cancellationToken.ThrowIfCancellationRequested();

            double annualGrowthFactor = Math.Exp(
                logMean
                + logStandardDeviation
                * NextStandardNormal(random)
            );

            double monthlyGrowthFactor = Math.Pow(
                annualGrowthFactor,
                1.0 / 12.0
            );

            for (int month = 0; month < 12; month++)
            {
                balance *= monthlyGrowthFactor;

                balance += monthlyContribution;
            }

            balancesByYear[year][simulationIndex] = balance;
        }
    }

    /// <summary>
    /// Derives a reproducible nonnegative random seed from
    /// the base seed and simulation index.
    /// </summary>
    private static int CreateSimulationSeed(
        int baseSeed,
        int simulationIndex)
    {
        uint seed = unchecked(
            (uint)baseSeed
            + (uint)simulationIndex * 1_000_003u
        );

        return (int)(seed & 0x7FFFFFFFu);
    }

    /// <summary>
    /// Generates a standard normally distributed random value
    /// using the Box-Muller transformation.
    /// </summary>
    private static double NextStandardNormal(Random random)
    {
        double uniformOne = 1.0 - random.NextDouble();

        double uniformTwo = random.NextDouble();

        return Math.Sqrt(
            -2.0 * Math.Log(uniformOne)
        ) * Math.Cos(
            2.0 * Math.PI * uniformTwo
        );
    }

    /// <summary>
    /// Calculates a percentile from a sorted distribution
    /// using linear interpolation between adjacent values.
    /// </summary>
    private static double CalculatePercentile(
        double[] sortedValues,
        double percentile)
    {
        double position =
            (sortedValues.Length - 1) * percentile;

        int lowerIndex = (int)Math.Floor(position);

        int upperIndex = (int)Math.Ceiling(position);

        if (lowerIndex == upperIndex)
        {
            return sortedValues[lowerIndex];
        }

        double fraction = position - lowerIndex;

        return sortedValues[lowerIndex]
            + fraction
            * (
                sortedValues[upperIndex]
                - sortedValues[lowerIndex]
            );
    }

    /// <summary>
    /// Validates simulation-specific assumptions and restricts
    /// computational workload to supported limits.
    /// </summary>
    private static void ValidateOptions(
        MonteCarloSimulationOptions options)
    {
        ArgumentNullException.ThrowIfNull(options.Plan);

        if (options.SimulationCount < 1
            || options.SimulationCount > MaximumSimulationCount)
        {
            throw new ArgumentOutOfRangeException(
                nameof(options.SimulationCount),
                $"Simulation count must be between 1 and " +
                $"{MaximumSimulationCount}."
            );
        }

        if (options.AnnualVolatilityPercent < 0m
            || options.AnnualVolatilityPercent > 50m)
        {
            throw new ArgumentOutOfRangeException(
                nameof(options.AnnualVolatilityPercent),
                "Annual volatility must be between 0 and 50 percent."
            );
        }

        if (options.Plan.AnnualReturnPercent < -50m
            || options.Plan.AnnualReturnPercent > 30m)
        {
            throw new ArgumentOutOfRangeException(
                nameof(options.Plan.AnnualReturnPercent),
                "Simulation annual returns must be between " +
                "-50 and 30 percent."
            );
        }

        if (options.SavingsTarget < 0m
            || options.SavingsTarget > 1_000_000_000_000m
            || decimal.Round(options.SavingsTarget, 2)
                != options.SavingsTarget)
        {
            throw new ArgumentOutOfRangeException(
                nameof(options.SavingsTarget),
                "Savings target must be a nonnegative monetary " +
                "amount up to one trillion dollars, with no " +
                "more than two decimal places."
            );
        }

        if (options.Seed < 0)
        {
            throw new ArgumentOutOfRangeException(
                nameof(options.Seed),
                "The random seed must be nonnegative."
            );
        }
    }

    /// <summary>
    /// Rounds simulated monetary values for financial reporting.
    /// </summary>
    private static double RoundCurrency(double amount)
    {
        return Math.Round(
            amount,
            2,
            MidpointRounding.AwayFromZero
        );
    }
}