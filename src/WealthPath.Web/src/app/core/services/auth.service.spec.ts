import {
  provideHttpClient
} from '@angular/common/http';

import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { TestBed } from '@angular/core/testing';

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { AuthService } from './auth.service';

import {
  AuthCredentials,
  AuthTokenResponse
} from '../models/auth';

describe('AuthService', () => {
  let auth: AuthService;

  let http: HttpTestingController;

  const credentials: AuthCredentials = {
    email: 'test@example.test',
    password: 'ExamplePassword123!'
  };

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
   * Establishes a synthetic authenticated session
   * without contacting the real Identity API.
   */
  async function signIn(
    user: AuthCredentials = credentials,
    tokens: AuthTokenResponse = initialTokens
  ): Promise<void> {
    const operation = auth.login(user);

    const request = http.expectOne(
      '/api/auth/login?useCookies=false'
    );

    expect(request.request.method).toBe('POST');

    expect(request.request.body).toEqual(user);

    request.flush(tokens);

    await operation;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    auth = TestBed.inject(AuthService);

    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();

    vi.restoreAllMocks();
  });

  /**
   * Verifies that authentication state begins empty.
   */
  it('starts without an authenticated session', () => {
    expect(auth.isAuthenticated()).toBe(false);

    expect(auth.getAccessToken()).toBeNull();

    expect(auth.expiresAt()).toBeNull();

    expect(auth.email()).toBe('');
  });

  /**
   * Verifies account registration without
   * automatically establishing a user session.
   */
  it('registers a user without signing in', async () => {
    const operation = auth.register(credentials);

    const request = http.expectOne(
      '/api/auth/register'
    );

    expect(request.request.method).toBe('POST');

    expect(request.request.body).toEqual(
      credentials
    );

    request.flush(null);

    await operation;

    expect(auth.isAuthenticated()).toBe(false);

    expect(auth.getAccessToken()).toBeNull();
  });

  /**
   * Verifies login and server-provided
   * access token expiration tracking.
   */
  it('establishes a session and calculates expiration', async () => {
    const now = 1_800_000_000_000;

    vi.spyOn(Date, 'now')
      .mockReturnValue(now);

    await signIn();

    expect(auth.isAuthenticated()).toBe(true);

    expect(auth.email()).toBe(credentials.email);

    expect(auth.getAccessToken())
      .toBe(initialTokens.accessToken);

    expect(auth.expiresAt())
      .toBe(now + 900_000);
  });

  /**
   * Verifies that local logout removes credentials
   * and invalidates the previous session version.
   */
  it('clears authentication state when signing out', async () => {
    await signIn();

    const version = auth.getSessionVersion();

    auth.logout();

    expect(auth.isAuthenticated()).toBe(false);

    expect(auth.email()).toBe('');

    expect(auth.getAccessToken()).toBeNull();

    expect(auth.expiresAt()).toBeNull();

    expect(auth.isCurrentSession(version))
      .toBe(false);
  });

  /**
   * Verifies that successful token renewal replaces
   * the access token and refresh token.
   */
  it('renews the authenticated session', async () => {
    await signIn();

    const operation = auth.refresh();

    const request = http.expectOne(
      '/api/auth/refresh'
    );

    expect(request.request.method).toBe('POST');

    expect(request.request.body).toEqual({
      refreshToken: initialTokens.refreshToken
    });

    request.flush(renewedTokens);

    await operation;

    expect(auth.isAuthenticated()).toBe(true);

    expect(auth.getAccessToken())
      .toBe(renewedTokens.accessToken);

    const nextRenewal = auth.refresh();

    const nextRequest = http.expectOne(
      '/api/auth/refresh'
    );

    expect(nextRequest.request.body).toEqual({
      refreshToken: renewedTokens.refreshToken
    });

    nextRequest.flush(renewedTokens);

    await nextRenewal;
  });

  /**
   * Verifies that concurrent refresh operations
   * share a single HTTP request.
   */
  it('coordinates concurrent token renewal requests', async () => {
    await signIn();

    const first = auth.refresh();

    const second = auth.refresh();

    const third = auth.refresh();

    const request = http.expectOne(
      '/api/auth/refresh'
    );

    request.flush(renewedTokens);

    await Promise.all([
      first,
      second,
      third
    ]);

    expect(auth.getAccessToken())
      .toBe(renewedTokens.accessToken);

    http.expectNone('/api/auth/refresh');
  });

  /**
   * Verifies that access tokens are renewed
   * before their expiration time.
   */
  it('automatically renews an expiring access token', async () => {
    const startedAt = 1_800_000_000_000;

    const clock = vi.spyOn(Date, 'now')
      .mockReturnValue(startedAt);

    await signIn();

    clock.mockReturnValue(
      startedAt + 800_000
    );

    expect(
      await auth.getFreshAccessToken()
    ).toBe(initialTokens.accessToken);

    http.expectNone('/api/auth/refresh');

    clock.mockReturnValue(
      startedAt + 850_000
    );

    const operation = auth.getFreshAccessToken();

    const request = http.expectOne(
      '/api/auth/refresh'
    );

    request.flush(renewedTokens);

    expect(await operation)
      .toBe(renewedTokens.accessToken);
  });

  /**
   * Verifies that a rejected refresh token
   * terminates the current local session.
   */
  it('signs out when the refresh token is rejected', async () => {
    await signIn();

    const operation = auth.refresh();

    const rejection = expect(operation)
      .rejects.toMatchObject({
        status: 401
      });

    http.expectOne('/api/auth/refresh')
      .flush(null, {
        status: 401,
        statusText: 'Unauthorized'
      });

    await rejection;

    expect(auth.isAuthenticated()).toBe(false);

    expect(auth.getAccessToken()).toBeNull();

    expect(auth.email()).toBe('');
  });

  /**
   * Verifies that temporary backend failures do
   * not unnecessarily destroy the local session.
   */
  it('preserves the session after a temporary refresh failure', async () => {
    await signIn();

    const operation = auth.refresh();

    const rejection = expect(operation)
      .rejects.toMatchObject({
        status: 503
      });

    http.expectOne('/api/auth/refresh')
      .flush(null, {
        status: 503,
        statusText: 'Service Unavailable'
      });

    await rejection;

    expect(auth.isAuthenticated()).toBe(true);

    expect(auth.getAccessToken())
      .toBe(initialTokens.accessToken);

    const retry = auth.refresh();

    http.expectOne('/api/auth/refresh')
      .flush(renewedTokens);

    await retry;

    expect(auth.getAccessToken())
      .toBe(renewedTokens.accessToken);
  });

  /**
   * Verifies that an outdated refresh response cannot
   * overwrite another user's authenticated session.
   */
  it('rejects stale refresh responses after an account switch', async () => {
    await signIn();

    const refresh = auth.refresh();

    const rejection = expect(refresh)
      .rejects.toMatchObject({
        status: 401
      });

    const oldRequest = http.expectOne(
      '/api/auth/refresh'
    );

    const anotherUser: AuthCredentials = {
      email: 'another@example.test',
      password: 'AnotherPassword123!'
    };

    const anotherTokens: AuthTokenResponse = {
      tokenType: 'Bearer',
      accessToken: 'another-access-token',
      refreshToken: 'another-refresh-token',
      expiresIn: 900
    };

    auth.logout();

    await signIn(
      anotherUser,
      anotherTokens
    );

    oldRequest.flush(renewedTokens);

    await rejection;

    expect(auth.isAuthenticated()).toBe(true);

    expect(auth.email()).toBe(anotherUser.email);

    expect(auth.getAccessToken())
      .toBe(anotherTokens.accessToken);
  });

  /**
   * Verifies that an authentication response cannot
   * establish a session after logout has occurred.
   */
  it('rejects a stale login response after logout', async () => {
    const operation = auth.login(credentials);

    const rejection = expect(operation)
      .rejects.toMatchObject({
        status: 401
      });

    const request = http.expectOne(
      '/api/auth/login?useCookies=false'
    );

    auth.logout();

    request.flush(initialTokens);

    await rejection;

    expect(auth.isAuthenticated()).toBe(false);

    expect(auth.getAccessToken()).toBeNull();

    expect(auth.email()).toBe('');
  });
});