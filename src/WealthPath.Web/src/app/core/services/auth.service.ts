import {
  HttpClient,
  HttpErrorResponse
} from '@angular/common/http';

import {
  computed,
  inject,
  Injectable,
  signal
} from '@angular/core';

import { firstValueFrom } from 'rxjs';

import {
  AuthCredentials,
  AuthTokenResponse
} from '../models/auth';

interface AuthSession {
  tokens: AuthTokenResponse;
  expiresAt: number;
}

interface PendingRefresh {
  version: number;
  promise: Promise<void>;
}

/**
 * Manages authenticated sessions, token expiration,
 * coordinated renewal, and authentication state.
 */
@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly session = signal<AuthSession | null>(null);

  private readonly currentEmail = signal('');

  private readonly renewalBufferMilliseconds = 60_000;

  private sessionVersion = 0;

  private pendingRefresh: PendingRefresh | null = null;

  readonly email = this.currentEmail.asReadonly();

  readonly isAuthenticated = computed(() =>
    this.session() !== null
  );

  readonly expiresAt = computed(() =>
    this.session()?.expiresAt ?? null
  );

  /**
   * Registers a new WealthPath account.
   */
  async register(
    credentialsOrEmail: AuthCredentials | string,
    password?: string
  ): Promise<void> {
    const credentials = this.resolveCredentials(
      credentialsOrEmail,
      password
    );

    await firstValueFrom(
      this.http.post<void>(
        '/api/auth/register',
        credentials
      )
    );
  }

  /**
   * Authenticates a user and establishes a new session.
   * Previous asynchronous authentication operations
   * cannot overwrite the newly established session.
   */
  async login(
    credentialsOrEmail: AuthCredentials | string,
    password?: string
  ): Promise<void> {
    const credentials = this.resolveCredentials(
      credentialsOrEmail,
      password
    );

    this.logout();

    const version = this.sessionVersion;

    const startedAt = Date.now();

    const response = await firstValueFrom(
      this.http.post<AuthTokenResponse>(
        '/api/auth/login?useCookies=false',
        credentials
      )
    );

    if (version !== this.sessionVersion) {
      throw this.unauthorizedError();
    }

    const session = this.createSession(
      response,
      startedAt
    );

    this.currentEmail.set(credentials.email);
    this.session.set(session);
  }

  /**
   * Renews the current authenticated session.
   * Concurrent callers share one refresh request.
   */
  async refresh(): Promise<void> {
    const version = this.sessionVersion;

    const session = this.requireSession(version);

    const existing = this.pendingRefresh;

    if (existing?.version === version) {
      return existing.promise;
    }

    const promise = this.performRefresh(
      session,
      version
    );

    this.pendingRefresh = {
      version,
      promise
    };

    const clearPending = (): void => {
      if (this.pendingRefresh?.promise === promise) {
        this.pendingRefresh = null;
      }
    };

    void promise.then(clearPending, clearPending);

    return promise;
  }

  /**
   * Requests renewed access and refresh tokens.
   * Authentication rejection clears only the session
   * associated with the original refresh request.
   */
  private async performRefresh(
    session: AuthSession,
    version: number
  ): Promise<void> {
    const startedAt = Date.now();

    try {
      const response = await firstValueFrom(
        this.http.post<AuthTokenResponse>(
          '/api/auth/refresh',
          {
            refreshToken: session.tokens.refreshToken
          }
        )
      );

      if (
        version !== this.sessionVersion ||
        this.session() !== session
      ) {
        throw this.unauthorizedError();
      }

      this.session.set(
        this.createSession(response, startedAt)
      );
    } catch (exception: unknown) {
      if (
        exception instanceof HttpErrorResponse &&
        [400, 401, 403].includes(exception.status) &&
        version === this.sessionVersion &&
        this.session() === session
      ) {
        this.logout();
      }

      throw exception;
    }
  }

  /**
   * Obtains a valid access token, renewing the session
   * when its token is approaching expiration or has
   * been rejected by the financial API.
   */
  async getFreshAccessToken(
    version: number = this.sessionVersion,
    rejectedToken?: string
  ): Promise<string> {
    const session = this.requireSession(version);

    const pending = this.pendingRefresh;

    if (pending?.version === version) {
      await pending.promise;
    } else {
      const expiresSoon =
        Date.now() + this.renewalBufferMilliseconds >=
        session.expiresAt;

      const tokenRejected =
        rejectedToken !== undefined &&
        session.tokens.accessToken === rejectedToken;

      if (expiresSoon || tokenRejected) {
        await this.refresh();
      }
    }

    return this.requireSession(version)
      .tokens.accessToken;
  }

  /**
   * Returns the current access token for compatibility
   * with existing authentication consumers.
   */
  getAccessToken(): string | null {
    return this.session()?.tokens.accessToken ?? null;
  }

  /**
   * Identifies the current authentication lifecycle.
   * The identifier changes whenever a session ends
   * or a new login begins.
   */
  getSessionVersion(): number {
    return this.sessionVersion;
  }

  /**
   * Determines whether an operation still belongs
   * to the currently authenticated session.
   */
  isCurrentSession(version: number): boolean {
    return (
      version === this.sessionVersion &&
      this.session() !== null
    );
  }

  /**
   * Ends a rejected session only when the associated
   * access token is still the current token.
   */
  expireSessionIfCurrent(
    version: number,
    accessToken: string
  ): void {
    if (
      this.isCurrentSession(version) &&
      this.getAccessToken() === accessToken
    ) {
      this.logout();
    }
  }

  /**
   * Removes local authentication information and
   * invalidates pending authentication operations.
   */
  logout(): void {
    this.sessionVersion++;

    this.pendingRefresh = null;

    this.session.set(null);

    this.currentEmail.set('');
  }

  /**
   * Ensures an operation belongs to an active session.
   */
  private requireSession(version: number): AuthSession {
    const session = this.session();

    if (
      version !== this.sessionVersion ||
      session === null
    ) {
      throw this.unauthorizedError();
    }

    return session;
  }

  /**
   * Creates a session using the server-provided
   * token lifetime without assuming a JWT format.
   */
  private createSession(
    tokens: AuthTokenResponse,
    startedAt: number
  ): AuthSession {
    if (
      !tokens ||
      !tokens.accessToken ||
      !tokens.refreshToken ||
      tokens.tokenType?.toLowerCase() !== 'bearer' ||
      !Number.isFinite(tokens.expiresIn) ||
      tokens.expiresIn <= 0
    ) {
      throw new Error(
        'The authentication response is invalid.'
      );
    }

    return {
      tokens,
      expiresAt: startedAt + tokens.expiresIn * 1000
    };
  }

  /**
   * Supports both credential-object and email/password
   * authentication calls.
   */
  private resolveCredentials(
    credentialsOrEmail: AuthCredentials | string,
    password?: string
  ): AuthCredentials {
    return typeof credentialsOrEmail === 'string'
      ? {
          email: credentialsOrEmail,
          password: password ?? ''
        }
      : credentialsOrEmail;
  }

  /**
   * Creates a consistent unauthorized-session error.
   */
  private unauthorizedError(): HttpErrorResponse {
    return new HttpErrorResponse({
      status: 401,
      statusText: 'Unauthorized',
      error: {
        message: 'An active authentication session is required.'
      }
    });
  }
}