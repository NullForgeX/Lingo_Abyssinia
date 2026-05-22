# Phase 09C Security, Authorization, and Privacy Hardening

Date: 2026-05-22
Status: Complete for backend.

## Objective

Verify that implemented features enforce role boundaries, session security, data visibility, input validation, and safe logging consistently across the full platform, and close the gaps that the audit surfaced.

## Authorization Matrix Snapshot

Every protected route group is now exercised by `apps/api/src/__tests__/authorization-matrix.test.ts` with explicit allow/deny coverage. The matrix below is the authoritative expectation that those tests assert.

| Route group | Anonymous | Learner | Content Manager | System Admin | Suspended | Revoked Session |
| --- | --- | --- | --- | --- | --- | --- |
| `GET /api/v1/auth/me` | 401 | 200 | 200 | 200 | 401 | 401 |
| `GET /api/v1/auth/profile` | 401 | 200 | 200 | 200 | 401 | 401 |
| `PATCH /api/v1/auth/profile` | 401 | 200 | 200 | 200 | 401 | 401 |
| `GET /api/v1/auth/sessions` | 401 | 200 | 200 | 200 | 401 | 401 |
| `DELETE /api/v1/auth/sessions/others` | 401 | 200 | 200 | 200 | 401 | 401 |
| `GET /api/v1/admin/users[...]` (`system_admin` only) | 401 | 403 | 403 | 200 | 401 | 401 |
| `GET /api/v1/content/...` (curriculum staff) | 401 | 403 | 200 | 200 | 401 | 401 |
| `POST /api/v1/content/languages` etc. | 401 | 403 | 200 | 200 | 401 | 401 |
| `GET /api/v1/learning/...` (learner only) | 401 | 200 | 403 | 403 | 401 | 401 |
| `GET /api/v1/reports/progress` (staff reports) | 401 | 403 | 200 | 200 | 401 | 401 |
| `GET /api/v1/community/threads` | 401 | 200 | 200 | 200 | 401 | 401 |
| `POST /api/v1/community/threads` (learners only) | 401 | 200 | 403 | 403 | 401 | 401 |
| `POST /api/v1/community/threads/:id/moderation` | 401 | 403 | 200* | 200* | 401 | 401 |
| `GET /api/v1/notifications[...]` | 401 | 200 | 200 | 200 | 401 | 401 |

\* 404 when the thread does not exist; role enforcement still verified before lookup.

Suspended users automatically have their active sessions revoked on the next protected request (verified in tests). Admin-initiated session revocation is also covered.

## Cross-Learner Privacy Boundaries

`apps/api/src/__tests__/cross-learner-privacy.test.ts` verifies that learner B cannot:

- View learner A's attempts, attempt results, or abandon them.
- View learner A's certificate detail.
- Mark learner A's notifications as read.
- See learner A's attempts/certificates/notifications in their own list endpoints.

## Code Changes Landed in This Sub-phase

| Area | Change | Reason |
| --- | --- | --- |
| `packages/config/src/index.ts` | Added `superRefine` production guards: JWT secrets ≥ 32 chars, secrets must differ, `COOKIE_SECURE=true`, non-localhost `CORS_ORIGINS`, `BCRYPT_SALT_ROUNDS ≥ 10`. | Fail-closed in production when any of these are missing or misconfigured. Non-production behavior is unchanged. |
| `packages/logger/src/index.ts` | Expanded `SENSITIVE_KEYS` redaction set to also cover `newPassword`, `currentPassword`, `accessToken`, `tokenHash`, `secret`, `apiKey`. | Defense-in-depth against accidental secret/PII logging. The development-only `passwordResetToken` field is intentionally **not** redacted; production already gates that log line behind `NODE_ENV !== 'production'`. |
| `apps/api/src/app.ts` | Replaced single Helmet CSP profile with two profiles: a Swagger-compatible profile when `OPENAPI_ENABLED=true`, and a strict profile (`script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`) when docs are off. Added `crossOriginResourcePolicy` and `referrerPolicy: no-referrer`. | Production runs with docs disabled and now drops `'unsafe-inline'` from `script-src` automatically. Staging/local still serve Swagger UI without breaking. |
| `apps/api/src/modules/notifications/services/notifications.service.ts` | Already updated in 09B; called out here because notification dedup is also a privacy control (prevents fan-out of stale notifications on retry). | See [phase-09b-regression-and-contract-coverage.md](./phase-09b-regression-and-contract-coverage.md). |

## New Tests Landed in This Sub-phase

| File | Tests | Coverage |
| --- | --- | --- |
| `apps/api/src/__tests__/cross-learner-privacy.test.ts` | 5 | Cross-learner denial across attempts, certificate detail, notifications, listing endpoints. |
| `apps/api/src/__tests__/security-headers.test.ts` | 3 | Strict CSP when docs are off, Swagger-compatible CSP when docs are on, no Express fingerprint. |
| `packages/config/src/index.test.ts` | +6 | Production fail-closed: short secrets, identical secrets, `COOKIE_SECURE=false`, localhost CORS, weak bcrypt, plus an explicit assertion that local env still accepts dev-grade values. |
| `packages/logger/src/index.test.ts` | 3 | Recursive redaction of sensitive keys at every nesting depth, preservation of dev-only password reset token, Error object serialization. |

## Security Review Checklist

| Area | Status | Notes |
| --- | --- | --- |
| `requireRole` placement on every protected router | ✅ | All protected routers either apply `requireRole` at the router level or per-handler. Verified by the authorization matrix. |
| Learner cross-user access denial | ✅ | All learner endpoints filter by `learnerId` on the queried resource. Verified by cross-learner privacy tests. |
| Staff DTOs stay aggregate / no answer keys in learner DTOs | ✅ | Confirmed in [`phase-09b-regression-and-contract-coverage.md`](./phase-09b-regression-and-contract-coverage.md) via `dto-leakage.test.ts`. |
| Token lifetime defaults | ✅ | Access token 15 min, refresh 30 d, password reset 30 min. Configurable per env. |
| Refresh token rotation | ✅ | Covered in `app.test.ts` (`rotates refresh tokens in place and rejects stale refresh cookies`). |
| Logout + session revocation | ✅ | Covered in `app.test.ts` (logout, change password, revoke other sessions, revoke owned session). |
| Suspension revokes sessions | ✅ | Covered in `app.test.ts` and `authorization-matrix.test.ts`. |
| Password reset revokes prior sessions | ✅ | Covered in `app.test.ts`. |
| Production secret strength + cookie security | ✅ | Now enforced by `createApiEnv` `superRefine`. Verified in `packages/config/src/index.test.ts`. |
| CORS origins not defaulting to localhost in production | ✅ | Enforced by config; production parse throws when `CORS_ORIGINS` is unset or all-localhost. |
| Rate limiting on sensitive auth endpoints | ✅ | `register`, `login`, `password-reset/request`, `password-reset/confirm`, and `password-change` each have a dedicated `createRateLimiter` instance. Skipped in tests as required. |
| Security headers (Helmet) | ✅ | Strict CSP without `'unsafe-inline'` when docs are off, no-referrer policy, same-origin CORP, `x-powered-by` disabled. |
| Logger secret redaction | ✅ | Expanded set covers passwords, refresh/access tokens, generic `token`/`secret`/`apiKey`, cookie/authorization headers. |
| User-generated content limits | ✅ | All forum/notification/profile body fields use `trim` + `maxlength` in the Mongoose schemas. The API is content-only (no server-side HTML rendering); XSS surface is at the client tier. |

## Accepted Risks

| Risk | Mitigation | Owner |
| --- | --- | --- |
| Swagger UI requires `'unsafe-inline'` for `script-src` when enabled. | CSP strictness is environment-gated. Production runs with `OPENAPI_ENABLED=false` by default and gets the strict profile automatically. | Release / DevOps |
| Notification model does not enforce uniqueness at the index level on `(recipientUserId, type, sourceType, sourceId)`. | The service layer deduplicates via `updateOne(... { upsert: true })`. Adding a partial unique index requires backfill consideration before launch and is tracked for post-launch. | Backend |
| Dev-only password reset token log line still emits the raw token. | Gated by `NODE_ENV !== 'production'`. The logger does **not** redact this field so existing dev/test flows can recover the token. | Backend |

## Verification

- `pnpm lint`, `pnpm typecheck`, `pnpm build`: all pass.
- `pnpm openapi:check`: passes — generated artifact matches committed spec.
- `pnpm test`: **240 tests pass** across config (8), contracts (50), database (23), logger (3), api (156).
