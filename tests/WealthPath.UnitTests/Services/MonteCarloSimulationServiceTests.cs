using WealthPath.Application.Models;
using WealthPath.Application.Services;
using WealthPath.Domain.Models;
using Xunit;

namespace WealthPath.UnitTests.Services;

/// <summary>
/// Verifies Monte Carlo simulation accuracy, statistical consistency,
/// reproducibility, parallel execution, and input validation.
/// </summary>
public sealed class MonteCarloSimulationServiceTests
{
    private readonly RetirementProjectionService _projectionService;

    private readonly MonteCarloSimulationService _simulationService;

    public MonteCarloSimulationServiceTests()
    {
        _projectionService = new RetirementProjectionService();

        _simulationService = new MonteCarloSimulationService(
            _projectionService
        );
    }

    /// <summary>
    /// Creates consistent financial assumptions for simulation tests.
    /// </summary>
    private static MonteCarloSimulationOptions CreateOptions()
    {
        var plan = new RetirementPlan(
            CurrentAge: 25,
            RetirementAge: 65,
            CurrentSavings: 10_000m,
            MonthlyContribution: 500m,
            AnnualReturnPercent: 7m,
            InflationRatePercent: 2.5m,
            AnnualSalary: 80_000m,
            EmployerMatchPercent: 50m,
            EmployerMatchLimitPercent: 6m
        );

        return new MonteCarloSimulationOptions(
            Plan: plan,
            SavingsTarget: 1_000_000m,
            AnnualVolatilityPercent: 15m,
            SimulationCount: 500,
            Seed: 42,
            UseParallel: false
        );
    }

    /// <summary>
    /// Verifies that zero market volatility reproduces the
    /// deterministic retirement projection.
    /// </summary>
    [Fact]
    public void Simulate_WithZeroVolatility_MatchesProjection()
    {
        var options = CreateOptions() with
        {
            AnnualVolatilityPercent = 0m
        };

        var expected = _projectionService.Calculate(
            options.Plan
        );

        var actual = _simulationService.Simulate(options);

        double expectedBalance =
            (double)expected.ProjectedBalance;

        Assert.Equal(
            expectedBalance,
            actual.FinalPercentiles.P10
        );

        Assert.Equal(
            expectedBalance,
            actual.FinalPercentiles.P50
        );

        Assert.Equal(
            expectedBalance,
            actual.FinalPercentiles.P90
        );

        Assert.Equal(
            expectedBalance,
            actual.MeanFinalBalance
        );

        Assert.Equal(
            expected.AnnualProjections.Count,
            actual.AnnualPercentiles.Count
        );
    }

    /// <summary>
    /// Verifies that an account without savings or contributions
    /// cannot generate an investment balance.
    /// </summary>
    [Fact]
    public void Simulate_WithoutSavingsOrContributions_ReturnsZero()
    {
        var options = CreateOptions();

        options = options with
        {
            Plan = options.Plan with
            {
                CurrentSavings = 0m,
                MonthlyContribution = 0m,
                AnnualSalary = 0m
            }
        };

        var result = _simulationService.Simulate(options);

        Assert.Equal(0.0, result.MeanFinalBalance);

        Assert.Equal(0.0, result.FinalPercentiles.P50);

        Assert.Equal(0, result.SuccessfulSimulations);

        Assert.Equal(0.0, result.SuccessProbabilityPercent);
    }

    /// <summary>
    /// Verifies that sequential and parallel execution produce
    /// identical statistical results with the same random seed.
    /// </summary>
    [Fact]
    public void Simulate_SequentialAndParallel_ProduceIdenticalResults()
    {
        var options = CreateOptions();

        var sequential = _simulationService.Simulate(
            options with
            {
                UseParallel = false
            }
        );

        var parallel = _simulationService.Simulate(
            options with
            {
                UseParallel = true
            }
        );

        Assert.Equal(
            sequential.SuccessfulSimulations,
            parallel.SuccessfulSimulations
        );

        Assert.Equal(
            sequential.SuccessProbabilityPercent,
            parallel.SuccessProbabilityPercent
        );

        Assert.Equal(
            sequential.MeanFinalBalance,
            parallel.MeanFinalBalance
        );

        Assert.Equal(
            sequential.FinalPercentiles,
            parallel.FinalPercentiles
        );

        Assert.Equal(
            sequential.AnnualPercentiles.Count,
            parallel.AnnualPercentiles.Count
        );

        for (int index = 0;
             index < sequential.AnnualPercentiles.Count;
             index++)
        {
            Assert.Equal(
                sequential.AnnualPercentiles[index],
                parallel.AnnualPercentiles[index]
            );
        }
    }

    /// <summary>
    /// Verifies that changing the random seed produces
    /// a different simulated outcome distribution.
    /// </summary>
    [Fact]
    public void Simulate_WithDifferentSeeds_ChangesResults()
    {
        var options = CreateOptions();

        var first = _simulationService.Simulate(
            options with
            {
                Seed = 42
            }
        );

        var second = _simulationService.Simulate(
            options with
            {
                Seed = 100
            }
        );

        Assert.NotEqual(
            first.FinalPercentiles.P50,
            second.FinalPercentiles.P50
        );
    }

    /// <summary>
    /// Verifies that percentile values remain correctly ordered
    /// throughout the entire retirement projection.
    /// </summary>
    [Fact]
    public void Simulate_ReturnsOrderedPercentiles()
    {
        var result = _simulationService.Simulate(
            CreateOptions()
        );

        Assert.Equal(41, result.AnnualPercentiles.Count);

        Assert.All(
            result.AnnualPercentiles,
            percentile =>
            {
                Assert.True(percentile.P10 >= 0);

                Assert.True(
                    percentile.P10 <= percentile.P25
                );

                Assert.True(
                    percentile.P25 <= percentile.P50
                );

                Assert.True(
                    percentile.P50 <= percentile.P75
                );

                Assert.True(
                    percentile.P75 <= percentile.P90
                );
            }
        );

        Assert.InRange(
            result.SuccessProbabilityPercent,
            0.0,
            100.0
        );
    }

    /// <summary>
    /// Verifies that savings target probabilities correctly
    /// handle exact matches and unattainable targets.
    /// </summary>
    [Fact]
    public void Simulate_CalculatesTargetProbabilityCorrectly()
    {
        var options = CreateOptions();

        options = options with
        {
            Plan = options.Plan with
            {
                CurrentAge = 30,
                RetirementAge = 31,
                CurrentSavings = 10_000m,
                MonthlyContribution = 0m,
                AnnualReturnPercent = 0m
            },

            AnnualVolatilityPercent = 0m,
            SavingsTarget = 10_000m
        };

        var successful = _simulationService.Simulate(options);

        var unsuccessful = _simulationService.Simulate(
            options with
            {
                SavingsTarget = 10_001m
            }
        );

        Assert.Equal(
            options.SimulationCount,
            successful.SuccessfulSimulations
        );

        Assert.Equal(
            100.0,
            successful.SuccessProbabilityPercent
        );

        Assert.Equal(
            0,
            unsuccessful.SuccessfulSimulations
        );

        Assert.Equal(
            0.0,
            unsuccessful.SuccessProbabilityPercent
        );
    }

    /// <summary>
    /// Verifies that canceled simulation requests stop execution.
    /// </summary>
    [Fact]
    public void Simulate_WithCanceledToken_ThrowsException()
    {
        using var cancellationSource =
            new CancellationTokenSource();

        cancellationSource.Cancel();

        Assert.ThrowsAny<OperationCanceledException>(
            () => _simulationService.Simulate(
                CreateOptions(),
                cancellationSource.Token
            )
        );
    }

    /// <summary>
    /// Verifies that unsupported simulation counts are rejected.
    /// </summary>
    [Theory]
    [InlineData(0)]
    [InlineData(20001)]
    public void Simulate_WithInvalidCount_ThrowsException(
        int simulationCount)
    {
        var options = CreateOptions() with
        {
            SimulationCount = simulationCount
        };

        Assert.Throws<ArgumentOutOfRangeException>(
            () => _simulationService.Simulate(options)
        );
    }

    /// <summary>
    /// Verifies that unsupported market volatility values
    /// are rejected before simulation execution.
    /// </summary>
    [Theory]
    [InlineData(-1)]
    [InlineData(51)]
    public void Simulate_WithInvalidVolatility_ThrowsException(
        int volatility)
    {
        var options = CreateOptions() with
        {
            AnnualVolatilityPercent = volatility
        };

        Assert.Throws<ArgumentOutOfRangeException>(
            () => _simulationService.Simulate(options)
        );
    }

    /// <summary>
    /// Verifies that negative retirement savings targets
    /// are rejected.
    /// </summary>
    [Fact]
    public void Simulate_WithNegativeTarget_ThrowsException()
    {
        var options = CreateOptions() with
        {
            SavingsTarget = -100m
        };

        Assert.Throws<ArgumentOutOfRangeException>(
            () => _simulationService.Simulate(options)
        );
    }

    /// <summary>
    /// Verifies that unsupported expected annual returns
    /// are rejected by the simulation engine.
    /// </summary>
    [Fact]
    public void Simulate_WithUnsupportedReturn_ThrowsException()
    {
        var options = CreateOptions();

        options = options with
        {
            Plan = options.Plan with
            {
                AnnualReturnPercent = -51m
            }
        };

        Assert.Throws<ArgumentOutOfRangeException>(
            () => _simulationService.Simulate(options)
        );
    }
}