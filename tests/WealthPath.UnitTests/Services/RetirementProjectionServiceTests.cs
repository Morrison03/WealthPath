using WealthPath.Application.Services;
using WealthPath.Domain.Models;
using Xunit;

namespace WealthPath.UnitTests.Services;

/// <summary>
/// Verifies retirement projection calculations, contribution handling,
/// employer matching, inflation adjustments, and input validation.
/// </summary>
public sealed class RetirementProjectionServiceTests
{
    private readonly RetirementProjectionService _service = new();

    /// <summary>
    /// Verifies that monthly contributions accumulate correctly
    /// when investment growth is zero.
    /// </summary>
    [Fact]
    public void Calculate_WithZeroReturn_AccumulatesContributions()
    {
        var plan = new RetirementPlan(
            CurrentAge: 30,
            RetirementAge: 31,
            CurrentSavings: 10_000m,
            MonthlyContribution: 500m,
            AnnualReturnPercent: 0m,
            InflationRatePercent: 0m
        );

        var result = _service.Calculate(plan);

        Assert.Equal(16_000m, result.ProjectedBalance);
        Assert.Equal(6_000m, result.TotalEmployeeContributions);
        Assert.Equal(0m, result.TotalInvestmentGrowth);
    }

    /// <summary>
    /// Verifies that monthly compounding produces the expected
    /// effective annual investment return.
    /// </summary>
    [Fact]
    public void Calculate_WithAnnualReturn_CompoundsCorrectly()
    {
        var plan = new RetirementPlan(
            CurrentAge: 30,
            RetirementAge: 31,
            CurrentSavings: 10_000m,
            MonthlyContribution: 0m,
            AnnualReturnPercent: 12m,
            InflationRatePercent: 0m
        );

        var result = _service.Calculate(plan);

        Assert.Equal(11_200m, result.ProjectedBalance);
        Assert.Equal(1_200m, result.TotalInvestmentGrowth);
    }

    /// <summary>
    /// Verifies that employer contributions are limited by
    /// the configured salary-based matching threshold.
    /// </summary>
    [Fact]
    public void Calculate_WithEmployerMatch_AppliesMatchingLimit()
    {
        var plan = new RetirementPlan(
            CurrentAge: 30,
            RetirementAge: 31,
            CurrentSavings: 10_000m,
            MonthlyContribution: 500m,
            AnnualReturnPercent: 0m,
            InflationRatePercent: 0m,
            AnnualSalary: 60_000m,
            EmployerMatchPercent: 50m,
            EmployerMatchLimitPercent: 6m
        );

        var result = _service.Calculate(plan);

        Assert.Equal(150m, result.MonthlyEmployerContribution);
        Assert.Equal(1_800m, result.TotalEmployerContributions);
        Assert.Equal(17_800m, result.ProjectedBalance);
    }

    /// <summary>
    /// Verifies that employer matching does not exceed the
    /// eligible employee contribution amount.
    /// </summary>
    [Fact]
    public void Calculate_WithLowContribution_MatchesActualContribution()
    {
        var plan = new RetirementPlan(
            CurrentAge: 30,
            RetirementAge: 31,
            CurrentSavings: 0m,
            MonthlyContribution: 100m,
            AnnualReturnPercent: 0m,
            InflationRatePercent: 0m,
            AnnualSalary: 60_000m,
            EmployerMatchPercent: 50m,
            EmployerMatchLimitPercent: 6m
        );

        var result = _service.Calculate(plan);

        Assert.Equal(50m, result.MonthlyEmployerContribution);
        Assert.Equal(600m, result.TotalEmployerContributions);
        Assert.Equal(1_800m, result.ProjectedBalance);
    }

    /// <summary>
    /// Verifies that inflation reduces the projected balance's
    /// purchasing power without modifying its nominal value.
    /// </summary>
    [Fact]
    public void Calculate_WithInflation_AdjustsPurchasingPower()
    {
        var plan = new RetirementPlan(
            CurrentAge: 30,
            RetirementAge: 31,
            CurrentSavings: 10_000m,
            MonthlyContribution: 0m,
            AnnualReturnPercent: 0m,
            InflationRatePercent: 5m
        );

        var result = _service.Calculate(plan);

        Assert.Equal(10_000m, result.ProjectedBalance);
        Assert.Equal(9_523.81m, result.InflationAdjustedBalance);
    }

    /// <summary>
    /// Verifies that negative investment returns decrease
    /// the projected retirement account balance.
    /// </summary>
    [Fact]
    public void Calculate_WithNegativeReturn_RecordsInvestmentLoss()
    {
        var plan = new RetirementPlan(
            CurrentAge: 30,
            RetirementAge: 31,
            CurrentSavings: 10_000m,
            MonthlyContribution: 0m,
            AnnualReturnPercent: -10m,
            InflationRatePercent: 0m
        );

        var result = _service.Calculate(plan);

        Assert.Equal(9_000m, result.ProjectedBalance);
        Assert.Equal(-1_000m, result.TotalInvestmentGrowth);
    }

    /// <summary>
    /// Verifies that projections include the starting financial
    /// position and every year through retirement.
    /// </summary>
    [Fact]
    public void Calculate_ReturnsCompleteAnnualHistory()
    {
        var plan = new RetirementPlan(
            CurrentAge: 25,
            RetirementAge: 65,
            CurrentSavings: 5_000m,
            MonthlyContribution: 500m,
            AnnualReturnPercent: 7m,
            InflationRatePercent: 2.5m
        );

        var result = _service.Calculate(plan);

        Assert.Equal(40, result.YearsUntilRetirement);
        Assert.Equal(41, result.AnnualProjections.Count);
        Assert.Equal(25, result.AnnualProjections[0].Age);
        Assert.Equal(65, result.AnnualProjections[^1].Age);
        Assert.Equal(5_000m, result.AnnualProjections[0].Balance);

        Assert.Equal(
            result.ProjectedBalance,
            result.AnnualProjections[^1].Balance
        );
    }

    /// <summary>
    /// Verifies that retirement ages equal to or below the
    /// current age are rejected.
    /// </summary>
    [Theory]
    [InlineData(30, 30)]
    [InlineData(40, 35)]
    public void Calculate_WithInvalidRetirementAge_ThrowsException(
        int currentAge,
        int retirementAge)
    {
        var plan = new RetirementPlan(
            CurrentAge: currentAge,
            RetirementAge: retirementAge,
            CurrentSavings: 10_000m,
            MonthlyContribution: 500m,
            AnnualReturnPercent: 7m,
            InflationRatePercent: 2.5m
        );

        Assert.Throws<ArgumentOutOfRangeException>(
            () => _service.Calculate(plan)
        );
    }

    /// <summary>
    /// Verifies that negative starting balances are rejected.
    /// </summary>
    [Fact]
    public void Calculate_WithNegativeSavings_ThrowsException()
    {
        var plan = new RetirementPlan(
            CurrentAge: 30,
            RetirementAge: 65,
            CurrentSavings: -5_000m,
            MonthlyContribution: 500m,
            AnnualReturnPercent: 7m,
            InflationRatePercent: 2.5m
        );

        Assert.Throws<ArgumentOutOfRangeException>(
            () => _service.Calculate(plan)
        );
    }
}