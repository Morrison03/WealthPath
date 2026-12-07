using WealthPath.Application.Interfaces;
using WealthPath.Application.Models;
using WealthPath.Domain.Entities;
using WealthPath.Domain.Models;

namespace WealthPath.Application.Services;

/// <summary>
/// Manages retirement plans while enforcing user ownership
/// and validating financial assumptions before persistence.
/// </summary>
public sealed class SavedRetirementPlanService
{
    private readonly IRetirementPlanRepository _repository;

    private readonly IRetirementProjectionService _projectionService;

    public SavedRetirementPlanService(
        IRetirementPlanRepository repository,
        IRetirementProjectionService projectionService)
    {
        _repository = repository;
        _projectionService = projectionService;
    }

    /// <summary>
    /// Retrieves retirement plans belonging to the authenticated user.
    /// </summary>
    public Task<IReadOnlyList<SavedRetirementPlan>> GetAllAsync(
        string ownerId,
        CancellationToken cancellationToken = default)
    {
        return _repository.GetAllAsync(
            ownerId,
            cancellationToken
        );
    }

    /// <summary>
    /// Retrieves an individual retirement plan owned by the user.
    /// </summary>
    public Task<SavedRetirementPlan?> GetByIdAsync(
        Guid id,
        string ownerId,
        CancellationToken cancellationToken = default)
    {
        return _repository.GetByIdAsync(
            id,
            ownerId,
            cancellationToken
        );
    }

    /// <summary>
    /// Validates and persists a new retirement plan associated
    /// with the authenticated user.
    /// </summary>
    public async Task<SavedRetirementPlan> CreateAsync(
        string ownerId,
        string name,
        RetirementPlan assumptions,
        CancellationToken cancellationToken = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(ownerId);

        ValidatePlan(name, assumptions);

        var plan = new SavedRetirementPlan
        {
            OwnerId = ownerId,
            CreatedAt = DateTimeOffset.UtcNow
        };

        ApplyAssumptions(plan, name, assumptions);

        await _repository.AddAsync(
            plan,
            cancellationToken
        );

        return plan;
    }

    /// <summary>
    /// Updates financial assumptions only when the retirement
    /// plan belongs to the authenticated user.
    /// </summary>
    public async Task<SavedRetirementPlan?> UpdateAsync(
        Guid id,
        string ownerId,
        string name,
        RetirementPlan assumptions,
        CancellationToken cancellationToken = default)
    {
        SavedRetirementPlan? plan =
            await _repository.GetByIdAsync(
                id,
                ownerId,
                cancellationToken
            );

        if (plan is null)
        {
            return null;
        }

        ValidatePlan(name, assumptions);

        ApplyAssumptions(plan, name, assumptions);

        await _repository.SaveChangesAsync(
            cancellationToken
        );

        return plan;
    }

    /// <summary>
    /// Deletes a retirement plan only when the authenticated
    /// user owns the requested record.
    /// </summary>
    public async Task<bool> DeleteAsync(
        Guid id,
        string ownerId,
        CancellationToken cancellationToken = default)
    {
        SavedRetirementPlan? plan =
            await _repository.GetByIdAsync(
                id,
                ownerId,
                cancellationToken
            );

        if (plan is null)
        {
            return false;
        }

        await _repository.DeleteAsync(
            plan,
            cancellationToken
        );

        return true;
    }

    /// <summary>
    /// Calculates a financial projection from a retirement
    /// plan belonging to the authenticated user.
    /// </summary>
    public async Task<RetirementProjectionResponse?> CalculateProjectionAsync(
        Guid id,
        string ownerId,
        CancellationToken cancellationToken = default)
    {
        SavedRetirementPlan? plan =
            await _repository.GetByIdAsync(
                id,
                ownerId,
                cancellationToken
            );

        if (plan is null)
        {
            return null;
        }

        return _projectionService.Calculate(plan.ToDomain());
    }

    /// <summary>
    /// Validates plan metadata, financial assumptions,
    /// and database precision requirements.
    /// </summary>
    private void ValidatePlan(
        string name,
        RetirementPlan assumptions)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException(
                "A retirement plan name is required.",
                nameof(name)
            );
        }

        if (name.Trim().Length > 100)
        {
            throw new ArgumentException(
                "The retirement plan name cannot exceed 100 characters.",
                nameof(name)
            );
        }

        ArgumentNullException.ThrowIfNull(assumptions);

        _projectionService.Calculate(assumptions);

        var financialValues = new (string Name, decimal Value)[]
        {
            (
                nameof(assumptions.CurrentSavings),
                assumptions.CurrentSavings
            ),
            (
                nameof(assumptions.MonthlyContribution),
                assumptions.MonthlyContribution
            ),
            (
                nameof(assumptions.AnnualReturnPercent),
                assumptions.AnnualReturnPercent
            ),
            (
                nameof(assumptions.InflationRatePercent),
                assumptions.InflationRatePercent
            ),
            (
                nameof(assumptions.AnnualSalary),
                assumptions.AnnualSalary
            ),
            (
                nameof(assumptions.EmployerMatchPercent),
                assumptions.EmployerMatchPercent
            ),
            (
                nameof(assumptions.EmployerMatchLimitPercent),
                assumptions.EmployerMatchLimitPercent
            )
        };

        foreach (var financialValue in financialValues)
        {
            if (decimal.Round(financialValue.Value, 8)
                != financialValue.Value)
            {
                throw new ArgumentException(
                    "Financial values cannot exceed eight decimal places.",
                    financialValue.Name
                );
            }
        }
    }

    /// <summary>
    /// Updates financial assumptions without changing
    /// the retirement plan's identifier or ownership.
    /// </summary>
    private static void ApplyAssumptions(
        SavedRetirementPlan plan,
        string name,
        RetirementPlan assumptions)
    {
        plan.Name = name.Trim();

        plan.CurrentAge = assumptions.CurrentAge;

        plan.RetirementAge = assumptions.RetirementAge;

        plan.CurrentSavings = assumptions.CurrentSavings;

        plan.MonthlyContribution =
            assumptions.MonthlyContribution;

        plan.AnnualReturnPercent =
            assumptions.AnnualReturnPercent;

        plan.InflationRatePercent =
            assumptions.InflationRatePercent;

        plan.AnnualSalary = assumptions.AnnualSalary;

        plan.EmployerMatchPercent =
            assumptions.EmployerMatchPercent;

        plan.EmployerMatchLimitPercent =
            assumptions.EmployerMatchLimitPercent;

        plan.UpdatedAt = DateTimeOffset.UtcNow;
    }
}