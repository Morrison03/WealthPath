import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';

import {
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal
} from '@angular/core';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  AuthService
} from '../../core/services/auth.service';

import {
  RetirementPlanService
} from '../../core/services/retirement-plan.service';

import {
  RetirementAssumptions,
  SavedRetirementPlan,
  SaveRetirementPlanRequest
} from '../../core/models/retirement-plan';

import { Overview } from '../overview/overview';
import { Projections } from '../projections/projections';
import { MonteCarlo } from '../monte-carlo/monte-carlo';

import {
  ScenarioComparison
} from '../scenario-comparison/scenario-comparison';

type WorkspacePage =
  | 'overview'
  | 'plans'
  | 'projections'
  | 'monte-carlo'
  | 'comparison'
  | 'account';

type FinancialField = {
  key: keyof RetirementAssumptions;
  label: string;
  min: number;
  max: number;
  step: number | 'any';
};

interface NavigationItem {
  page: WorkspacePage;
  label: string;
  iconPath: string;
}

interface NavigationGroup {
  label: string;
  items: NavigationItem[];
}

/**
 * Coordinates the authenticated financial workspace,
 * feature navigation, and private retirement plan management.
 */
@Component({
  selector: 'app-workspace',
  standalone: true,
  imports: [
    CurrencyPipe,
    ReactiveFormsModule,
    Overview,
    Projections,
    MonteCarlo,
    ScenarioComparison
  ],
  templateUrl: './workspace.html',
  styleUrl: './workspace.css'
})
export class Workspace implements OnInit {
  readonly auth = inject(AuthService);

  private readonly planService = inject(
    RetirementPlanService
  );

  private readonly fb = inject(FormBuilder).nonNullable;

  private readonly destroyRef = inject(DestroyRef);

  readonly page = signal<WorkspacePage>('overview');

  readonly plans = signal<SavedRetirementPlan[]>([]);

  readonly loading = signal(false);

  readonly loaded = signal(false);

  readonly error = signal('');

  readonly message = signal('');

  readonly editorOpen = signal(false);

  readonly editingId = signal<string | null>(null);

  readonly selectedPlan = signal<
    SavedRetirementPlan | null
  >(null);

  readonly pendingDelete = signal<
    SavedRetirementPlan | null
  >(null);

  readonly totalPlans = computed(() =>
    this.plans().length
  );

  readonly navigationGroups: NavigationGroup[] = [
    {
      label: 'WORKSPACE',
      items: [
        {
          page: 'overview',
          label: 'Overview',
          iconPath:
            'M3 3h7v7H3z M14 3h7v7h-7z ' +
            'M3 14h7v7H3z M14 14h7v7h-7z'
        },
        {
          page: 'plans',
          label: 'My retirement plans',
          iconPath:
            'M3 6h18v14H3z M3 10h18 M15 15h3'
        }
      ]
    },
    {
      label: 'FINANCIAL ANALYTICS',
      items: [
        {
          page: 'projections',
          label: 'Projections',
          iconPath:
            'M3 3v18h18 M6 16l5-5 4 3 6-8 ' +
            'M17 6h4v4'
        },
        {
          page: 'monte-carlo',
          label: 'Retirement risk analysis',
          iconPath:
            'M3 3v18h18 M6 17l5-7 4 4 6-9 ' +
            'M6 18l5-3 4 2 6-4'
        },
        {
          page: 'comparison',
          label: 'Compare strategies',
          iconPath:
            'M3 3v18h18 M7 17v-5 ' +
            'M12 17V8 M17 17V5'
        }
      ]
    },
    {
      label: 'SETTINGS',
      items: [
        {
          page: 'account',
          label: 'My account',
          iconPath:
            'M20 21v-2a7 7 0 0 0-14 0v2 ' +
            'M17 7a5 5 0 1 1-10 0a5 5 0 0 1 10 0'
        }
      ]
    }
  ];

  readonly fields: FinancialField[] = [
    {
      key: 'currentAge',
      label: 'Current age',
      min: 18,
      max: 99,
      step: 1
    },
    {
      key: 'retirementAge',
      label: 'Retirement age',
      min: 19,
      max: 100,
      step: 1
    },
    {
      key: 'currentSavings',
      label: 'Current savings ($)',
      min: 0,
      max: 1_000_000_000,
      step: 'any'
    },
    {
      key: 'monthlyContribution',
      label: 'Monthly contribution ($)',
      min: 0,
      max: 1_000_000,
      step: 'any'
    },
    {
      key: 'annualReturnPercent',
      label: 'Expected annual return (%)',
      min: -99,
      max: 30,
      step: 'any'
    },
    {
      key: 'inflationRatePercent',
      label: 'Annual inflation (%)',
      min: 0,
      max: 30,
      step: 'any'
    },
    {
      key: 'annualSalary',
      label: 'Annual salary ($)',
      min: 0,
      max: 100_000_000,
      step: 'any'
    },
    {
      key: 'employerMatchPercent',
      label: 'Employer match (%)',
      min: 0,
      max: 200,
      step: 'any'
    },
    {
      key: 'employerMatchLimitPercent',
      label: 'Employer match limit (% of salary)',
      min: 0,
      max: 100,
      step: 'any'
    }
  ];

  readonly form = this.fb.group({
    name: ['', [
      Validators.required,
      Validators.maxLength(100)
    ]],

    currentAge: [25, [
      Validators.required,
      Validators.min(18),
      Validators.max(99)
    ]],

    retirementAge: [65, [
      Validators.required,
      Validators.min(19),
      Validators.max(100)
    ]],

    currentSavings: [10000, [
      Validators.required,
      Validators.min(0),
      Validators.max(1_000_000_000)
    ]],

    monthlyContribution: [500, [
      Validators.required,
      Validators.min(0),
      Validators.max(1_000_000)
    ]],

    annualReturnPercent: [7, [
      Validators.required,
      Validators.min(-99),
      Validators.max(30)
    ]],

    inflationRatePercent: [2.5, [
      Validators.required,
      Validators.min(0),
      Validators.max(30)
    ]],

    annualSalary: [80000, [
      Validators.required,
      Validators.min(0),
      Validators.max(100_000_000)
    ]],

    employerMatchPercent: [50, [
      Validators.required,
      Validators.min(0),
      Validators.max(200)
    ]],

    employerMatchLimitPercent: [6, [
      Validators.required,
      Validators.min(0),
      Validators.max(100)
    ]]
  });

  /**
   * Loads private retirement strategies when
   * the financial workspace opens.
   */
  ngOnInit(): void {
    void this.loadPlans();
  }

  /**
   * Changes the active workspace section.
   */
  navigate(page: WorkspacePage): void {
    if (this.loading()) {
      return;
    }

    this.page.set(page);
    this.editorOpen.set(false);
    this.editingId.set(null);
    this.selectedPlan.set(null);
    this.pendingDelete.set(null);
    this.clearFeedback();
  }

  /**
   * Retrieves the latest retirement strategies
   * from persistent storage.
   */
  async loadPlans(): Promise<void> {
    await this.runOperation(async () => {
      const plans = await this.planService.getAll();

      this.plans.set(plans);
      this.loaded.set(true);
    });
  }

  /**
   * Opens a retirement plan editor using
   * default hypothetical financial assumptions.
   */
  openCreate(): void {
    if (this.loading()) {
      return;
    }

    this.navigate('plans');

    this.editingId.set(null);

    this.form.reset({
      name: '',
      currentAge: 25,
      retirementAge: 65,
      currentSavings: 10000,
      monthlyContribution: 500,
      annualReturnPercent: 7,
      inflationRatePercent: 2.5,
      annualSalary: 80000,
      employerMatchPercent: 50,
      employerMatchLimitPercent: 6
    });

    this.editorOpen.set(true);
  }

  /**
   * Populates the financial editor with an
   * existing retirement strategy.
   */
  openEdit(plan: SavedRetirementPlan): void {
    if (this.loading()) {
      return;
    }

    this.navigate('plans');

    this.editingId.set(plan.id);

    this.form.reset({
      name: plan.name,
      ...plan.assumptions
    });

    this.editorOpen.set(true);
  }

  /**
   * Displays complete financial assumptions
   * associated with an existing strategy.
   */
  viewPlan(plan: SavedRetirementPlan): void {
    if (this.loading()) {
      return;
    }

    this.navigate('plans');
    this.selectedPlan.set(plan);
  }

  /**
   * Closes the retirement plan editor
   * without persisting changes.
   */
  cancelEdit(): void {
    if (this.loading()) {
      return;
    }

    this.editorOpen.set(false);
    this.editingId.set(null);
    this.clearFeedback();
  }

  /**
   * Validates and persists a new or existing
   * retirement strategy.
   */
  async savePlan(): Promise<void> {
    if (this.loading() || !this.editorOpen()) {
      return;
    }

    this.clearFeedback();

    if (this.form.invalid) {
      this.form.markAllAsTouched();

      this.error.set(
        'Check the highlighted financial inputs.'
      );

      return;
    }

    const {
      name,
      ...assumptions
    } = this.form.getRawValue();

    if (!name.trim()) {
      this.error.set(
        'Enter a retirement plan name.'
      );

      return;
    }

    if (
      !Number.isInteger(assumptions.currentAge) ||
      !Number.isInteger(assumptions.retirementAge)
    ) {
      this.error.set(
        'Ages must be whole numbers.'
      );

      return;
    }

    if (
      assumptions.retirementAge <=
      assumptions.currentAge
    ) {
      this.error.set(
        'Retirement age must be greater than current age.'
      );

      return;
    }

    if (
      Object.values(assumptions).some(
        value => !Number.isFinite(value)
      )
    ) {
      this.error.set(
        'Enter valid numeric financial values.'
      );

      return;
    }

    const request: SaveRetirementPlanRequest = {
      name: name.trim(),
      assumptions
    };

    const id = this.editingId();

    await this.runOperation(async () => {
      const saved = id
        ? await this.planService.update(id, request)
        : await this.planService.create(request);

      if (id) {
        this.plans.update(plans =>
          plans.map(plan =>
            plan.id === id ? saved : plan
          )
        );
      } else {
        this.plans.update(plans => [
          saved,
          ...plans
        ]);
      }

      this.editorOpen.set(false);
      this.editingId.set(null);

      this.message.set(
        id
          ? 'Retirement plan updated successfully.'
          : 'Retirement plan created successfully.'
      );
    });
  }

  /**
   * Requests explicit confirmation before
   * deleting a retirement strategy.
   */
  requestDelete(plan: SavedRetirementPlan): void {
    if (this.loading()) {
      return;
    }

    this.navigate('plans');
    this.pendingDelete.set(plan);
  }

  /**
   * Cancels a pending retirement plan deletion.
   */
  cancelDelete(): void {
    if (this.loading()) {
      return;
    }

    this.pendingDelete.set(null);
  }

  /**
   * Permanently deletes a confirmed retirement plan.
   */
  async confirmDelete(): Promise<void> {
    const plan = this.pendingDelete();

    if (!plan) {
      return;
    }

    await this.runOperation(async () => {
      await this.planService.delete(plan.id);

      this.plans.update(plans =>
        plans.filter(item => item.id !== plan.id)
      );

      this.pendingDelete.set(null);
      this.selectedPlan.set(null);

      this.message.set(
        'Retirement plan deleted successfully.'
      );
    });
  }

  /**
   * Renews the authenticated user session.
   */
  async renewSession(): Promise<void> {
    await this.runOperation(async () => {
      await this.auth.refresh();

      if (!this.destroyRef.destroyed) {
        this.message.set(
          'Your session has been renewed.'
        );
      }
    });
  }

  /**
   * Coordinates asynchronous workspace operations
   * and their associated feedback.
   */
  private async runOperation(
    operation: () => Promise<void>
  ): Promise<void> {
    if (this.loading()) {
      return;
    }

    this.loading.set(true);
    this.clearFeedback();

    try {
      await operation();
    } catch (exception: unknown) {
      this.error.set(
        this.getErrorMessage(exception)
      );
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Clears feedback from a previous operation.
   */
  private clearFeedback(): void {
    this.error.set('');
    this.message.set('');
  }

  /**
   * Converts API failures into readable
   * financial workspace feedback.
   */
  private getErrorMessage(
    exception: unknown
  ): string {
    if (exception instanceof HttpErrorResponse) {
      switch (exception.status) {
        case 0:
          return 'Unable to connect to the WealthPath API.';

        case 400:
          return 'Invalid financial assumptions. Check your inputs.';

        case 401:
          return 'Your session may have expired. Renew it or sign in again.';

        case 403:
          return 'You do not have permission to perform this operation.';

        case 404:
          return 'This retirement plan is no longer available.';

        case 429:
          return 'Too many requests. Please try again shortly.';

        default:
          return 'The server could not complete the request.';
      }
    }

    return 'An unexpected application error occurred.';
  }
}