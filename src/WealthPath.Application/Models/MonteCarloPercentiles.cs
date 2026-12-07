namespace WealthPath.Application.Models;

/// <summary>
/// Represents the distribution of simulated retirement balances
/// at a specific age.
/// </summary>
public sealed record MonteCarloPercentiles(
    int Age,
    double P10,
    double P25,
    double P50,
    double P75,
    double P90
);
