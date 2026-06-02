# Phase 07: Community and Notifications

## Objective
Add learner interaction and engagement mechanisms through lesson-linked discussions and event-driven in-app notifications.

## Why This Phase Exists
The proposal expects community participation and engagement feedback, but these features should be implemented carefully. This phase adds the minimum viable collaboration and notification layer without introducing more operational complexity than the first release needs.

## Scope Included in This Phase
- Lesson or language-linked discussion threads and replies.
- Basic moderation controls and moderation status support.
- In-app notifications for achievements, lesson completion, quiz results, forum replies, and admin/content alerts.
- Notification list, unread/read state, and near-real-time refresh behavior.

## Out of Scope for This Phase
- Full real-time chat.
- Rich moderation tooling such as appeals workflows or automated trust scoring.
- External push, SMS, or email delivery unless required later.

## Dependencies and Prerequisites
- Phase 02 thread, post, and notification models must exist.
- Phase 03 auth and role checks must support posting and moderation permissions.
- Phase 06 reward and completion events should be available as notification sources.

## Deliverables
- Community APIs for thread creation, reply creation, listing, and moderation state changes.
- Frontend thread and reply experiences integrated into lesson or language contexts.
- Notification creation service and in-app notification center UI.
- Read/unread management and event-source documentation.

## Backend Work
- Implement thread and reply creation, listing, and moderation routes with clear role boundaries.
- Define event handlers or service triggers for notification creation from learning, reward, and community events.
- Add list endpoints for notifications with pagination, unread filtering, and mark-as-read actions.
- Keep notification payloads compact and presentation-friendly rather than storing large duplicated objects.

## Frontend Work
- Build discussion views that are easy to scan, paginate, and reply to.
- Add moderation actions only to authorized roles.
- Build notification inbox or tray UI with unread state, timestamps, and navigation targets.
- Poll or revalidate efficiently for new notifications rather than adopting heavy real-time infrastructure prematurely.

## Shared Package/Contracts Work
- Add contracts for thread summaries, thread details, posts, moderation mutations, notification summaries, and notification state changes.
- Define notification type enums and payload shapes that allow the frontend to render messages consistently.
- Keep internal moderation details separate from learner-visible thread payloads.

## Data Model or API Changes
- `ForumThread` should include author, scope reference, title or prompt, status, reply count, and timestamps.
- `ForumPost` should include author, thread linkage, parent linkage if replies are nested one level, content, status, and moderation metadata.
- `Notification` should include recipient, type, source reference, summary payload, read status, and creation time.
- Add endpoints for community list/detail/create/update moderation and notification list/read-state actions.

## Security and Reliability Requirements
- Enforce content ownership and role rules for post editing, deletion, or moderation.
- Sanitize or validate user-generated text to reduce abuse and malformed content risks.
- Protect notification and forum endpoints with pagination and sensible rate limits.
- Ensure unread counts and read-state updates are idempotent and consistent across repeated requests.

## Code Quality and Best-Practice Requirements
- Keep notification creation decoupled from notification delivery presentation so new event sources can be added without rewriting the inbox.
- Avoid overbuilding thread nesting; keep the structure simple enough for moderation and mobile rendering.
- Reuse common pagination, filtering, and authorization helpers across community and notification modules.
- Keep message generation predictable and localizable where possible by using structured types rather than freeform strings everywhere.

## Testing Requirements
- Integration tests for thread creation, reply creation, listing, permission denial, and moderation actions.
- Tests for notification generation from at least one reward event, one assessment event, and one community reply event.
- Tests for mark-as-read, unread counts, and pagination behavior.
- Abuse-oriented tests for empty content, oversized payloads, and unauthorized mutation attempts.

## Acceptance Criteria
- Learners can participate in lesson or language discussions through stable APIs and UI flows.
- Staff can perform defined moderation actions without database intervention.
- Notifications are created for the main v1 event sources and surfaced clearly in the UI.
- Notification state changes are reliable and do not create duplicate or inconsistent records.
- The implementation remains simple enough to operate without dedicated real-time infrastructure.

## Risks and Implementation Notes
- Community features can quickly expand in scope; keep v1 discussion-oriented and defer chat-like experiences.
- Notification copy and payload design matter; define a small set of stable types instead of inventing new ones ad hoc.
- If moderation demand grows, plan future tooling separately rather than bloating the first release.
