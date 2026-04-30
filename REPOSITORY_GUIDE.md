# Repository Guide

This document explains what is currently implemented in the Lingo-Abyssinia backend repository, what each major directory is for, and how the existing pieces fit together.

## High-Level Summary

This repository is a `pnpm` workspace monorepo for the backend side of Lingo-Abyssinia.

At the moment, the codebase is a strong foundation rather than a finished product. The implemented code gives you:

- one runnable backend app in `apps/api`
- shared internal packages for contracts, config, database access, logging, and testing
- a small but real API surface
- initial MongoDB/Mongoose models
- engineering and phase-planning documentation for future work

The repo is already structured for growth, but most product features described in the planning docs are not implemented yet.

## Current Roadmap State

The planning docs are roadmap documents, not status reports. The current repo state is:

- Phase 01 baseline and shared conventions are in place.
- Phase 02 domain-model work is not implemented as planned.
- Phase 03 auth and session work is partially implemented out of order.
- Frontend dashboards and integrated user flows are planned for a separate frontend codebase, not an `apps/web` package in this repository.

## What Is Actually Implemented

The code currently implements these concrete pieces:

- monorepo tooling with `pnpm` workspaces and Turbo
- strict TypeScript configuration shared across the workspace
- an Express 5 API app
- middleware for request context, cookie-based auth context, request logging, validation, role checks, 404 handling, and centralized error handling
- standardized success and failure API envelopes
- health and readiness endpoints
- auth endpoints for register, login, refresh, logout, current user, and password reset
- one platform bootstrap endpoint at `/api/v1/platform/bootstrap`
- typed environment parsing with Zod
- structured JSON logging with redaction of sensitive fields
- MongoDB connection helpers using Mongoose
- `User`, `Session`, `AuthToken`, and `AuditLog` models
- shared testing helpers and API integration coverage for auth and bootstrap behavior

## What Is Not Implemented Yet

A lot of the domain is still planned rather than built. These items are documented, but not present as working backend features yet:

- curriculum and lesson management
- assessment and learning engine features
- progress tracking, badges, certificates, and reports
- community and notification features
- admin management flows
- expanded domain models beyond the current identity-oriented auth foundation
- separate frontend dashboards and integrated user flows

## Monorepo Layout

```text
.
|-- apps/
|   `-- api/
|-- docs/
|   |-- architecture/
|   |-- backlog/
|   |-- engineering/
|   `-- phases/
|-- packages/
|   |-- config/
|   |-- contracts/
|   |-- database/
|   |-- logger/
|   `-- testing/
|-- .editorconfig
|-- .gitignore
|-- README.md
|-- REPOSITORY_GUIDE.md
|-- TECHNOLOGIES.md
|-- eslint.config.mjs
|-- package.json
|-- pnpm-workspace.yaml
|-- prettier.config.mjs
|-- tsconfig.base.json
`-- turbo.json
```

## Root Directory

### `apps/`

Contains runnable applications. Right now there is only one app: the backend API.

### `packages/`

Contains shared internal libraries used by the app. These packages hold cross-cutting concerns so the API app stays focused on HTTP behavior.

### `docs/`

Contains architecture notes, conventions, backlog planning, and detailed phase-by-phase implementation plans. Most of the future product scope lives here today as documentation.

### `package.json`

The monorepo root package file.

Important details:

- workspace name: `lingo-abyssinia`
- package manager: `pnpm@10.8.0`
- required Node version: `>=24.0.0`
- root scripts:
  - `dev`
  - `build`
  - `lint`
  - `test`
  - `typecheck`
  - `format`
  - `format:write`

The root scripts delegate work across the workspace through Turbo.

### `pnpm-workspace.yaml`

Defines which folders belong to the workspace:

- `apps/*`
- `packages/*`

### `turbo.json`

Defines task orchestration rules for the monorepo.

Current behavior:

- `dev` runs as a persistent uncached task
- `build`, `lint`, `test`, and `typecheck` run with dependency awareness across packages
- `build` expects outputs such as `dist/**`
- `test` may produce `coverage/**`

### `tsconfig.base.json`

Shared TypeScript baseline for the entire repo.

Important choices:

- `strict: true`
- `noUncheckedIndexedAccess: true`
- ES module output and bundler-style module resolution
- shared path aliases for internal packages:
  - `@lingo/config`
  - `@lingo/contracts`
  - `@lingo/database`
  - `@lingo/logger`
  - `@lingo/testing`

This file is what makes the workspace feel like one coherent TypeScript codebase instead of unrelated subprojects.

### `eslint.config.mjs`

Shared linting rules for JavaScript and TypeScript files.

Notable choices:

- ignores build outputs and declaration files
- uses the ESLint recommended config
- uses `typescript-eslint` recommended rules
- enforces consistent type imports
- errors on unused variables unless they intentionally start with `_`

### `prettier.config.mjs`

Shared formatting rules:

- semicolons enabled
- single quotes preferred
- trailing commas enabled

### `.editorconfig`

Normalizes low-level formatting rules across editors:

- UTF-8 encoding
- LF line endings
- 2-space indentation
- final newline insertion
- trailing whitespace trimming

### `.gitignore`

Ignores generated or local-only artifacts such as:

- `node_modules`
- `.pnpm-store`
- `.turbo`
- `dist`
- `coverage`
- `.next`
- local `.env` files

### `README.md`

Short entry-level description of the repo. It gives the high-level workspace layout and says Phase 01 is about establishing the baseline structure.

### `TECHNOLOGIES.md`

Project-level technology guidance. It describes the intended backend stack, supporting tools, deferred technologies, and the conventions future work should follow.

### `REPOSITORY_GUIDE.md`

This file. It is the detailed orientation document for the current repo state.

## `apps/api`

`apps/api` is the only runnable application in the repository right now. It is an Express-based backend API.

### What this app currently does

- boots an Express server
- parses and validates environment variables
- optionally connects to MongoDB
- configures security middleware
- attaches request and auth context
- logs requests
- exposes liveness and readiness endpoints
- exposes a bootstrap endpoint for clients
- translates errors into a standardized response shape

### `apps/api/package.json`

Defines package-local scripts:

- `dev`: `tsx watch src/index.ts`
- `build`
- `lint`
- `test`
- `typecheck`

Important runtime dependencies:

- `express`
- `helmet`
- `cors`
- `express-rate-limit`
- `cookie-parser`
- the internal `@lingo/*` packages

Important dev dependencies:

- `tsx`
- `supertest`
- API-related type packages
- `@lingo/testing`

### `apps/api/src/index.ts`

The app bootstrap entry point.

What happens here:

1. environment variables are parsed through `createApiEnv`
2. a logger is created with the scope `api.bootstrap`
3. the app connects to MongoDB if `DATABASE_URL` exists
4. the Express app is created via `createApp()`
5. the server starts listening on the configured host and port
6. startup success or bootstrap failure is logged

This file intentionally stays small. It owns startup, not application logic.

### `apps/api/src/app.ts`

The main Express wiring function.

`createApp()` configures:

- `helmet` for secure headers
- `cors` with configured allowed origins and credentials support
- rate limiting with a one-minute window and a `max` of `120`
- JSON body parsing
- cookie parsing
- request context attachment
- request logging
- auth context attachment
- public health routes
- versioned API routes under `/api/v1`
- 404 handling
- centralized error handling

This is the central composition point for the API.

### `apps/api/src/app.test.ts`

Current integration tests for the API app.

What is tested:

- `GET /healthz` returns success
- OpenAPI JSON and docs behavior
- auth registration, login, refresh, logout, password reset, and current-user flows
- `GET /api/v1/platform/bootstrap` preserves the expected auth bootstrap shape with real auth cookies

This test file confirms the app boots and the current auth/bootstrap flows behave as expected.

### `apps/api/src/routes`

High-level route registration layer.

#### `health.routes.ts`

Creates `healthRouter` and mounts system-level operational routes. It currently delegates to the `system` module.

#### `v1.routes.ts`

Creates `v1Router` and mounts versioned API modules. Right now it mounts the `platform` and `auth` modules under `/api/v1`.

### `apps/api/src/modules`

Feature-oriented organization inside the API app.

The implemented modules are:

- `system`
- `platform`
- `auth`

#### `modules/system`

Owns operational endpoints used for monitoring and deployment health checks.

`routes/system.routes.ts` defines:

- `GET /healthz`
- `GET /readyz`

`services/system.service.ts` implements:

- `getHealthReport()`
- `getReadinessReport()`

Behavior:

- health returns a simple `{ status: 'ok', timestamp }`
- readiness returns `{ status: 'ready', database, timestamp }`
- readiness includes the current database connection status from `@lingo/database`

#### `modules/platform`

Owns baseline platform/bootstrap behavior for clients.

`routes/platform.routes.ts` defines:

- `GET /api/v1/platform/bootstrap`

`services/platform.service.ts` builds the payload returned by that route.

Current payload includes:

- whether the request is authenticated
- a minimal user object when auth exists
- the recommended dashboard path
- a map of dashboard paths by role

This is the most application-specific endpoint currently implemented.

#### `modules/auth`

Owns the current identity and session lifecycle routes.

`routes/auth.routes.ts` defines:

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/password-reset/request`
- `POST /api/v1/auth/password-reset/confirm`

`services/auth.service.ts` implements:

- registration and duplicate-email protection
- password hashing and password-reset token issuance
- login and refresh session creation/rotation
- logout revocation
- current-user retrieval
- auth audit logging

### `apps/api/src/middleware`

Reusable Express middleware lives here.

#### `auth-context.middleware.ts`

Current cookie-based auth middleware.

What it does:

- reads the `lingo_access_token` cookie
- verifies the access token and loads the session and user from MongoDB
- attaches `request.auth` when the session is active and the user is allowed
- falls back to `request.auth = null` when no valid authenticated session exists

#### `request-context.middleware.ts`

Creates `request.requestContext` for every request.

Current fields:

- `requestId`
- `startedAt`
- `method`
- `path`

If the caller sends `x-request-id`, that ID is reused. Otherwise a UUID is generated.

#### `request-logger.middleware.ts`

Logs request completion through `@lingo/logger`.

The log metadata currently includes:

- request ID
- method
- URL path
- status code
- duration in milliseconds
- authenticated user ID if present
- authenticated role if present

#### `require-role.middleware.ts`

Factory middleware for role-based access checks.

Behavior:

- returns `401 unauthorized` if no authenticated user is attached
- returns `403 forbidden` if the authenticated user does not have an allowed role
- delegates the error through `AppError`

This middleware is ready for future protected routes even though only a minimal route set exists today.

#### `validate.middleware.ts`

Schema validation middleware for `body`, `query`, or `params`.

It parses the selected request segment with Zod and replaces the request value with the parsed result.

#### `not-found.middleware.ts`

Returns a standardized `404` envelope when no route matches.

#### `error-handler.middleware.ts`

Centralized error translator.

It currently handles:

- `ZodError` as `400 validation_error`
- `AppError` using its own status code and standardized error code
- unknown errors as `500 internal_error`

Unhandled errors are also logged with request metadata.

### `apps/api/src/lib`

App-local helper utilities.

#### `lib/http/app-error.ts`

Defines the `AppError` class used by middleware and route logic.

It carries:

- a human-readable message
- a standardized error code
- an HTTP status code
- optional extra details

#### `lib/http/response.ts`

Defines shared response helpers:

- `sendSuccess(response, data, meta?)`
- `sendFailure(response, statusCode, error)`

These helpers ensure every route uses the same response envelope pattern.

#### `lib/http/pagination.ts`

Wraps `PaginationQuerySchema` from `@lingo/contracts` and provides a small helper for parsing pagination query params.

#### `lib/auth/dashboard.ts`

Chooses a recommended dashboard path based on auth state.

Behavior:

- authenticated users are routed based on role
- unauthenticated users get `/login`

### `apps/api/src/types`

Type definitions shared inside the API app.

#### `types/auth.ts`

Defines:

- `AuthContext`
- `RequestContext`

These types describe the request-level data attached by middleware.

#### `types/express.d.ts`

Augments the Express `Request` type to add:

- `auth`
- `requestContext`

Without this file, the middleware-added properties would not be type-safe across the app.

## `packages/contracts`

This package is the transport-layer source of truth. It contains the shared schemas and types used to define request and response shapes.

### What this package currently contains

- user role and status enums
- dashboard path mapping by role
- standardized API error and envelope schemas
- pagination schemas
- bootstrap response schemas

### `packages/contracts/src/index.ts`

Re-exports everything from the package's modules.

### `packages/contracts/src/auth.ts`

Defines:

- `UserRoleSchema`
- `UserStatusSchema`
- the derived TypeScript types `UserRole` and `UserStatus`
- `dashboardPathByRole`

Current roles:

- `learner`
- `content_manager`
- `system_admin`

Current statuses:

- `active`
- `suspended`
- `invited`

### `packages/contracts/src/http.ts`

Defines the shared HTTP contract primitives.

Important exports:

- `StandardErrorCodeSchema`
- `PaginationQuerySchema`
- `PaginationMetaSchema`
- `ApiErrorSchema`
- `createSuccessEnvelopeSchema(...)`
- `ApiFailureEnvelopeSchema`

Current standard error codes:

- `validation_error`
- `unauthorized`
- `forbidden`
- `not_found`
- `rate_limited`
- `internal_error`

### `packages/contracts/src/platform.ts`

Defines the schema and types for the platform bootstrap response.

Important exports:

- `AuthBootstrapUserSchema`
- `AuthBootstrapDataSchema`
- `AuthBootstrapEnvelopeSchema`
- `dashboardPaths`

This keeps the bootstrap route aligned with a shared contract rather than a route-local ad hoc shape.

## `packages/config`

This package is responsible for typed environment parsing.

It intentionally contains configuration validation, not business logic.

### `packages/config/src/index.ts`

Defines `createApiEnv(rawEnv)`.

Current parsed variables:

- `NODE_ENV`
- `APP_ENV`
- `HOST`
- `PORT`
- `DATABASE_URL`
- `DNS_SERVERS`
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `CORS_ORIGINS`
- `COOKIE_SECURE`
- `OPENAPI_ENABLED`
- `ACCESS_TOKEN_TTL_MINUTES`
- `REFRESH_TOKEN_TTL_DAYS`
- `PASSWORD_RESET_TOKEN_TTL_MINUTES`
- `BCRYPT_SALT_ROUNDS`

Important normalization behavior:

- `PORT` is coerced to a positive integer
- `DNS_SERVERS` is split into an optional array by commas
- `CORS_ORIGINS` is split into an array by commas
- `COOKIE_SECURE` is turned into a boolean
- `OPENAPI_ENABLED` defaults on for `local` and `staging`, and off for `production`
- token TTL and bcrypt values are coerced to positive integers
- sensible defaults are provided for local development

### `packages/config/src/index.test.ts`

Verifies the environment parsing behavior with Vitest.

The current test confirms that:

- `PORT` is parsed as a number
- `CORS_ORIGINS` becomes an array

## `packages/database`

This package contains database connection and persistence foundations.

Right now it is intentionally small and focused.

### `packages/database/src/index.ts`

Re-exports the connection helpers and Mongoose models.

### `packages/database/src/connection.ts`

Defines:

- `connectDatabase(databaseUrl)`
- `disconnectDatabase()`
- `getDatabaseStatus()`

Important behavior:

- reuses the existing connection if already connected
- disables Mongoose `autoIndex`
- exposes a simple health-friendly status object containing both the raw ready state and a human-readable label

### `packages/database/src/models`

Contains the initial Mongoose models.

These models are the beginning of the identity/session/audit layer.

#### `models/user.ts`

Defines the `UserModel`.

Current fields:

- `email`
- `passwordHash`
- `displayName`
- `role`
- `status`
- `avatarUrl`
- timestamps

Important details:

- `email` is unique, indexed, trimmed, and lowercased
- `passwordHash` is `select: false`
- `role` and `status` are constrained to the current contract values

#### `models/session.ts`

Defines the `SessionModel`.

Current fields:

- `userId`
- `refreshTokenHash`
- `userAgent`
- `ipAddress`
- `expiresAt`
- `revokedAt`
- timestamps

Important details:

- `userId` is indexed
- `expiresAt` is indexed
- `refreshTokenHash` is `select: false`

#### `models/audit-log.ts`

Defines the `AuditLogModel`.

Current fields:

- `actorId`
- `action`
- `targetType`
- `targetId`
- `metadata`
- `createdAt`

This model is intended to support auditability once more real business actions exist.

## `packages/logger`

This package provides the repo's shared logger.

### `packages/logger/src/index.ts`

Exports `createLogger(scope)`.

Current behavior:

- emits JSON log lines
- includes `level`, `scope`, `message`, and `timestamp`
- optionally attaches structured metadata
- routes `warn` to `console.warn`
- routes `error` to `console.error`
- routes other levels to `console.log`

Sensitive values are recursively redacted for keys such as:

- `password`
- `passwordHash`
- `refreshToken`
- `refreshTokenHash`
- `token`
- `cookie`
- `authorization`

Errors are also normalized into plain serializable objects with `name`, `message`, and `stack`.

## `packages/testing`

This package contains small shared test utilities.

### `packages/testing/src/index.ts`

Re-exports the testing helpers.

### `packages/testing/src/api.ts`

Defines small cookie helpers for authenticated integration tests:

- `getSetCookieHeaders(response)`
- `createCookieHeader(cookies)`

### `packages/testing/src/fixtures.ts`

Provides simple auth fixture objects for:

- a learner
- a content manager
- a system admin

These fixtures are lightweight and mainly support examples and future tests.

## `docs`

The `docs` directory is important in this repo because a lot of the product scope still lives as specifications and plans.

### `docs/Lingo Absinniya.txt`

This appears to be the original broad project reference document. It is useful for understanding the intended product beyond what the current code implements.

### `docs/architecture`

Contains architecture-specific guidance.

#### `phase-01-baseline.md`

Explains:

- the responsibility boundaries between `apps/api` and `packages/*`
- baseline API conventions
- the intended module folder pattern
- the initial route map
- shared package rules

This file is the architectural interpretation of the current scaffold.

### `docs/engineering`

Contains implementation conventions for contributors.

#### `conventions.md`

Defines expectations around:

- repository organization
- API layering
- model responsibilities
- naming conventions
- delivery workflow

This file is the coding and project-structure rulebook for future implementation.

### `docs/backlog`

Contains planning-oriented backlog documentation.

#### `implementation-backlog.md`

Explains:

- the planned implementation phases
- the definition of done for future work
- immediate follow-up priorities after the current baseline phase

### `docs/phases`

Contains detailed phase plans for the product roadmap.

Current files:

- `phase-01-product-baseline-and-repo-architecture.md`
- `phase-02-core-domain-and-data-model.md`
- `phase-03-identity-accounts-and-role-management.md`
- `phase-04-curriculum-and-content-management.md`
- `phase-05-assessment-and-learning-engine.md`
- `phase-06-progress-gamification-certificates-and-reports.md`
- `phase-07-community-and-notifications.md`
- `phase-09-quality-security-and-performance-hardening.md`
- `phase-10-content-seeding-uat-and-launch.md`

These are planning documents, not implemented features.

One thing worth noting: there is no Phase 08 file in this repo because the backlog explicitly treats frontend dashboards and integrated user flows as work in a separate frontend codebase.

## Current Request Lifecycle

The implemented API flow looks like this:

1. `apps/api/src/index.ts` parses config and optionally connects to MongoDB.
2. `createApp()` in `apps/api/src/app.ts` builds the Express app.
3. middleware runs in this order:
   - security and body parsing middleware
   - `attachRequestContext`
   - `requestLogger`
   - `attachAuthContext`
4. routes are matched:
   - `/healthz`
   - `/readyz`
   - `/api/v1/platform/bootstrap`
   - `/api/v1/auth/*`
5. unmatched routes go to the 404 middleware.
6. validation, app, and unknown errors are translated by the centralized error handler.

## Current API Surface

### `GET /healthz`

Purpose:

- simple liveness check

Returns:

- success envelope
- `{ status: 'ok', timestamp }`

### `GET /readyz`

Purpose:

- readiness check for deployments or orchestration

Returns:

- success envelope
- `{ status: 'ready', database, timestamp }`

The `database` field comes from `getDatabaseStatus()`.

### `GET /api/v1/platform/bootstrap`

Purpose:

- give clients a session-aware startup payload

Current behavior without valid auth cookies:

- `isAuthenticated` is `false`
- `user` is `null`
- `recommendedDashboard` is `/login`
- dashboard mappings are still returned

Current behavior with valid auth cookies:

- `isAuthenticated` is `true`
- `user` contains the authenticated user DTO
- `recommendedDashboard` depends on the authenticated role
- dashboard mappings are returned

### `POST /api/v1/auth/register`

Purpose:

- create a learner account, start a session, and issue auth cookies

Returns:

- success envelope
- current-user DTO in `data`

### `POST /api/v1/auth/login`

Purpose:

- authenticate an existing user, create a session, and issue auth cookies

Returns:

- success envelope
- current-user DTO in `data`

### `POST /api/v1/auth/refresh`

Purpose:

- rotate the refresh-token session and issue fresh auth cookies

Returns:

- success envelope
- current-user DTO in `data`

### `POST /api/v1/auth/logout`

Purpose:

- revoke the current session when possible and clear auth cookies

### `GET /api/v1/auth/me`

Purpose:

- return the current authenticated user

### `POST /api/v1/auth/password-reset/request`

Purpose:

- accept an email and always return success for valid input to avoid account enumeration

### `POST /api/v1/auth/password-reset/confirm`

Purpose:

- consume a reset token, update the password, and revoke active sessions

## How the Pieces Fit Together

The codebase is organized around a clean separation of responsibilities:

- `apps/api` owns HTTP concerns and route composition
- `packages/contracts` owns shared transport shapes
- `packages/config` owns environment validation
- `packages/database` owns persistence concerns
- `packages/logger` owns structured logging
- `packages/testing` owns test helpers
- `docs` owns architectural and roadmap context

That separation is the main thing this repo has already done well. Even though the broader product surface is still small, the project has clear extension points for expanding auth, domain modules, DTOs, and persistence logic later.

## Best Way To Read This Repo

If someone is new to the codebase, the easiest order is:

1. read `README.md` for the quick overview
2. read this `REPOSITORY_GUIDE.md`
3. inspect `apps/api/src/app.ts` to understand runtime wiring
4. inspect `packages/contracts` to understand the shared API shape
5. inspect `packages/database` to see the initial persistence model
6. read `docs/architecture/phase-01-baseline.md` and `docs/engineering/conventions.md` to understand intended future structure

## Bottom Line

This repo is currently a backend-focused monorepo with a working Express API, shared internal libraries, auth/session foundations, and extensive planning docs for future phases.

It is well structured for expansion, but it should still be thought of as an early backend implementation rather than a complete platform backend.
