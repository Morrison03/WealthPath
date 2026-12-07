using WealthPath.Domain.Models;

namespace WealthPath.Domain.Entities;

/// <summary>
/// Represents a persistent retirement plan containing financial
/// assumptions, ownership information, and record metadata.
/// </summary>
public sealed class SavedRetirementPlan
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public string? OwnerId { get; set; }

    public string Name { get; set; } = string.Empty;

    public int CurrentAge { get; set; }

    public int RetirementAge { get; set; }

    public decimal CurrentSavings { get; set; }

    public decimal MonthlyContribution { get; set; }

    public decimal AnnualReturnPercent { get; set; }

    public decimal InflationRatePercent { get; set; }

    public decimal AnnualSalary { get; set; }

    public decimal EmployerMatchPercent { get; set; }

    public decimal EmployerMatchLimitPercent { get; set; }

    public DateTimeOffset CreatedAt { get; set; }
        = DateTimeOffset.UtcNow;

    public DateTimeOffset UpdatedAt { get; set; }
        = DateTimeOffset.UtcNow;

    /// <summary>
    /// Converts persisted financial assumptions into a domain
    /// model suitable for retirement projection calculations.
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