using WealthPath.Application.Models;
using WealthPath.Domain.Models;

namespace WealthPath.Application.Interfaces;

/// <summary>
/// Defines the contract for calculating retirement savings projections
/// from configurable financial assumptions.
/// </summary>
public interface IRetirementProjectionService
{
    /// <summary>
    /// Calculates retirement savings growth, contributions,
    /// employer matching, and inflation-adjusted balances.
    /// </summary>
    /// <param name="plan">The retirement planning assumptions.</param>
    /// <returns>A complete retirement savings projection.</returns>
    RetirementProjectionResponse Calculate(RetirementPlan plan);
}