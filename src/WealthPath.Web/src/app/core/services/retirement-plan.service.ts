import { HttpClient } from '@angular/common/http';

import {
  inject,
  Injectable
} from '@angular/core';

import { firstValueFrom } from 'rxjs';

import {
  SavedRetirementPlan,
  SaveRetirementPlanRequest
} from '../models/retirement-plan';

/**
 * Provides persistent retirement plan management
 * through the WealthPath financial API.
 */
@Injectable({
  providedIn: 'root'
})
export class RetirementPlanService {
  private readonly http = inject(HttpClient);

  private readonly baseUrl = '/api/plans';

  /**
   * Retrieves retirement strategies belonging
   * to the authenticated user.
   */
  async getAll(): Promise<SavedRetirementPlan[]> {
    return firstValueFrom(
      this.http.get<SavedRetirementPlan[]>(
        this.baseUrl
      )
    );
  }

  /**
   * Retrieves an individual retirement strategy.
   */
  async getById(
    id: string
  ): Promise<SavedRetirementPlan> {
    return firstValueFrom(
      this.http.get<SavedRetirementPlan>(
        this.getPlanUrl(id)
      )
    );
  }

  /**
   * Creates a new persistent retirement strategy.
   */
  async create(
    request: SaveRetirementPlanRequest
  ): Promise<SavedRetirementPlan> {
    return firstValueFrom(
      this.http.post<SavedRetirementPlan>(
        this.baseUrl,
        request
      )
    );
  }

  /**
   * Updates an existing retirement strategy.
   */
  async update(
    id: string,
    request: SaveRetirementPlanRequest
  ): Promise<SavedRetirementPlan> {
    return firstValueFrom(
      this.http.put<SavedRetirementPlan>(
        this.getPlanUrl(id),
        request
      )
    );
  }

  /**
   * Permanently removes a retirement strategy.
   */
  async delete(id: string): Promise<void> {
    await firstValueFrom(
      this.http.delete<void>(
        this.getPlanUrl(id)
      )
    );
  }

  /**
   * Constructs an individual retirement plan URL.
   */
  private getPlanUrl(id: string): string {
    return `${this.baseUrl}/${encodeURIComponent(id)}`;
  }
}