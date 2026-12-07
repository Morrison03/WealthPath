import { HttpClient } from '@angular/common/http';

import {
  inject,
  Injectable
} from '@angular/core';

import { firstValueFrom } from 'rxjs';

import {
  ScenarioComparisonRequest,
  ScenarioComparisonResponse
} from '../models/scenario-comparison';

/**
 * Provides comparative financial analysis
 * through the WealthPath scenario comparison API.
 */
@Injectable({
  providedIn: 'root'
})
export class ScenarioComparisonService {
  private readonly http = inject(HttpClient);

  /**
   * Compares saved retirement strategies using
   * shared statistical simulation settings.
   */
  async compare(
    request: ScenarioComparisonRequest
  ): Promise<ScenarioComparisonResponse> {
    return firstValueFrom(
      this.http.post<ScenarioComparisonResponse>(
        '/api/plans/compare',
        request
      )
    );
  }
}