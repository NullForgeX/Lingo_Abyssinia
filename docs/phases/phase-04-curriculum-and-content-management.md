# Phase 04: Curriculum and Content Management

## Objective
Implement the language and lesson authoring system that content managers use to create, organize, publish, and maintain structured Ethiopian language learning content.

## Why This Phase Exists
The platform's value depends on high-quality structured curriculum. This phase creates the content hierarchy and editorial workflows that all learner-facing experiences depend on.

## Scope Included in This Phase
- Manage languages, units, lessons, and lesson ordering.
- Manage text, image, and audio metadata associated with lessons.
- Manage exercise records linked to lessons at an editorial level.
- Support draft and published states for content visibility control.
- Expose learner browsing, language selection, lesson discovery, and content search endpoints and UI flows.

## Out of Scope for This Phase
- Real-time collaborative editing.
- Advanced media processing pipelines or automatic transcription.
- Final quiz runtime logic beyond content authoring support.

## Dependencies and Prerequisites
- Phase 02 domain entities for `Language`, `Unit`, `Lesson`, and `Exercise` must exist.
- Phase 03 role management must enforce content manager access properly.
- Media storage strategy must be defined at least for metadata and file reference patterns.

## Deliverables
- Content manager CRUD flows for language, unit, lesson, and exercise metadata.
- Publish-state workflow for draft, published, and archived or deprecated content if supported.
- Learner-facing browsing flows for language catalog, unit list, lesson detail, and search.
- Content validation rules and editorial guardrails for incomplete or invalid records.

## Backend Work
- Build content-manager routes and services for create, update, publish, unpublish, reorder, and archive operations.
- Add learner-safe read endpoints that expose only published content.
- Implement query patterns for language catalog, unit listing by language, lesson listing by unit, and search by title or metadata.
- Keep editorial mutations idempotent and use optimistic ordering logic for unit and lesson sequence updates.

## Frontend Work
- Build content manager screens for language administration, unit management, lesson editing, and exercise linkage.
- Build learner flows for selecting a target language, browsing curriculum, opening lesson content, and searching available lessons.
- Render mixed media lesson content cleanly with text sections, script examples, image references, and audio playback hooks.

## Shared Package/Contracts Work
- Add schemas for content create/update payloads, reorder operations, publish transitions, list queries, and learner detail responses.
- Define lesson content block or media metadata contracts clearly enough that both the editor and player can rely on them.
- Keep internal moderation or editorial metadata out of learner-facing DTOs unless it is intentionally exposed.

## Data Model or API Changes
- Finalize content hierarchy: `Language -> Unit -> Lesson -> Exercise`.
- Add content status fields such as `draft`, `published`, and `archived`.
- Add ordering fields for units within a language and lessons within a unit.
- Add media reference fields for image and audio assets with validation around type, size metadata, and accessibility labels where possible.
- Add learner discovery endpoints that return summary cards rather than full lesson payloads by default.

## Security and Reliability Requirements
- Enforce role checks so only authorized content managers and admins can mutate content.
- Validate all lesson and media metadata to prevent malformed content and unsafe payloads.
- Ensure unpublished content cannot leak through learner endpoints, search results, or related-content queries.
- Record audit events for publish-state changes and destructive editorial actions.

## Code Quality and Best-Practice Requirements
- Keep content mutation rules in services, not in controller conditionals spread across routes.
- Normalize content ordering and publish-state logic so every endpoint behaves consistently.
- Avoid overfetching large lesson bodies in list APIs; use summary DTOs for catalogs and details only when needed.
- Use readable content block naming and keep media metadata consistent instead of creating one-off payload shapes.
- Document fallback behavior for missing optional media so lesson playback remains resilient.

## Testing Requirements
- Integration tests for creating, updating, publishing, unpublishing, and listing content.
- Tests proving learner endpoints exclude draft or archived content.
- Ordering tests for units and lessons to ensure reordering does not create duplicate positions or broken sequences.
- Search tests for expected filtering and pagination behavior.

## Acceptance Criteria
- Content managers can create and maintain the curriculum hierarchy without direct database changes.
- Learners can browse only published content through stable list and detail APIs.
- Lessons support text and linked media metadata in a predictable structure.
- Search and listing endpoints are paginated, validated, and efficient enough for the expected initial content set.
- Publish-state rules are enforced uniformly across API and UI.

## Risks and Implementation Notes
- Keep v1 content editing intentionally narrow; rich-text complexity should not compromise stability unless genuinely needed.
- If file upload infrastructure is incomplete, store validated media references first and isolate direct upload work behind a documented interface.
- Avoid mixing authoring data needed by managers with learner delivery DTOs unless there is a clear use case.
