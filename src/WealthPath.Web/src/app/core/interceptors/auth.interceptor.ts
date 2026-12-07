import {
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
  HttpHandlerFn
} from '@angular/common/http';

import { inject } from '@angular/core';

import {
  catchError,
  defer,
  from,
  switchMap,
  tap,
  throwError
} from 'rxjs';

import {
  AuthService
} from '../services/auth.service';

/**
 * Determines whether a request targets one of
 * WealthPath's protected financial API endpoints.
 *
 * Only relative application API URLs are eligible
 * to receive authentication credentials.
 */
function isProtectedRequest(
  request: HttpRequest<unknown>
): boolean {
  return /^\/api\/(?:plans|retirement)(?:[/?]|$)/
    .test(request.url);
}

/**
 * Creates a consistent error for requests associated
 * with an authentication session that has ended.
 */
function unauthorizedError(): HttpErrorResponse {
  return new HttpErrorResponse({
    status: 401,
    statusText: 'Unauthorized',
    error: {
      message: 'The authentication session has ended.'
    }
  });
}

/**
 * Sends an authenticated request and prevents successful
 * responses from an outdated session reaching its consumer.
 */
function sendAuthenticatedRequest(
  request: HttpRequest<unknown>,
  next: HttpHandlerFn,
  auth: AuthService,
  version: number,
  token: string
) {
  if (!auth.isCurrentSession(version)) {
    return throwError(() =>
      unauthorizedError()
    );
  }

  const authenticatedRequest = request.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  });

  return next(authenticatedRequest).pipe(
    tap(() => {
      if (!auth.isCurrentSession(version)) {
        throw unauthorizedError();
      }
    })
  );
}

/**
 * Applies centralized authentication to protected
 * financial requests and coordinates token renewal.
 *
 * A rejected access token triggers at most one
 * authenticated retry for the original request.
 */
export const authInterceptor: HttpInterceptorFn = (
  request,
  next
) => {
  if (!isProtectedRequest(request)) {
    return next(request);
  }

  const auth = inject(AuthService);

  const version = auth.getSessionVersion();

  return defer(() =>
    from(auth.getFreshAccessToken(version))
  ).pipe(
    switchMap(token =>
      sendAuthenticatedRequest(
        request,
        next,
        auth,
        version,
        token
      ).pipe(
        catchError((exception: unknown) => {
          if (
            !(exception instanceof HttpErrorResponse) ||
            exception.status !== 401 ||
            !auth.isCurrentSession(version)
          ) {
            return throwError(() => exception);
          }

          return from(
            auth.getFreshAccessToken(
              version,
              token
            )
          ).pipe(
            switchMap(renewedToken =>
              sendAuthenticatedRequest(
                request,
                next,
                auth,
                version,
                renewedToken
              ).pipe(
                catchError((retryError: unknown) => {
                  if (
                    retryError instanceof HttpErrorResponse &&
                    retryError.status === 401
                  ) {
                    auth.expireSessionIfCurrent(
                      version,
                      renewedToken
                    );
                  }

                  return throwError(() => retryError);
                })
              )
            )
          );
        })
      )
    )
  );
};
