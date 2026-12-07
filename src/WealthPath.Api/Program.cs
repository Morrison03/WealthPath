using System.Security.Claims;
using Microsoft.AspNetCore.Authentication.BearerToken;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using WealthPath.Application.Interfaces;
using WealthPath.Application.Services;
using WealthPath.Infrastructure.Identity;
using WealthPath.Infrastructure.Persistence;
using WealthPath.Infrastructure.Repositories;

// Configures application services, authentication, authorization,
// and the HTTP request pipeline for the WealthPath API.

var builder = WebApplication.CreateBuilder(args);

// Register controller-based REST API endpoints.
builder.Services.AddControllers();

// Register OpenAPI document generation.
builder.Services.AddOpenApi();

// Register application health monitoring.
builder.Services.AddHealthChecks();

// Register deterministic financial projection services.
builder.Services.AddScoped<
    IRetirementProjectionService,
    RetirementProjectionService
>();

// Register statistical retirement simulation services.
builder.Services.AddScoped<
    IMonteCarloSimulationService,
    MonteCarloSimulationService
>();

// Register retirement plan persistence services.
builder.Services.AddScoped<
    IRetirementPlanRepository,
    RetirementPlanRepository
>();

// Register retirement plan management services.
builder.Services.AddScoped<SavedRetirementPlanService>();

// Register financial scenario comparison services.
builder.Services.AddScoped<ScenarioComparisonService>();

// Retrieve the configured SQL Server connection string.
string connectionString =
    builder.Configuration.GetConnectionString("WealthPathDatabase")
    ?? throw new InvalidOperationException(
        "The WealthPath database connection string is missing."
    );

// Register the Entity Framework Core database context.
builder.Services.AddDbContext<WealthPathDbContext>(options =>
    options.UseSqlServer(connectionString)
);

// Configure Identity account management and authentication.
builder.Services
    .AddIdentityApiEndpoints<ApplicationUser>(options =>
    {
        options.User.RequireUniqueEmail = true;

        options.Password.RequiredLength = 12;
        options.Password.RequireDigit = true;
        options.Password.RequireLowercase = true;
        options.Password.RequireUppercase = true;
        options.Password.RequireNonAlphanumeric = true;

        options.Lockout.AllowedForNewUsers = true;
        options.Lockout.MaxFailedAccessAttempts = 5;
        options.Lockout.DefaultLockoutTimeSpan =
            TimeSpan.FromMinutes(15);

        // Email verification remains disabled until an email
        // delivery service is configured.
        options.SignIn.RequireConfirmedAccount = false;
    })
    .AddEntityFrameworkStores<WealthPathDbContext>();

// Configure access and refresh token expiration.
builder.Services.Configure<BearerTokenOptions>(
    IdentityConstants.BearerScheme,
    options =>
    {
        options.BearerTokenExpiration =
            TimeSpan.FromMinutes(15);

        options.RefreshTokenExpiration =
            TimeSpan.FromDays(7);
    }
);

// Require a validated bearer token and user identifier
// for all financial API endpoints.
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("FinancialApi", policy =>
    {
        policy.AddAuthenticationSchemes(
            IdentityConstants.BearerScheme
        );

        policy.RequireAuthenticatedUser();

        policy.RequireClaim(
            ClaimTypes.NameIdentifier
        );
    });
});

// Restrict the number of authentication endpoint requests.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode =
        StatusCodes.Status429TooManyRequests;

    options.AddFixedWindowLimiter(
        "identity",
        limiterOptions =>
        {
            limiterOptions.PermitLimit = 20;

            limiterOptions.Window =
                TimeSpan.FromMinutes(1);

            limiterOptions.QueueLimit = 0;
        }
    );
});

var app = builder.Build();

// Expose API documentation in development environments.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

// Redirect HTTP requests to HTTPS when available.
app.UseHttpsRedirection();

// Establish endpoint routing before security middleware.
app.UseRouting();

// Validate incoming authentication credentials.
app.UseAuthentication();

// Enforce endpoint-specific authorization policies.
app.UseAuthorization();

// Apply endpoint request rate limits.
app.UseRateLimiter();

// Expose Identity account management endpoints.
app.MapGroup("/api/auth")
    .RequireRateLimiting("identity")
    .MapIdentityApi<ApplicationUser>();

// Require authentication for financial controllers.
app.MapControllers()
    .RequireAuthorization("FinancialApi");

// Expose an endpoint for application availability monitoring.
app.MapHealthChecks("/health");

app.Run();