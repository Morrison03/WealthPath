# WealthPath

### Retirement Planning & Financial Analytics

WealthPath is a full-stack retirement planning application built with
C#, ASP.NET Core, Angular, and SQL Server. It enables users to create
personalized retirement strategies, project investment growth, evaluate
financial uncertainty, and compare retirement outcomes using statistical
simulation.

The project demonstrates layered software architecture, financial
modeling, REST API development, relational database persistence,
parallel programming, authentication, and interactive financial
visualization.

## Technology Stack

| Category | Technologies |
|---|---|
| Backend | C#, .NET 10, ASP.NET Core Web API |
| Frontend | Angular, TypeScript, HTML, CSS |
| Database | SQL Server, Entity Framework Core |
| Authentication | ASP.NET Core Identity, Bearer Tokens |
| Financial Modeling | Compound Growth, Inflation Adjustment, Monte Carlo Simulation |
| Performance | Parallel Processing, Deterministic Random Seeds |
| Testing | xUnit, Vitest, Angular HTTP Testing |
| Development Tools | Git, GitHub Actions, VS Code, PowerShell |

## Features

### Retirement Plan Management

- Create, retrieve, update, and delete retirement strategies.
- Configure savings, retirement ages, contributions, annual returns,
  inflation, salaries, and employer matching.
- Persist retirement strategies using SQL Server.
- Restrict access to plans based on authenticated account ownership.

### Financial Projections

- Calculate monthly compound investment growth.
- Account for employee and employer contributions.
- Calculate nominal and inflation-adjusted retirement balances.
- Display interactive annual financial projections.
- Separate contribution totals from investment growth.

### Monte Carlo Risk Analysis

- Execute up to 20,000 simulated investment paths per analysis.
- Configure investment volatility and retirement savings targets.
- Calculate savings target success probabilities.
- Generate P10, P25, P50, P75, and P90 financial percentiles.
- Compare sequential and parallel simulation execution.
- Reproduce simulation results using configurable random seeds.

### Financial Scenario Comparison

- Compare between two and five saved retirement strategies.
- Execute up to 50,000 simulated paths across a comparison.
- Designate a baseline strategy for relative financial analysis.
- Compare projected balances, median outcomes, and success probabilities.
- Visualize strategies with independent retirement ages.

### Authentication and Security

- ASP.NET Core Identity account registration and authentication.
- Password complexity requirements and account lockout.
- Authentication endpoint rate limiting.
- Short-lived bearer access tokens.
- Automatic access token renewal.
- Coordinated concurrent refresh requests.
- Centralized Angular HTTP authentication interceptor.
- Server-side retirement plan ownership validation.
- In-memory frontend authentication state.

### Interactive Financial Dashboard

- Responsive financial workspace.
- Personalized retirement overview.
- Interactive financial growth charts.
- Mouse-hover tooltips and age selection.
- Configurable financial chart visibility.
- Monte Carlo percentile uncertainty bands.
- SVG chart exporting.
- Browser-based printable financial reports.

## Application Screenshots

### Authentication

![WealthPath Authentication](docs/screenshots/01-authentication.png)

### Retirement Overview

![Retirement Overview](docs/screenshots/02-retirement-overview.png)

### Retirement Plan Management

![Retirement Plans](docs/screenshots/03-retirement-plans.png)

### Financial Projections

![Financial Projections](docs/screenshots/04-financial-projections.png)

### Monte Carlo Risk Analysis

![Monte Carlo Analysis](docs/screenshots/05-monte-carlo-analysis.png)

### Financial Scenario Comparison

![Scenario Comparison](docs/screenshots/06-scenario-comparison.png)

## Software Architecture

WealthPath uses a layered architecture that separates financial
business logic from infrastructure, data persistence, API
communication, and presentation.

```mermaid
flowchart TD
    A[Angular Financial Dashboard] --> B[ASP.NET Core Web API]
    B --> C[Application Services]
    B --> D[Infrastructure]
    C --> E[Domain Models]
    D --> C
    D --> E
    D --> F[(SQL Server)]
    B --> G[ASP.NET Core Identity]
    G --> D
```

### Project Structure

```text
WealthPath/
├── .github/
│   └── workflows/
│       └── ci.yml
├── docs/
│   └── screenshots/
├── src/
│   ├── WealthPath.Api/
│   ├── WealthPath.Application/
│   ├── WealthPath.Domain/
│   ├── WealthPath.Infrastructure/
│   └── WealthPath.Web/
├── tests/
│   └── WealthPath.UnitTests/
├── .gitignore
└── README.md
```

### Domain

Contains core financial models and retirement plan entities.

### Application

Contains financial calculation services, Monte Carlo simulation
logic, scenario comparison services, application interfaces,
and financial response models.

### Infrastructure

Contains Entity Framework Core persistence, SQL Server database
configuration, repositories, migrations, and Identity integration.

### API

Exposes financial application services through authenticated REST
endpoints and manages dependency injection, request validation,
authorization, and application configuration.

### Web

Provides an Angular and TypeScript frontend containing financial
dashboards, interactive charts, retirement plan management,
authentication, and automated session renewal.

## Financial Model

Retirement projections use an effective monthly investment return
derived from the expected annual return.

```text
monthlyRate = (1 + annualReturn)^(1/12) - 1

balance = balance * (1 + monthlyRate)
          + employeeContribution
          + employerContribution
```

Inflation-adjusted balances are calculated by discounting nominal
investment balances using the configured annual inflation rate.

```text
realBalance = nominalBalance / (1 + inflationRate)^years
```

Monte Carlo analysis uses randomized annual investment returns
derived from the configured expected return and volatility.

The same random seed can be used to reproduce financial outcomes
and compare sequential and parallel execution.

## Example Financial Results

The following example compares three hypothetical retirement
strategies using a $1,000,000 savings target, 7% expected annual
return, 15% market volatility, and 10,000 simulations per strategy.

| Metric | Baseline | Accelerated | Early Retirement |
|---|---:|---:|---:|
| Current Age | 25 | 25 | 25 |
| Retirement Age | 65 | 65 | 60 |
| Initial Savings | $10,000 | $10,000 | $10,000 |
| Monthly Employee Contribution | $500 | $750 | $750 |
| Projected Balance | $1,879,823.98 | $2,497,709.49 | $1,732,608.76 |
| Inflation-Adjusted Balance | $700,104.02 | $930,223.50 | $730,071.20 |
| Savings Target Probability | 72.44% | 85.51% | 72.27% |

Additional assumptions include a $200 monthly employer
contribution, 2.5% annual inflation, and random seed 42.

These are hypothetical model outputs and are not predictions
or guarantees of actual investment performance.

## Parallel Simulation Performance

A local benchmark compared sequential and parallel generation
of 10,000 Monte Carlo simulation paths across five trials.

| Execution Mode | Average Path Generation Time |
|---|---:|
| Sequential | 32.188 ms |
| Parallel | 9.937 ms |

The benchmark demonstrated approximately:

- 3.24x path-generation speedup.
- 69.13% reduction in average path-generation time.
- Matching financial outcomes for sequential and parallel
  execution when using identical simulation seeds.

These results are hardware-dependent and measure simulation
path generation rather than total API response time.

## API Endpoints

### Authentication

| Method | Endpoint |
|---|---|
| POST | /api/auth/register |
| POST | /api/auth/login?useCookies=false |
| POST | /api/auth/refresh |

### Retirement Plan Management

| Method | Endpoint |
|---|---|
| GET | /api/plans |
| GET | /api/plans/{id} |
| POST | /api/plans |
| PUT | /api/plans/{id} |
| DELETE | /api/plans/{id} |

### Financial Analytics

| Method | Endpoint |
|---|---|
| POST | /api/retirement/projection |
| GET | /api/plans/{id}/projection |
| POST | /api/retirement/monte-carlo |
| POST | /api/plans/compare |

### Application Health

| Method | Endpoint |
|---|---|
| GET | /health |

Financial endpoints require bearer authentication.

## Local Development Setup

### Prerequisites

- Windows
- .NET 10 SDK
- Node.js 24
- npm
- SQL Server Express LocalDB
- Git

The documented local database setup uses SQL Server LocalDB,
which is Windows-specific.

### Clone the Repository

```powershell
git clone https://github.com/Morrison03/WealthPath.git
cd WealthPath
```

### Restore Backend Dependencies

```powershell
dotnet restore
dotnet tool restore
```

### Configure the Development Database

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Development"

$env:ConnectionStrings__WealthPathDatabase = 'Server=(localdb)\MSSQLLocalDB;Database=WealthPathDb;Trusted_Connection=True;TrustServerCertificate=True;'
```

Start the LocalDB instance:

```powershell
sqllocaldb start MSSQLLocalDB
```

Apply the Entity Framework Core migrations:

```powershell
dotnet ef database update --project src/WealthPath.Infrastructure --startup-project src/WealthPath.Api
```

### Start the Backend

Trust the ASP.NET Core development certificate:

```powershell
dotnet dev-certs https --trust
```

Run the API:

```powershell
dotnet run --project src/WealthPath.Api --configuration Release --no-launch-profile --urls https://localhost:7080
```

Backend URL:

https://localhost:7080

Development OpenAPI document:

https://localhost:7080/openapi/v1.json

### Start the Frontend

Open a separate terminal from the repository root:

```powershell
cd src/WealthPath.Web

npm ci

npx ng serve --host localhost --port 4200 --proxy-config proxy.conf.json
```

On Windows PowerShell, use `npm.cmd` and `npx.cmd` if script
execution policies prevent the standard commands from running.

Frontend URL:

http://localhost:4200

Register a new local account and create hypothetical retirement
strategies to begin exploring the application.

## Automated Testing

### Backend Tests

From the repository root:

```powershell
dotnet test --configuration Release
```

### Frontend Tests

```powershell
cd src/WealthPath.Web

npm test -- --watch=false
```

Automated tests cover financial projection calculations,
Monte Carlo simulation behavior, scenario comparison,
authentication, session renewal, retirement plan management,
financial chart rendering, and frontend API interactions.

## Continuous Integration

The GitHub Actions workflow automatically builds and tests
the .NET backend and Angular frontend on pushes and pull requests.

The workflow performs dependency installation, application
compilation, and automated test execution without requiring
production credentials or a deployed application.

## Security and Model Limitations

WealthPath is an educational portfolio project rather than a
production financial services platform.

The financial models do not account for every factor affecting
retirement outcomes, including taxes, investment fees, changing
income, contribution limits, and post-retirement withdrawals.

Monte Carlo results depend on the configured statistical
assumptions and do not guarantee future investment performance.

Authentication tokens are stored in application memory rather
than persistent browser storage. Signing out clears the local
session but does not revoke previously issued tokens on the server.

The application does not currently implement production email
verification, multifactor authentication, server-side token
revocation, or production infrastructure monitoring.

## Author

Colin Morrison

GitHub: [Morrison03](https://github.com/Morrison03)

## Disclaimer

WealthPath is provided for educational and software development
demonstration purposes. It does not provide financial advice.