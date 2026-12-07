using Microsoft.EntityFrameworkCore;
using WealthPath.Application.Interfaces;
using WealthPath.Domain.Entities;
using WealthPath.Infrastructure.Persistence;

namespace WealthPath.Infrastructure.Repositories;

/// <summary>
/// Provides asynchronous persistence operations with
/// ownership-based retirement plan retrieval.
/// </summary>
public sealed class RetirementPlanRepository
    : IRetirementPlanRepository
{
    private readonly WealthPathDbContext _dbContext;

    public RetirementPlanRepository(
        WealthPathDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    /// <summary>
    /// Retrieves retirement plans belonging to the specified user.
    /// </summary>
    public async Task<IReadOnlyList<SavedRetirementPlan>> GetAllAsync(
        string ownerId,
        CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(ownerId);

        return await _dbContext.RetirementPlans
            .AsNoTracking()
            .Where(plan => plan.OwnerId == ownerId)
            .OrderByDescending(plan => plan.CreatedAt)
            .ThenBy(plan => plan.Id)
            .ToListAsync(cancellationToken);
    }

    /// <summary>
    /// Retrieves a tracked retirement plan only when it belongs
    /// to the specified user.
    /// </summary>
    public async Task<SavedRetirementPlan?> GetByIdAsync(
        Guid id,
        string ownerId,
        CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(ownerId);

        return await _dbContext.RetirementPlans
            .FirstOrDefaultAsync(
                plan => plan.Id == id
                    && plan.OwnerId == ownerId,
                cancellationToken
            );
    }

    /// <summary>
    /// Persists a new retirement plan with a valid owner.
    /// </summary>
    public async Task AddAsync(
        SavedRetirementPlan plan,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(plan);

        ArgumentException.ThrowIfNullOrWhiteSpace(plan.OwnerId);

        _dbContext.RetirementPlans.Add(plan);

        await _dbContext.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// Persists changes to tracked database entities.
    /// </summary>
    public async Task SaveChangesAsync(
        CancellationToken cancellationToken = default)
    {
        await _dbContext.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// Removes a retirement plan retrieved through an
    /// ownership-aware service operation.
    /// </summary>
    public async Task DeleteAsync(
        SavedRetirementPlan plan,
        CancellationToken cancellationToken = default)
    {
        _dbContext.RetirementPlans.Remove(plan);

        await _dbContext.SaveChangesAsync(cancellationToken);
    }
}