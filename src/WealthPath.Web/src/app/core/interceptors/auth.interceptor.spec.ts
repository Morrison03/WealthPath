import {
  HttpClient,
  provideHttpClient,
  withInterceptors
} from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { TestBed } from '@angular/core/testing';

import { firstValueFrom } from 'rxjs';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { authInterceptor } from './auth.interceptor';

import {
  AuthService
} from '../services/auth.service';

import {
  AuthTokenResponse
} from '../models/auth';

describe('authInterceptor', () => {
  let auth: AuthService;

  let client: HttpClient;

  let http: HttpTestingController;

  const initialTokens: AuthTokenResponse = {
    tokenType: 'Bearer',
    accessToken: 'initial-access-token',
    refreshToken: 'initial-refresh-token',
    expiresIn: 900
  };

  const renewedTokens: AuthTokenResponse = {
    tokenType: 'Bearer',
    accessToken: 'renewed-access-token',
    refreshToken: 'renewed-refresh-token',
    expiresIn: 900
  };

  /**
   * Allows promise-based authentication operations
   * to complete before inspecting queued HTTP requests.
   */
  async function settleRequests(): Promise<void> {
    await new Promise<void>(resolve =>
      setTimeout(resolve, 0)
    );
  }

  /**
   * Establishes an authenticated session through
   * the configured HTTP testing pipeline.
   */
  async function signIn(): Promise<void> {
    const operation = auth.login({
      email: 'test@example.test',
      password: 'ExamplePassword123!'
    });

    const request = http.expectOne(
      '/api/auth/login?useCookies=false'
    );

    expect(
      request.request.headers.has('Authorization')
    ).toBe(false);

    request.flush(initialTokens);

    await operation;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(
          withInterceptors([
            authInterceptor
          ])
        ),

        provideHttpClientTesting()
      ]
    });

    auth = TestBed.inject(AuthService);

    client = TestBed.inject(HttpClient);

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();

    vi.restoreAllMocks();
  });

  /**
   * Verifies centralized authorization headers
   * on protected financial requests.
   */
  it('attaches the current bearer token to financial requests', async () => {
    await signIn();

    const operation = firstValueFrom(
      client.get('/api/plans')
    );

    await settleRequests();

    const request = http.expectOne('/api/plans');

    expect(
      request.request.headers.get('Authorization')
    ).toBe('Bearer initial-access-token');

    request.flush([]);

    expect(await operation).toEqual([]);
  });

  /**
   * Verifies that the interceptor does not disclose
   * authentication credentials to unrelated URLs.
   */
  it('excludes public and external URLs from authentication', async () => {
    await signIn();

    const publicOperation = firstValueFrom(
      client.get('/health')
    );

    const publicRequest = http.expectOne('/health');

    expect(
      publicRequest.request.headers.has('Authorization')
    ).toBe(false);

    publicRequest.flush('Healthy');

    await publicOperation;

    const externalUrl =
      'https://example.test/api/plans';

    const externalOperation = firstValueFrom(
      client.get(externalUrl)
    );

    const externalRequest = http.expectOne(
      externalUrl
    );

    expect(
      externalRequest.request.headers.has('Authorization')
    ).toBe(false);

    externalRequest.flush({});

    await externalOperation;
  });

  /**
   * Verifies that protected requests cannot
   * proceed without an authenticated session.
   */
  it('rejects protected requests without a session', async () => {
    const operation = firstValueFrom(
      client.get('/api/plans')
    );

    await expect(operation)
      .rejects.toMatchObject({
        status: 401
      });

    http.expectNone('/api/plans');

    http.expectNone('/api/auth/refresh');
  });

  /**
   * Verifies automatic renewal and refresh
   * coordination across concurrent API requests.
   */
  it('renews an expiring session once for concurrent requests', async () => {
    const startedAt = 1_800_000_000_000;

    const clock = vi.spyOn(Date, 'now')
      .mockReturnValue(startedAt);

    await signIn();

    clock.mockReturnValue(
      startedAt + 850_000
    );

    const first = firstValueFrom(
      client.get('/api/plans')
    );

    const second = firstValueFrom(
      client.get('/api/plans/test-id/projection')
    );

    await settleRequests();

    http.expectNone('/api/plans');

    http.expectNone(
      '/api/plans/test-id/projection'
    );

    const refresh = http.expectOne(
      '/api/auth/refresh'
    );

    expect(
      refresh.request.headers.has('Authorization')
    ).toBe(false);

    refresh.flush(renewedTokens);

    await settleRequests();

    const firstRequest = http.expectOne(
      '/api/plans'
    );

    const secondRequest = http.expectOne(
      '/api/plans/test-id/projection'
    );

    expect(
      firstRequest.request.headers.get('Authorization')
    ).toBe('Bearer renewed-access-token');

    expect(
      secondRequest.request.headers.get('Authorization')
    ).toBe('Bearer renewed-access-token');

    firstRequest.flush([]);

    secondRequest.flush({
      projectedBalance: 100000
    });

    await Promise.all([
      first,
      second
    ]);

    http.expectNone('/api/auth/refresh');
  });

  /**
   * Verifies a single retry after an access
   * token is rejected by the protected API.
   */
  it('refreshes and retries a rejected access token', async () => {
    await signIn();

    const operation = firstValueFrom(
      client.get('/api/plans')
    );

    await settleRequests();

    const original = http.expectOne(
      '/api/plans'
    );

    original.flush(null, {
      status: 401,
      statusText: 'Unauthorized'
    });

    const refresh = http.expectOne(
      '/api/auth/refresh'
    );

    expect(refresh.request.body).toEqual({
      refreshToken: initialTokens.refreshToken
    });

    refresh.flush(renewedTokens);

    await settleRequests();

    const retry = http.expectOne(
      '/api/plans'
    );

    expect(
      retry.request.headers.get('Authorization')
    ).toBe('Bearer renewed-access-token');

    retry.flush([]);

    expect(await operation).toEqual([]);

    expect(auth.isAuthenticated()).toBe(true);

    http.expectNone('/api/auth/refresh');
  });

  /**
   * Verifies that repeated authentication rejection
   * cannot create an infinite retry loop.
   */
  it('ends the session when the retried request is unauthorized', async () => {
    await signIn();

    const operation = firstValueFrom(
      client.get('/api/plans')
    );

    const rejection = expect(operation)
      .rejects.toMatchObject({
        status: 401
      });

    await settleRequests();

    http.expectOne('/api/plans')
      .flush(null, {
        status: 401,
        statusText: 'Unauthorized'
      });

    http.expectOne('/api/auth/refresh')
      .flush(renewedTokens);

    await settleRequests();

    http.expectOne('/api/plans')
      .flush(null, {
        status: 401,
        statusText: 'Unauthorized'
      });

    await rejection;

    expect(auth.isAuthenticated()).toBe(false);

    expect(auth.getAccessToken()).toBeNull();

    http.expectNone('/api/plans');

    http.expectNone('/api/auth/refresh');
  });

  /**
   * Verifies that authorization failures do not
   * cause unnecessary authentication refresh requests.
   */
  it('does not renew the session after a forbidden response', async () => {
    await signIn();

    const operation = firstValueFrom(
      client.get('/api/plans')
    );

    const rejection = expect(operation)
      .rejects.toMatchObject({
        status: 403
      });

    await settleRequests();

    http.expectOne('/api/plans')
      .flush(null, {
        status: 403,
        statusText: 'Forbidden'
      });

    await rejection;

    expect(auth.isAuthenticated()).toBe(true);

    http.expectNone('/api/auth/refresh');
  });

  /**
   * Verifies that financial responses from
   * an ended session are not delivered successfully.
   */
  it('rejects outdated financial responses after logout', async () => {
    await signIn();

    const operation = firstValueFrom(
      client.get('/api/plans')
    );

    const rejection = expect(operation)
      .rejects.toMatchObject({
        status: 401
      });

    await settleRequests();

    const request = http.expectOne(
      '/api/plans'
    );

    auth.logout();

    request.flush([
      {
        id: 'private-plan'
      }
    ]);

    await rejection;

    expect(auth.isAuthenticated()).toBe(false);

    http.expectNone('/api/auth/refresh');
  });

  /**
   * Verifies that a delayed unauthorized response
   * reuses an already renewed token instead of
   * initiating another refresh operation.
   */
  it('reuses renewed tokens for delayed unauthorized responses', async () => {
    await signIn();

    const first = firstValueFrom(
      client.get('/api/plans')
    );

    const second = firstValueFrom(
      client.get('/api/plans/test-id/projection')
    );

    await settleRequests();

    const firstOriginal = http.expectOne(
      '/api/plans'
    );

    const secondOriginal = http.expectOne(
      '/api/plans/test-id/projection'
    );

    firstOriginal.flush(null, {
      status: 401,
      statusText: 'Unauthorized'
    });

    http.expectOne('/api/auth/refresh')
      .flush(renewedTokens);

    await settleRequests();

    const firstRetry = http.expectOne(
      '/api/plans'
    );

    firstRetry.flush([]);

    await first;

    secondOriginal.flush(null, {
      status: 401,
      statusText: 'Unauthorized'
    });

    await settleRequests();

    http.expectNone('/api/auth/refresh');

    const secondRetry = http.expectOne(
      '/api/plans/test-id/projection'
    );

    expect(
      secondRetry.request.headers.get('Authorization')
    ).toBe('Bearer renewed-access-token');

    secondRetry.flush({
      projectedBalance: 100000
    });

    expect(await second).toEqual({
      projectedBalance: 100000
    });
  });
});
