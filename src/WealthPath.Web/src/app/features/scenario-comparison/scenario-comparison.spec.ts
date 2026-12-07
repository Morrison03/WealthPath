import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { ScenarioComparison } from './scenario-comparison';

import {
  ScenarioComparisonService
} from '../../core/services/scenario-comparison.service';

import {
  SavedRetirementPlan
} from '../../core/models/retirement-plan';

import {
  ScenarioComparisonResponse,
  ScenarioComparisonResult
} from '../../core/models/scenario-comparison';

describe('ScenarioComparison', () => {
  let component: ScenarioComparison;

  /**
   * Creates a test retirement strategy with constant
   * balances for predictable chart alignment tests.
   */
  function createPlan(
    id: string,
    currentAge: number,
    retirementAge: number,
    savings: number
  ): SavedRetirementPlan {
    return {
      id,
      name: `Retirement Plan ${id}`,
      assumptions: {
        currentAge,
        retirementAge,
        currentSavings: savings,
        monthlyContribution: 0,
        annualReturnPercent: 0,
        inflationRatePercent: 0,
        annualSalary: 0,
        employerMatchPercent: 0,
        employerMatchLimitPercent: 0
      },
      createdAt: '2026-12-04T00:00:00Z',
      updatedAt: '2026-12-04T00:00:00Z'
    };
  }

  const first = createPlan('1', 25, 27, 10000);

  const second = createPlan('2', 26, 28, 20000);

  const third = createPlan('3', 40, 42, 30000);

  const availablePlans = [
    first,
    second,
    third,
    createPlan('4', 25, 65, 40000),
    createPlan('5', 25, 65, 50000),
    createPlan('6', 25, 65, 60000)
  ];

  /**
   * Constructs a complete synthetic comparison response
   * without requiring a running financial backend.
   */
  function createResponse(
    plans: SavedRetirementPlan[]
  ): ScenarioComparisonResponse {
    const baselineSavings =
      plans[0].assumptions.currentSavings;

    const scenarios: ScenarioComparisonResult[] =
      plans.map((plan, index) => {
        const assumptions = plan.assumptions;

        const savings = assumptions.currentSavings;

        const years =
          assumptions.retirementAge -
          assumptions.currentAge;

        const ages = Array.from(
          { length: years + 1 },
          (_, i) => assumptions.currentAge + i
        );

        const percentiles = ages.map(age => ({
          age,
          p10: savings,
          p25: savings,
          p50: savings,
          p75: savings,
          p90: savings
        }));

        return {
          planId: plan.id,
          planName: plan.name,
          isBaseline: index === 0,
          assumptions,

          projection: {
            currentAge: assumptions.currentAge,
            retirementAge: assumptions.retirementAge,
            yearsUntilRetirement: years,
            initialSavings: savings,
            monthlyContribution: 0,
            monthlyEmployerContribution: 0,
            totalEmployeeContributions: 0,
            totalEmployerContributions: 0,
            totalInvestmentGrowth: 0,
            projectedBalance: savings,
            inflationAdjustedBalance: savings,

            annualProjections: ages.map(age => ({
              age,
              balance: savings,
              inflationAdjustedBalance: savings,
              totalEmployeeContributions: 0,
              totalEmployerContributions: 0,
              totalInvestmentGrowth: 0
            }))
          },

          simulation: {
            simulationCount: 10000,
            seed: 42,
            usedParallelExecution: true,
            savingsTarget: 1000000,
            expectedAnnualReturnPercent: 0,
            annualVolatilityPercent: 0,
            successfulSimulations: 0,
            successProbabilityPercent: 0,
            meanFinalBalance: savings,

            finalPercentiles:
              percentiles[percentiles.length - 1],

            annualPercentiles: percentiles,
            pathGenerationMilliseconds: 1
          },

          projectedBalanceDifference:
            savings - baselineSavings,

          inflationAdjustedBalanceDifference:
            savings - baselineSavings,

          projectedBalanceChangePercent:
            baselineSavings === 0
              ? null
              : (savings - baselineSavings) /
                baselineSavings * 100,

          medianBalanceDifference:
            savings - baselineSavings,

          successProbabilityDifferencePercentagePoints: 0
        };
      });

    return {
      baselinePlanId: plans[0].id,
      scenarioCount: plans.length,
      savingsTarget: 1000000,
      annualVolatilityPercent: 0,
      simulationCountPerScenario: 10000,
      totalSimulations: plans.length * 10000,
      seed: 42,
      usedParallelExecution: true,
      scenarios
    };
  }

  const comparisonService = {
    compare: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    comparisonService.compare.mockResolvedValue(
      createResponse([first, second])
    );

    await TestBed.configureTestingModule({
      imports: [ScenarioComparison],
      providers: [
        {
          provide: ScenarioComparisonService,
          useValue: comparisonService
        }
      ]
    }).compileComponents();

    const fixture =
      TestBed.createComponent(ScenarioComparison);

    fixture.componentRef.setInput(
      'plans',
      availablePlans
    );

    component = fixture.componentInstance;

    component.form.controls
      .annualVolatilityPercent.setValue(0);
  });

  /**
   * Verifies the minimum strategy selection requirement.
   */
  it('requires at least two retirement plans', async () => {
    component.togglePlan(first.id, true);

    await component.compare();

    expect(comparisonService.compare)
      .not.toHaveBeenCalled();

    expect(component.error())
      .toContain('Select between two and five');
  });

  /**
   * Verifies that comparison workloads cannot exceed
   * the maximum number of supported strategies.
   */
  it('limits selection to five retirement plans', () => {
    availablePlans.forEach(plan => {
      component.togglePlan(plan.id, true);
    });

    expect(component.selectedCount()).toBe(5);

    expect(component.error())
      .toContain('maximum of five');
  });

  /**
   * Verifies that removing the baseline assigns
   * another selected retirement strategy.
   */
  it('assigns a new baseline when the current one is removed', () => {
    component.togglePlan(first.id, true);

    component.togglePlan(second.id, true);

    expect(component.baselineId()).toBe(first.id);

    component.togglePlan(first.id, false);

    expect(component.baselineId()).toBe(second.id);
  });

  /**
   * Verifies that the selected baseline is submitted
   * as the first retirement plan in the API request.
   */
  it('submits the baseline strategy first', async () => {
    component.togglePlan(first.id, true);

    component.togglePlan(second.id, true);

    component.setBaseline(second.id);

    comparisonService.compare.mockResolvedValueOnce(
      createResponse([second, first])
    );

    await component.compare();

    expect(comparisonService.compare)
      .toHaveBeenCalledWith({
        planIds: [second.id, first.id],
        savingsTarget: 1000000,
        annualVolatilityPercent: 0,
        simulationCount: 10000,
        seed: 42,
        useParallel: true
      });

    expect(component.result()?.baselinePlanId)
      .toBe(second.id);

    expect(component.result()?.scenarioCount)
      .toBe(2);
  });

  /**
   * Verifies that financial projections retain their
   * independent starting and ending ages.
   */
  it('aligns projections across the complete age range', async () => {
    component.togglePlan(first.id, true);

    component.togglePlan(second.id, true);

    await component.compare();

    expect(component.chartPoints()).toEqual([
      {
        age: 25,
        values: [10000, null]
      },
      {
        age: 26,
        values: [10000, 20000]
      },
      {
        age: 27,
        values: [10000, 20000]
      },
      {
        age: 28,
        values: [null, 20000]
      }
    ]);
  });

  /**
   * Verifies that separate projection periods are
   * preserved without creating artificial balances.
   */
  it('preserves strategies without overlapping ages', async () => {
    component.togglePlan(first.id, true);

    component.togglePlan(third.id, true);

    comparisonService.compare.mockResolvedValueOnce(
      createResponse([first, third])
    );

    await component.compare();

    const points = component.chartPoints();

    expect(component.result()?.scenarioCount)
      .toBe(2);

    expect(points.length).toBe(18);

    expect(points[0]).toEqual({
      age: 25,
      values: [10000, null]
    });

    expect(points.find(point => point.age === 28))
      .toEqual({
        age: 28,
        values: [null, null]
      });

    expect(points.find(point => point.age === 40))
      .toEqual({
        age: 40,
        values: [null, 30000]
      });

    expect(points[points.length - 1]).toEqual({
      age: 42,
      values: [null, 30000]
    });
  });

  /**
   * Verifies that invalid workloads are rejected
   * before contacting the comparison endpoint.
   */
  it('rejects excessive simulation counts', async () => {
    component.togglePlan(first.id, true);

    component.togglePlan(second.id, true);

    component.form.controls.simulationCount
      .setValue(10001);

    await component.compare();

    expect(comparisonService.compare)
      .not.toHaveBeenCalled();

    expect(component.error())
      .toContain('Check the comparison settings');
  });

  /**
   * Verifies that changing comparison settings
   * invalidates previously generated results.
   */
  it('clears stale results when settings change', async () => {
    component.togglePlan(first.id, true);

    component.togglePlan(second.id, true);

    await component.compare();

    expect(component.result()).not.toBeNull();

    component.form.controls.savingsTarget
      .setValue(2000000);

    expect(component.result()).toBeNull();

    expect(component.chartPoints()).toEqual([]);
  });

  /**
   * Verifies appropriate feedback when a selected
   * retirement strategy is no longer accessible.
   */
  it('handles unavailable retirement strategies', async () => {
    component.togglePlan(first.id, true);

    component.togglePlan(second.id, true);

    comparisonService.compare.mockRejectedValueOnce(
      new HttpErrorResponse({
        status: 404,
        statusText: 'Not Found'
      })
    );

    await component.compare();

    expect(component.error())
      .toContain('retirement plans are unavailable');

    expect(component.result()).toBeNull();

    expect(component.loading()).toBe(false);
  });
});