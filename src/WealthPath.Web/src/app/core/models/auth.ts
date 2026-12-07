/**
 * Credentials submitted to the WealthPath authentication API.
 */
export interface AuthCredentials {
  email: string;
  password: string;
}

/**
 * Authentication tokens issued by ASP.NET Core Identity.
 */
export interface AuthTokenResponse {
  tokenType: string;
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
}