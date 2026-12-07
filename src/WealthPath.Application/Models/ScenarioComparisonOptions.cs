namespace WealthPath.Application.Models;

/// <summary>
/// Defines the saved retirement plans, shared statistical assumptions,
/// and execution settings used for financial scenario comparisons.
/// </summary>
public sealed record ScenarioComparisonOptions(
    IReadOnlyList<Guid> PlanIds,
    decimal SavingsTarget,
    decimal AnnualVolatilityPercent = 15m,
    int SimulationCount = 10_000,
    int Seed = 42,
    bool UseParallel = true
);
