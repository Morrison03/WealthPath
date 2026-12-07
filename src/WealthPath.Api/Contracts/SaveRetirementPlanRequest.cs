using System.ComponentModel.DataAnnotations;

namespace WealthPath.Api.Contracts;

/// <summary>
/// Represents a request to create or update a saved retirement plan.
/// </summary>
public sealed class SaveRetirementPlanRequest
{
    [Required]
    [StringLength(100)]
    public required string Name { get; init; }

    [Required]
    public required RetirementProjectionRequest Assumptions
    {
        get;
        init;
    }
}