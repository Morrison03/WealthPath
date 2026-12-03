// Configures the application services and HTTP request pipeline
// for the WealthPath financial planning API.

var builder = WebApplication.CreateBuilder(args);

// Register controller-based REST API endpoints.
builder.Services.AddControllers();

// Register OpenAPI document generation.
builder.Services.AddOpenApi();

// Register application health monitoring.
builder.Services.AddHealthChecks();

var app = builder.Build();

// Expose API documentation in development environments.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

// Configure controller routes.
app.MapControllers();

// Expose an endpoint for application availability monitoring.
app.MapHealthChecks("/health");

app.Run();