import type { ApiEnv } from '@lingo/config';
import type { CookieOptions, Response } from 'express';

type AuthCookies = {
  accessToken: string;
  refreshToken: string;
};

export const ACCESS_TOKEN_COOKIE_NAME = 'lingo_access_token';
export const REFRESH_TOKEN_COOKIE_NAME = 'lingo_refresh_token';

function createCookieOptions(env: ApiEnv): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    path: '/',
  };
}

export function setAuthCookies(
  response: Response,
  env: ApiEnv,
  cookies: AuthCookies,
) {
  const options = createCookieOptions(env);

  response.cookie(ACCESS_TOKEN_COOKIE_NAME, cookies.accessToken, {
    ...options,
    maxAge: env.ACCESS_TOKEN_TTL_MINUTES * 60_000,
  });
  response.cookie(REFRESH_TOKEN_COOKIE_NAME, cookies.refreshToken, {
    ...options,
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60_000,
  });
}

export function clearAuthCookies(response: Response, env: ApiEnv) {
  const options = createCookieOptions(env);

  response.clearCookie(ACCESS_TOKEN_COOKIE_NAME, options);
  response.clearCookie(REFRESH_TOKEN_COOKIE_NAME, options);
}
