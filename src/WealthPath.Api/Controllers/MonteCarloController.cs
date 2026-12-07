using Microsoft.AspNetCore.Mvc;
using WealthPath.Api.Contracts;
using WealthPath.Application.Interfaces;
using WealthPath.Application.Models;

namespace WealthPath.Api.Controllers;

/// <summary>
/// Provides REST API endpoints for statistical retirement
/// projections and Monte Carlo investment simulations.
/// </summary>
[ApiController]
[Route("api/retirement")]
public sealed class MonteCarloController : ControllerBase
{
    private readonly IMonteCarloSimulationService _simulationService;

    /// <summary>
    /// Initializes the controller with the retirement
    /// simulation service.
    /// </summary>
    public MonteCarloController(
        IMonteCarloSimulationService simulationService)
    {
        _simulationService = simulationService;
    }

    /// <summary>
    /// Executes hypothetical investment scenarios and returns
    /// retirement probabilities, percentile distributions,
    /// and simulation performance metrics.
    /// </summary>
    [HttpPost("monte-carlo")]
    [ProducesResponseType(
        typeof(MonteCarloSimulationResponse),
        StatusCodes.Status200OK)]
    [ProducesResponseType(
        StatusCodes.Status400BadRequest)]
    public ActionResult<MonteCarloSimulationResponse> Simulate(
        [FromBody] MonteCarloSimulationRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            MonteCarloSimulationResponse result =
                _simulationService.Simulate(
                    request.ToOptions(),
                    cancellationToken
                );

            return Ok(result);
        }
        catch (ArgumentException exception)
        {
            ModelState.AddModelError(
                exception.ParamName ?? "simulation",
                exception.Message
            );

            return ValidationProblem(ModelState);
        }
    }
}