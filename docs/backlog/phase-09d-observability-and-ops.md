# Phase 09D Observability, Reliability, and Operational Safeguards

Date: 2026-05-22
Status: Complete for backend.

## Objective

Make production behavior diagnosable and operationally safe without exposing sensitive data or requiring direct database inspection for normal troubleshooting.

## Code Changes Landed in This Sub-phase

| Area | Change | Reason |
| --- | --- | --- |
| `apps/api/src/modules/system/services/system.service.ts` | `getReadinessReport` now reflects actual database `readyState`: returns `ready` when connected (or when `DATABASE_URL` is unset for single-process deploys), `degraded` while connecting, and `not_ready` when disconnected. | The previous report always returned `status: 'ready'`. Load balancers and orchestrators relied on a signal that did not reflect reality. |
| `apps/api/src/modules/system/routes/system.routes.ts` | `GET /readyz` returns HTTP **503** when readiness status is not `ready`. | Standard probe contract for k8s-style readiness checks. Returning 200 while the DB is down would cause traffic to be routed to broken instances. |
| `packages/contracts/src/system.ts` | `ReadinessReportSchema.status` widened from `z.literal('ready')` to `z.enum(['ready', 'degraded', 'not_ready'])`. | Required to match the new readiness contract. OpenAPI artifact regenerated. |
| `apps/api/scripts/smoke-check.ts` (new) + `pnpm --filter @lingo/api smoke:check` (new script entry) | Post-deployment smoke check that exercises `/healthz`, `/readyz`, `auth.register`, `auth.login`, `auth.me`, `learning.dashboard`, `notifications.list`, and `auth.logout`. Failures exit non-zero and emit one JSON line per probe. | Operators previously had no repeatable post-deploy validation. |

## Observability Review

| Concern | Current behavior | Verdict |
| --- | --- | --- |
| Request IDs | `attachRequestContext` accepts inbound `x-request-id` and generates a UUID v4 when missing. All log lines emit the request id. | OK |
| Request logging | `requestLogger` emits one structured info line per completed response with `method`, `path`, `statusCode`, `durationMs`, `userId`, `role`. | OK |
| Error logging | `errorHandler` logs unhandled errors with the request id and the `originalUrl`. Validation and `AppError` are returned to the client without logging (to avoid noisy expected failures). | OK — explicit |
| Secret redaction | `packages/logger` redacts passwords, refresh/access tokens, generic `token`, `tokenHash`, `secret`, `apiKey`, cookies, and `authorization` recursively through any meta payload. Coverage tested in `packages/logger/src/index.test.ts`. | OK |
| Health endpoint | `/healthz` returns liveness `{ status: 'ok', timestamp }` regardless of DB state. Use for "is the process alive". | OK |
| Readiness endpoint | `/readyz` now returns 200/ready when DB is up (or DB is not configured), 503/not_ready when DB is configured but disconnected, 503/degraded while connecting. Verified by `apps/api/src/__tests__/readiness.test.ts`. | OK |
| Event bus / notifications | Each emitted event is logged with payload at info level. The `processScoredAttemptProgress` side-effect chain is idempotent on retry (see `idempotency.test.ts`). | OK |
| Notification side-effect idempotency | `createNotification` upserts on `(recipientUserId, type, sourceType, sourceId)` when those keys are present. Verified in `idempotency.test.ts`. Badge/certificate emissions are already guarded by `upsertedCount > 0`. | OK |
| Suspended-user session cleanup | `attach-auth-context` middleware revokes a suspended user's sessions on the next protected request. Verified in `authorization-matrix.test.ts`. | OK |

## Smoke Check Procedure

Run after every deploy (staging and production):

```bash
BASE_URL=https://api.example.com pnpm --filter @lingo/api smoke:check
```

Optional overrides:

- `SMOKE_USER_EMAIL` / `SMOKE_USER_PASSWORD` — pin the smoke probe to a pre-provisioned account instead of letting it self-register.

Each probe emits one JSON line. Failures exit non-zero so the deploy pipeline can gate on them. The smoke check:

1. Verifies `/healthz` returns 200.
2. Verifies `/readyz` returns 200 (`ready`) or 503 (`not_ready`/`degraded`) with structured detail.
3. Registers (or 409-then-logs-in) a disposable learner.
4. Reads `/api/v1/auth/me` to confirm session cookies were issued and accepted.
5. Reads `/api/v1/learning/dashboard` to confirm progress paths are reachable.
6. Reads `/api/v1/notifications` to confirm the engagement path is reachable.
7. Calls `/api/v1/auth/logout` as a best-effort session cleanup.

The smoke check is non-destructive in the sense that it never modifies pre-existing data. It does insert one ephemeral user per run; environments should retain a hygiene job that removes smoke users older than 24h.

## Operational Runbook

### Deployment Checks

Before promoting a build to production:

1. Run `pnpm install --frozen-lockfile` against the deployment artifact.
2. Run `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm openapi:check`, `pnpm test` — all must pass.
3. Confirm the production `apps/api/.env` sets:
   - `APP_ENV=production`
   - `NODE_ENV=production`
   - `JWT_ACCESS_SECRET` ≥ 32 chars
   - `JWT_REFRESH_SECRET` ≥ 32 chars and distinct from access secret
   - `COOKIE_SECURE=true`
   - `CORS_ORIGINS` set to actual production origins (no localhost defaults)
   - `BCRYPT_SALT_ROUNDS` ≥ 10
   - `OPENAPI_ENABLED=false` (default in production) — keeps Swagger UI off and tightens CSP
   - `DATABASE_URL` set to the production MongoDB
4. Roll one canary instance and run the smoke check against it.
5. Promote to the full fleet only if the canary smoke check exits 0.

### Backup and Restore Expectations

- The application stores all durable state in MongoDB. There is no other system of record.
- Operators must run **at least daily** full backups of the production MongoDB cluster, with at least 7 days of retention.
- Backups must be encrypted at rest. The dump location is operator-managed; this repository does not bake in a backup target.
- **Restore is rehearsed quarterly.** Procedure:
  1. Provision an isolated staging instance with the latest known-good schema.
  2. Restore the most recent backup into that instance.
  3. Point `DATABASE_URL` at the restored database and run `pnpm --filter @lingo/api smoke:check`.
  4. Confirm health, readiness, auth round-trip, dashboard, and notification reads succeed.
- If a restore is required after data loss, the same playbook applies. Coordinate with the on-call channel before flipping production traffic to the restored cluster.

### Rollback Criteria

Roll back the current release within 15 minutes if any of the following persist after the canary smoke check:

- `/readyz` returns 503 for more than 60 seconds.
- The smoke check fails on more than one probe across three consecutive runs.
- 5xx rate exceeds 5% for any user-facing route group.
- Auth (`POST /api/v1/auth/login` or `POST /api/v1/auth/register`) returns 5xx at a rate greater than 1%.
- Any structured log line emits a value at a field name listed in the redaction set (signals a logger bypass).

### Incident Triage Signals

When troubleshooting, the following structured fields are reliably present on every log line:

| Field | Meaning | Useful for |
| --- | --- | --- |
| `level` | `info` / `warn` / `error` | Severity filtering |
| `scope` | Logger scope (e.g. `api.requests`, `api.auth`, `api.event_bus`) | Subsystem isolation |
| `message` | Human-readable summary | Triage |
| `timestamp` | ISO 8601 | Correlation |
| `meta.requestId` | UUID v4 carried from `x-request-id` or generated | End-to-end request tracing |
| `meta.userId` | Authenticated user id, or `null` | User-scoped triage |
| `meta.role` | `learner` / `content_manager` / `system_admin` | Permission triage |
| `meta.method` / `meta.path` / `meta.statusCode` / `meta.durationMs` | On request lines | Latency and error rate |

Useful queries to keep in the incident playbook:

- `scope:"api.requests" AND meta.statusCode:>=500` — backend errors
- `scope:"api.requests" AND meta.statusCode:401 AND meta.path:"/api/v1/auth/me"` — token rejection storms
- `scope:"api.errors"` — unhandled internal failures
- `scope:"api.event_bus"` — async side-effect activity (progress, badges, certificates)

## New Tests Landed in This Sub-phase

| File | Tests | Coverage |
| --- | --- | --- |
| `apps/api/src/__tests__/readiness.test.ts` | 3 | `/readyz` returns 200/ready when DB is up, 200/ready when DB is unconfigured, 503/not_ready when DB is configured but disconnected. |

## Verification

- `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm openapi:check`, `pnpm test`: all pass.
- Test totals across the workspace are now **243** (config 8 + contracts 50 + database 23 + logger 3 + api 159).

## Accepted Risks / Carry-Forward

- The smoke check creates a one-off learner per run. Environments without a hygiene job will accumulate `smoke-*@example.com` users over time. Operators must add a periodic cleanup or pin the smoke user via `SMOKE_USER_EMAIL`.
- The event bus emits async side effects in-process. There is no durable queue. A crash between scoring and notification dispatch can drop the notification, but the next scored attempt re-derives progress correctly. Durable queues are a Phase 10+ decision.
