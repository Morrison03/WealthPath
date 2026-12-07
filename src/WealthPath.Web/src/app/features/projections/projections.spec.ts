import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { Projections } from './projections';

import {
  RetirementProjectionService
} from '../../core/services/retirement-projection.service';

import {
  RetirementProjectionResponse
} from '../../core/models/retirement-projection';

import {
  SavedRetirementPlan
} from '../../core/models/retirement-plan';

describe('Projections', () => {
  let component: Projections;

  const plan: SavedRetirementPlan = {
    id: 'projection-test-id',
    name: 'Test Retirement Plan',
    assumptions: {
      currentAge: 64,
      retirementAge: 65,
      currentSavings: 10000,
      monthlyContribution: 500,
      annualReturnPercent: 0,
      inflationRatePercent: 0,
      annualSalary: 80000,
      employerMatchPercent: 50,
      employerMatchLimitPercent: 6
    },
    createdAt: '2026-12-04T00:00:00Z',
    updatedAt: '2026-12-04T00:00:00Z'
  };

  const result: RetirementProjectionResponse = {
    currentAge: 64,
    retirementAge: 65,
    yearsUntilRetirement: 1,
    initialSavings: 10000,
    monthlyContribution: 500,
    monthlyEmployerContribution: 200,
    totalEmployeeContributions: 6000,
    totalEmployerContributions: 2400,
    totalInvestmentGrowth: 0,
    projectedBalance: 18400,
    inflationAdjustedBalance: 18400,
    annualProjections: [
      {
        age: 64,
        balance: 10000,
        inflationAdjustedBalance: 10000,
        totalEmployeeContributions: 0,
        totalEmployerContributions: 0,
        totalInvestmentGrowth: 0
      },
      {
        age: 65,
        balance: 18400,
        inflationAdjustedBalance: 18400,
        totalEmployeeContributions: 6000,
        totalEmployerContributions: 2400,
        totalInvestmentGrowth: 0
      }
    ]
  };

  const projectionService = {
    getProjection: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    projectionService.getProjection.mockResolvedValue(
      result
    );

    await TestBed.configureTestingModule({
      imports: [Projections],
      providers: [
        {
          provide: RetirementProjectionService,
          useValue: projectionService
        }
      ]
    }).compileComponents();

    const fixture =
      TestBed.createComponent(Projections);

    fixture.componentRef.setInput('plans', [plan]);

    component = fixture.componentInstance;
  });

  /**
   * Verifies that a projection cannot run without
   * a valid retirement plan selection.
   */
  it('requires a retirement plan selection', async () => {
    await component.calculate();

    expect(projectionService.getProjection)
      .not.toHaveBeenCalled();

    expect(component.error())
      .toBe('Select a retirement plan first.');
  });

  /**
   * Verifies retrieval of a saved plan's financial projection.
   */
  it('retrieves the selected retirement projection', async () => {
    component.selectPlan(plan.id);

    await component.calculate();

    expect(projectionService.getProjection)
      .toHaveBeenCalledWith(plan.id);

    expect(component.projection()?.projectedBalance)
      .toBe(18400);

    expect(component.loading()).toBe(false);
  });

  /**
   * Verifies the mapping of annual projections into
   * nominal and inflation-adjusted chart values.
   */
  it('converts annual projections into chart data', async () => {
    component.selectPlan(plan.id);

    await component.calculate();

    expect(component.chartPoints()).toEqual([
      {
        age: 64,
        values: [10000, 10000]
      },
      {
        age: 65,
        values: [18400, 18400]
      }
    ]);
  });

  /**
   * Verifies that changing the selected plan removes
   * previously calculated financial results.
   */
  it('clears stale results when the selection changes', async () => {
    component.selectPlan(plan.id);

    await component.calculate();

    component.selectPlan('');

    expect(component.projection()).toBeNull();

    expect(component.chartPoints()).toEqual([]);
  });

  /**
   * Verifies appropriate feedback when authentication expires.
   */
  it('handles unauthorized projection requests', async () => {
    projectionService.getProjection.mockRejectedValueOnce(
      new HttpErrorResponse({
        status: 401,
        statusText: 'Unauthorized'
      })
    );

    component.selectPlan(plan.id);

    await component.calculate();

    expect(component.error()).toContain(
      'Your session may have expired'
    );

    expect(component.projection()).toBeNull();

    expect(component.loading()).toBe(false);
  });
});