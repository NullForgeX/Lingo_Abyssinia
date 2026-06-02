# Phase 09B Automated Regression and Contract Coverage

Date: 2026-05-22
Status: Complete for backend.

## Objective

Close the test-coverage gaps identified in [`phase-09a-release-readiness-baseline.md`](./phase-09a-release-readiness-baseline.md) so the implemented platform can be tuned safely during the remaining hardening sub-phases without regressing role boundaries, response envelopes, or learner-data privacy.

## Outcome

- Backend test count grew from **119** (Phase 09A baseline) to **148** without removing any existing coverage.
- A new module-focused `apps/api/src/__tests__/` suite covers the gap themes identified in 09A.
- Two Mongoose 9 warnings called out in 09A are eliminated.
- The notification creation path is now idempotent on retry where `sourceType` + `sourceId` are provided.

## Code Changes Landed in This Sub-phase

| Area | Change | Reason |
| --- | --- | --- |
| `packages/database/src/models/certificate.ts` | Removed redundant `unique: true` on `verification.code` inside the sub-schema; the explicit `index({ 'verification.code': 1 }, { unique: true })` remains the single source of truth. | Eliminates Mongoose duplicate-index warning reported in 09A. Uniqueness is still enforced. |
| `apps/api/src/modules/**/services/*.ts` | Replaced every `{ new: true, runValidators: true }` option with `{ returnDocument: 'after', runValidators: true }` on `findOneAndUpdate` / `findByIdAndUpdate`. | Eliminates Mongoose 9 deprecation warnings reported in 09A. Behavior is unchanged. |
| `apps/api/src/modules/notifications/services/notifications.service.ts` | `createNotification` now upserts on `(recipientUserId, type, sourceType, sourceId, deletedAt: null)` when both `sourceType` and `sourceId` are present, instead of unconditionally inserting. | Closes the operational gap where retries of `processScoredAttemptProgress` (or any other event re-emission) could double-create user-visible notifications. Bare notifications without a source remain insert-only. |

## New Tests Landed in This Sub-phase

| File | Coverage Area | Tests |
| --- | --- | --- |
| `apps/api/src/__tests__/authorization-matrix.test.ts` | Explicit denial-path matrix across every protected route group: anonymous, learner, content_manager, system_admin, suspended user, and admin-revoked session. | 94 |
| `apps/api/src/__tests__/idempotency.test.ts` | `processScoredAttemptProgress` re-processing must not duplicate progress, badges, certificates, or notifications. Direct `createNotification` calls with the same `(type, sourceType, sourceId)` must not duplicate. | 3 |
| `apps/api/src/__tests__/dto-leakage.test.ts` | Learner DTOs hide staff fields: `scoring.correctOptionIds`, `scoring.acceptedAnswers`, `publishState`, `deletedAt`, language `status`. | 3 |
| `packages/contracts/src/envelope.test.ts` | Standard error codes, success envelope, paginated envelope, and pagination query shape are frozen at the release contract. | 4 |
| `apps/api/src/__tests__/helpers/test-harness.ts` | Shared MongoDB harness setup used by the new suites. | n/a |
| `apps/api/src/__tests__/helpers/auth-helpers.ts` | Shared registration, role-elevation, and session-revocation helpers. | n/a |

## Coverage Mapping to Phase 09B Acceptance Criteria

| Acceptance Criterion | Where Covered |
| --- | --- |
| Positive-path coverage for critical workflows | Retained in `apps/api/src/app.test.ts` (28 integration tests). |
| Validation-error coverage | Existing app integration tests plus contract schema tests across `packages/contracts/src/*.test.ts`. |
| Unauthorized denial-path coverage | New `authorization-matrix.test.ts` exercises every protected route group with no cookie. |
| Wrong-role denial-path coverage | New `authorization-matrix.test.ts` runs every route group against every role and asserts allow vs deny. |
| Shared contracts and generated OpenAPI agree | Existing `pnpm openapi:check` script remains required. New `envelope.test.ts` adds regression coverage for the envelope shapes. |
| DTO shapes hide secrets, answer keys, hidden content | New `dto-leakage.test.ts` asserts the learner-facing curriculum DTOs do not include staff scoring, publish state, deletion timestamps, or language status. |
| Idempotency on retry | New `idempotency.test.ts` covers progress, badges, certificates, and notifications. |
| Test fixtures realistic | Tests seed through model factories that match the release Mongoose schemas. |

## Decisions Recorded

- **`apps/api/src/app.test.ts` retained as-is.** The 09A backlog flagged splitting the 1986-line integration suite into module-focused files as **P2**. Splitting it during release stabilization creates churn risk without adding coverage. New coverage was added in `apps/api/src/__tests__/` instead so failure triage stays narrow while the existing end-to-end coverage is unchanged. The split is tracked as a Phase 10 / post-launch follow-up.
- **No partial unique index on `notifications` was added.** The `createNotification` upsert path is sufficient for the operational case (event retries). Adding a Mongo-level unique index would require backfill consideration before launch and is deferred until after the contract freeze.

## Verification

- `pnpm lint`: passes (6/6 Turbo tasks).
- `pnpm typecheck`: passes (6/6 Turbo tasks).
- `pnpm build`: passes (6/6 Turbo tasks).
- `pnpm openapi:check`: passes — generated artifact matches committed spec.
- `pnpm test`: 148 tests passed across `@lingo/config`, `@lingo/contracts`, `@lingo/database`, `@lingo/api` (up from 119 in 09A).

## Open Items Carried Forward

| Priority | Item | Carried To |
| --- | --- | --- |
| P0 | Run the full verification suite under Node `>=24.0.0`. | Operational gate in [Phase 09F](./phase-09f-final-hardening-gate.md). |
| P0 | Attach the Phase 08 frontend baseline from the separate frontend codebase. | Phase 09F handoff. |
| P2 | Split `app.test.ts` into module-focused suites. | Post-launch backlog. |
| P2 | Contract freeze vs versioning decision. | Phase 09F. |
| P2 | Normalize MongoDB test binary expectations in CI. | Phase 09F operational notes. |
