using System.ComponentModel.DataAnnotations;
using WealthPath.Application.Models;

namespace WealthPath.Api.Contracts;

/// <summary>
/// Represents financial assumptions and execution parameters
/// submitted to the Monte Carlo simulation API.
/// </summary>
public sealed class MonteCarloSimulationRequest
{
    [Required]
    public required RetirementProjectionRequest Assumptions
    {
        get;
        init;
    }

    public required decimal SavingsTarget { get; init; }

    public decimal AnnualVolatilityPercent { get; init; } = 15m;

    public int SimulationCount { get; init; } = 10_000;

    public int Seed { get; init; } = 42;

    public bool UseParallel { get; init; } = true;

    /// <summary>
    /// Converts the incoming HTTP request into application-level
    /// simulation options.
    /// </summary>
    public MonteCarloSimulationOptions ToOptions()
    {
        return new MonteCarloSimulationOptions(
            Assumptions.ToDomain(),
            SavingsTarget,
            AnnualVolatilityPercent,
            SimulationCount,
            Seed,
            UseParallel
        );
    }
}