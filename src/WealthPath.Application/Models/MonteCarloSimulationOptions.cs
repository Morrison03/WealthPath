using WealthPath.Domain.Models;

namespace WealthPath.Application.Models;

/// <summary>
/// Defines the financial assumptions, statistical parameters,
/// and execution settings for a retirement simulation.
/// </summary>
public sealed record MonteCarloSimulationOptions(
    RetirementPlan Plan,
    decimal SavingsTarget,
    decimal AnnualVolatilityPercent = 15m,
    int SimulationCount = 10_000,
    int Seed = 42,
    bool UseParallel = true
);