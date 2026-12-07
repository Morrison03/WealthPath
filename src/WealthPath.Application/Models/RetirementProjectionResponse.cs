namespace WealthPath.Application.Models;

/// <summary>
/// Contains the summarized retirement projection results
/// and the complete year-by-year financial history.
/// </summary>
public sealed record RetirementProjectionResponse(
    int CurrentAge,
    int RetirementAge,
    int YearsUntilRetirement,
    decimal InitialSavings,
    decimal MonthlyContribution,
    decimal MonthlyEmployerContribution,
    decimal TotalEmployeeContributions,
    decimal TotalEmployerContributions,
    decimal TotalInvestmentGrowth,
    decimal ProjectedBalance,
    decimal InflationAdjustedBalance,
    IReadOnlyList<AnnualProjection> AnnualProjections
);