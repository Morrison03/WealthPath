using WealthPath.Domain.Models;

namespace WealthPath.Api.Contracts;

/// <summary>
/// Represents the financial inputs submitted to the
/// retirement projection API.
/// </summary>
public sealed class RetirementProjectionRequest
{
    public required int CurrentAge { get; init; }

    public required int RetirementAge { get; init; }

    public required decimal CurrentSavings { get; init; }

    public required decimal MonthlyContribution { get; init; }

    public required decimal AnnualReturnPercent { get; init; }

    public required decimal InflationRatePercent { get; init; }

    public decimal AnnualSalary { get; init; }

    public decimal EmployerMatchPercent { get; init; }

    public decimal EmployerMatchLimitPercent { get; init; }

    /// <summary>
    /// Converts the incoming API request into a retirement plan
    /// suitable for the financial calculation engine.
    /// </summary>
    public RetirementPlan ToDomain()
    {
        return new RetirementPlan(
            CurrentAge,
            RetirementAge,
            CurrentSavings,
            MonthlyContribution,
            AnnualReturnPercent,
            InflationRatePercent,
            AnnualSalary,
            EmployerMatchPercent,
            EmployerMatchLimitPercent
        );
    }
}