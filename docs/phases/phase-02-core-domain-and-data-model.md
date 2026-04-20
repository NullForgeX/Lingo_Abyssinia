# Phase 02: Core Domain and Data Model

## Objective
Define the canonical entities, relationships, validation rules, and API resource shapes that the platform will use for content, learning activity, engagement, and reporting.

## Why This Phase Exists
Most later features depend on a stable domain model. If lesson content, attempts, progress, notifications, and community data are modeled inconsistently, later phases will accumulate migration work and brittle service logic.

## Scope Included in This Phase
- Design and implement Mongo models for the main v1 entities.
- Define Zod schemas and DTOs for each external-facing resource.
- Establish relationships, indexing strategy, and query access patterns.
- Introduce publish-state and status conventions for content and user-generated data.
- Document ownership boundaries between persistence models, domain services, and transport contracts.

## Out of Scope for This Phase
- Full UI workflows for manipulating the domain objects.
- Final business logic for scoring, streaks, badges, or certificates beyond data shape support.
- Advanced analytics pipelines or warehouse-style reporting infrastructure.

## Dependencies and Prerequisites
- Phase 01 repository and contract conventions must be in place.
- Existing `User`, `Session`, and `AuditLog` models remain active and must not be broken.
- Shared naming and identifier rules must be agreed before model creation.

## Deliverables
- New models in `packages/database` for `Language`, `Unit`, `Lesson`, `Exercise`, `QuizAttempt`, `Progress`, `Badge`, `UserBadge`, `Notification`, `ForumThread`, `ForumPost`, and `Certificate`.
- Shared request and response schemas in `packages/contracts`.
- Entity relationship documentation and indexing guidance.
- Standard DTO mapping rules between Mongoose documents and API responses.

## Backend Work
- Add models incrementally with explicit field validation, timestamps, and indexes.
- Keep domain services responsible for cross-entity rules; avoid embedding business logic directly in route handlers or Mongoose hooks unless there is a compelling reason.
- Add repositories or query helpers only where they reduce duplication meaningfully.
- Design list endpoints with filtering, pagination, and predictable sort behavior from the start.

## Frontend Work
- Use the new contracts to define typed API client methods and page loader expectations.
- Prepare frontend resource models so screens consume DTOs rather than raw database-oriented shapes.
- Keep frontend assumptions aligned with published contracts, not inferred internal fields.

## Shared Package/Contracts Work
- Define enums and discriminated unions for statuses, publish states, exercise types, notification types, and community moderation states.
- Create schemas for list responses, detail responses, create/update payloads, and query parameters.
- Keep transport schemas free of persistence-only fields that should stay internal.

## Data Model or API Changes
- `Language`: metadata, supported script, proficiency structure, activation status.
- `Unit` and `Lesson`: hierarchy, order, publish status, media references, and summary fields for learner listing.
- `Exercise`: lesson linkage, type, prompt data, options, scoring metadata, and explanation content.
- `QuizAttempt`: learner linkage, submitted answers, normalized result summary, completion state, and timestamps.
- `Progress`: learner-course or learner-language rollups with completion percentages and last-activity markers.
- `Badge` and `UserBadge`: award definitions and award history.
- `Notification`: actor, recipient, type, payload summary, read state, and creation timestamp.
- `ForumThread` and `ForumPost`: author, lesson or language linkage, moderation status, and reply relationships.
- `Certificate`: learner linkage, qualification basis, issued timestamp, and verification metadata.

## Security and Reliability Requirements
- Enforce schema-level validation for identifiers, statuses, and required relations.
- Add indexes for high-frequency queries such as lesson lookup by language/unit, attempts by learner and lesson, notifications by recipient and read state, and community posts by thread.
- Protect against unbounded payload growth by constraining media metadata and answer storage formats.
- Define retention or archival expectations for audit-sensitive entities such as attempts, notifications, and certificates.

## Code Quality and Best-Practice Requirements
- Keep Mongoose schemas focused on data constraints, not full application behavior.
- Do not leak raw documents directly through the API; map them to explicit DTOs.
- Use consistent field names and avoid ambiguous terms like `data` or `info` when a domain-specific name is available.
- Prefer additive, backward-compatible contract evolution so later frontend work is not destabilized.
- Document why each index exists and align it with expected query patterns.

## Testing Requirements
- Add model tests for required fields, enum validation, defaults, and index-backed query assumptions where feasible.
- Add contract tests to ensure create/update/list schemas accept and reject the right shapes.
- Add API integration tests for at least one representative list and detail resource using the new contracts.
- Verify DTO serialization excludes persistence-only internals.

## Acceptance Criteria
- Core entities needed for later phases exist in the database layer and shared contracts layer.
- Entity relationships are explicit enough that later phases can build services without inventing new shapes.
- High-frequency access patterns are supported by indexes and predictable query contracts.
- API DTOs are stable, typed, and decoupled from Mongoose document internals.
- There is no major ambiguity about where progress, attempts, notifications, community data, or certificates belong.

## Risks and Implementation Notes
- Avoid designing for every future language-learning feature; model only the relationships needed for v1 plus clean extension points.
- Keep exercise content flexible enough for different activity types, but do not create an overly abstract content engine before real requirements justify it.
- If denormalized summary fields are added for performance, document their source of truth and update rules clearly.
