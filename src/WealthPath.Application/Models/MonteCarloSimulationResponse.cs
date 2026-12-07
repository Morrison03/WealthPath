namespace WealthPath.Application.Models;

/// <summary>
/// Contains statistical retirement simulation results,
/// probability estimates, and execution performance metrics.
/// </summary>
public sealed record MonteCarloSimulationResponse(
    int SimulationCount,
    int Seed,
    bool UsedParallelExecution,
    decimal SavingsTarget,
    decimal ExpectedAnnualReturnPercent,
    decimal AnnualVolatilityPercent,
    int SuccessfulSimulations,
    double SuccessProbabilityPercent,
    double MeanFinalBalance,
    MonteCarloPercentiles FinalPercentiles,
    IReadOnlyList<MonteCarloPercentiles> AnnualPercentiles,
    double PathGenerationMilliseconds
);
