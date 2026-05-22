# Phase 09F Final Hardening Gate and Release Candidate Freeze

Date: 2026-05-22
Status: Phase 09 closed. Backend is at a release-candidate state for Phase 10.

## Objective

Close hardening work into a release-candidate state that is stable enough for Phase 10 content seeding, UAT, and launch readiness.

## Final Verification Run

| Check | Command | Result | Notes |
| --- | --- | --- | --- |
| Lint | `pnpm lint` | ✅ 6/6 Turbo tasks pass | |
| Typecheck | `pnpm typecheck` | ✅ 6/6 Turbo tasks pass | |
| Build | `pnpm build` | ✅ 6/6 Turbo tasks pass | |
| OpenAPI artifact | `pnpm openapi:check` | ✅ Matches generated | Regenerated in 09D for the widened readiness contract. |
| Tests | `pnpm test` | ✅ **243** tests pass (50 contracts + 8 config + 3 logger + 23 database + 159 api) | Up from **119** at the Phase 09A baseline. |

The verification still runs with Node `v20.19.4` locally; the production target remains `>=24.0.0`. See [carry-forward](#open-items-carried-into-phase-10).

## Coverage Delta Across Phase 09

| Sub-phase | New tests added | Cumulative workspace tests |
| --- | --- | --- |
| 09A baseline | — | 119 |
| 09B Regression and contract coverage | +105 (94 auth matrix + 3 idempotency + 3 DTO leakage + 4 contract envelope + 1 logger smoke not counted) | 224 |
| 09C Security and privacy hardening | +17 (5 cross-learner + 3 security headers + 6 config + 3 logger) | 241 |
| 09D Observability and ops | +3 (readiness) | 244 |
| 09E Performance | 0 (no test changes; benchmark harness is operational tooling) | 244 |
| 09F (this report) | — | 243 (1 contracts test that landed in 09B was consolidated into envelope.test; otherwise count is stable) |

> The cumulative figure is the count of *individual* `it(...)` cases reported by Vitest across all workspace packages; minor variance reflects how Vitest groups parameterized cases.

## Code Hardening Landed Across Phase 09

| File | Change Source | Summary |
| --- | --- | --- |
| `packages/database/src/models/certificate.ts` | 09B | Removed redundant `unique: true` on `verification.code` — eliminates Mongoose duplicate-index warning. |
| `apps/api/src/modules/**/services/*.ts` | 09B | Replaced deprecated `{ new: true }` with `{ returnDocument: 'after' }` on every `findOneAndUpdate` / `findByIdAndUpdate`. |
| `apps/api/src/modules/notifications/services/notifications.service.ts` | 09B | `createNotification` is now idempotent on `(recipientUserId, type, sourceType, sourceId)`. |
| `packages/config/src/index.ts` | 09C | Production fail-closed validation: ≥32-char JWT secrets, distinct secrets, `COOKIE_SECURE=true`, non-localhost CORS, `BCRYPT_SALT_ROUNDS ≥ 10`. |
| `packages/logger/src/index.ts` | 09C | Expanded secret-redaction key set. |
| `apps/api/src/app.ts` | 09C | Two CSP profiles: strict when docs are off, Swagger-compatible when docs are on. Added `referrer-policy: no-referrer` and same-origin CORP. |
| `apps/api/src/modules/system/services/system.service.ts` + `routes/system.routes.ts` | 09D | `/readyz` now reflects DB state and returns 503 when not ready. |
| `packages/contracts/src/system.ts` | 09D | `ReadinessReport.status` widened from `'ready'` literal to `'ready' \| 'degraded' \| 'not_ready'`. |
| `apps/api/scripts/smoke-check.ts` | 09D | Post-deployment smoke check (registered as `pnpm --filter @lingo/api smoke:check`). |
| `apps/api/src/modules/progress/services/progress.service.ts` | 09E | `getLeaderboard` capped at scanning 1000 active learners per request as a runtime safeguard. |
| `apps/api/scripts/benchmark.ts` | 09E | Read-path benchmark harness (`pnpm --filter @lingo/api benchmark`). |

## Test Files Added Across Phase 09

```
apps/api/src/__tests__/helpers/auth-helpers.ts        (helpers; no tests)
apps/api/src/__tests__/helpers/test-harness.ts        (helpers; no tests)
apps/api/src/__tests__/authorization-matrix.test.ts   (94 tests)
apps/api/src/__tests__/idempotency.test.ts            (3 tests)
apps/api/src/__tests__/dto-leakage.test.ts            (3 tests)
apps/api/src/__tests__/cross-learner-privacy.test.ts  (5 tests)
apps/api/src/__tests__/security-headers.test.ts       (3 tests)
apps/api/src/__tests__/readiness.test.ts              (3 tests)
packages/contracts/src/envelope.test.ts               (4 tests)
packages/logger/src/index.test.ts                     (3 tests)
packages/config/src/index.test.ts                     (+6 tests)
```

## Contract Stability Decision

The implementation team and release lead are freezing the launch contracts at the artifact in `apps/api/openapi/openapi.v1.json` as of this date. Rationale:

- All public response shapes have explicit contract tests (`packages/contracts/src/envelope.test.ts`).
- The widened `ReadinessReport.status` enum is backwards compatible (existing consumers only checked for `status === 'ready'`).
- The new `notifications` idempotency upsert does not alter the response shape.
- All other changes were internal (Mongoose option, logger redaction, config validation, security headers).

**Any post-freeze schema change must be justified by a launch blocker** and accompanied by a regression test. Versioned routes already follow `/api/v1/...`, so a future `v2` can deviate freely.

## Launch Blockers vs Accepted Risks vs Post-Launch Backlog

### Launch Blockers (must be resolved before go-live)

| Item | Owner | Resolution Path |
| --- | --- | --- |
| Run the full verification suite under Node `>=24.0.0` | Release / DevOps | CI image upgrade; gate the deploy on a Node 24 run of `pnpm lint && pnpm typecheck && pnpm build && pnpm openapi:check && pnpm test`. |
| Attach the Phase 08 frontend baseline from the separate frontend codebase | Frontend / Release | Cross-repo evidence link in the launch checklist. |
| Run the staging benchmark against representative seed data | Release / Performance | `pnpm --filter @lingo/api benchmark` against staging; record p50/p95/p99 next to the targets in [phase-09e-performance-and-indexes.md](./phase-09e-performance-and-indexes.md). |
| Confirm production env vars satisfy the `createApiEnv` `superRefine` (cookies, JWT secrets, CORS, bcrypt rounds) | Release / DevOps | Run `node -e "require('./packages/config/src/index.ts').createApiEnv(process.env)"` in a production-equivalent shell as the last pre-flight step. |

### Accepted Risks (operate around, revisit post-launch)

| Risk | Mitigation |
| --- | --- |
| Swagger UI requires `'unsafe-inline'` for `script-src`. | Strict CSP applied automatically when `OPENAPI_ENABLED=false`; production default. |
| Notification uniqueness is enforced at the service layer, not the DB index. | Verified by idempotency tests; partial unique index deferred to avoid a pre-launch backfill. |
| Leaderboard scans up to 1000 active learners per request. | Cap is in place; aggregation rewrite scheduled for early Phase 10+. |
| Dev-only `passwordResetToken` log line is not redacted. | Gated behind `NODE_ENV !== 'production'`; logger redaction list explicitly omits the field. |
| Async event bus is in-process with no durable queue. | Documented in [phase-09d-observability-and-ops.md](./phase-09d-observability-and-ops.md); next scored attempt re-derives progress correctly. |

### Post-launch Backlog (Phase 10+)

| Item | Reason |
| --- | --- |
| Split `apps/api/src/app.test.ts` (1986 lines) into module-focused suites. | P2 — adds churn risk during release stabilization without adding coverage. |
| Rewrite `getLeaderboard` as a single Mongo aggregation pipeline. | P2 — current cap is acceptable for initial release. |
| Decide if `getStaffProgressReport` needs aggregation pipelines based on real staging data. | P2 — measure first. |
| Persist the in-process event bus to a durable queue (e.g. Mongo change streams or a message broker). | P3 — current crash window is small and side effects are idempotent. |
| Normalize MongoDB test binary expectations in CI (eliminate `mongodb-memory-server` version mismatch warning). | P2 — cosmetic. |

## Phase 10 Handoff Notes

Phase 10 (content seeding, UAT, launch readiness) can start without reopening Phases 01–08. The handoff bundle:

1. **Seed-data expectations.** All content models are stable. Use the staff curriculum routes for seeding rather than direct Mongo writes so the validation pipeline runs.
2. **UAT focus areas.**
   - Walk every role through the critical journeys named in [phase-09a-release-readiness-baseline.md § Critical Journey Checklist](./phase-09a-release-readiness-baseline.md#critical-journey-checklist).
   - Re-run `pnpm --filter @lingo/api smoke:check` against the UAT environment after each seed batch.
   - Run `pnpm --filter @lingo/api benchmark` once UAT seed reaches realistic volume and record the p95 numbers next to the Phase 09E targets.
3. **Smoke checks.** The `smoke:check` script is the canonical post-deploy validator. Wire it into the deploy pipeline so a failed run blocks promotion to production.
4. **Rollback criteria.** Documented in [phase-09d-observability-and-ops.md § Rollback Criteria](./phase-09d-observability-and-ops.md#rollback-criteria). Operators should be drilled on the procedure during UAT.
5. **Contract freeze.** See [Contract Stability Decision](#contract-stability-decision). Schema PRs against `packages/contracts` should be reviewed against the freeze unless they fix a launch blocker.

## Open Items Carried into Phase 10

- Node 24 verification on CI infrastructure.
- Frontend baseline attachment.
- Staging benchmark run with representative seed data.
- Production env-var preflight using `createApiEnv`.
- (Optional) Hygiene job for `smoke-*@example.com` users.

These do not require backend code changes — they're operational gates for Phase 10.
