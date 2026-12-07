using WealthPath.Application.Interfaces;
using WealthPath.Application.Models;
using WealthPath.Domain.Models;

namespace WealthPath.Application.Services;

/// <summary>
/// Calculates retirement savings projections using monthly compounding,
/// employee contributions, employer matching, and inflation adjustments.
/// </summary>
public sealed class RetirementProjectionService
    : IRetirementProjectionService
{
    /// <summary>
    /// Generates a complete retirement projection from the supplied
    /// financial assumptions.
    /// </summary>
    public RetirementProjectionResponse Calculate(RetirementPlan plan)
    {
        ArgumentNullException.ThrowIfNull(plan);

        ValidatePlan(plan);

        int yearsUntilRetirement =
            plan.RetirementAge - plan.CurrentAge;

        decimal monthlyReturn =
            CalculateMonthlyReturn(plan.AnnualReturnPercent);

        decimal monthlyEmployerContribution =
            CalculateEmployerContribution(plan);

        decimal balance = plan.CurrentSavings;
        decimal totalEmployeeContributions = 0m;
        decimal totalEmployerContributions = 0m;
        decimal inflationFactor = 1m;

        decimal annualInflationRate =
            plan.InflationRatePercent / 100m;

        var annualProjections = new List<AnnualProjection>();

        annualProjections.Add(
            new AnnualProjection(
                plan.CurrentAge,
                RoundCurrency(balance),
                RoundCurrency(balance),
                0m,
                0m,
                0m
            )
        );

        for (int year = 1; year <= yearsUntilRetirement; year++)
        {
            for (int month = 1; month <= 12; month++)
            {
                balance *= 1m + monthlyReturn;

                balance += plan.MonthlyContribution;
                balance += monthlyEmployerContribution;

                totalEmployeeContributions +=
                    plan.MonthlyContribution;

                totalEmployerContributions +=
                    monthlyEmployerContribution;
            }

            inflationFactor *= 1m + annualInflationRate;

            decimal inflationAdjustedBalance =
                balance / inflationFactor;

            decimal totalInvestmentGrowth =
                balance
                - plan.CurrentSavings
                - totalEmployeeContributions
                - totalEmployerContributions;

            annualProjections.Add(
                new AnnualProjection(
                    plan.CurrentAge + year,
                    RoundCurrency(balance),
                    RoundCurrency(inflationAdjustedBalance),
                    RoundCurrency(totalEmployeeContributions),
                    RoundCurrency(totalEmployerContributions),
                    RoundCurrency(totalInvestmentGrowth)
                )
            );
        }

        AnnualProjection finalProjection = annualProjections[^1];

        return new RetirementProjectionResponse(
            plan.CurrentAge,
            plan.RetirementAge,
            yearsUntilRetirement,
            RoundCurrency(plan.CurrentSavings),
            RoundCurrency(plan.MonthlyContribution),
            RoundCurrency(monthlyEmployerContribution),
            finalProjection.TotalEmployeeContributions,
            finalProjection.TotalEmployerContributions,
            finalProjection.TotalInvestmentGrowth,
            finalProjection.Balance,
            finalProjection.InflationAdjustedBalance,
            annualProjections.AsReadOnly()
        );
    }

    /// <summary>
    /// Converts an effective annual investment return percentage
    /// into an equivalent monthly growth rate.
    /// </summary>
    private static decimal CalculateMonthlyReturn(
        decimal annualReturnPercent)
    {
        double annualReturn =
            (double)(annualReturnPercent / 100m);

        return (decimal)(
            Math.Pow(1.0 + annualReturn, 1.0 / 12.0) - 1.0
        );
    }

    /// <summary>
    /// Calculates monthly employer matching contributions based
    /// on salary, employee contributions, and matching limits.
    /// </summary>
    private static decimal CalculateEmployerContribution(
        RetirementPlan plan)
    {
        decimal monthlySalary = plan.AnnualSalary / 12m;

        decimal maximumEligibleContribution =
            monthlySalary
            * (plan.EmployerMatchLimitPercent / 100m);

        decimal eligibleEmployeeContribution = Math.Min(
            plan.MonthlyContribution,
            maximumEligibleContribution
        );

        decimal employerContribution =
            eligibleEmployeeContribution
            * (plan.EmployerMatchPercent / 100m);

        return RoundCurrency(employerContribution);
    }

    /// <summary>
    /// Validates retirement assumptions and prevents unsupported
    /// or invalid financial calculations.
    /// </summary>
    private static void ValidatePlan(RetirementPlan plan)
    {
        ValidateRange(
            plan.CurrentAge,
            18,
            99,
            nameof(plan.CurrentAge)
        );

        ValidateRange(
            plan.RetirementAge,
            19,
            100,
            nameof(plan.RetirementAge)
        );

        if (plan.RetirementAge <= plan.CurrentAge)
        {
            throw new ArgumentOutOfRangeException(
                nameof(plan.RetirementAge),
                "Retirement age must be greater than current age."
            );
        }

        ValidateRange(
            plan.CurrentSavings,
            0m,
            1_000_000_000m,
            nameof(plan.CurrentSavings)
        );

        ValidateRange(
            plan.MonthlyContribution,
            0m,
            1_000_000m,
            nameof(plan.MonthlyContribution)
        );

        ValidateRange(
            plan.AnnualReturnPercent,
            -99m,
            30m,
            nameof(plan.AnnualReturnPercent)
        );

        ValidateRange(
            plan.InflationRatePercent,
            0m,
            30m,
            nameof(plan.InflationRatePercent)
        );

        ValidateRange(
            plan.AnnualSalary,
            0m,
            100_000_000m,
            nameof(plan.AnnualSalary)
        );

        ValidateRange(
            plan.EmployerMatchPercent,
            0m,
            200m,
            nameof(plan.EmployerMatchPercent)
        );

        ValidateRange(
            plan.EmployerMatchLimitPercent,
            0m,
            100m,
            nameof(plan.EmployerMatchLimitPercent)
        );
    }

    /// <summary>
    /// Ensures a numerical input falls within its supported range.
    /// </summary>
    private static void ValidateRange(
        decimal value,
        decimal minimum,
        decimal maximum,
        string parameterName)
    {
        if (value < minimum || value > maximum)
        {
            throw new ArgumentOutOfRangeException(
                parameterName,
                value,
                $"Value must be between {minimum} and {maximum}."
            );
        }
    }

    /// <summary>
    /// Rounds monetary values to two decimal places for reporting.
    /// </summary>
    private static decimal RoundCurrency(decimal amount)
    {
        return decimal.Round(
            amount,
            2,
            MidpointRounding.AwayFromZero
        );
    }
}