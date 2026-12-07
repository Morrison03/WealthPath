import { RetirementAssumptions } from './retirement-plan';

/**
 * Defines the financial assumptions and execution settings
 * submitted to the Monte Carlo simulation engine.
 */
export interface MonteCarloSimulationRequest {
  assumptions: RetirementAssumptions;
  savingsTarget: number;
  annualVolatilityPercent: number;
  simulationCount: number;
  seed: number;
  useParallel: boolean;
}

/**
 * Represents the distribution of simulated retirement
 * balances at a particular age.
 */
export interface MonteCarloPercentiles {
  age: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

/**
 * Contains statistical results and execution metrics
 * returned by the Monte Carlo simulation engine.
 */
export interface MonteCarloSimulationResponse {
  simulationCount: number;
  seed: number;
  usedParallelExecution: boolean;
  savingsTarget: number;
  expectedAnnualReturnPercent: number;
  annualVolatilityPercent: number;
  successfulSimulations: number;
  successProbabilityPercent: number;
  meanFinalBalance: number;
  finalPercentiles: MonteCarloPercentiles;
  annualPercentiles: MonteCarloPercentiles[];
  pathGenerationMilliseconds: number;
}