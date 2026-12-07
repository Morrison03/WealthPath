namespace WealthPath.Application.Models;

/// <summary>
/// Represents a retirement account's projected financial position
/// at a specific age, including cumulative contributions and growth.
/// </summary>
public sealed record AnnualProjection(
    int Age,
    decimal Balance,
    decimal InflationAdjustedBalance,
    decimal TotalEmployeeContributions,
    decimal TotalEmployerContributions,
    decimal TotalInvestmentGrowth
);