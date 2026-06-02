# Phase 05: Assessment and Learning Engine

## Summary

Implement **Phase 05: Assessment and Learning Engine** as six ordered backend implementation subphases. The goal is to turn Phase 04 published exercise definitions into learner-facing interactive assessment flows that can evaluate answers, return immediate feedback, and persist attempt records for later progress, rewards, reports, and certificates.

This decomposition follows the Lingo-Abyssinia proposal requirements:

- learners complete quizzes and interactive exercises after accessing a lesson,
- exercise results and scores are recorded in the database,
- feedback is immediate and understandable,
- supported v1 activities cover vocabulary building, reading/script recognition, listening comprehension, and basic matching,
- later progress dashboards, points, badges, streaks, certificates, notifications, and reports consume the attempt data but are not implemented in this phase.

## Guiding Boundaries

- **Backend repo only:** frontend exercise player screens are out of this repository, but API contracts and response shapes must be frontend-ready.
- **Learner scope:** only authenticated `learner` users can start attempts, submit answers, and view their own attempt history.
- **Staff scope:** `content_manager` and `system_admin` can view aggregate assessment summaries for authored content. They cannot view raw learner answer payloads unless a later privacy policy explicitly allows it.
- **Published content only:** learners can attempt only published exercises under a fully visible `Language -> Unit -> Lesson -> Exercise` path.
- **Deterministic scoring only:** no AI-generated feedback, speech recognition, adaptive learning, or subjective grading in v1.
- **No Phase 06 side effects:** scoring an attempt must not award XP, badges, streaks, certificates, notifications, or progress rollups yet. Phase 06 will consume scored attempts.
- **No real-time or proctoring:** assessment is asynchronous HTTP request/response, not high-stakes examination infrastructure.

## Phase 05A: Assessment Contracts And Runtime DTO Foundations

### Objective

Create explicit contracts for exercise delivery, submissions, feedback, score summaries, attempt history, and staff performance summaries before adding runtime endpoints.

### Key Work

- Review current Phase 02/04 models and contracts for `Exercise`, `QuizAttempt`, learner exercise DTOs, and published visibility rules.
- Add or refine contracts in `packages/contracts` for:
  - learner exercise runtime DTOs,
  - learner exercise list/detail envelopes for assessment runtime,
  - attempt start response,
  - submission payloads by exercise type,
  - normalized answer payloads stored in attempts,
  - scoring result DTOs,
  - answer-level feedback DTOs,
  - learner attempt summary/detail DTOs,
  - staff performance summary DTOs.
- Define discriminated submission payloads for supported v1 exercise types:
  - `multiple_choice`: selected option IDs,
  - `matching`: submitted pair mappings,
  - `listening`: selected option IDs or short text answer against an audio prompt,
  - `text_input`: short typed answer for vocabulary/reading/script recognition,
  - `ordering`: submitted ordered item IDs if retained from the existing enum.
- Define standard scoring fields:
  - `score`,
  - `maxScore`,
  - `percentage`,
  - `passed`,
  - `correctCount`,
  - `totalCount`.
- Define attempt lifecycle states:
  - `in_progress`,
  - `submitted`,
  - `scored`,
  - `abandoned`.
- Document that correct answers must not appear in pre-submission learner exercise payloads.

### Acceptance Criteria

- Runtime assessment contracts are exported from `@lingo/contracts`.
- Submission schemas reject unsupported exercise types and malformed answer payloads.
- Feedback/result DTOs are stable enough for a separate frontend exercise player.
- Attempt DTOs expose learner-safe data and exclude internal persistence details.
- Staff performance DTOs expose aggregates, not raw private learner responses.

### Verification

- Contract tests for every supported submission payload.
- Contract tests proving learner exercise delivery DTOs omit `scoring`.
- Contract tests for attempt result, feedback, history, and staff aggregate DTOs.
- `pnpm --filter @lingo/contracts test`
- `pnpm --filter @lingo/contracts typecheck`
- `pnpm --filter @lingo/contracts lint`

## Phase 05B: Exercise Runtime Delivery And Attempt Start

### Objective

Allow learners to start an assessment attempt for a published lesson or exercise while preserving Phase 04 visibility guarantees.

### Key Work

- Add learner assessment routes under `/api/v1/learning`, for example:
  - `GET /api/v1/learning/lessons/:lessonId/runtime`
  - `POST /api/v1/learning/lessons/:lessonId/attempts`
  - `POST /api/v1/learning/exercises/:exerciseId/attempts`
  - `GET /api/v1/learning/attempts/:attemptId`
- Reuse Phase 04 learner visibility checks:
  - language must be active,
  - unit must be published,
  - lesson must be published,
  - exercises must be published.
- Return lesson runtime payloads containing:
  - learner lesson summary/detail fields needed by the exercise player,
  - ordered published exercise runtime DTOs,
  - no scoring answer keys.
- Implement attempt creation rules:
  - an attempt belongs to one learner,
  - an attempt is scoped to a lesson, with included exercise IDs captured at start time,
  - attempt number increments per learner and lesson,
  - initial status is `in_progress`,
  - attempts cannot be started for lessons with zero published exercises unless the product explicitly allows content-only completion later.
- Store enough snapshot metadata in `QuizAttempt` to make later review consistent even if content changes:
  - lesson ID,
  - exercise IDs,
  - attempt number,
  - started timestamp,
  - status.
- Avoid starting duplicate in-progress attempts if the learner already has one for the same lesson unless a deliberate retry endpoint is used.

### Acceptance Criteria

- Learners can fetch exercise runtime data for a published lesson without seeing answer keys.
- Learners cannot start attempts for draft, archived, inactive, or parent-hidden content.
- Attempt numbers are deterministic per learner and lesson.
- Existing in-progress attempts are reused or rejected consistently according to the documented rule.
- Staff and anonymous users cannot start learner attempts.

### Verification

- Integration tests for runtime lesson delivery.
- Integration tests for starting lesson attempts and exercise-scoped attempts where supported.
- Tests proving unpublished child or parent content cannot be attempted.
- Tests proving answer keys are absent before submission.
- Tests for retry/in-progress attempt behavior.
- OpenAPI registration for all runtime and attempt-start endpoints.

## Phase 05C: Answer Validation, Normalization, And Scoring Services

### Objective

Implement deterministic, testable scoring services for the v1 exercise types required by the proposal.

### Key Work

- Create an assessment service module with exercise-type-specific files or functions:
  - `scoreMultipleChoice`,
  - `scoreMatching`,
  - `scoreListening`,
  - `scoreTextInput`,
  - `scoreOrdering`.
- Normalize learner submissions before scoring:
  - trim and case-normalize short text where appropriate,
  - reject duplicate option IDs when not meaningful,
  - reject option IDs that do not exist on the exercise,
  - reject pair mappings that reference unknown IDs,
  - reject payloads that exceed length or item-count limits.
- Define exact v1 scoring behavior:
  - `multiple_choice`: exact set match unless multi-select partial credit is explicitly enabled,
  - `matching`: one point per correct pair,
  - `listening`: score against selected option IDs or accepted text answers depending on exercise authoring data,
  - `text_input`: score against normalized accepted answers,
  - `ordering`: score exact sequence by default; partial position credit only if documented and tested.
- Return consistent answer-level feedback:
  - submitted answer,
  - correctness,
  - explanation/hint where available,
  - correct answer disclosure only after submission.
- Keep scoring deterministic and side-effect-free so unit tests can cover it without API or database setup.

### Acceptance Criteria

- Every supported v1 exercise type has a dedicated validation and scoring path.
- Invalid submissions fail before attempt state changes.
- Scoring output has consistent fields across exercise types.
- Correct answers are disclosed only in post-submission result/feedback payloads.
- Adding a new exercise type has an obvious extension point.

### Verification

- Unit tests for valid, invalid, empty, duplicate, unknown-option, and oversized submissions.
- Unit tests for each scoring function.
- Tests for text normalization behavior, including Ethiopian-language script safety where normalization should not corrupt non-Latin input.
- Tests for listening exercises with audio prompt metadata and selected/text answers.
- API typecheck and lint after service integration.

## Phase 05D: Attempt Submission, Result Persistence, And Learner History

### Objective

Accept learner submissions, score attempts, persist normalized results, and expose learner-owned result history.

### Key Work

- Add learner submission routes, for example:
  - `POST /api/v1/learning/attempts/:attemptId/submit`
  - `GET /api/v1/learning/attempts`
  - `GET /api/v1/learning/attempts/:attemptId/result`
  - `GET /api/v1/learning/lessons/:lessonId/attempts`
- Validate attempt ownership:
  - learners can submit and view only their own attempts,
  - staff cannot use learner result endpoints unless a separate aggregate endpoint is used.
- Submission request shape:
  - attempt ID,
  - exercise answers array,
  - client completion timestamp optional,
  - no client-provided score accepted.
- Submission rules:
  - attempt must be `in_progress`,
  - every published exercise captured in the attempt must have a submitted answer unless partial submission is explicitly allowed,
  - unknown exercise IDs are rejected,
  - repeated submission of an already scored attempt returns a conflict or the existing result according to the documented rule.
- Persist:
  - raw bounded learner responses as needed for review,
  - normalized answer summaries,
  - score summary,
  - answer-level correctness indicators,
  - `submittedAt`,
  - `scoredAt`,
  - status `scored`.
- Add learner attempt history filters:
  - by lesson,
  - by status,
  - by date window if already supported by contracts,
  - paginated and sorted newest-first by default.
- Do not update `Progress`, `Badge`, `UserBadge`, `Certificate`, notifications, XP, streaks, or reports in this phase.

### Acceptance Criteria

- Learners can submit exercise answers and receive immediate feedback/result DTOs.
- Attempt records persist enough information for Phase 06 progress and reports.
- Learners can view attempt history and individual results.
- Attempts cannot be submitted by another learner.
- Attempts cannot be submitted against draft or changed-to-hidden content if the attempt was not already validly started; the exact stale-content behavior is documented.

### Verification

- Integration tests for valid submission and scored result response.
- Integration tests for invalid answer payloads.
- Integration tests for unauthorized and cross-learner access denial.
- Integration tests for duplicate submission behavior.
- Tests proving no `Progress`, badge, certificate, or notification records are created.
- Tests proving result history pagination and filters work.
- OpenAPI registration for submission and history endpoints.

## Phase 05E: Retry Policy, Completion Semantics, And Staff Performance Hooks

### Objective

Define retry behavior and provide staff-facing assessment summaries without implementing Phase 06 dashboards or reports.

### Key Work

- Define v1 retry rules:
  - learners may create a new attempt after a prior attempt is `scored` or `abandoned`,
  - attempt numbers increment monotonically,
  - retry attempts do not delete or overwrite previous attempts.
- Add optional abandon route if needed:
  - `POST /api/v1/learning/attempts/:attemptId/abandon`
- Define lesson assessment completion semantics for Phase 05:
  - completion means an attempt reached `scored`,
  - pass/fail threshold is stored in result DTOs if configured; no Phase 06 progress rollup yet.
- Add staff performance routes under a staff namespace, for example:
  - `GET /api/v1/content/lessons/:lessonId/performance`
  - `GET /api/v1/content/exercises/:exerciseId/performance`
- Staff summaries should include:
  - total attempts,
  - scored attempts,
  - average score,
  - average percentage,
  - pass count/rate if pass threshold exists,
  - recent attempt count,
  - per-exercise correctness rate for lesson summaries.
- Staff summaries must not include:
  - raw learner answer text,
  - password/session/profile internals,
  - personally identifying learner lists unless a later reporting phase explicitly approves it.
- Enforce staff visibility:
  - `content_manager` and `system_admin` can view aggregate content performance,
  - learners cannot access staff aggregate endpoints.

### Acceptance Criteria

- Retry behavior is deterministic and covered by tests.
- Learners can preserve multiple attempt histories per lesson.
- Staff can inspect basic performance aggregates without direct database access.
- Staff performance endpoints are aggregate-only and privacy-safe.
- Phase 06 can later build dashboards and reports from the same attempt records.

### Verification

- Integration tests for retry attempt numbering.
- Integration tests for abandon behavior if implemented.
- Integration tests for staff lesson and exercise performance summaries.
- Tests proving learners cannot access staff performance endpoints.
- Tests proving aggregates do not include raw answer payloads or learner PII.
- OpenAPI registration for retry/abandon and performance endpoints.

## Phase 05F: Documentation, OpenAPI, And Final Hardening

### Objective

Close Phase 05 by documenting the assessment runtime, validating route consistency, and proving the backend is ready for Phase 06 progress, gamification, certificates, and reports.

### Key Work

- Document assessment architecture:
  - exercise runtime delivery,
  - attempt lifecycle,
  - submission validation,
  - scoring rules by exercise type,
  - feedback shape,
  - retry policy,
  - staff aggregate privacy boundaries.
- Regenerate OpenAPI and verify every Phase 05 route is registered.
- Audit route consistency:
  - role guards,
  - validation middleware,
  - DTO mapping,
  - standardized success/error envelopes,
  - request IDs in response metadata,
  - no raw Mongoose document exposure.
- Audit security and reliability:
  - learners cannot submit to hidden content,
  - learners cannot access other learners' attempts,
  - scoring ignores client-provided score data,
  - malformed payloads fail before persistence,
  - repeated submissions are deterministic.
- Confirm Phase 06 handoff:
  - scored attempts have stable result fields,
  - no progress/reward/certificate side effects happen in Phase 05,
  - staff aggregate summaries are minimal hooks, not full report dashboards.

### Acceptance Criteria

- Every Phase 05 API has contracts, route docs, service logic, role checks, DTO mapping, tests, and OpenAPI registration.
- Exercise delivery, submission, scoring, feedback, attempt history, retry, and staff aggregate hooks are complete.
- Correct answers are never leaked before submission.
- Attempt records are reliable enough for Phase 06 progress and reward calculation.
- The backend is ready for Phase 06 to consume scored attempts.

### Verification

- `pnpm --filter @lingo/contracts test`
- `pnpm --filter @lingo/contracts typecheck`
- `pnpm --filter @lingo/contracts lint`
- `pnpm --filter @lingo/api test`
- `pnpm --filter @lingo/api typecheck`
- `pnpm --filter @lingo/api lint`
- `pnpm --filter @lingo/api openapi:check`
- Mongo-backed API integration tests where the local environment supports Mongo/localhost binding.

## Public API Grouping

### Learner Assessment Runtime

Use `/api/v1/learning/*` for learner-only assessment work.

Resources:

- published lesson runtime payload,
- attempt start,
- attempt submission,
- attempt result,
- learner attempt history,
- retry or abandon operations if included.

### Staff Assessment Aggregates

Use `/api/v1/content/*/performance` or another clearly staff-owned namespace for aggregate assessment summaries.

Resources:

- lesson performance summary,
- exercise performance summary,
- aggregate correctness and score metrics.

## Phase 05 Non-Goals

- Frontend implementation in this backend repo.
- AI-generated feedback, speech recognition, or conversational practice.
- Adaptive difficulty or personalized learning paths.
- Proctoring or high-stakes exam workflows.
- XP, points, badges, levels, streaks, certificates, leaderboards, or learner progress dashboards.
- Notification delivery for quiz results or achievements.
- Full report-generation dashboards or exports.
- Community discussion or speaking-practice workflows.
- Direct media upload/storage pipeline.

## Recommended Commit Boundaries

- Commit 1: assessment contracts and DTO foundations.
- Commit 2: runtime exercise delivery and attempt start.
- Commit 3: scoring validators and deterministic scoring services.
- Commit 4: submission, result persistence, and learner history.
- Commit 5: retry policy and staff performance aggregates.
- Commit 6: documentation, OpenAPI, and final hardening.
