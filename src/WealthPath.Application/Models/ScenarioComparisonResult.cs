using WealthPath.Domain.Models;

namespace WealthPath.Application.Models;

/// <summary>
/// Represents the financial and statistical results of a retirement
/// scenario together with its differences from the baseline strategy.
/// </summary>
public sealed record ScenarioComparisonResult(
    Guid PlanId,
    string PlanName,
    bool IsBaseline,
    RetirementPlan Assumptions,
    RetirementProjectionResponse Projection,
    MonteCarloSimulationResponse Simulation,
    decimal ProjectedBalanceDifference,
    decimal InflationAdjustedBalanceDifference,
    decimal? ProjectedBalanceChangePercent,
    double MedianBalanceDifference,
    double SuccessProbabilityDifferencePercentagePoints
);