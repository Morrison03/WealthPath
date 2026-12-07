using WealthPath.Domain.Entities;
using WealthPath.Domain.Models;

namespace WealthPath.Api.Contracts;

/// <summary>
/// Represents a saved retirement plan returned to an API client.
/// </summary>
public sealed record SavedRetirementPlanResponse(
    Guid Id,
    string Name,
    RetirementPlan Assumptions,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt
)
{
    /// <summary>
    /// Converts a persistent retirement plan entity into
    /// its public API representation.
    /// </summary>
    public static SavedRetirementPlanResponse FromEntity(
        SavedRetirementPlan plan)
    {
        return new SavedRetirementPlanResponse(
            plan.Id,
            plan.Name,
            plan.ToDomain(),
            plan.CreatedAt,
            plan.UpdatedAt
        );
    }
}