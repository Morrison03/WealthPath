import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';

import {
  Component,
  computed,
  inject,
  input,
  signal
} from '@angular/core';

import {
  SavedRetirementPlan
} from '../../core/models/retirement-plan';

import {
  RetirementProjectionResponse
} from '../../core/models/retirement-projection';

import {
  RetirementProjectionService
} from '../../core/services/retirement-projection.service';

import {
  FinancialChartPoint,
  FinancialChartSeries,
  FinancialLineChart
} from '../../shared/charts/financial-line-chart';

/**
 * Displays retirement projections and annual financial
 * analysis for an authenticated user's saved retirement plan.
 */
@Component({
  selector: 'app-projections',
  standalone: true,
  imports: [
    CurrencyPipe,
    FinancialLineChart
  ],
  templateUrl: './projections.html',
  styleUrl: './projections.css'
})
export class Projections {
  private readonly projectionService = inject(
    RetirementProjectionService
  );

  readonly plans = input.required<
    readonly SavedRetirementPlan[]
  >();

  readonly selectedPlanId = signal('');

  readonly projection = signal<
    RetirementProjectionResponse | null
  >(null);

  readonly loading = signal(false);

  readonly error = signal('');

  readonly selectedPlan = computed(() =>
    this.plans().find(
      plan => plan.id === this.selectedPlanId()
    ) ?? null
  );

  readonly chartSeries: FinancialChartSeries[] = [
    {
      label: 'Projected balance',
      color: '#2563eb'
    },
    {
      label: 'Inflation-adjusted balance',
      color: '#0d9488'
    }
  ];

  /**
   * Converts backend annual projections into chart data.
   */
  readonly chartPoints = computed<FinancialChartPoint[]>(() =>
    (this.projection()?.annualProjections ?? [])
      .map(year => ({
        age: year.age,
        values: [
          year.balance,
          year.inflationAdjustedBalance
        ]
      }))
  );

  /**
   * Separates the projected balance into its financial sources.
   */
  readonly composition = computed(() => {
    const result = this.projection();

    if (!result) {
      return [];
    }

    return [
      {
        label: 'Initial savings',
        amount: result.initialSavings,
        color: '#94a3b8'
      },
      {
        label: 'Employee contributions',
        amount: result.totalEmployeeContributions,
        color: '#2563eb'
      },
      {
        label: 'Employer contributions',
        amount: result.totalEmployerContributions,
        color: '#7c3aed'
      },
      {
        label: 'Investment growth',
        amount: result.totalInvestmentGrowth,
        color: '#0d9488'
      }
    ];
  });

  /**
   * Changes the active retirement plan and clears stale results.
   */
  selectPlan(planId: string): void {
    if (this.loading()) {
      return;
    }

    this.selectedPlanId.set(planId);
    this.projection.set(null);
    this.error.set('');
  }

  /**
   * Requests a financial projection from the authenticated API.
   */
  async calculate(): Promise<void> {
    if (this.loading()) {
      return;
    }

    const plan = this.selectedPlan();

    if (!plan) {
      this.error.set('Select a retirement plan first.');
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.projection.set(null);

    try {
      const result =
        await this.projectionService.getProjection(plan.id);

      this.projection.set(result);
    } catch (exception: unknown) {
      this.error.set(this.getErrorMessage(exception));
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Converts projection API failures into user-facing messages.
   */
  private getErrorMessage(exception: unknown): string {
    if (exception instanceof HttpErrorResponse) {
      switch (exception.status) {
        case 0:
          return 'Unable to connect to the WealthPath API.';

        case 400:
          return 'The retirement plan contains invalid assumptions.';

        case 401:
          return 'Your session may have expired. Renew it under My account.';

        case 403:
          return 'You do not have permission to access this plan.';

        case 404:
          return 'The selected retirement plan is no longer available.';

        case 429:
          return 'Too many requests. Please try again shortly.';

        default:
          return 'The server could not calculate the projection.';
      }
    }

    return 'An unexpected application error occurred.';
  }
}