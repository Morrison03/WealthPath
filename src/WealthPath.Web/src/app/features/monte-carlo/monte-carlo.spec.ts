import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { MonteCarlo } from './monte-carlo';

import {
  MonteCarloService
} from '../../core/services/monte-carlo.service';

import {
  MonteCarloSimulationResponse
} from '../../core/models/monte-carlo';

import {
  SavedRetirementPlan
} from '../../core/models/retirement-plan';

describe('MonteCarlo', () => {
  let component: MonteCarlo;

  const plan: SavedRetirementPlan = {
    id: 'simulation-test-id',
    name: 'Baseline Retirement Plan',
    assumptions: {
      currentAge: 25,
      retirementAge: 65,
      currentSavings: 10000,
      monthlyContribution: 500,
      annualReturnPercent: 7,
      inflationRatePercent: 2.5,
      annualSalary: 80000,
      employerMatchPercent: 50,
      employerMatchLimitPercent: 6
    },
    createdAt: '2026-12-04T00:00:00Z',
    updatedAt: '2026-12-04T00:00:00Z'
  };

  const unsupportedPlan: SavedRetirementPlan = {
    ...plan,
    id: 'unsupported-return-plan',
    name: 'Unsupported Return Plan',
    assumptions: {
      ...plan.assumptions,
      annualReturnPercent: -60
    }
  };

  const result: MonteCarloSimulationResponse = {
    simulationCount: 10000,
    seed: 42,
    usedParallelExecution: true,
    savingsTarget: 1000000,
    expectedAnnualReturnPercent: 7,
    annualVolatilityPercent: 15,
    successfulSimulations: 7244,
    successProbabilityPercent: 72.44,
    meanFinalBalance: 1891590.39,

    finalPercentiles: {
      age: 65,
      p10: 658513.73,
      p25: 956097.72,
      p50: 1468675.36,
      p75: 2343073.62,
      p90: 3584631.56
    },

    annualPercentiles: [
      {
        age: 25,
        p10: 10000,
        p25: 10000,
        p50: 10000,
        p75: 10000,
        p90: 10000
      },
      {
        age: 65,
        p10: 658513.73,
        p25: 956097.72,
        p50: 1468675.36,
        p75: 2343073.62,
        p90: 3584631.56
      }
    ],

    pathGenerationMilliseconds: 9.937
  };

  const simulationService = {
    simulate: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    simulationService.simulate.mockResolvedValue(
      result
    );

    await TestBed.configureTestingModule({
      imports: [MonteCarlo],
      providers: [
        {
          provide: MonteCarloService,
          useValue: simulationService
        }
      ]
    }).compileComponents();

    const fixture =
      TestBed.createComponent(MonteCarlo);

    fixture.componentRef.setInput(
      'plans',
      [plan, unsupportedPlan]
    );

    component = fixture.componentInstance;
  });

  /**
   * Verifies that simulation execution requires
   * a valid retirement plan selection.
   */
  it('requires a retirement plan selection', async () => {
    await component.runSimulation();

    expect(simulationService.simulate)
      .not.toHaveBeenCalled();

    expect(component.error())
      .toBe('Select a retirement plan first.');
  });

  /**
   * Verifies simulation request construction and
   * mapping of returned statistical results.
   */
  it('executes a simulation and maps its results', async () => {
    component.form.controls.planId.setValue(plan.id);

    await component.runSimulation();

    expect(simulationService.simulate)
      .toHaveBeenCalledWith({
        assumptions: plan.assumptions,
        savingsTarget: 1000000,
        annualVolatilityPercent: 15,
        simulationCount: 10000,
        seed: 42,
        useParallel: true
      });

    expect(component.result()?.successProbabilityPercent)
      .toBe(72.44);

    expect(component.unsuccessfulSimulations())
      .toBe(2756);

    expect(component.unsuccessfulProbability())
      .toBeCloseTo(27.56);

    expect(component.chartPoints()).toEqual([
      {
        age: 25,
        values: [
          10000,
          10000,
          10000,
          10000,
          10000,
          1000000
        ]
      },
      {
        age: 65,
        values: [
          658513.73,
          956097.72,
          1468675.36,
          2343073.62,
          3584631.56,
          1000000
        ]
      }
    ]);

    expect(component.loading()).toBe(false);
  });

  /**
   * Verifies that excessive simulation workloads
   * are rejected before contacting the backend.
   */
  it('rejects excessive simulation counts', async () => {
    component.form.patchValue({
      planId: plan.id,
      simulationCount: 20001
    });

    await component.runSimulation();

    expect(simulationService.simulate)
      .not.toHaveBeenCalled();

    expect(component.error())
      .toContain('Check the simulation settings');
  });

  /**
   * Verifies that random seeds must be whole numbers.
   */
  it('rejects fractional random seeds', async () => {
    component.form.patchValue({
      planId: plan.id,
      seed: 42.5
    });

    await component.runSimulation();

    expect(simulationService.simulate)
      .not.toHaveBeenCalled();

    expect(component.error())
      .toContain('random seed must be a whole number');
  });

  /**
   * Verifies that unsupported financial return
   * assumptions are rejected.
   */
  it('rejects unsupported annual returns', async () => {
    component.form.controls.planId.setValue(
      unsupportedPlan.id
    );

    await component.runSimulation();

    expect(simulationService.simulate)
      .not.toHaveBeenCalled();

    expect(component.error())
      .toContain('expected annual return between -50% and 30%');
  });

  /**
   * Verifies that changed simulation settings
   * invalidate previous statistical results.
   */
  it('clears stale results when settings change', async () => {
    component.form.controls.planId.setValue(plan.id);

    await component.runSimulation();

    expect(component.result()).not.toBeNull();

    component.form.controls.savingsTarget.setValue(
      2000000
    );

    expect(component.result()).toBeNull();

    expect(component.chartPoints()).toEqual([]);
  });

  /**
   * Verifies appropriate feedback when an authenticated
   * session is no longer accepted by the backend.
   */
  it('handles unauthorized simulation requests', async () => {
    simulationService.simulate.mockRejectedValueOnce(
      new HttpErrorResponse({
        status: 401,
        statusText: 'Unauthorized'
      })
    );

    component.form.controls.planId.setValue(plan.id);

    await component.runSimulation();

    expect(component.error())
      .toContain('Your session may have expired');

    expect(component.result()).toBeNull();

    expect(component.loading()).toBe(false);
  });
});