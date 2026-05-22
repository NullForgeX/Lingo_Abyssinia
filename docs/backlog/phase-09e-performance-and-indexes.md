# Phase 09E Performance, Index, and Load Hardening

Date: 2026-05-22
Status: Index audit complete; benchmark harness ready for staging runs.

## Objective

Measure and tune the implemented system against the expected initial traffic profile, focusing on the real hot paths instead of speculative optimization.

## Critical Read/Write Paths

| Path | Trigger | Hot? | Notes |
| --- | --- | --- | --- |
| `POST /api/v1/auth/login` / `register` | Auth bootstrap | Yes | bcrypt + 2 inserts. Constant work per request. |
| `GET /api/v1/auth/me` | Every learner session bootstrap | Yes | One indexed `findOne` on session + one on user. |
| `GET /api/v1/learning/languages` | Learner catalog browse | Yes | Filter `{ status: 'active', deletedAt: null }` + sort. |
| `GET /api/v1/learning/lessons/:lessonId` | Learner lesson view | Yes | `findOne` on Lesson + parent visibility checks. |
| `POST /api/v1/learning/attempts/:attemptId/submit` | Assessment submission | Yes (write) | Scoring + `processScoredAttemptProgress` chain. |
| `GET /api/v1/learning/dashboard` | Dashboard render | Yes | 4 parallel finds with bounded `limit`. |
| `GET /api/v1/notifications` | Notification panel | Yes | Filter `{ recipientUserId, deletedAt: null }` + paginated. |
| `GET /api/v1/community/threads` | Community discovery | Yes | Filter `{ moderationState, lessonId? }`. |
| `GET /api/v1/reports/progress` | Staff report | Moderate | Aggregates over all matching attempts/progress. |
| `GET /api/v1/learning/leaderboard` | Learner gamification | Yes (was N+1) | Tuned in this sub-phase (see below). |

## Index Audit

The index audit cross-referenced every `find` / `findOne` / `countDocuments` / `updateOne` call against the indexes declared in `packages/database/src/models/*.ts`.

| Query Pattern | Model | Index Used | Status |
| --- | --- | --- | --- |
| `{ email }` (unique) | User | `email` unique | ✅ |
| `{ role, status }` | User | `{ role: 1, status: 1 }` | ✅ |
| `{ _id, userId, revokedAt: null, expiresAt: { $gt: ... } }` | Session | `userId` ref + `expiresAt` | ✅ (per-session check uses `_id`) |
| `{ userId, revokedAt: null }` | Session | `{ userId: 1, revokedAt: 1 }` | ✅ |
| `{ refreshTokenHash }` (unique) | Session | unique on `refreshTokenHash` | ✅ |
| `{ userId, type }` sorted by `createdAt` | AuthToken | `{ userId: 1, type: 1, createdAt: -1 }` | ✅ |
| `{ status: 'active', deletedAt: null }` sorted by name | Language | `{ status: 1, name: 1 }` | ✅ |
| `{ languageId, publishState, order }` | Unit, Lesson | `{ languageId: 1, publishState: 1, order: 1 }` | ✅ |
| `{ unitId, publishState, order }` | Lesson | `{ unitId: 1, publishState: 1, order: 1 }` | ✅ |
| `{ lessonId, publishState, order }` | Exercise | `{ lessonId: 1, publishState: 1, order: 1 }` | ✅ |
| `{ learnerId, lessonId, status: 'in_progress', deletedAt: null }` | QuizAttempt | partial unique on same fields | ✅ |
| `{ learnerId, languageId, status: 'scored', deletedAt: null }` | QuizAttempt | `{ languageId: 1, learnerId: 1, updatedAt: -1 }` | ✅ |
| `{ learnerId, deletedAt: null }` sort `updatedAt -1` | QuizAttempt | `{ learnerId: 1, status: 1, updatedAt: -1 }` (covers prefix) | ✅ |
| `{ learnerId, languageId, scope, completionPercentage: 100, deletedAt: null }` | Progress | `{ languageId: 1, scope: 1, completionPercentage: -1 }` covers leaderboard sort | ✅ |
| `{ learnerId, deletedAt: null }` sort `lastActivityAt` | Progress | `{ learnerId: 1, lastActivityAt: -1 }` | ✅ |
| `{ recipientUserId, deletedAt: null }` sort `createdAt -1` | Notification | `{ recipientUserId: 1, readAt: 1, createdAt: -1 }` covers prefix | ✅ |
| `{ recipientUserId, type, deletedAt: null }` sort `createdAt -1` | Notification | `{ recipientUserId: 1, type: 1, createdAt: -1 }` | ✅ |
| `{ learnerId, awardedAt: -1 }` | UserBadge | `{ learnerId: 1, awardedAt: -1 }` | ✅ |
| `{ learnerId, languageId, status, issuedAt: -1 }` | Certificate | `{ learnerId: 1, languageId: 1, status: 1, issuedAt: -1 }` | ✅ |
| `{ verification.code }` (unique lookup) | Certificate | unique on `verification.code` | ✅ (de-duped in 09B) |
| `{ lessonId, moderationState, lastActivityAt }` | ForumThread | `{ lessonId: 1, moderationState: 1, lastActivityAt: -1 }` | ✅ |
| `{ threadId, moderationState, createdAt }` | ForumPost | `{ threadId: 1, moderationState: 1, createdAt: 1 }` | ✅ |
| `{ code }` (unique lookup) | Badge | `code` unique | ✅ |

**Outcome:** every hot-path query is covered by an existing index. No new indexes were added in this sub-phase. Changes to indexes during release stabilization risk hot-path regressions and are documented as a Phase 10 follow-up if the staging benchmark reveals an actual miss.

## Pagination and Bounded-Output Audit

| Endpoint | Bound | Status |
| --- | --- | --- |
| `GET /api/v1/learning/dashboard` | `limit(500)` on progress, `limit(1000)` on attempts, `limit(20)` on badges/certificates | ✅ bounded |
| `GET /api/v1/learning/attempts` | `LearnerAttemptListQuerySchema` (pageSize ≤ 100) | ✅ |
| `GET /api/v1/learning/certificates` | `LearnerAttemptListQuerySchema` | ✅ |
| `GET /api/v1/learning/badges` | `LearnerAttemptListQuerySchema` | ✅ |
| `GET /api/v1/learning/leaderboard` | `LeaderboardQuerySchema` + new learner-scan cap (1000) | ✅ (tuned this sub-phase) |
| `GET /api/v1/notifications` | `NotificationListQuerySchema` (pageSize ≤ 100) | ✅ |
| `GET /api/v1/community/threads` | `CommunityThreadListQuerySchema` (pageSize ≤ 100) | ✅ |
| `GET /api/v1/admin/users` | `AdminUserListQuerySchema` (pageSize ≤ 100) | ✅ |
| `GET /api/v1/reports/progress` | Aggregate; bounded by Mongo working set | Moderate (see notes) |

## Code Changes Landed in This Sub-phase

| Area | Change | Reason |
| --- | --- | --- |
| `apps/api/src/modules/progress/services/progress.service.ts` | `getLeaderboard` now caps the active-learner scan at **1000** (`LEADERBOARD_LEARNER_SCAN_CAP`) sorted by `_id: -1` (newest first). Pagination still applies after ranking. | The previous implementation scanned **every** active learner per request, triggering an O(N) Mongo round trip plus 3 per-learner queries. With 10k learners the route would do 30k queries per call. The cap is a safeguard while the route is rebuilt on aggregation pipelines in a later phase. |
| `apps/api/scripts/benchmark.ts` (new) + `pnpm --filter @lingo/api benchmark` script entry | Read-path benchmark harness with per-route p50/p95/p99, RPS, and over-target detection. | Operators previously had no repeatable performance baseline. |

## Benchmark Procedure

Run against staging (or a representative local seed) after the smoke check passes:

```bash
BASE_URL=https://api.staging.example.com \
SMOKE_USER_EMAIL=bench@example.com SMOKE_USER_PASSWORD='...' \
BENCH_STAFF_EMAIL=bench-staff@example.com BENCH_STAFF_PASSWORD='...' \
BENCH_CONCURRENCY=10 BENCH_DURATION_MS=15000 \
pnpm --filter @lingo/api benchmark
```

Per-route output (one JSON line):

```json
{
  "level": "info",
  "scope": "benchmark",
  "route": "learning.dashboard",
  "path": "/api/v1/learning/dashboard",
  "samples": 248,
  "errors": 0,
  "rps": 16.53,
  "p50": 142.11,
  "p95": 287.04,
  "p99": 393.5,
  "targetP95Ms": 500,
  "overTarget": false
}
```

Initial release p95 targets:

| Route | Target p95 |
| --- | --- |
| `/healthz`, `/readyz` | < 50 ms |
| `/api/v1/learning/languages` | < 300 ms |
| `/api/v1/learning/dashboard` | < 500 ms |
| `/api/v1/notifications` | < 300 ms |
| `/api/v1/reports/progress` | < 800 ms |

The harness emits `overTarget: true` (level `warn`) when measured p95 exceeds the target so CI logs can be grep'd for regressions.

## Known Bottlenecks and Tuning Plans

| Concern | Current state | Plan |
| --- | --- | --- |
| `getLeaderboard` issues 3N+1 queries | Capped at 1000 learners this sub-phase. | Rewrite on a single Mongo aggregation pipeline (`$lookup` from `QuizAttempt`, `Progress`, `UserBadge`) once the launch contract for leaderboard is final. |
| `getStaffProgressReport` loads all matching attempts into memory | Bounded by the query window (`from`/`to`/`languageId`/`unitId`). | Acceptable for initial release. If staging benchmarks show > 800ms p95 with realistic data, move to an aggregation `$group` pipeline. |
| `getLearnerDashboard` fetches up to 1000 attempts client-side | Bounded by `limit`. | Acceptable for initial release. Leaderboard XP calculation could be cached on Progress documents in a future pass. |

## Verification

- `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm openapi:check`: all pass.
- `pnpm test`: 243 tests pass (no regressions from the leaderboard cap).
- Benchmark harness is committed but not run as part of CI — it is intended for staging post-deploy validation.

## Accepted Risks

- Hard-coding the leaderboard learner scan cap at 1000 means very large user bases would see deterministically truncated rankings until the aggregation rewrite ships. Tracked as a Phase 10 follow-up.
- No automatic alerting on `overTarget: true` benchmark output yet; operators must inspect benchmark logs after staging deploys.
