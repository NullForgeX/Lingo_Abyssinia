/**
 * Read-path benchmark harness for hot routes.
 *
 * Usage:
 *   BASE_URL=https://api.staging.example.com \
 *   SMOKE_USER_EMAIL=bench@example.com SMOKE_USER_PASSWORD='...' \
 *   BENCH_CONCURRENCY=10 BENCH_DURATION_MS=15000 \
 *   tsx scripts/benchmark.ts
 *
 * The harness fires concurrent GET requests at a fixed set of read-only routes
 * and records p50/p95/p99 latency and throughput per route. It is a smoke-grade
 * benchmark — not a load test — and is meant to validate that critical routes
 * meet the initial release latency target on representative fixture data.
 *
 * Target latencies (Phase 09E):
 *   /healthz, /readyz              < 50ms p95
 *   /api/v1/learning/dashboard     < 500ms p95
 *   /api/v1/learning/languages     < 300ms p95
 *   /api/v1/notifications          < 300ms p95
 *   /api/v1/reports/progress       < 800ms p95 (staff role)
 */

const baseUrl = (process.env.BASE_URL ?? 'http://127.0.0.1:4000').replace(/\/$/, '');
const concurrency = Number(process.env.BENCH_CONCURRENCY ?? 10);
const durationMs = Number(process.env.BENCH_DURATION_MS ?? 15_000);

const learnerEmail = process.env.SMOKE_USER_EMAIL ?? 'learner-bench@example.com';
const learnerPassword = process.env.SMOKE_USER_PASSWORD ?? 'BenchProbe123!';
const staffEmail = process.env.BENCH_STAFF_EMAIL;
const staffPassword = process.env.BENCH_STAFF_PASSWORD;

type RouteSpec = {
  name: string;
  path: string;
  cookie: 'learner' | 'staff' | 'none';
  targetP95Ms: number;
};

const routes: RouteSpec[] = [
  { name: 'healthz', path: '/healthz', cookie: 'none', targetP95Ms: 50 },
  { name: 'readyz', path: '/readyz', cookie: 'none', targetP95Ms: 50 },
  { name: 'learning.languages', path: '/api/v1/learning/languages', cookie: 'learner', targetP95Ms: 300 },
  { name: 'learning.dashboard', path: '/api/v1/learning/dashboard', cookie: 'learner', targetP95Ms: 500 },
  { name: 'notifications.list', path: '/api/v1/notifications', cookie: 'learner', targetP95Ms: 300 },
  { name: 'reports.progress', path: '/api/v1/reports/progress', cookie: 'staff', targetP95Ms: 800 },
];

async function loginCookie(email: string, password: string) {
  const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (response.status !== 200) {
    return null;
  }

  const headerWithCookies = response.headers as unknown as {
    getSetCookie?: () => string[];
    get(name: string): string | null;
  };
  const list =
    typeof headerWithCookies.getSetCookie === 'function'
      ? headerWithCookies.getSetCookie.call(headerWithCookies)
      : headerWithCookies.get('set-cookie')
        ? [headerWithCookies.get('set-cookie') as string]
        : [];

  return list
    .map((cookie) => cookie.split(';', 1)[0]?.trim())
    .filter(Boolean)
    .join('; ');
}

async function runRoute(route: RouteSpec, cookieHeader: string | null) {
  const samples: number[] = [];
  const startedAt = Date.now();
  let errors = 0;

  async function worker() {
    while (Date.now() - startedAt < durationMs) {
      const ts = performance.now();
      try {
        const response = await fetch(`${baseUrl}${route.path}`, {
          headers: cookieHeader ? { cookie: cookieHeader } : {},
        });
        if (response.status >= 500) {
          errors += 1;
        }
        await response.arrayBuffer();
      } catch {
        errors += 1;
      }
      samples.push(performance.now() - ts);
    }
  }

  await Promise.all(
    Array.from({ length: concurrency }, () => worker()),
  );

  samples.sort((a, b) => a - b);
  const pick = (percentile: number) => {
    if (samples.length === 0) {
      return null;
    }
    const index = Math.min(samples.length - 1, Math.floor((percentile / 100) * samples.length));
    return Number(samples[index].toFixed(2));
  };
  const elapsed = (Date.now() - startedAt) / 1000;

  return {
    route: route.name,
    path: route.path,
    samples: samples.length,
    errors,
    rps: Number((samples.length / Math.max(elapsed, 0.001)).toFixed(2)),
    p50: pick(50),
    p95: pick(95),
    p99: pick(99),
    targetP95Ms: route.targetP95Ms,
    overTarget: pick(95) !== null && (pick(95) as number) > route.targetP95Ms,
  };
}

async function main() {
  const learnerCookie = await loginCookie(learnerEmail, learnerPassword);
  const staffCookie = staffEmail && staffPassword ? await loginCookie(staffEmail, staffPassword) : null;

  console.log(
    JSON.stringify({
      level: 'info',
      scope: 'benchmark',
      message: 'Starting benchmark',
      baseUrl,
      concurrency,
      durationMs,
      learnerCookie: Boolean(learnerCookie),
      staffCookie: Boolean(staffCookie),
    }),
  );

  for (const route of routes) {
    const cookie = route.cookie === 'learner' ? learnerCookie : route.cookie === 'staff' ? staffCookie : null;
    if (route.cookie !== 'none' && !cookie) {
      console.log(
        JSON.stringify({
          level: 'warn',
          scope: 'benchmark',
          message: 'Skipping route — no cookie available',
          route: route.name,
        }),
      );
      continue;
    }

    const result = await runRoute(route, cookie);
    console.log(
      JSON.stringify({
        level: result.overTarget ? 'warn' : 'info',
        scope: 'benchmark',
        ...result,
      }),
    );
  }
}

main().catch((error) => {
  console.error(
    JSON.stringify({
      level: 'error',
      scope: 'benchmark',
      message: 'Benchmark crashed before completion.',
      error: error instanceof Error ? error.message : String(error),
    }),
  );
  process.exit(1);
});
