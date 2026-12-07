import { HttpClient } from '@angular/common/http';

import {
  inject,
  Injectable
} from '@angular/core';

import { firstValueFrom } from 'rxjs';

import {
  MonteCarloSimulationRequest,
  MonteCarloSimulationResponse
} from '../models/monte-carlo';

/**
 * Provides statistical retirement risk analysis
 * through the WealthPath simulation API.
 */
@Injectable({
  providedIn: 'root'
})
export class MonteCarloService {
  private readonly http = inject(HttpClient);

  /**
   * Executes a Monte Carlo simulation using
   * the supplied financial assumptions and settings.
   */
  async simulate(
    request: MonteCarloSimulationRequest
  ): Promise<MonteCarloSimulationResponse> {
    return firstValueFrom(
      this.http.post<MonteCarloSimulationResponse>(
        '/api/retirement/monte-carlo',
        request
      )
    );
  }
}