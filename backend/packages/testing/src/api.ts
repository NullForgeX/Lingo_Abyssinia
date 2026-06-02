type ResponseWithCookies = {
  headers: Record<string, string | string[] | undefined>;
};

export function getSetCookieHeaders(response: ResponseWithCookies) {
  const cookies = response.headers['set-cookie'];

  if (Array.isArray(cookies)) {
    return cookies;
  }

  return cookies ? [cookies] : [];
}

export function createCookieHeader(cookies: string[]) {
  return cookies.map((cookie) => cookie.split(';', 1)[0]).join('; ');
}
