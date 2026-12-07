using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WealthPath.Api.Contracts;
using WealthPath.Application.Models;
using WealthPath.Application.Services;
using WealthPath.Domain.Entities;

namespace WealthPath.Api.Controllers;

/// <summary>
/// Provides authenticated REST API endpoints for managing
/// private retirement plans and their financial projections.
/// </summary>
[ApiController]
[Authorize(Policy = "FinancialApi")]
[Route("api/plans")]
public sealed class RetirementPlansController : ControllerBase
{
    private readonly SavedRetirementPlanService _planService;

    public RetirementPlansController(
        SavedRetirementPlanService planService)
    {
        _planService = planService;
    }

    /// <summary>
    /// Retrieves the authenticated user's identifier from
    /// the validated security principal.
    /// </summary>
    private string OwnerId =>
        User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? throw new InvalidOperationException(
            "The authenticated user identifier is missing."
        );

    /// <summary>
    /// Retrieves retirement plans owned by the authenticated user.
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<SavedRetirementPlanResponse>>>
        GetAll(CancellationToken cancellationToken)
    {
        IReadOnlyList<SavedRetirementPlan> plans =
            await _planService.GetAllAsync(
                OwnerId,
                cancellationToken
            );

        var response = plans
            .Select(SavedRetirementPlanResponse.FromEntity)
            .ToList();

        return Ok(response);
    }

    /// <summary>
    /// Retrieves an individual retirement plan owned by the user.
    /// </summary>
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<SavedRetirementPlanResponse>>
        GetById(
            Guid id,
            CancellationToken cancellationToken)
    {
        SavedRetirementPlan? plan =
            await _planService.GetByIdAsync(
                id,
                OwnerId,
                cancellationToken
            );

        if (plan is null)
        {
            return NotFound();
        }

        return Ok(
            SavedRetirementPlanResponse.FromEntity(plan)
        );
    }

    /// <summary>
    /// Creates a retirement plan associated with the
    /// authenticated user's account.
    /// </summary>
    [HttpPost]
    public async Task<ActionResult<SavedRetirementPlanResponse>>
        Create(
            [FromBody] SaveRetirementPlanRequest request,
            CancellationToken cancellationToken)
    {
        try
        {
            SavedRetirementPlan plan =
                await _planService.CreateAsync(
                    OwnerId,
                    request.Name,
                    request.Assumptions.ToDomain(),
                    cancellationToken
                );

            SavedRetirementPlanResponse response =
                SavedRetirementPlanResponse.FromEntity(plan);

            return CreatedAtAction(
                nameof(GetById),
                new { id = plan.Id },
                response
            );
        }
        catch (ArgumentException exception)
        {
            ModelState.AddModelError(
                exception.ParamName ?? "retirementPlan",
                exception.Message
            );

            return ValidationProblem(ModelState);
        }
    }

    /// <summary>
    /// Replaces the financial assumptions of a retirement plan
    /// owned by the authenticated user.
    /// </summary>
    [HttpPut("{id:guid}")]
    public async Task<ActionResult<SavedRetirementPlanResponse>>
        Update(
            Guid id,
            [FromBody] SaveRetirementPlanRequest request,
            CancellationToken cancellationToken)
    {
        try
        {
            SavedRetirementPlan? plan =
                await _planService.UpdateAsync(
                    id,
                    OwnerId,
                    request.Name,
                    request.Assumptions.ToDomain(),
                    cancellationToken
                );

            if (plan is null)
            {
                return NotFound();
            }

            return Ok(
                SavedRetirementPlanResponse.FromEntity(plan)
            );
        }
        catch (ArgumentException exception)
        {
            ModelState.AddModelError(
                exception.ParamName ?? "retirementPlan",
                exception.Message
            );

            return ValidationProblem(ModelState);
        }
    }

    /// <summary>
    /// Deletes a retirement plan owned by the authenticated user.
    /// </summary>
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(
        Guid id,
        CancellationToken cancellationToken)
    {
        bool deleted = await _planService.DeleteAsync(
            id,
            OwnerId,
            cancellationToken
        );

        if (!deleted)
        {
            return NotFound();
        }

        return NoContent();
    }

    /// <summary>
    /// Calculates a financial projection using a retirement plan
    /// owned by the authenticated user.
    /// </summary>
    [HttpGet("{id:guid}/projection")]
    public async Task<ActionResult<RetirementProjectionResponse>>
        CalculateProjection(
            Guid id,
            CancellationToken cancellationToken)
    {
        RetirementProjectionResponse? projection =
            await _planService.CalculateProjectionAsync(
                id,
                OwnerId,
                cancellationToken
            );

        if (projection is null)
        {
            return NotFound();
        }

        return Ok(projection);
    }
}