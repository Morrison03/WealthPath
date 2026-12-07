using WealthPath.Domain.Entities;

namespace WealthPath.Application.Interfaces;

/// <summary>
/// Defines ownership-aware persistence operations for retirement plans.
/// </summary>
public interface IRetirementPlanRepository
{
    Task<IReadOnlyList<SavedRetirementPlan>> GetAllAsync(
        string ownerId,
        CancellationToken cancellationToken = default);

    Task<SavedRetirementPlan?> GetByIdAsync(
        Guid id,
        string ownerId,
        CancellationToken cancellationToken = default);

    Task AddAsync(
        SavedRetirementPlan plan,
        CancellationToken cancellationToken = default);

    Task SaveChangesAsync(
        CancellationToken cancellationToken = default);

    Task DeleteAsync(
        SavedRetirementPlan plan,
        CancellationToken cancellationToken = default);
}