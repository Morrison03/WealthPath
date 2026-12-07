import {
  ComponentFixture,
  TestBed
} from '@angular/core/testing';

import {
  HttpErrorResponse
} from '@angular/common/http';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { Overview } from './overview';

import {
  RetirementProjectionService
} from '../../core/services/retirement-projection.service';

import {
  RetirementProjectionResponse
} from '../../core/models/retirement-projection';

import {
  SavedRetirementPlan
} from '../../core/models/retirement-plan';

describe('Overview', () => {
  let fixture: ComponentFixture<Overview>;

  let component: Overview;

  const baseline: SavedRetirementPlan = {
    id: 'baseline-test-id',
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

  const accelerated: SavedRetirementPlan = {
    ...baseline,
    id: 'accelerated-test-id',
    name: 'Accelerated Retirement Plan',
    assumptions: {
      ...baseline.assumptions,
      monthlyContribution: 750
    }
  };

  const projection: RetirementProjectionResponse = {
    currentAge: 25,
    retirementAge: 65,
    yearsUntilRetirement: 40,
    initialSavings: 10000,
    monthlyContribution: 500,
    monthlyEmployerContribution: 200,
    totalEmployeeContributions: 240000,
    totalEmployerContributions: 96000,
    totalInvestmentGrowth: 1533823.98,
    projectedBalance: 1879823.98,
    inflationAdjustedBalance: 700104.02,

    annualProjections: [
      {
        age: 25,
        balance: 10000,
        inflationAdjustedBalance: 10000,
        totalEmployeeContributions: 0,
        totalEmployerContributions: 0,
        totalInvestmentGrowth: 0
      },
      {
        age: 65,
        balance: 1879823.98,
        inflationAdjustedBalance: 700104.02,
        totalEmployeeContributions: 240000,
        totalEmployerContributions: 96000,
        totalInvestmentGrowth: 1533823.98
      }
    ]
  };

  const projectionService = {
    getProjection: vi.fn()
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    projectionService.getProjection.mockResolvedValue(
      projection
    );

    await TestBed.configureTestingModule({
      imports: [Overview],
      providers: [
        {
          provide: RetirementProjectionService,
          useValue: projectionService
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Overview);

    fixture.componentRef.setInput(
      'plans',
      [baseline, accelerated]
    );

    fixture.componentRef.setInput(
      'loaded',
      true
    );

    component = fixture.componentInstance;
  });

  /**
   * Verifies selection of the first available
   * saved retirement strategy.
   */
  it('selects the first available retirement plan', () => {
    expect(component.selectedPlan()?.id)
      .toBe(baseline.id);

    expect(component.totalPlans())
      .toBe(2);

    expect(component.projection())
      .toBeNull();
  });

  /**
   * Verifies financial projection retrieval and
   * the derived monthly contribution summary.
   */
  it('loads the retirement financial outlook', async () => {
    await component.calculateOverview();

    expect(projectionService.getProjection)
      .toHaveBeenCalledWith(baseline.id);

    expect(component.projection()?.projectedBalance)
      .toBe(1879823.98);

    expect(
      component.projection()?.inflationAdjustedBalance
    ).toBe(700104.02);

    expect(component.monthlySavings())
      .toBe(700);

    expect(component.chartPoints()).toEqual([
      {
        age: 25,
        values: [10000, 10000]
      },
      {
        age: 65,
        values: [1879823.98, 700104.02]
      }
    ]);

    expect(component.loading())
      .toBe(false);
  });

  /**
   * Verifies that selecting another retirement
   * strategy removes previously calculated results.
   */
  it('clears results when the selected strategy changes', async () => {
    await component.calculateOverview();

    component.selectPlan(accelerated.id);

    expect(component.selectedPlan()?.id)
      .toBe(accelerated.id);

    expect(component.projection())
      .toBeNull();

    expect(component.chartPoints())
      .toEqual([]);

    expect(component.monthlySavings())
      .toBeNull();
  });

  /**
   * Verifies that an updated retirement plan does
   * not display results from an outdated plan version.
   */
  it('invalidates results when a plan version changes', async () => {
    await component.calculateOverview();

    fixture.componentRef.setInput(
      'plans',
      [
        {
          ...baseline,
          updatedAt: '2026-12-06T00:00:00Z',
          assumptions: {
            ...baseline.assumptions,
            monthlyContribution: 900
          }
        },
        accelerated
      ]
    );

    expect(component.projection())
      .toBeNull();

    expect(component.chartPoints())
      .toEqual([]);
  });

  /**
   * Verifies user feedback when an authenticated
   * projection request is rejected.
   */
  it('handles unauthorized financial outlook requests', async () => {
    projectionService.getProjection.mockRejectedValueOnce(
      new HttpErrorResponse({
        status: 401,
        statusText: 'Unauthorized'
      })
    );

    await component.calculateOverview();

    expect(component.error())
      .toContain('Your session may have expired');

    expect(component.projection())
      .toBeNull();

    expect(component.loading())
      .toBe(false);
  });

  /**
   * Verifies navigation events emitted by the
   * overview financial planning tools.
   */
  it('emits the selected workspace destination', () => {
    const destinations: string[] = [];

    component.navigateTo.subscribe(destination => {
      destinations.push(destination);
    });

    component.openPage('projections');
    component.openPage('monte-carlo');
    component.openPage('comparison');

    expect(destinations).toEqual([
      'projections',
      'monte-carlo',
      'comparison'
    ]);
  });
});
