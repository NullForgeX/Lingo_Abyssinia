# Implement Real Auth/RBAC Foundation and Core Auth API

## Summary

Implement the auth/RBAC foundation across `packages/database`, `packages/contracts`, `packages/config`, `packages/testing`, and `apps/api`, replacing the current debug-header auth shim with DB-backed cookie auth.

This slice includes:

- the 4 Mongo/Mongoose collections: `users`, `sessions`, `auth_tokens`, `audit_logs`
- real JWT access-token auth with persisted refresh-session state
- core auth endpoints: register, login, refresh, logout, current user, password reset request/confirm
- backward-compatible `/api/v1/platform/bootstrap` backed by real auth
- RBAC enforcement using `users.role` only
- password reset only for one-time tokens in this slice
- no admin user management routes and no session-inspection routes yet

## Key Changes

### 1. Database models and indexes

Add or update the database layer so these models are the source of truth:

- `UserModel`
  - keep public enums aligned with `learner | content_manager | system_admin` and `active | suspended`
  - keep `passwordHash` required with `select: false`
  - add `suspendedAt`, `suspendedByUserId`, `suspensionReason`
  - add `passwordChangedAt`, `lastLoginAt`
  - change cross-user references to `Schema.Types.ObjectId`
  - add indexes:
    - unique `email`
    - `{ role: 1, status: 1 }`
    - `{ status: 1, createdAt: -1 }`

- `SessionModel`
  - change `userId` from string to `ObjectId` ref `User`
  - add `lastUsedAt`, `revokedByUserId`, `revokeReason`
  - keep `refreshTokenHash` as `select: false`
  - add indexes:
    - `{ userId: 1, createdAt: -1 }`
    - unique `refreshTokenHash`
    - `{ expiresAt: 1 }`
    - `{ userId: 1, revokedAt: 1 }`

- `AuthTokenModel` as a new model
  - fields: `userId`, `type`, `tokenHash`, `expiresAt`, `usedAt`, `createdByUserId`, `createdFromIp`
  - keep `tokenHash` as `select: false`
  - use `password_reset` as the only token type in this slice
  - add indexes:
    - unique `tokenHash`
    - `{ userId: 1, type: 1, createdAt: -1 }`
    - `{ expiresAt: 1 }`

- `AuditLogModel`
  - rename `actorId` to `actorUserId`
  - change target IDs to `ObjectId | null`
  - constrain `targetType` to `user | session | auth_token | null`
  - keep `action` as a string, not a narrow enum
  - add indexes:
    - `{ actorUserId: 1, createdAt: -1 }`
    - `{ targetType: 1, targetId: 1, createdAt: -1 }`
    - `{ action: 1, createdAt: -1 }`

Also update `packages/database/src/index.ts` to export the new model.

### 2. Contracts, config, and shared auth types

Extend shared contracts with auth-specific transport shapes:

- add `CurrentUserSchema` with:
  - `id`, `email`, `displayName`, `avatarUrl`, `role`, `status`
- add request schemas for:
  - register
  - login
  - password reset request
  - password reset confirm
- add success response schemas for:
  - current user
  - auth session bootstrap payload used by login/register/refresh
- keep `AuthBootstrapDataSchema` and make it use the real authenticated user state rather than the current hardcoded placeholder behavior

Config changes:

- add required env vars for:
  - `JWT_ACCESS_SECRET`
  - `JWT_REFRESH_SECRET`
- add defaulted env vars for:
  - `ACCESS_TOKEN_TTL_MINUTES` default `15`
  - `REFRESH_TOKEN_TTL_DAYS` default `30`
  - `PASSWORD_RESET_TOKEN_TTL_MINUTES` default `30`
  - `BCRYPT_SALT_ROUNDS` default `12`

Cookie and token defaults for this slice:

- access token: JWT in `lingo_access_token`
- refresh token: opaque random token in `lingo_refresh_token`
- both cookies: `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`
- `secure` driven by existing `COOKIE_SECURE`

Update API-local types so `AuthContext` includes:

- `userId`
- `sessionId`
- `role`
- `status`
- `isAuthenticated: true`

### 3. API module, middleware, and route behavior

Add a new `auth` module under `apps/api/src/modules/auth` and mount it under `/api/v1/auth`.

Endpoints in this slice:

- `POST /api/v1/auth/register`
  - create a new `learner` user with `status: 'active'`
  - hash password with `bcrypt`
  - reject duplicate email
  - create a session
  - issue cookies
  - write audit event `auth.registration`

- `POST /api/v1/auth/login`
  - accept email + password
  - reject invalid credentials with one safe generic message
  - reject suspended users
  - create a new session row per login/device
  - issue cookies
  - update `lastLoginAt`
  - write `auth.login.success` and `auth.login.failure`

- `POST /api/v1/auth/refresh`
  - require refresh cookie
  - look up session by hashed refresh token
  - reject missing, expired, or revoked sessions
  - re-check user status
  - rotate `refreshTokenHash` in place on the same session
  - update `lastUsedAt`
  - issue new access and refresh cookies
  - write `auth.refresh`

- `POST /api/v1/auth/logout`
  - use authenticated session when available
  - revoke current session with `revokeReason: 'logout'`
  - clear both cookies
  - write `auth.logout`

- `GET /api/v1/auth/me`
  - require auth
  - return sanitized current user DTO

- `POST /api/v1/auth/password-reset/request`
  - always return a success envelope to avoid account enumeration
  - if the email belongs to an active user, create a `password_reset` auth token and persist only its hash
  - in non-production, log the raw reset token through the structured logger
  - write `auth.password_reset.requested`

- `POST /api/v1/auth/password-reset/confirm`
  - accept raw token + new password
  - hash and compare token
  - reject expired or used tokens
  - update the user password
  - set `passwordChangedAt`
  - mark token `usedAt`
  - revoke all active sessions for that user with `revokeReason: 'password_changed'`
  - clear auth cookies if the caller already had them
  - write `auth.password_reset.completed`

Middleware changes:

- replace `attachAuthContext` debug-header behavior with real cookie auth
- verify the access JWT, then load both session and user from DB on protected requests
- deny auth if:
  - session is revoked
  - session is expired
  - user is suspended
- keep `requireRole` as the RBAC gate, now backed by DB-authenticated context
- preserve `/api/v1/platform/bootstrap`, but have it read real `request.auth` and real user status
- remove debug auth headers from normal app behavior and stop using them in integration tests

Implementation split inside the auth module:

- routes own HTTP concerns and validation
- services own registration/login/refresh/logout/reset logic
- add a small data-access helper only for repeated session/token lookup and revocation logic

### 4. Security, audit, and logging rules

Use these auth/security decisions consistently:

- never expose `passwordHash`, `refreshTokenHash`, or `tokenHash`
- hash passwords with `bcrypt`
- hash refresh tokens and reset tokens with Node `crypto`
- keep access tokens short-lived and never persist them
- persist refresh/session state only in `sessions`
- revoke all active sessions when:
  - a user is suspended
  - a password is changed via reset confirm
- keep audit actions as string constants with at least:
  - `auth.registration`
  - `auth.login.success`
  - `auth.login.failure`
  - `auth.refresh`
  - `auth.logout`
  - `auth.password_reset.requested`
  - `auth.password_reset.completed`
- log raw password-reset tokens only in non-production and only as the operational fallback chosen for this slice

Rate limiting changes:

- add route-level rate limiters for:
  - register
  - login
  - password reset request
  - password reset confirm

## Test Plan

Add automated coverage for both model rules and end-to-end auth flows.

Model and schema tests:

- user email normalization
- duplicate email rejection
- enum validation for role/status
- active user without password hash is rejected
- refresh token hash uniqueness
- auth token single-use enforcement
- expired auth token rejection

API integration tests:

- register creates an active learner, session row, cookies, and audit log
- login succeeds with correct credentials and fails safely with wrong credentials
- suspended users cannot log in
- refresh rotates the session token and returns fresh cookies
- logout revokes the current session and clears cookies
- `/api/v1/auth/me` returns sanitized current user data
- `/api/v1/platform/bootstrap` still works and now reflects real auth state
- password reset request returns success regardless of account existence
- password reset confirm rejects expired/used tokens and revokes prior sessions
- protected routes reject revoked-session and suspended-user access
- `requireRole` still allows/blocks `learner`, `content_manager`, and `system_admin` correctly

Test infrastructure:

- add a Mongo-backed test setup using `mongodb-memory-server`
- replace `createDebugAuthHeaders`-based auth tests with real register/login helpers or cookie-bearing request helpers

## Assumptions and Defaults

- MongoDB + Mongoose remains the persistence layer.
- Internal references use `ObjectId`; API DTOs expose string IDs.
- RBAC remains coarse-grained and single-role-per-user.
- Admin user management and session-inspection routes are deferred to a later slice.
- Access token is JWT; refresh token is opaque and session-backed.
- Cookie names are `lingo_access_token` and `lingo_refresh_token`.
- Password reset fallback is log-only in non-production because email infrastructure is out of scope.
