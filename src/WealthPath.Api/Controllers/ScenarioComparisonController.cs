using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using WealthPath.Api.Contracts;
using WealthPath.Application.Models;
using WealthPath.Application.Services;

namespace WealthPath.Api.Controllers;

/// <summary>
/// Provides authenticated REST API operations for comparing
/// private retirement strategies and statistical financial outcomes.
/// </summary>
[ApiController]
[Authorize(Policy = "FinancialApi")]
[Route("api/plans")]
public sealed class ScenarioComparisonController : ControllerBase
{
    private readonly ScenarioComparisonService _comparisonService;

    /// <summary>
    /// Initializes the controller with its financial
    /// scenario comparison dependency.
    /// </summary>
    public ScenarioComparisonController(
        ScenarioComparisonService comparisonService)
    {
        _comparisonService = comparisonService;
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
    /// Compares saved retirement strategies belonging to
    /// the authenticated user.
    /// </summary>
    [HttpPost("compare")]
    [ProducesResponseType(
        typeof(ScenarioComparisonResponse),
        StatusCodes.Status200OK)]
    [ProducesResponseType(
        StatusCodes.Status400BadRequest)]
    [ProducesResponseType(
        StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(
        StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ScenarioComparisonResponse>>
        Compare(
            [FromBody] ScenarioComparisonRequest request,
            CancellationToken cancellationToken)
    {
        try
        {
            ScenarioComparisonResponse? comparison =
                await _comparisonService.CompareAsync(
                    OwnerId,
                    request.ToOptions(),
                    cancellationToken
                );

            if (comparison is null)
            {
                return NotFound();
            }

            return Ok(comparison);
        }
        catch (ArgumentException exception)
        {
            ModelState.AddModelError(
                exception.ParamName ?? "comparison",
                exception.Message
            );

            return ValidationProblem(ModelState);
        }
    }
}
