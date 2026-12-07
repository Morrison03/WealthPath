using WealthPath.Application.Interfaces;
using WealthPath.Application.Models;
using WealthPath.Domain.Entities;

namespace WealthPath.Application.Services;

/// <summary>
/// Compares authenticated users' retirement strategies using
/// deterministic projections, Monte Carlo simulations,
/// and baseline-relative financial analysis.
/// </summary>
public sealed class ScenarioComparisonService
{
    private const int MinimumScenarioCount = 2;

    private const int MaximumScenarioCount = 5;

    private const int MaximumSimulationsPerScenario = 10_000;

    private readonly SavedRetirementPlanService _planService;

    private readonly IRetirementProjectionService _projectionService;

    private readonly IMonteCarloSimulationService _simulationService;

    /// <summary>
    /// Initializes the comparison service with retirement plan
    /// management and financial calculation dependencies.
    /// </summary>
    public ScenarioComparisonService(
        SavedRetirementPlanService planService,
        IRetirementProjectionService projectionService,
        IMonteCarloSimulationService simulationService)
    {
        _planService = planService;

        _projectionService = projectionService;

        _simulationService = simulationService;
    }

    /// <summary>
    /// Compares saved retirement plans belonging to the authenticated
    /// user and calculates financial differences from the first plan.
    /// Returns null when any requested plan is unavailable.
    /// </summary>
    public async Task<ScenarioComparisonResponse?> CompareAsync(
        string ownerId,
        ScenarioComparisonOptions options,
        CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(ownerId);

        ArgumentNullException.ThrowIfNull(options);

        cancellationToken.ThrowIfCancellationRequested();

        ValidateOptions(options);

        var plans = new List<SavedRetirementPlan>(
            options.PlanIds.Count
        );

        // Verify access to every requested plan before
        // performing any computationally expensive simulations.
        foreach (Guid planId in options.PlanIds)
        {
            cancellationToken.ThrowIfCancellationRequested();

            SavedRetirementPlan? plan =
                await _planService.GetByIdAsync(
                    planId,
                    ownerId,
                    cancellationToken
                );

            if (plan is null)
            {
                return null;
            }

            plans.Add(plan);
        }

        var results = new List<ScenarioComparisonResult>(
            plans.Count
        );

        RetirementProjectionResponse? baselineProjection = null;

        MonteCarloSimulationResponse? baselineSimulation = null;

        for (int index = 0; index < plans.Count; index++)
        {
            cancellationToken.ThrowIfCancellationRequested();

            SavedRetirementPlan plan = plans[index];

            var assumptions = plan.ToDomain();

            RetirementProjectionResponse projection =
                _projectionService.Calculate(assumptions);

            // Use the same random seed and simulation settings
            // to support consistent statistical comparisons.
            var simulationOptions =
                new MonteCarloSimulationOptions(
                    Plan: assumptions,
                    SavingsTarget: options.SavingsTarget,
                    AnnualVolatilityPercent:
                        options.AnnualVolatilityPercent,
                    SimulationCount: options.SimulationCount,
                    Seed: options.Seed,
                    UseParallel: options.UseParallel
                );

            MonteCarloSimulationResponse simulation =
                _simulationService.Simulate(
                    simulationOptions,
                    cancellationToken
                );

            baselineProjection ??= projection;

            baselineSimulation ??= simulation;

            decimal balanceDifference =
                projection.ProjectedBalance
                - baselineProjection.ProjectedBalance;

            decimal inflationAdjustedDifference =
                projection.InflationAdjustedBalance
                - baselineProjection.InflationAdjustedBalance;

            decimal? balanceChangePercent =
                CalculatePercentageChange(
                    baselineProjection.ProjectedBalance,
                    projection.ProjectedBalance
                );

            double medianDifference = Math.Round(
                simulation.FinalPercentiles.P50
                - baselineSimulation.FinalPercentiles.P50,
                2,
                MidpointRounding.AwayFromZero
            );

            double probabilityDifference = Math.Round(
                simulation.SuccessProbabilityPercent
                - baselineSimulation.SuccessProbabilityPercent,
                4,
                MidpointRounding.AwayFromZero
            );

            results.Add(
                new ScenarioComparisonResult(
                    PlanId: plan.Id,
                    PlanName: plan.Name,
                    IsBaseline: index == 0,
                    Assumptions: assumptions,
                    Projection: projection,
                    Simulation: simulation,
                    ProjectedBalanceDifference:
                        balanceDifference,
                    InflationAdjustedBalanceDifference:
                        inflationAdjustedDifference,
                    ProjectedBalanceChangePercent:
                        balanceChangePercent,
                    MedianBalanceDifference:
                        medianDifference,
                    SuccessProbabilityDifferencePercentagePoints:
                        probabilityDifference
                )
            );
        }

        return new ScenarioComparisonResponse(
            BaselinePlanId: plans[0].Id,
            ScenarioCount: plans.Count,
            SavingsTarget: options.SavingsTarget,
            AnnualVolatilityPercent:
                options.AnnualVolatilityPercent,
            SimulationCountPerScenario:
                options.SimulationCount,
            TotalSimulations:
                plans.Count * options.SimulationCount,
            Seed: options.Seed,
            UsedParallelExecution: options.UseParallel,
            Scenarios: results.AsReadOnly()
        );
    }

    /// <summary>
    /// Calculates the percentage change relative to a baseline.
    /// Returns null when a zero baseline makes the change undefined.
    /// </summary>
    private static decimal? CalculatePercentageChange(
        decimal baseline,
        decimal comparison)
    {
        if (baseline == 0m)
        {
            return null;
        }

        return decimal.Round(
            (comparison - baseline) / baseline * 100m,
            2,
            MidpointRounding.AwayFromZero
        );
    }

    /// <summary>
    /// Validates requested retirement plan identifiers and
    /// restricts the computational workload of each comparison.
    /// </summary>
    private static void ValidateOptions(
        ScenarioComparisonOptions options)
    {
        ArgumentNullException.ThrowIfNull(options.PlanIds);

        if (options.PlanIds.Count < MinimumScenarioCount
            || options.PlanIds.Count > MaximumScenarioCount)
        {
            throw new ArgumentOutOfRangeException(
                nameof(options.PlanIds),
                $"A comparison must contain between " +
                $"{MinimumScenarioCount} and " +
                $"{MaximumScenarioCount} retirement plans."
            );
        }

        if (options.PlanIds.Any(id => id == Guid.Empty))
        {
            throw new ArgumentException(
                "Retirement plan identifiers must be valid.",
                nameof(options.PlanIds)
            );
        }

        if (options.PlanIds.Distinct().Count()
            != options.PlanIds.Count)
        {
            throw new ArgumentException(
                "A retirement plan cannot appear more than once.",
                nameof(options.PlanIds)
            );
        }

        if (options.SimulationCount < 1
            || options.SimulationCount
                > MaximumSimulationsPerScenario)
        {
            throw new ArgumentOutOfRangeException(
                nameof(options.SimulationCount),
                $"Simulation count must be between 1 and " +
                $"{MaximumSimulationsPerScenario} per scenario."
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
}
