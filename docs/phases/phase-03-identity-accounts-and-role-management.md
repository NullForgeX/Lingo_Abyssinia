# Phase 03: Identity, Accounts, and Role Management

## Objective
Complete the account lifecycle and role-based access model so the platform can securely distinguish learners, content managers, and system admins across API and web workflows.

## Why This Phase Exists
The repository already includes login, refresh, logout, sessions, and audit foundations, but the full account lifecycle is incomplete. This phase turns authentication into a usable and enforceable platform capability rather than a partial backend primitive.

## Current Repository State
This repository has already implemented part of this phase out of order, ahead of the broader Phase 02 domain-model work.

Already implemented here:
- self-service registration
- login, refresh, logout, and current-user retrieval
- session-aware `/api/v1/platform/bootstrap`
- password reset request and confirm flows
- cookie-based auth context attachment and RBAC enforcement
- audit coverage for the current auth flows

Still planned for the rest of this phase:
- profile viewing and editing beyond the current authenticated-user DTO
- password change as a distinct authenticated account-management flow
- admin user management for listing, suspension, reactivation, deletion, and role updates
- session inspection or cross-device session management endpoints
- separate frontend codebase screens and workflows for learner and admin account management

## Scope Included in This Phase
- Self-service registration and authenticated user bootstrapping.
- Profile viewing and editing for learners and staff.
- Password change and password reset workflows.
- Session visibility and logout behavior across devices if included in v1.
- Role-aware dashboard routing and authorization enforcement.
- Admin user management for creation, suspension, deletion, and role changes.
- Audit coverage for security-sensitive account actions.

## Out of Scope for This Phase
- Social login providers.
- Multi-factor authentication unless later made mandatory.
- Fine-grained permission matrices beyond the three primary roles and obvious admin-only capabilities.

## Dependencies and Prerequisites
- Phase 01 architectural conventions must be active.
- Phase 02 shared user-related contracts and status enums must be available where required.
- Existing auth middleware and token/session utilities must remain stable or be upgraded in place without breaking current tests.

## Deliverables
- Registration endpoint and separate frontend UI flow.
- Authenticated “current user” bootstrap endpoint or equivalent session initialization contract.
- Profile management endpoints and separate frontend forms.
- Password change/reset contracts and API workflows.
- Admin user management endpoints and separate frontend console views.
- Authorization middleware and role guards consistently applied across protected routes.

## Backend Work
- Add registration with email normalization, password hashing, duplicate account protection, and audit logging.
- Add endpoints for current user retrieval, profile update, password change, and reset token handling if reset is in scope.
- Build admin routes for listing users, filtering by role/status, suspending or reactivating accounts, assigning roles, and soft deletion rules if deletion is supported.
- Keep route handlers thin and place lifecycle rules in dedicated services.
- Ensure suspended users cannot continue using active sessions without a clear revocation strategy.

## Frontend Work
- Implement registration, login continuation, logout, and session refresh handling in the separate frontend codebase.
- Add role-aware dashboard routing so users land in the correct experience after login.
- Create profile and account security pages with field-level validation and friendly error states.
- Add admin screens for user list, user detail, role updates, and suspension controls.

## Shared Package/Contracts Work
- Add contracts for registration, current user response, profile update, password change/reset, user list filters, and admin user mutations.
- Standardize role and status contracts so frontend and backend use the same source of truth.
- Keep auth response contracts consistent with the token/session model already present in the API, with password reset as the only one-time token flow in scope for v1.

## Data Model or API Changes
- Extend user profile shape beyond `email`, `role`, and `status` with approved profile fields such as display name, avatar metadata, language preferences, and optional bio if needed.
- Add reset-token persistence for password reset only if the chosen reset flow requires server-stored state.
- Add user list and user detail endpoints for admin workflows.
- Add session inspection or revocation endpoints only if the UI will expose them.

## Security and Reliability Requirements
- Hash passwords with a strong adaptive algorithm and never log raw credentials.
- Rate limit registration, login, password reset, and password change endpoints appropriately.
- Invalidate or re-evaluate sessions for suspended users and password changes.
- Enforce authorization server-side even if the frontend hides unauthorized navigation.
- Record audit events for registration, login success/failure, logout, password changes, suspensions, role changes, and privileged admin actions.

## Code Quality and Best-Practice Requirements
- Keep auth, profile, and admin user logic in separate services to avoid one oversized account module.
- Reuse validation and authorization helpers instead of duplicating role checks in each route.
- Return sanitized user DTOs only; never leak password hashes, session token hashes, or internal security metadata.
- Ensure API and UI error messages are safe, actionable, and not overly revealing.
- Keep the account model extensible without coupling it tightly to learner-progress or community-specific data.

## Testing Requirements
- Integration tests for registration, duplicate email rejection, login, refresh, logout, and suspended-user access denial.
- Tests for current user bootstrapping and role-based dashboard routing assumptions.
- Admin tests for list/filter users, suspend/reactivate accounts, and role changes with permission checks.
- Security tests for password change/reset behavior and rate-limit responses where practical.

## Acceptance Criteria
- A new learner can register, authenticate, and land on the correct dashboard.
- Existing users can update approved profile fields without bypassing validation or authorization.
- Admins can manage users and roles without direct database access.
- Suspended or unauthorized users are consistently blocked by the API and reflected correctly in the UI.
- Audit logs exist for all security-sensitive account operations.

## Risks and Implementation Notes
- Keep password reset implementation proportional to the release; if email delivery is not ready, document the operational fallback clearly.
- Avoid mixing role assignment logic with business-specific onboarding rules unless they are stable and required.
- If user deletion has compliance implications, prefer soft deletion or suspension until retention policy is finalized.
