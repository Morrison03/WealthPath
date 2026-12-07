namespace WealthPath.Domain.Models;

/// <summary>
/// Represents the financial assumptions and contribution settings
/// used to calculate a retirement savings projection.
/// </summary>
public sealed record RetirementPlan(
    int CurrentAge,
    int RetirementAge,
    decimal CurrentSavings,
    decimal MonthlyContribution,
    decimal AnnualReturnPercent,
    decimal InflationRatePercent,
    decimal AnnualSalary = 0m,
    decimal EmployerMatchPercent = 0m,
    decimal EmployerMatchLimitPercent = 0m
);