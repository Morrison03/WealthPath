using WealthPath.Application.Models;

namespace WealthPath.Application.Interfaces;

/// <summary>
/// Defines the contract for performing statistical
/// retirement savings simulations.
/// </summary>
public interface IMonteCarloSimulationService
{
    /// <summary>
    /// Executes hypothetical investment scenarios and calculates
    /// retirement outcome distributions and target probabilities.
    /// </summary>
    MonteCarloSimulationResponse Simulate(
        MonteCarloSimulationOptions options,
        CancellationToken cancellationToken = default);
}