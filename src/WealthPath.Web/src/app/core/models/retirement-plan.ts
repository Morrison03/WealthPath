/**
 * Financial assumptions used by the retirement projection
 * and Monte Carlo simulation engines.
 */
export interface RetirementAssumptions {
  currentAge: number;
  retirementAge: number;
  currentSavings: number;
  monthlyContribution: number;
  annualReturnPercent: number;
  inflationRatePercent: number;
  annualSalary: number;
  employerMatchPercent: number;
  employerMatchLimitPercent: number;
}

/**
 * A retirement plan retrieved from persistent storage.
 */
export interface SavedRetirementPlan {
  id: string;
  name: string;
  assumptions: RetirementAssumptions;
  createdAt: string;
  updatedAt: string;
}

/**
 * Request used to create or update a retirement plan.
 */
export interface SaveRetirementPlanRequest {
  name: string;
  assumptions: RetirementAssumptions;
}