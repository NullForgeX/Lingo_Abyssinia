# Phase 06: Progress, Gamification, Certificates, and Reports

## Objective
Aggregate learning activity into visible progress, reward, certificate, and reporting systems that motivate learners and support staff decision-making.

## Why This Phase Exists
Progress and recognition features are central to the proposal. They convert lesson and assessment events into meaningful milestones, dashboards, and completion outcomes rather than leaving learning data fragmented across raw attempts.

## Scope Included in This Phase
- Progress rollups for lesson completion and assessment outcomes.
- XP or points, streaks, and badge-award logic.
- Learner dashboards and leaderboard data.
- Certificate eligibility checks and certificate issuance.
- Learner, content manager, and admin reporting endpoints.

## Out of Scope for This Phase
- Predictive analytics or advanced recommendation engines.
- Financial or billing reports.
- Public certificate verification portals unless required for launch.

## Dependencies and Prerequisites
- Phase 05 attempt and result persistence must be stable.
- Phase 04 content hierarchy must be finalized enough to define completion rules.
- Phase 03 role-aware access must support learner and staff report boundaries.

## Deliverables
- Progress aggregation services.
- Learner progress dashboard endpoints and UI.
- Badge definitions and award history support.
- Leaderboard endpoints and views if included in v1.
- Certificate generation rules and downloadable artifact flow.
- Staff-facing report endpoints for engagement, completion, and performance summaries.

## Backend Work
- Implement event-driven or service-triggered updates when lesson completion or scoring events occur.
- Define clear rules for lesson completion, unit completion, language completion, streak continuation, and XP assignment.
- Add badge-evaluation services that are deterministic and idempotent.
- Generate certificate records only when qualification criteria are met and remain valid.
- Expose report endpoints with filters, pagination, and role-aware scoping.

## Frontend Work
- Build learner dashboards showing completion percentage, recent activity, streaks, XP, badges, and certificate status.
- Build leaderboard views only if they align with the approved v1 scope.
- Build report views for content managers and admins with filters and export-ready summaries if supported.
- Add certificate detail or download flows with clear eligibility messaging.

## Shared Package/Contracts Work
- Add contracts for progress summaries, dashboard widgets, streak state, XP totals, badge awards, leaderboard entries, certificate summaries, and report filters.
- Define report DTOs separately for learner-facing and staff-facing use cases to avoid overexposing data.
- Standardize date-window query contracts for reporting endpoints.

## Data Model or API Changes
- `Progress` must store rollup information for a learner at the relevant language, unit, or lesson granularity.
- `Badge` and `UserBadge` must support award criteria description and award timestamps.
- `Certificate` must store issuer metadata, qualification basis, issue time, and retrieval metadata.
- Add endpoints for learner dashboard, leaderboard, badge history, certificate retrieval, and staff reporting summaries.

## Security and Reliability Requirements
- Prevent duplicate XP awards, duplicate badge grants, and duplicate certificate issuance through idempotent update logic.
- Scope reports so learners can only see their own progress while staff see only authorized aggregates.
- Log certificate issuance and other milestone events for auditability.
- Ensure leaderboard or reporting endpoints do not expose sensitive personal information unintentionally.

## Code Quality and Best-Practice Requirements
- Keep aggregation rules explicit, versionable, and testable.
- Avoid scattering progress updates across many endpoints; centralize them in domain services triggered by stable events or service calls.
- Do not couple dashboard presentation details directly to storage models.
- Use incremental aggregation where appropriate instead of recalculating the entire history on every request.
- Document formulas for completion percentage, streak eligibility, XP rules, and badge triggers.

## Testing Requirements
- Unit tests for completion logic, streak continuation/reset rules, XP calculations, badge grants, and certificate eligibility.
- Integration tests proving new attempts update progress and rewards correctly.
- Tests preventing duplicate awards under repeated or concurrent processing.
- Report tests for scope enforcement, filtering, and pagination.

## Acceptance Criteria
- Learners see accurate progress, streaks, and rewards that match their completed work.
- Certificate issuance occurs only when defined course criteria are met.
- Staff can inspect progress and performance through stable report APIs.
- Reward logic is deterministic, idempotent, and documented.
- Dashboard data is derived from trusted service logic rather than ad hoc query assembly.

## Risks and Implementation Notes
- Keep leaderboard scope modest; global competition features can become a distraction if not carefully bounded.
- If certificate artifacts are rendered as PDFs or images, isolate rendering behind a service boundary and keep the source metadata canonical.
- Avoid hidden business rules; every progress and reward calculation should be traceable from documentation and tests.
