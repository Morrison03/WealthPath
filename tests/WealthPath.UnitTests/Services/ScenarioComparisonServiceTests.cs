using WealthPath.Application.Interfaces;
using WealthPath.Application.Models;
using WealthPath.Application.Services;
using WealthPath.Domain.Entities;
using Xunit;

namespace WealthPath.UnitTests.Services;

/// <summary>
/// Verifies financial comparison accuracy, baseline selection,
/// ownership enforcement, request validation, and cancellation.
/// </summary>
public sealed class ScenarioComparisonServiceTests
{
    private const string OwnerA = "test-user-a";

    private const string OwnerB = "test-user-b";

    private readonly SavedRetirementPlan _baseline;

    private readonly SavedRetirementPlan _accelerated;

    private readonly SavedRetirementPlan _privatePlan;

    private readonly ScenarioComparisonService _service;

    public ScenarioComparisonServiceTests()
    {
        _baseline = CreatePlan(
            OwnerA,
            "Baseline Retirement Plan",
            500m
        );

        _accelerated = CreatePlan(
            OwnerA,
            "Accelerated Retirement Plan",
            750m
        );

        _privatePlan = CreatePlan(
            OwnerB,
            "Private Retirement Plan",
            600m
        );

        var repository = new TestRetirementPlanRepository(
            new[]
            {
                _baseline,
                _accelerated,
                _privatePlan
            }
        );

        var projectionService =
            new RetirementProjectionService();

        var simulationService =
            new MonteCarloSimulationService(
                projectionService
            );

        var planService = new SavedRetirementPlanService(
            repository,
            projectionService
        );

        _service = new ScenarioComparisonService(
            planService,
            projectionService,
            simulationService
        );
    }

    /// <summary>
    /// Creates a retirement plan with consistent financial assumptions.
    /// </summary>
    private static SavedRetirementPlan CreatePlan(
        string ownerId,
        string name,
        decimal monthlyContribution)
    {
        return new SavedRetirementPlan
        {
            Id = Guid.NewGuid(),
            OwnerId = ownerId,
            Name = name,
            CurrentAge = 25,
            RetirementAge = 65,
            CurrentSavings = 10_000m,
            MonthlyContribution = monthlyContribution,
            AnnualReturnPercent = 7m,
            InflationRatePercent = 2.5m,
            AnnualSalary = 80_000m,
            EmployerMatchPercent = 50m,
            EmployerMatchLimitPercent = 6m
        };
    }

    /// <summary>
    /// Creates reproducible comparison settings for the tests.
    /// </summary>
    private ScenarioComparisonOptions CreateOptions()
    {
        return new ScenarioComparisonOptions(
            PlanIds: new[]
            {
                _baseline.Id,
                _accelerated.Id
            },
            SavingsTarget: 2_000_000m,
            AnnualVolatilityPercent: 0m,
            SimulationCount: 100,
            Seed: 42,
            UseParallel: false
        );
    }

    /// <summary>
    /// Verifies deterministic balances and baseline-relative
    /// financial differences using zero-volatility simulations.
    /// </summary>
    [Fact]
    public async Task CompareAsync_CalculatesFinancialDifferences()
    {
        ScenarioComparisonResponse? result =
            await _service.CompareAsync(
                OwnerA,
                CreateOptions()
            );

        Assert.NotNull(result);

        Assert.Equal(2, result.ScenarioCount);

        Assert.Equal(200, result.TotalSimulations);

        Assert.Equal(_baseline.Id, result.BaselinePlanId);

        ScenarioComparisonResult baseline =
            result.Scenarios[0];

        ScenarioComparisonResult accelerated =
            result.Scenarios[1];

        Assert.True(baseline.IsBaseline);

        Assert.False(accelerated.IsBaseline);

        Assert.Equal(
            1_879_823.98m,
            baseline.Projection.ProjectedBalance
        );

        Assert.Equal(
            2_497_709.49m,
            accelerated.Projection.ProjectedBalance
        );

        Assert.Equal(
            0m,
            baseline.ProjectedBalanceDifference
        );

        Assert.Equal(
            617_885.51m,
            accelerated.ProjectedBalanceDifference
        );

        Assert.Equal(
            230_119.48m,
            accelerated.InflationAdjustedBalanceDifference
        );

        Assert.Equal<decimal?>(
            32.87m,
            accelerated.ProjectedBalanceChangePercent
        );

        Assert.Equal(
            0.0,
            baseline.Simulation.SuccessProbabilityPercent
        );

        Assert.Equal(
            100.0,
            accelerated.Simulation.SuccessProbabilityPercent
        );

        Assert.Equal(
            100.0,
            accelerated.SuccessProbabilityDifferencePercentagePoints
        );
    }

    /// <summary>
    /// Verifies that the requested plan order determines
    /// the baseline strategy and comparison direction.
    /// </summary>
    [Fact]
    public async Task CompareAsync_PreservesRequestedPlanOrder()
    {
        var options = CreateOptions() with
        {
            PlanIds = new[]
            {
                _accelerated.Id,
                _baseline.Id
            }
        };

        ScenarioComparisonResponse? result =
            await _service.CompareAsync(
                OwnerA,
                options
            );

        Assert.NotNull(result);

        Assert.Equal(
            _accelerated.Id,
            result.BaselinePlanId
        );

        Assert.Equal(
            _accelerated.Id,
            result.Scenarios[0].PlanId
        );

        Assert.Equal(
            _baseline.Id,
            result.Scenarios[1].PlanId
        );

        Assert.Equal(
            -617_885.51m,
            result.Scenarios[1].ProjectedBalanceDifference
        );
    }

    /// <summary>
    /// Verifies that a comparison cannot include retirement
    /// plans belonging to another authenticated user.
    /// </summary>
    [Fact]
    public async Task CompareAsync_WithAnotherUsersPlan_ReturnsNull()
    {
        var options = CreateOptions() with
        {
            PlanIds = new[]
            {
                _baseline.Id,
                _privatePlan.Id
            }
        };

        ScenarioComparisonResponse? result =
            await _service.CompareAsync(
                OwnerA,
                options
            );

        Assert.Null(result);
    }

    /// <summary>
    /// Verifies that nonexistent retirement plans prevent
    /// a comparison from returning partial results.
    /// </summary>
    [Fact]
    public async Task CompareAsync_WithMissingPlan_ReturnsNull()
    {
        var options = CreateOptions() with
        {
            PlanIds = new[]
            {
                _baseline.Id,
                Guid.NewGuid()
            }
        };

        ScenarioComparisonResponse? result =
            await _service.CompareAsync(
                OwnerA,
                options
            );

        Assert.Null(result);
    }

    /// <summary>
    /// Verifies that duplicate retirement plan identifiers
    /// are rejected.
    /// </summary>
    [Fact]
    public async Task CompareAsync_WithDuplicatePlans_ThrowsException()
    {
        var options = CreateOptions() with
        {
            PlanIds = new[]
            {
                _baseline.Id,
                _baseline.Id
            }
        };

        await Assert.ThrowsAsync<ArgumentException>(
            () => _service.CompareAsync(
                OwnerA,
                options
            )
        );
    }

    /// <summary>
    /// Verifies that unsupported comparison sizes are rejected.
    /// </summary>
    [Theory]
    [InlineData(1)]
    [InlineData(6)]
    public async Task CompareAsync_WithInvalidPlanCount_ThrowsException(
        int planCount)
    {
        var options = CreateOptions() with
        {
            PlanIds = Enumerable.Range(0, planCount)
                .Select(_ => Guid.NewGuid())
                .ToArray()
        };

        await Assert.ThrowsAsync<ArgumentOutOfRangeException>(
            () => _service.CompareAsync(
                OwnerA,
                options
            )
        );
    }

    /// <summary>
    /// Verifies that excessive simulation workloads are rejected.
    /// </summary>
    [Fact]
    public async Task CompareAsync_WithExcessiveSimulations_ThrowsException()
    {
        var options = CreateOptions() with
        {
            SimulationCount = 10_001
        };

        await Assert.ThrowsAsync<ArgumentOutOfRangeException>(
            () => _service.CompareAsync(
                OwnerA,
                options
            )
        );
    }

    /// <summary>
    /// Verifies that empty retirement plan identifiers are rejected.
    /// </summary>
    [Fact]
    public async Task CompareAsync_WithEmptyPlanId_ThrowsException()
    {
        var options = CreateOptions() with
        {
            PlanIds = new[]
            {
                _baseline.Id,
                Guid.Empty
            }
        };

        await Assert.ThrowsAsync<ArgumentException>(
            () => _service.CompareAsync(
                OwnerA,
                options
            )
        );
    }

    /// <summary>
    /// Verifies that canceled comparisons stop execution.
    /// </summary>
    [Fact]
    public async Task CompareAsync_WithCanceledToken_ThrowsException()
    {
        using var cancellationSource =
            new CancellationTokenSource();

        cancellationSource.Cancel();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => _service.CompareAsync(
                OwnerA,
                CreateOptions(),
                cancellationSource.Token
            )
        );
    }

    /// <summary>
    /// Provides controlled ownership-aware retirement plan
    /// retrieval without requiring a database connection.
    /// </summary>
    private sealed class TestRetirementPlanRepository
        : IRetirementPlanRepository
    {
        private readonly IReadOnlyList<SavedRetirementPlan> _plans;

        public TestRetirementPlanRepository(
            IReadOnlyList<SavedRetirementPlan> plans)
        {
            _plans = plans;
        }

        public Task<IReadOnlyList<SavedRetirementPlan>> GetAllAsync(
            string ownerId,
            CancellationToken cancellationToken = default)
        {
            cancellationToken.ThrowIfCancellationRequested();

            IReadOnlyList<SavedRetirementPlan> plans =
                _plans.Where(plan => plan.OwnerId == ownerId)
                    .ToList();

            return Task.FromResult(plans);
        }

        public Task<SavedRetirementPlan?> GetByIdAsync(
            Guid id,
            string ownerId,
            CancellationToken cancellationToken = default)
        {
            cancellationToken.ThrowIfCancellationRequested();

            SavedRetirementPlan? plan =
                _plans.FirstOrDefault(
                    item => item.Id == id
                        && item.OwnerId == ownerId
                );

            return Task.FromResult(plan);
        }

        public Task AddAsync(
            SavedRetirementPlan plan,
            CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }

        public Task SaveChangesAsync(
            CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }

        public Task DeleteAsync(
            SavedRetirementPlan plan,
            CancellationToken cancellationToken = default)
        {
            throw new NotSupportedException();
        }
    }
}
