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
  MonteCarloSimulationRequest,
  MonteCarloSimulationResponse
} from '../../core/models/monte-carlo';

import {
  MonteCarloService
} from '../../core/services/monte-carlo.service';

import {
  FinancialChartPoint,
  FinancialChartSeries,
  FinancialLineChart
} from '../../shared/charts/financial-line-chart';

/**
 * Provides interactive retirement risk analysis,
 * configurable Monte Carlo simulation parameters,
 * and statistical financial visualizations.
 */
@Component({
  selector: 'app-monte-carlo',
  standalone: true,
  imports: [
    CurrencyPipe,
    DecimalPipe,
    ReactiveFormsModule,
    FinancialLineChart
  ],
  templateUrl: './monte-carlo.html',
  styleUrl: './monte-carlo.css'
})
export class MonteCarlo {
  private readonly simulationService = inject(
    MonteCarloService
  );

  private readonly fb = inject(FormBuilder).nonNullable;

  readonly plans = input.required<
    readonly SavedRetirementPlan[]
  >();

  readonly result = signal<
    MonteCarloSimulationResponse | null
  >(null);

  readonly loading = signal(false);

  readonly error = signal('');

  readonly form = this.fb.group({
    planId: ['', Validators.required],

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
      Validators.max(20_000)
    ]],

    seed: [42, [
      Validators.required,
      Validators.min(0),
      Validators.max(2_147_483_647)
    ]],

    useParallel: [true]
  });

  /**
   * Defines percentile lines and the shaded
   * P10–P90 statistical uncertainty region.
   */
  readonly chartSeries: FinancialChartSeries[] = [
    {
      label: 'P10',
      color: '#64748b',
      dashArray: '5 4',
      strokeWidth: 2,
      bandToLabel: 'P90',
      bandColor: '#2563eb'
    },
    {
      label: 'P25',
      color: '#7c3aed',
      strokeWidth: 2
    },
    {
      label: 'P50 — Median',
      color: '#2563eb',
      strokeWidth: 3.5
    },
    {
      label: 'P75',
      color: '#0d9488',
      strokeWidth: 2
    },
    {
      label: 'P90',
      color: '#475569',
      dashArray: '5 4',
      strokeWidth: 2
    },
    {
      label: 'Savings target',
      color: '#d97706',
      dashArray: '8 5',
      strokeWidth: 2
    }
  ];

  /**
   * Converts annual simulation percentiles into
   * financial chart data and includes the savings target.
   */
  readonly chartPoints = computed<FinancialChartPoint[]>(() => {
    const result = this.result();

    if (!result) {
      return [];
    }

    return result.annualPercentiles.map(year => ({
      age: year.age,
      values: [
        year.p10,
        year.p25,
        year.p50,
        year.p75,
        year.p90,
        result.savingsTarget
      ]
    }));
  });

  /**
   * Calculates the number of paths that finished
   * below the configured retirement savings target.
   */
  readonly unsuccessfulSimulations = computed(() => {
    const result = this.result();

    return result
      ? result.simulationCount - result.successfulSimulations
      : 0;
  });

  /**
   * Calculates the percentage of simulated paths
   * that did not reach the retirement savings target.
   */
  readonly unsuccessfulProbability = computed(() => {
    const result = this.result();

    return result
      ? 100 - result.successProbabilityPercent
      : 0;
  });

  constructor() {
    // Prevent results from being displayed under
    // financial settings that have subsequently changed.
    this.form.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.result.set(null);

        this.error.set('');
      });
  }

  /**
   * Resolves the retirement plan selected by the user.
   */
  selectedPlan(): SavedRetirementPlan | null {
    const id = this.form.controls.planId.value;

    return this.plans().find(
      plan => plan.id === id
    ) ?? null;
  }

  /**
   * Validates simulation parameters and submits
   * a statistical analysis request to the backend.
   */
  async runSimulation(): Promise<void> {
    if (this.loading()) {
      return;
    }

    this.error.set('');

    this.result.set(null);

    const plan = this.selectedPlan();

    if (!plan) {
      this.error.set(
        'Select a retirement plan first.'
      );

      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();

      this.error.set(
        'Check the simulation settings and valid input ranges.'
      );

      return;
    }

    const settings = this.form.getRawValue();

    if (
      !Number.isFinite(settings.savingsTarget) ||
      !Number.isFinite(settings.annualVolatilityPercent)
    ) {
      this.error.set(
        'Enter valid numeric simulation settings.'
      );

      return;
    }

    if (!Number.isInteger(settings.simulationCount)) {
      this.error.set(
        'Simulation count must be a whole number.'
      );

      return;
    }

    if (!Number.isInteger(settings.seed)) {
      this.error.set(
        'The random seed must be a whole number.'
      );

      return;
    }

    if (
      plan.assumptions.annualReturnPercent < -50 ||
      plan.assumptions.annualReturnPercent > 30
    ) {
      this.error.set(
        'Monte Carlo analysis requires an expected annual ' +
        'return between -50% and 30%.'
      );

      return;
    }

    const request: MonteCarloSimulationRequest = {
      assumptions: { ...plan.assumptions },

      savingsTarget: settings.savingsTarget,

      annualVolatilityPercent:
        settings.annualVolatilityPercent,

      simulationCount: settings.simulationCount,

      seed: settings.seed,

      useParallel: settings.useParallel
    };

    this.loading.set(true);

    try {
      const response =
        await this.simulationService.simulate(request);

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
   * Restores the default reproducible simulation settings
   * while preserving the selected retirement strategy.
   */
  resetSettings(): void {
    if (this.loading()) {
      return;
    }

    this.form.reset({
      planId: this.form.controls.planId.value,
      savingsTarget: 1_000_000,
      annualVolatilityPercent: 15,
      simulationCount: 10_000,
      seed: 42,
      useParallel: true
    });

    this.result.set(null);

    this.error.set('');
  }

  /**
   * Converts simulation API failures into
   * readable financial analysis feedback.
   */
  private getErrorMessage(
    exception: unknown
  ): string {
    if (exception instanceof HttpErrorResponse) {
      switch (exception.status) {
        case 0:
          return 'Unable to connect to the WealthPath API.';

        case 400:
          return 'Invalid simulation settings or financial assumptions.';

        case 401:
          return 'Your session may have expired. Renew it under My account.';

        case 403:
          return 'You do not have permission to execute this simulation.';

        case 429:
          return 'Too many requests. Please try again shortly.';

        default:
          return 'The server could not complete the simulation.';
      }
    }

    return 'An unexpected application error occurred.';
  }
}