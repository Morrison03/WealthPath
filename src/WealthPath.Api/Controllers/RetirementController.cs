using Microsoft.AspNetCore.Mvc;
using WealthPath.Api.Contracts;
using WealthPath.Application.Interfaces;
using WealthPath.Application.Models;

namespace WealthPath.Api.Controllers;

/// <summary>
/// Provides REST API endpoints for retirement savings projections
/// and financial planning calculations.
/// </summary>
[ApiController]
[Route("api/retirement")]
public sealed class RetirementController : ControllerBase
{
    private readonly IRetirementProjectionService _projectionService;

    /// <summary>
    /// Initializes the controller with the retirement
    /// projection service.
    /// </summary>
    public RetirementController(
        IRetirementProjectionService projectionService)
    {
        _projectionService = projectionService;
    }

    /// <summary>
    /// Calculates a retirement savings projection using
    /// the supplied financial assumptions.
    /// </summary>
    [HttpPost("projection")]
    [ProducesResponseType(
        typeof(RetirementProjectionResponse),
        StatusCodes.Status200OK)]
    [ProducesResponseType(
        StatusCodes.Status400BadRequest)]
    public ActionResult<RetirementProjectionResponse> CalculateProjection(
        [FromBody] RetirementProjectionRequest request)
    {
        try
        {
            RetirementProjectionResponse projection =
                _projectionService.Calculate(request.ToDomain());

            return Ok(projection);
        }
        catch (ArgumentOutOfRangeException exception)
        {
            ModelState.AddModelError(
                exception.ParamName ?? "retirementPlan",
                exception.Message
            );

            return ValidationProblem(ModelState);
        }
    }
}