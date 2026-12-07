import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';

import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { Workspace } from './workspace';
import { AuthService } from '../../core/services/auth.service';
import { RetirementPlanService } from '../../core/services/retirement-plan.service';

import {
  SavedRetirementPlan
} from '../../core/models/retirement-plan';

describe('Workspace', () => {
  let workspace: Workspace;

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

  const createdPlan: SavedRetirementPlan = {
    ...baseline,
    id: 'new-test-id',
    name: 'New Retirement Plan'
  };

  const updatedPlan: SavedRetirementPlan = {
    ...baseline,
    name: 'Updated Retirement Plan',
    assumptions: {
      ...baseline.assumptions,
      monthlyContribution: 750
    }
  };

  const planService = {
    getAll: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn()
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    planService.getAll.mockResolvedValue([baseline]);

    planService.create.mockResolvedValue(createdPlan);

    planService.update.mockResolvedValue(updatedPlan);

    planService.delete.mockResolvedValue(undefined);

    await TestBed.configureTestingModule({
      imports: [Workspace],
      providers: [
        {
          provide: RetirementPlanService,
          useValue: planService
        },
        {
          provide: AuthService,
          useValue: {
            email: signal('test@example.test'),
            refresh: vi.fn().mockResolvedValue(undefined)
          }
        }
      ]
    }).compileComponents();

    const fixture = TestBed.createComponent(Workspace);

    workspace = fixture.componentInstance;

    await workspace.loadPlans();
  });

  it('loads the authenticated users saved plans', () => {
    expect(workspace.totalPlans()).toBe(1);

    expect(workspace.plans()[0].name).toBe(baseline.name);
  });

  it('creates a new retirement plan', async () => {
    workspace.openCreate();

    workspace.form.controls.name.setValue(
      'New Retirement Plan'
    );

    await workspace.savePlan();

    expect(planService.create).toHaveBeenCalledOnce();

    expect(workspace.totalPlans()).toBe(2);

    expect(workspace.plans()[0].id).toBe(createdPlan.id);

    expect(workspace.editorOpen()).toBe(false);
  });

  it('updates an existing retirement plan', async () => {
    workspace.openEdit(baseline);

    workspace.form.controls.name.setValue(
      'Updated Retirement Plan'
    );

    workspace.form.controls.monthlyContribution.setValue(750);

    await workspace.savePlan();

    expect(planService.update).toHaveBeenCalledWith(
      baseline.id,
      {
        name: 'Updated Retirement Plan',
        assumptions: updatedPlan.assumptions
      }
    );

    expect(workspace.totalPlans()).toBe(1);

    expect(
      workspace.plans()[0].assumptions.monthlyContribution
    ).toBe(750);
  });

  it('rejects a retirement age below the current age', async () => {
    workspace.openEdit(baseline);

    workspace.form.controls.retirementAge.setValue(20);

    await workspace.savePlan();

    expect(planService.update).not.toHaveBeenCalled();

    expect(workspace.error()).toContain(
      'Retirement age must be greater than current age'
    );
  });

  it('requires confirmation before deleting a plan', async () => {
    workspace.requestDelete(baseline);

    expect(planService.delete).not.toHaveBeenCalled();

    await workspace.confirmDelete();

    expect(planService.delete).toHaveBeenCalledWith(
      baseline.id
    );

    expect(workspace.totalPlans()).toBe(0);

    expect(workspace.pendingDelete()).toBeNull();
  });
});