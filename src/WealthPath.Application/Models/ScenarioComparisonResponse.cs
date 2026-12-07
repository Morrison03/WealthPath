namespace WealthPath.Application.Models;

/// <summary>
/// Contains the results of a retirement scenario comparison,
/// including its baseline strategy and shared simulation settings.
/// </summary>
public sealed record ScenarioComparisonResponse(
    Guid BaselinePlanId,
    int ScenarioCount,
    decimal SavingsTarget,
    decimal AnnualVolatilityPercent,
    int SimulationCountPerScenario,
    int TotalSimulations,
    int Seed,
    bool UsedParallelExecution,
    IReadOnlyList<ScenarioComparisonResult> Scenarios
);