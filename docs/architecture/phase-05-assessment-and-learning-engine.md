# Phase 05 Assessment And Learning Engine

Phase 05 turns published Phase 04 exercises into learner-owned assessment attempts. It remains backend-only: frontend exercise players, progress dashboards, rewards, certificates, notifications, and report exports are later-phase work.

## Public API Groups

Learner assessment runtime lives under `/api/v1/learning/*` and is restricted to authenticated `learner` users.

Learner resources:

- lesson assessment runtime with published exercises and active attempt state
- lesson attempt start
- exercise-scoped attempt start
- attempt detail
- attempt submission
- scored attempt result
- learner attempt history
- attempt abandon for retry flow

Staff assessment aggregates live under `/api/v1/content/*/performance` and are restricted to `content_manager` and `system_admin`.

Staff resources:

- lesson performance summary
- exercise performance summary
- per-exercise correctness breakdown for lesson summaries

## Attempt Lifecycle

`QuizAttempt` records use these lifecycle states:

- `in_progress`: created and available for learner submission
- `scored`: submitted, deterministically scored, and available as a result
- `abandoned`: learner stopped the attempt so a later retry can create a new attempt number
- `submitted`: reserved lifecycle value for compatibility, not used as a durable Phase 05 endpoint state

Attempt numbers increment per learner and lesson. Starting a lesson or exercise while an `in_progress` attempt already exists returns that active attempt. Once an attempt is `scored` or `abandoned`, the next start creates a new attempt and preserves previous attempt history.

## Visibility And Snapshots

Learners can start attempts only through a fully visible published path:

- active language
- published unit
- published lesson
- published exercise

Runtime delivery uses learner-safe curriculum DTOs and omits scoring keys before submission.

At attempt start, the attempt stores the lesson ID, unit ID, language ID, ordered exercise IDs, attempt number, and start timestamp. Submission scores against the captured exercise IDs. If content is later unpublished after a valid start, the attempt remains submittable while the referenced exercises still exist and have scoring configuration. Deleted or missing exercises fail submission with a validation error.

## Submission And Scoring

Submissions are validated by strict contracts and service-level scoring rules. Client-provided score fields are rejected by request validation and never trusted.

Supported v1 answer types:

- `multiple_choice`: selected option IDs, exact set match
- `matching`: submitted left/right pairs, one point per correct pair
- `listening`: selected option IDs or normalized text against authored scoring data
- `text_input`: normalized short text against accepted answers
- `ordering`: ordered option IDs, exact sequence match

Invalid submissions fail before attempt state changes. A valid submission stores normalized answers, score summary, answer-level feedback, `submittedAt`, `scoredAt`, and status `scored`.

## Feedback Shape

Result payloads return the scored attempt plus per-exercise feedback:

- submitted answer
- correctness
- score, max score, and percentage
- correct option IDs or accepted answers where applicable
- explanation when authored

Correct answers are disclosed only in post-submission feedback/result payloads.

## Learner History

Learner history endpoints list only attempts owned by the authenticated learner. Filters include language, unit, lesson, exercise, and status. Results are paginated and sort newest-first by default, with ascending order available through the shared pagination query.

## Staff Aggregate Privacy

Staff performance endpoints return aggregate-only summaries:

- total attempts
- scored attempts
- average score
- average percentage
- pass count and pass rate
- recent attempt count
- per-exercise correctness breakdown for lesson summaries

They do not include raw answers, learner emails, profile data, session data, password internals, or learner lists. Full reporting dashboards and exports are Phase 06 or later work.

## Phase 06 Handoff

Phase 05 intentionally does not mutate `Progress`, badges, user badges, certificates, notifications, XP, streaks, or reports. Phase 06 consumes `scored` attempts and their stable score/feedback fields to implement progress and rewards.
