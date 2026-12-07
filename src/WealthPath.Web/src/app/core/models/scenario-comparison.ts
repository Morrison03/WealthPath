import { RetirementAssumptions } from './retirement-plan';

import {
  RetirementProjectionResponse
} from './retirement-projection';

import {
  MonteCarloSimulationResponse
} from './monte-carlo';

/**
 * Defines the selected retirement plans and shared
 * statistical settings used for a financial comparison.
 */
export interface ScenarioComparisonRequest {
  planIds: string[];
  savingsTarget: number;
  annualVolatilityPercent: number;
  simulationCount: number;
  seed: number;
  useParallel: boolean;
}

/**
 * Contains the financial projection, statistical simulation,
 * and differences relative to the baseline strategy.
 */
export interface ScenarioComparisonResult {
  planId: string;
  planName: string;
  isBaseline: boolean;
  assumptions: RetirementAssumptions;
  projection: RetirementProjectionResponse;
  simulation: MonteCarloSimulationResponse;
  projectedBalanceDifference: number;
  inflationAdjustedBalanceDifference: number;
  projectedBalanceChangePercent: number | null;
  medianBalanceDifference: number;
  successProbabilityDifferencePercentagePoints: number;
}

/**
 * Represents the complete financial comparison returned
 * by the WealthPath scenario comparison engine.
 */
export interface ScenarioComparisonResponse {
  baselinePlanId: string;
  scenarioCount: number;
  savingsTarget: number;
  annualVolatilityPercent: number;
  simulationCountPerScenario: number;
  totalSimulations: number;
  seed: number;
  usedParallelExecution: boolean;
  scenarios: ScenarioComparisonResult[];
}