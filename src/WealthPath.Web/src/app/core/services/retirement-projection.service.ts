import { HttpClient } from '@angular/common/http';

import {
  inject,
  Injectable
} from '@angular/core';

import { firstValueFrom } from 'rxjs';

import {
  RetirementProjectionResponse
} from '../models/retirement-projection';

/**
 * Retrieves calculated retirement projections
 * from the WealthPath financial API.
 */
@Injectable({
  providedIn: 'root'
})
export class RetirementProjectionService {
  private readonly http = inject(HttpClient);

  /**
   * Calculates the financial projection associated
   * with a saved retirement strategy.
   */
  async getProjection(
    planId: string
  ): Promise<RetirementProjectionResponse> {
    const id = encodeURIComponent(planId);

    return firstValueFrom(
      this.http.get<RetirementProjectionResponse>(
        `/api/plans/${id}/projection`
      )
    );
  }
}