import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';

import {
  Component,
  computed,
  inject,
  input,
  output,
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

type OverviewDestination =
  | 'plans'
  | 'projections'
  | 'monte-carlo'
  | 'comparison';

interface ProjectionSnapshot {
  planId: string;
  updatedAt: string;
  data: RetirementProjectionResponse;
}

/**
 * Presents a selected retirement strategy and its
 * calculated financial outlook within the user workspace.
 */
@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [
    CurrencyPipe,
    FinancialLineChart
  ],
  templateUrl: './overview.html',
  styleUrl: './overview.css'
})
export class Overview {
  private readonly projectionService = inject(
    RetirementProjectionService
  );

  readonly plans = input.required<
    readonly SavedRetirementPlan[]
  >();

  readonly loaded = input(false);

  readonly navigateTo = output<OverviewDestination>();

  readonly selectedPlanId = signal('');

  readonly loading = signal(false);

  readonly error = signal('');

  private readonly snapshot = signal<
    ProjectionSnapshot | null
  >(null);

  /**
   * Resolves the selected strategy, defaulting to the
   * first available saved retirement plan.
   */
  readonly selectedPlan = computed(() => {
    const plans = this.plans();

    return plans.find(
      plan => plan.id === this.selectedPlanId()
    ) ?? plans[0] ?? null;
  });

  /**
   * Exposes financial results only when they belong
   * to the currently selected version of a strategy.
   */
  readonly projection = computed(() => {
    const snapshot = this.snapshot();
    const plan = this.selectedPlan();

    if (
      !snapshot ||
      !plan ||
      snapshot.planId !== plan.id ||
      snapshot.updatedAt !== plan.updatedAt
    ) {
      return null;
    }

    return snapshot.data;
  });

  readonly totalPlans = computed(() =>
    this.plans().length
  );

  readonly monthlySavings = computed(() => {
    const projection = this.projection();

    if (!projection) {
      return null;
    }

    return projection.monthlyContribution +
      projection.monthlyEmployerContribution;
  });

  readonly chartSeries: FinancialChartSeries[] = [
    {
      label: 'Projected balance',
      color: '#2563eb'
    },
    {
      label: 'Inflation-adjusted balance',
      color: '#0d9488',
      dashArray: '8 5'
    }
  ];

  /**
   * Converts annual API results into reusable
   * financial chart data.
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
   * Changes the active retirement strategy and
   * removes results associated with the old selection.
   */
  selectPlan(planId: string): void {
    if (this.loading()) {
      return;
    }

    if (!this.plans().some(plan => plan.id === planId)) {
      return;
    }

    this.selectedPlanId.set(planId);
    this.snapshot.set(null);
    this.error.set('');
  }

  /**
   * Retrieves the financial outlook for the
   * selected saved retirement strategy.
   */
  async calculateOverview(): Promise<void> {
    if (this.loading()) {
      return;
    }

    const plan = this.selectedPlan();

    if (!plan) {
      this.error.set('Create a retirement plan first.');
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.snapshot.set(null);

    try {
      const projection =
        await this.projectionService.getProjection(
          plan.id
        );

      this.snapshot.set({
        planId: plan.id,
        updatedAt: plan.updatedAt,
        data: projection
      });
    } catch (exception: unknown) {
      this.error.set(
        this.getErrorMessage(exception)
      );
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Opens a financial workspace feature.
   */
  openPage(destination: OverviewDestination): void {
    this.navigateTo.emit(destination);
  }

  /**
   * Converts projection request failures into
   * readable user feedback.
   */
  private getErrorMessage(exception: unknown): string {
    if (exception instanceof HttpErrorResponse) {
      switch (exception.status) {
        case 0:
          return 'Unable to connect to the WealthPath API.';

        case 400:
          return 'The selected retirement plan contains invalid assumptions.';

        case 401:
          return 'Your session may have expired. Renew it under My account.';

        case 403:
          return 'You do not have permission to access this plan.';

        case 404:
          return 'The selected retirement plan is no longer available.';

        case 429:
          return 'Too many requests. Please try again shortly.';

        default:
          return 'The server could not calculate your retirement outlook.';
      }
    }

    return 'An unexpected application error occurred.';
  }
}
