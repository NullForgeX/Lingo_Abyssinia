# Phase 05: Assessment and Learning Engine

## Objective
Turn lesson content into interactive learning by implementing exercise delivery, answer submission, scoring, feedback, and attempt persistence.

## Why This Phase Exists
The platform is not just a content library. It must evaluate learner responses, provide immediate feedback, and record outcomes in a way that later progress and reporting features can trust.

## Scope Included in This Phase
- Deliver exercises attached to lessons.
- Support the v1 exercise types required for vocabulary, script/reading, listening, and basic comprehension.
- Accept learner submissions, score them, and return structured feedback.
- Persist attempts, retry history, and normalized result summaries.
- Expose result views for learners and performance data hooks for staff reporting.

## Out of Scope for This Phase
- AI-generated feedback or conversational assessment.
- Adaptive difficulty or personalized learning paths beyond the baseline scoring model.
- Proctoring or high-stakes exam workflows.

## Dependencies and Prerequisites
- Phase 02 exercise and attempt models must exist.
- Phase 04 published lesson and exercise retrieval must be stable.
- Phase 03 identity and role enforcement must be available for learner submissions and staff analytics.

## Deliverables
- Exercise delivery APIs and frontend rendering components.
- Submission APIs that validate payloads by exercise type.
- Scoring services and feedback DTOs.
- Learner result history views and attempt summaries.
- Staff-facing performance summary endpoints scoped to lessons or exercises.

## Backend Work
- Implement exercise-type-specific validators and normalizers before scoring logic runs.
- Keep scoring logic in dedicated services so it can be tested independently of API handlers.
- Persist raw learner responses only as needed for review and analytics; also store normalized summaries for efficient reads.
- Add retry and attempt state rules such as `in_progress`, `submitted`, and `scored` if the product requires them.

## Frontend Work
- Build exercise player components for each approved exercise type.
- Handle answer draft state, submission state, feedback rendering, and retry paths cleanly.
- Render immediate results in a way that is understandable and accessible on mobile and desktop.
- Provide learner result history or lesson completion feedback without exposing internal scoring logic.

## Shared Package/Contracts Work
- Add discriminated unions for exercise payloads and submission payloads.
- Define result and feedback DTOs that are stable across exercise types.
- Standardize attempt summaries, score formats, and answer review shapes.
- Keep contracts explicit about what fields are learner-visible versus internal.

## Data Model or API Changes
- `Exercise` must include a type-safe prompt and answer definition structure.
- `QuizAttempt` must capture learner ID, exercise or lesson scope, attempt number, submitted payload, score summary, correctness indicators, and timestamps.
- Add endpoints for exercise retrieval, submission, learner attempt history, and content-manager lesson-level performance summaries.
- Add explicit limits on payload sizes and number of answers per submission where needed.

## Security and Reliability Requirements
- Validate every submission server-side regardless of frontend checks.
- Prevent learners from submitting to draft or unauthorized content.
- Protect scoring endpoints from replay or malformed submission abuse with reasonable rate limits and input constraints.
- Avoid exposing correct answers in learner payloads before submission unless the learning design explicitly requires it.

## Code Quality and Best-Practice Requirements
- Separate exercise rendering concerns from scoring rules and persistence concerns.
- Use exercise-type-specific modules instead of one massive switch statement spread across the application.
- Prefer deterministic scoring rules that are easy to test and explain.
- Keep attempt serialization compact so repeated submissions do not create unnecessary storage overhead.
- Design feedback shapes so the frontend can render them consistently without per-endpoint special cases.

## Testing Requirements
- Unit tests for validators and scoring logic for each supported exercise type.
- Integration tests for exercise retrieval, valid submission, invalid submission, unauthorized submission, and retry flows.
- Tests proving correct answers are not leaked prematurely.
- Performance-oriented tests for typical submission payload sizes and repeated attempt creation if feasible.

## Acceptance Criteria
- Learners can open exercises, submit answers, and receive immediate, contract-driven feedback.
- Attempt history and scores are persisted reliably enough to support progress tracking later.
- Staff can access basic lesson or exercise performance summaries without reading raw attempt records manually.
- Adding a new supported exercise type has a clear extension pattern.
- Submission and scoring behavior is deterministic and covered by tests.

## Risks and Implementation Notes
- Keep v1 exercise types focused; supporting too many formats too early will slow delivery and complicate testing.
- If partial-credit logic is introduced, define it explicitly and keep it consistent across UI, scoring, and reporting.
- Treat audio-based questions carefully so media-loading issues do not corrupt attempt state or learner confidence.
