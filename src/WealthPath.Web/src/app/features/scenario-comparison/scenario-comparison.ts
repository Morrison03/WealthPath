import {
  CurrencyPipe,
  DecimalPipe
} from '@angular/common';

import { HttpErrorResponse } from '@angular/common/http';

import {
  Component,
  computed,
  inject,
  input,
  signal
} from '@angular/core';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import {
  SavedRetirementPlan
} from '../../core/models/retirement-plan';

import {
  ScenarioComparisonRequest,
  ScenarioComparisonResponse
} from '../../core/models/scenario-comparison';

import {
  ScenarioComparisonService
} from '../../core/services/scenario-comparison.service';

import {
  FinancialChartPoint,
  FinancialChartSeries,
  FinancialLineChart
} from '../../shared/charts/financial-line-chart';

/**
 * Provides side-by-side financial analysis of saved
 * retirement strategies using shared simulation settings.
 */
@Component({
  selector: 'app-scenario-comparison',
  standalone: true,
  imports: [
    CurrencyPipe,
    DecimalPipe,
    ReactiveFormsModule,
    FinancialLineChart
  ],
  templateUrl: './scenario-comparison.html',
  styleUrl: './scenario-comparison.css'
})
export class ScenarioComparison {
  private readonly comparisonService = inject(
    ScenarioComparisonService
  );

  private readonly fb = inject(FormBuilder).nonNullable;

  readonly plans = input.required<
    readonly SavedRetirementPlan[]
  >();

  readonly selectedIds = signal<string[]>([]);

  readonly baselineId = signal('');

  readonly result = signal<
    ScenarioComparisonResponse | null
  >(null);

  readonly loading = signal(false);

  readonly error = signal('');

  readonly form = this.fb.group({
    savingsTarget: [1_000_000, [
      Validators.required,
      Validators.min(0),
      Validators.max(1_000_000_000_000)
    ]],

    annualVolatilityPercent: [15, [
      Validators.required,
      Validators.min(0),
      Validators.max(50)
    ]],

    simulationCount: [10_000, [
      Validators.required,
      Validators.min(1),
      Validators.max(10_000)
    ]],

    seed: [42, [
      Validators.required,
      Validators.min(0),
      Validators.max(2_147_483_647)
    ]],

    useParallel: [true]
  });

  private readonly colors = [
    '#64748b',
    '#2563eb',
    '#0d9488',
    '#7c3aed',
    '#d97706'
  ];

  private readonly linePatterns = [
    '',
    '12 6',
    '3 6',
    '14 5 3 5',
    '6 4'
  ];

  /**
   * Resolves the selected retirement strategies.
   */
  readonly selectedPlans = computed(() =>
    this.selectedIds()
      .map(id =>
        this.plans().find(plan => plan.id === id)
      )
      .filter(
        (plan): plan is SavedRetirementPlan =>
          plan !== undefined
      )
  );

  /**
   * Returns the number of selected retirement strategies.
   */
  readonly selectedCount = computed(() =>
    this.selectedIds().length
  );

  /**
   * Determines whether the selected plans contain
   * valid assumptions for Monte Carlo analysis.
   */
  readonly unsupportedPlans = computed(() =>
    this.selectedPlans().filter(plan =>
      plan.assumptions.annualReturnPercent < -50 ||
      plan.assumptions.annualReturnPercent > 30
    )
  );

  /**
   * Determines the largest projected retirement balance
   * for scaling comparison bars.
   */
  readonly maximumProjectedBalance = computed(() =>
    Math.max(
      1,
      ...(this.result()?.scenarios ?? [])
        .map(scenario =>
          scenario.projection.projectedBalance
        )
    )
  );

  /**
   * Defines distinct colors and line patterns for each
   * retirement strategy to distinguish overlapping balances.
   */
  readonly chartSeries = computed<FinancialChartSeries[]>(() =>
    (this.result()?.scenarios ?? [])
      .map((scenario, index) => ({
        label: `${index + 1}. ${scenario.planName}`,
        color: this.colorAt(index),
        dashArray: this.linePatterns[
          index % this.linePatterns.length
        ]
      }))
  );

  /**
   * Aligns financial projections across the complete age
   * range of all selected retirement strategies.
   *
   * Missing values are represented as null so that each
   * strategy begins and ends at its own projection boundaries.
   */
  readonly chartPoints = computed<FinancialChartPoint[]>(() => {
    const scenarios = this.result()?.scenarios ?? [];

    if (scenarios.length === 0) {
      return [];
    }

    const annualBalances = scenarios.map(scenario =>
      new Map(
        scenario.projection.annualProjections.map(year =>
          [year.age, year.balance] as const
        )
      )
    );

    const allAges = Array.from(
      new Set(
        annualBalances.flatMap(balances =>
          Array.from(balances.keys())
        )
      )
    ).sort((first, second) => first - second);

    if (allAges.length === 0) {
      return [];
    }

    const firstAge = allAges[0];

    const lastAge = allAges[allAges.length - 1];

    return Array.from(
      { length: lastAge - firstAge + 1 },
      (_, index) => {
        const age = firstAge + index;

        return {
          age,
          values: annualBalances.map(balances =>
            balances.get(age) ?? null
          )
        };
      }
    );
  });

  constructor() {
    // Invalidate results when the comparison configuration changes.
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.clearResults();
      });
  }

  /**
   * Adds or removes a retirement strategy from the
   * comparison while enforcing the selection limit.
   */
  togglePlan(planId: string, selected: boolean): void {
    if (
      this.loading() ||
      !this.plans().some(plan => plan.id === planId)
    ) {
      return;
    }

    const ids = this.selectedIds();

    if (selected) {
      if (ids.includes(planId)) {
        return;
      }

      if (ids.length >= 5) {
        this.error.set(
          'Select a maximum of five retirement plans.'
        );

        return;
      }

      this.selectedIds.set([...ids, planId]);

      if (!this.baselineId()) {
        this.baselineId.set(planId);
      }
    } else {
      const remaining = ids.filter(id => id !== planId);

      this.selectedIds.set(remaining);

      if (this.baselineId() === planId) {
        this.baselineId.set(remaining[0] ?? '');
      }
    }

    this.clearResults();
  }

  /**
   * Assigns the selected strategy used as the
   * reference point for financial differences.
   */
  setBaseline(planId: string): void {
    if (
      this.loading() ||
      !this.selectedIds().includes(planId)
    ) {
      return;
    }

    this.baselineId.set(planId);

    this.clearResults();
  }

  /**
   * Returns the visual color assigned to a scenario.
   */
  colorAt(index: number): string {
    return this.colors[
      index % this.colors.length
    ] ?? '#64748b';
  }

  /**
   * Validates comparison settings and submits selected
   * strategies to the authenticated comparison endpoint.
   */
  async compare(): Promise<void> {
    if (this.loading()) {
      return;
    }

    this.clearResults();

    const selected = this.selectedPlans();

    if (selected.length < 2 || selected.length > 5) {
      this.error.set(
        'Select between two and five retirement plans.'
      );

      return;
    }

    const baseline = this.baselineId();

    if (!selected.some(plan => plan.id === baseline)) {
      this.error.set('Select a valid baseline strategy.');

      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();

      this.error.set(
        'Check the comparison settings and valid input ranges.'
      );

      return;
    }

    const settings = this.form.getRawValue();

    if (
      !Number.isFinite(settings.savingsTarget) ||
      !Number.isFinite(settings.annualVolatilityPercent)
    ) {
      this.error.set(
        'Enter valid numeric financial settings.'
      );

      return;
    }

    if (
      !Number.isInteger(settings.simulationCount) ||
      !Number.isInteger(settings.seed)
    ) {
      this.error.set(
        'Simulation count and random seed must be whole numbers.'
      );

      return;
    }

    if (this.unsupportedPlans().length > 0) {
      this.error.set(
        'Every selected plan must have an expected annual ' +
        'return between -50% and 30%.'
      );

      return;
    }

    // The backend uses the first requested plan as the baseline.
    const orderedIds = [
      baseline,
      ...selected
        .filter(plan => plan.id !== baseline)
        .map(plan => plan.id)
    ];

    const request: ScenarioComparisonRequest = {
      planIds: orderedIds,
      ...settings
    };

    this.loading.set(true);

    try {
      const response =
        await this.comparisonService.compare(request);

      this.result.set(response);
    } catch (exception: unknown) {
      this.error.set(
        this.getErrorMessage(exception)
      );
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Restores the default statistical settings while
   * preserving the selected retirement strategies.
   */
  resetSettings(): void {
    if (this.loading()) {
      return;
    }

    this.form.reset({
      savingsTarget: 1_000_000,
      annualVolatilityPercent: 15,
      simulationCount: 10_000,
      seed: 42,
      useParallel: true
    });

    this.clearResults();
  }

  /**
   * Clears results associated with a previous configuration.
   */
  private clearResults(): void {
    this.result.set(null);

    this.error.set('');
  }

  /**
   * Converts API failures into readable financial
   * comparison feedback.
   */
  private getErrorMessage(exception: unknown): string {
    if (exception instanceof HttpErrorResponse) {
      switch (exception.status) {
        case 0:
          return 'Unable to connect to the WealthPath API.';

        case 400:
          return 'Invalid comparison settings or financial assumptions.';

        case 401:
          return 'Your session may have expired. Renew it under My account.';

        case 403:
          return 'You do not have permission to perform this comparison.';

        case 404:
          return 'One or more selected retirement plans are unavailable.';

        case 429:
          return 'Too many requests. Please try again shortly.';

        default:
          return 'The server could not complete the comparison.';
      }
    }

    return 'An unexpected application error occurred.';
  }
}