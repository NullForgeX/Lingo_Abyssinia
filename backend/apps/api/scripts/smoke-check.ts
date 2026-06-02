/**
 * Post-deployment smoke check.
 *
 * Run after a deploy against the targeted environment:
 *   BASE_URL=https://api.staging.example.com tsx scripts/smoke-check.ts
 *
 * The smoke check exercises read-only health/readiness probes plus a disposable
 * learner round-trip (register, fetch /me, list notifications, fetch dashboard).
 * It deliberately avoids mutating shared production data: the learner it creates
 * is identified by a one-off timestamped email that should be cleaned up by the
 * environment's regular hygiene job.
 *
 * Exits with status 1 on any failure. Logs are one JSON line per probe.
 */

const baseUrl = (process.env.BASE_URL ?? 'http://127.0.0.1:4000').replace(/\/$/, '');
const useSeedDemo = process.env.SMOKE_USE_SEED_DEMO === 'true';
const probeEmail =
  process.env.SMOKE_USER_EMAIL ??
  (useSeedDemo ? 'learner@lingoabyssinia.com' : `smoke-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`);
const probePassword = process.env.SMOKE_USER_PASSWORD ?? (useSeedDemo ? 'LaunchDemo123!' : 'SmokeProbe123!');

type ProbeResult = {
  name: string;
  url: string;
  method: string;
  status: number;
  durationMs: number;
  ok: boolean;
  detail?: unknown;
};

const results: ProbeResult[] = [];
let cookieHeader: string | null = null;

function logProbe(result: ProbeResult) {
  results.push(result);
  console.log(
    JSON.stringify({
      level: result.ok ? 'info' : 'error',
      scope: 'smoke.check',
      ...result,
    }),
  );
}

function collectCookies(response: Response) {
  // Node fetch exposes set-cookie in lowercase. `getSetCookie` exists in undici 5.27+.
  const header = response.headers as unknown as {
    getSetCookie?: () => string[];
    get(name: string): string | null;
  };
  const list =
    typeof header.getSetCookie === 'function'
      ? header.getSetCookie.call(header)
      : header.get('set-cookie')
        ? [header.get('set-cookie') as string]
        : [];

  if (list.length === 0) {
    return;
  }

  cookieHeader = list
    .map((cookie) => cookie.split(';', 1)[0]?.trim())
    .filter(Boolean)
    .join('; ');
}

async function probe(name: string, path: string, init?: RequestInit & { expect?: number[] }) {
  const url = `${baseUrl}${path}`;
  const method = (init?.method ?? 'GET').toUpperCase();
  const startedAt = Date.now();
  let response: Response | undefined;
  let detail: unknown;

  try {
    response = await fetch(url, {
      ...init,
      headers: {
        accept: 'application/json',
        ...(cookieHeader ? { cookie: cookieHeader } : {}),
        ...(init?.body ? { 'content-type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
    detail = await response.clone().json().catch(() => undefined);
    collectCookies(response);
  } catch (error) {
    logProbe({
      name,
      url,
      method,
      status: 0,
      durationMs: Date.now() - startedAt,
      ok: false,
      detail: { error: error instanceof Error ? error.message : String(error) },
    });
    return undefined;
  }

  const acceptable = init?.expect ?? [200];
  const ok = acceptable.includes(response.status);

  logProbe({
    name,
    url,
    method,
    status: response.status,
    durationMs: Date.now() - startedAt,
    ok,
    detail: ok ? undefined : detail,
  });

  return response;
}

async function main() {
  await probe('healthz', '/healthz');
  await probe('readyz', '/readyz', { expect: [200, 503] });

  await probe('auth.register', '/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email: probeEmail, password: probePassword }),
    expect: [200, 409],
  });

  // If register returned 409 (email already exists), follow up with login so we still get a session.
  await probe('auth.login', '/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: probeEmail, password: probePassword }),
    expect: [200, 401, 403],
  });

  await probe('auth.me', '/api/v1/auth/me');
  await probe('learning.languages', '/api/v1/learning/languages', {
    expect: useSeedDemo ? [200] : [200, 401],
  });
  await probe('learning.dashboard', '/api/v1/learning/dashboard');
  await probe('notifications.list', '/api/v1/notifications');

  // Best-effort logout to clean up the session.
  await probe('auth.logout', '/api/v1/auth/logout', {
    method: 'POST',
    expect: [200, 401, 204],
  });

  const failed = results.filter((result) => !result.ok);

  console.log(
    JSON.stringify({
      level: failed.length === 0 ? 'info' : 'error',
      scope: 'smoke.check',
      summary: {
        totalProbes: results.length,
        failedProbes: failed.length,
        baseUrl,
      },
    }),
  );

  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(
    JSON.stringify({
      level: 'error',
      scope: 'smoke.check',
      message: 'Smoke check crashed before completion.',
      error: error instanceof Error ? error.message : String(error),
    }),
  );
  process.exit(1);
});
