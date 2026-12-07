/**
 * Represents the financial position of a retirement plan
 * at a specific age.
 */
export interface AnnualProjection {
  age: number;
  balance: number;
  inflationAdjustedBalance: number;
  totalEmployeeContributions: number;
  totalEmployerContributions: number;
  totalInvestmentGrowth: number;
}

/**
 * Contains the deterministic financial results calculated
 * by the WealthPath retirement projection engine.
 */
export interface RetirementProjectionResponse {
  currentAge: number;
  retirementAge: number;
  yearsUntilRetirement: number;
  initialSavings: number;
  monthlyContribution: number;
  monthlyEmployerContribution: number;
  totalEmployeeContributions: number;
  totalEmployerContributions: number;
  totalInvestmentGrowth: number;
  projectedBalance: number;
  inflationAdjustedBalance: number;
  annualProjections: AnnualProjection[];
}