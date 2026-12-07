using System.ComponentModel.DataAnnotations;
using WealthPath.Application.Models;

namespace WealthPath.Api.Contracts;

/// <summary>
/// Represents a request to compare saved retirement strategies
/// using shared Monte Carlo simulation settings.
/// </summary>
public sealed class ScenarioComparisonRequest
{
    [Required]
    public required Guid[] PlanIds { get; init; }

    public required decimal SavingsTarget { get; init; }

    public decimal AnnualVolatilityPercent { get; init; } = 15m;

    public int SimulationCount { get; init; } = 10_000;

    public int Seed { get; init; } = 42;

    public bool UseParallel { get; init; } = true;

    /// <summary>
    /// Converts the HTTP request into application-level
    /// financial scenario comparison options.
    /// </summary>
    public ScenarioComparisonOptions ToOptions()
    {
        return new ScenarioComparisonOptions(
            PlanIds,
            SavingsTarget,
            AnnualVolatilityPercent,
            SimulationCount,
            Seed,
            UseParallel
        );
    }
}
