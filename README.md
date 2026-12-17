
# WealthPath

### Retirement Planning & Financial Analytics

WealthPath is a full-stack retirement planning application built with C#, ASP.NET Core, Angular, and SQL Server. It enables users to create personalized retirement strategies, project investment growth, evaluate financial uncertainty, and compare retirement outcomes using statistical simulation.

The project demonstrates layered software architecture, financial modeling, REST API development, relational database persistence, parallel programming, authentication, automated testing, and interactive financial visualization.

![WealthPath Financial Analytics](docs/screenshots/WealthPath%20Comparison%20Prt3.png)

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
- Configure savings, retirement ages, contributions, annual returns, inflation, salaries, and employer matching.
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

### Retirement Overview

The personalized financial dashboard displays projected retirement balances, inflation-adjusted savings, investment growth, and interactive financial charts.

![Retirement Overview](docs/screenshots/WealthPath%20Overview%20Prt1.png)

![Financial Growth Dashboard](docs/screenshots/WealthPath%20Overview%20Prt2.png)

<details>
<summary><h3>Additional overview screenshot</h3></summary>

![Financial Planning Tools](docs/screenshots/WealthPath%20Overview%20Prt3.png)

</details>

### Retirement Plan Management

Users can create, view, modify, and delete personalized retirement strategies persisted in SQL Server.

![Retirement Plan Management](docs/screenshots/WealthPath%20Retirement%20Plans.png)

### Financial Projections

Interactive visualizations calculate nominal retirement balances, inflation-adjusted purchasing power, employee contributions, employer matching, and investment growth.

![Retirement Projection Results](docs/screenshots/WealthPath%20Projections%20Prt1.png)

![Interactive Retirement Growth Chart](docs/screenshots/WealthPath%20Projections%20Prt2.png)

<details>
<summary><h3>Additional financial projection screenshots</h3></summary>

![Retirement Balance Composition](docs/screenshots/WealthPath%20Projections%20Prt3.png)

![Annual Financial Projections](docs/screenshots/WealthPath%20Projections%20Prt4.png)

</details>

### Monte Carlo Risk Analysis

The parallelized C# simulation engine evaluates thousands of hypothetical investment paths, calculates savings target probabilities, and visualizes statistical uncertainty through percentile distributions.

![Monte Carlo Simulation Results](docs/screenshots/WealthPath%20Risk%20Analysis%20Prt2.png)

![Monte Carlo Percentile Visualization](docs/screenshots/WealthPath%20Risk%20Analysis%20Prt3.png)

<details>
<summary><h3>Simulation configuration, percentile distributions, and execution metrics</h3></summary>

![Simulation Configuration](docs/screenshots/WealthPath%20Risk%20Analysis%20Prt1.png)

![Savings Target and Percentile Distribution](docs/screenshots/WealthPath%20Risk%20Analysis%20Prt4.png)

![Simulation Execution Metrics](docs/screenshots/WealthPath%20Risk%20Analysis%20Prt5.png)

</details>

### Financial Scenario Comparison

Users can compare multiple retirement strategies through deterministic projections, Monte Carlo analysis, savings target probabilities, and baseline-relative financial differences.

![Projected Retirement Balances](docs/screenshots/WealthPath%20Comparison%20Prt2.png)

![Side-by-Side Financial Comparison](docs/screenshots/WealthPath%20Comparison%20Prt5.png)

<details>
<summary><h3>Additional strategy comparison screenshots</h3></summary>

![Retirement Strategy Selection](docs/screenshots/WealthPath%20Comparison%20Prt1.png)

![Comparative Retirement Growth](docs/screenshots/WealthPath%20Comparison%20Prt3.png)

![Savings Target Probabilities](docs/screenshots/WealthPath%20Comparison%20Prt4.png)

![Baseline Differences and Execution Metrics](docs/screenshots/WealthPath%20Comparison%20Prt6.png)

</details>

### Authentication

ASP.NET Core Identity provides account registration, authentication, and access to private retirement planning workspaces.

<details>
<summary><h3>View authentication interface</h3></summary>

![WealthPath Authentication](docs/screenshots/WealthPath%20Login.png)

</details>

## Software Architecture

WealthPath uses a layered architecture that separates financial business logic from infrastructure, data persistence, API communication, and presentation.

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

Contains financial calculation services, Monte Carlo simulation logic, scenario comparison services, application interfaces, and financial response models.

### Infrastructure

Contains Entity Framework Core persistence, SQL Server database configuration, repositories, migrations, and Identity integration.

### API

Exposes financial application services through authenticated REST endpoints and manages dependency injection, request validation, authorization, and application configuration.

### Web

Provides an Angular and TypeScript frontend containing financial dashboards, interactive charts, retirement plan management, authentication, and automated session renewal.

## Financial Model

### Compound Investment Growth

Retirement projections use an effective monthly investment return derived from the expected annual return.

```text
monthlyRate = (1 + annualReturn)^(1/12) - 1

balance = balance * (1 + monthlyRate)
          + employeeContribution
          + employerContribution
```

Employee and employer contributions are added to the investment balance throughout the retirement accumulation period.

Employer matching is calculated using the configured salary, employer matching percentage, and contribution matching limit.

### Inflation Adjustment

Inflation-adjusted balances are calculated by discounting nominal investment balances using the configured annual inflation rate.

```text
realBalance = nominalBalance / (1 + inflationRate)^years
```

This allows users to distinguish projected nominal retirement savings from their estimated purchasing power in today's dollars.

### Monte Carlo Simulation

Monte Carlo analysis uses randomized annual investment returns derived from the configured expected return and volatility.

Thousands of hypothetical investment paths are generated to estimate the distribution of possible retirement outcomes.

| Percentile | Interpretation |
|---|---|
| P10 | Lower 10th percentile outcome |
| P25 | Lower quartile outcome |
| P50 | Median outcome |
| P75 | Upper quartile outcome |
| P90 | Upper 90th percentile outcome |

The same random seed can be used to reproduce simulation results and compare sequential and parallel execution.

Savings target probability represents the percentage of simulated investment paths that reach the specified nominal retirement savings target.

```text
successProbability = successfulPaths / totalPaths * 100
```

## Example Financial Results

The following example compares three hypothetical retirement strategies using a $1,000,000 savings target, 7% expected annual return, 15% market volatility, and 10,000 simulations per strategy.

| Metric | Baseline | Accelerated | Early Retirement |
|---|---:|---:|---:|
| Current Age | 25 | 25 | 25 |
| Retirement Age | 65 | 65 | 60 |
| Initial Savings | $10,000 | $10,000 | $10,000 |
| Monthly Employee Contribution | $500 | $750 | $850 |
| Monthly Employer Contribution | $200 | $200 | $200 |
| Projected Balance | $1,879,823.98 | $2,497,709.49 | $1,903,750.13 |
| Inflation-Adjusted Balance | $700,104.02 | $930,223.50 | $802,185.22 |
| Total Investment Growth | $1,533,823.98 | $2,031,709.49 | $1,452,750.13 |
| Median Simulated Balance | $1,468,675.36 | $1,954,935.25 | $1,556,752.67 |
| Savings Target Probability | 72.44% | 85.51% | 77.27% |

### Comparison Assumptions

- Annual inflation: 2.5%
- Annual market volatility: 15%
- Expected annual investment return: 7%
- Shared retirement savings target: $1,000,000
- Simulations per strategy: 10,000
- Total simulated investment paths: 30,000
- Random seed: 42
- Execution mode: Parallel

### Baseline-Relative Results

| Metric | Accelerated | Early Retirement |
|---|---:|---:|
| Projected Balance Difference | +$617,885.51 | +$23,926.15 |
| Projected Balance Change | +32.87% | +1.27% |
| Inflation-Adjusted Difference | +$230,119.48 | +$102,081.20 |
| Median Simulated Balance Difference | +$486,259.89 | +$88,077.31 |
| Savings Probability Difference | +13.07 pp | +4.83 pp |

Each strategy is evaluated at its own designated retirement age.

These are hypothetical model outputs and are not predictions or guarantees of actual investment performance.

## Parallel Simulation Performance

WealthPath supports sequential and parallel simulation execution to evaluate the computational performance of the Monte Carlo engine.

A local benchmark compared sequential and parallel generation of 10,000 Monte Carlo simulation paths across five trials.

| Execution Mode | Average Path Generation Time |
|---|---:|
| Sequential | 32.188 ms |
| Parallel | 9.937 ms |

The benchmark demonstrated approximately:

- 3.24x path-generation speedup.
- 69.13% reduction in average path-generation time.
- Matching financial outcomes for sequential and parallel execution when using identical simulation seeds.

### Standalone Simulation Example

A separate parallel simulation of the Baseline Retirement Plan generated the following results:

| Metric | Result |
|---|---:|
| Simulation Paths | 20,000 |
| Successful Simulations | 14,518 |
| Unsuccessful Simulations | 5,482 |
| Savings Target Probability | 72.59% |
| Median Retirement Balance | $1,470,164.94 |
| Mean Retirement Balance | $1,883,405.92 |
| P10 Retirement Balance | $659,530.68 |
| P90 Retirement Balance | $3,551,225.86 |
| Path Generation Runtime | 69.069 ms |
| Random Seed | 42 |

Performance results are hardware-dependent and measure simulation path generation rather than total API response time.

Measurements exclude percentile sorting, response serialization, network transfer, and browser rendering.

## API Endpoints

### Authentication

| Method | Endpoint |
|---|---|
| POST | `/api/auth/register` |
| POST | `/api/auth/login?useCookies=false` |
| POST | `/api/auth/refresh` |

### Retirement Plan Management

| Method | Endpoint |
|---|---|
| GET | `/api/plans` |
| GET | `/api/plans/{id}` |
| POST | `/api/plans` |
| PUT | `/api/plans/{id}` |
| DELETE | `/api/plans/{id}` |

### Financial Analytics

| Method | Endpoint |
|---|---|
| POST | `/api/retirement/projection` |
| GET | `/api/plans/{id}/projection` |
| POST | `/api/retirement/monte-carlo` |
| POST | `/api/plans/compare` |

### Application Health

| Method | Endpoint |
|---|---|
| GET | `/health` |

Financial endpoints require bearer authentication.

## Local Development Setup

### Prerequisites

- Windows
- .NET 10 SDK
- Node.js 24
- npm
- SQL Server Express LocalDB
- Git

The documented local database setup uses SQL Server LocalDB, which is Windows-specific.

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

```text
https://localhost:7080
```

Development OpenAPI document:

```text
https://localhost:7080/openapi/v1.json
```

Leave the backend terminal running while starting the frontend.

### Start the Frontend

Open a separate terminal from the repository root:

```powershell
cd src/WealthPath.Web
npm ci
npx ng serve --host localhost --port 4200 --proxy-config proxy.conf.json
```

On Windows PowerShell, use `npm.cmd` and `npx.cmd` if script execution policies prevent the standard commands from running.

```powershell
npm.cmd ci
npx.cmd ng serve --host localhost --port 4200 --proxy-config proxy.conf.json
```

Frontend URL:

```text
http://localhost:4200
```

Register a new local account and create hypothetical retirement strategies to begin exploring the application.

## Automated Testing

WealthPath uses automated backend and frontend testing to validate financial calculations and application behavior.

### Backend Tests

The backend uses xUnit to validate application services and financial business logic.

From the repository root:

```powershell
dotnet test --configuration Release
```

### Frontend Tests

The Angular frontend uses Vitest and Angular HTTP testing to validate frontend components, service interactions, and authentication behavior.

```powershell
cd src/WealthPath.Web
npm test -- --watch=false
```

### Test Coverage Areas

Automated tests cover:

- Financial projection calculations.
- Compound investment growth.
- Employer contribution matching.
- Inflation-adjusted balances.
- Monte Carlo simulation behavior.
- Deterministic simulation reproducibility.
- Financial scenario comparison.
- Authentication and session renewal.
- Retirement plan management.
- Financial chart rendering.
- Frontend API interactions.

## Continuous Integration

The GitHub Actions workflow automatically builds and tests the .NET backend and Angular frontend on pushes and pull requests.

The workflow performs dependency installation, application compilation, and automated test execution without requiring production credentials or a deployed application.

Continuous integration helps identify build failures, test failures, and regressions before changes are integrated.

## AI-Assisted Development and Code Validation

AI coding tools supported development, debugging, documentation, and exploration of implementation approaches throughout WealthPath's development.

Generated implementation suggestions were evaluated against application requirements and architectural responsibilities. Development decisions were supported by local compilation, API testing, database verification, and automated testing.

The development process emphasized:

- Breaking complex features into smaller implementation tasks.
- Providing relevant architectural and functional context.
- Reviewing implementation suggestions before adoption.
- Understanding financial calculations and application behavior.
- Debugging integration and dependency issues.
- Validating functionality through automated tests and local execution.
- Maintaining developer accountability for implementation decisions.

AI-assisted development was used as an engineering resource rather than a replacement for software correctness, technical understanding, or independent verification.

## Security and Model Limitations

WealthPath is an educational portfolio project rather than a production financial services platform.

The financial models do not account for every factor affecting retirement outcomes, including taxes, investment fees, changing income, contribution limits, and post-retirement withdrawals.

Monte Carlo results depend on the configured statistical assumptions and do not guarantee future investment performance.

Authentication tokens are stored in application memory rather than persistent browser storage. Signing out clears the local session but does not revoke previously issued tokens on the server.

The application does not currently implement production email verification, multifactor authentication, server-side token revocation, or production infrastructure monitoring.

## Author

**Colin Morrison**

GitHub: [Morrison03](https://github.com/Morrison03)

## Disclaimer

WealthPath is provided for educational and software development demonstration purposes. It does not provide financial advice.
