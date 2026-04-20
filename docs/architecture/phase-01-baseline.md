# Phase 01 Baseline Architecture

This document captures the repository boundaries, application responsibilities, shared package ownership, and baseline API map established by Phase 01.

## Application Boundaries

| Area | Responsibility | Notes |
| --- | --- | --- |
| `apps/api` | HTTP API, request validation, auth context propagation, error handling, service orchestration | Keeps route handlers thin and delegates business rules to services. |
| `packages/contracts` | Zod schemas, DTOs, enums, API envelopes, pagination contracts | Source of truth for transport shapes. |
| `packages/config` | Typed environment parsing for API services | No business logic belongs here. |
| `packages/database` | Database connection helpers and persistence foundations | Keeps storage concerns out of route handlers. |
| `packages/logger` | Structured logging and redaction utilities | Shared logging shape across apps and packages. |
| `packages/testing` | Shared test fixtures and integration helpers | Supports API integration tests and later UI test helpers. |

## API Conventions

- Versioned routes live under `/api/v1`.
- Health endpoints remain stable at `/healthz` and `/readyz`.
- Success responses use an envelope with `success`, `data`, and optional `meta`.
- Failure responses use an envelope with `success: false` and a standardized error object.
- Request context is attached early and includes `requestId`, method, path, and timing origin.
- Auth context is attached separately so future auth logic can evolve without changing route shapes.
- Pagination, filtering, and role middleware are defined as shared extension points from the start.

## Feature Folder Pattern for `apps/api`

Each backend module should prefer this shape:

```text
src/modules/<feature>/
  routes/
  services/
  data-access/      # only when query complexity justifies it
  mappers/          # only when DTO mapping becomes non-trivial
```

Route handlers should own HTTP concerns only. Services should own business rules. Database models and query helpers should stay out of transport-layer files.

## API Baseline Routes

| Route | Audience | Purpose |
| --- | --- | --- |
| `/healthz` | Public | Liveness check |
| `/readyz` | Public | Readiness check |
| `/api/v1/platform/bootstrap` | Auth-aware client | Bootstrap contract for authenticated session-aware consumers |

## Shared Package Rules

- Contracts are transport-first, not persistence-first.
- Config parsing must fail fast when required inputs are missing or invalid.
- Logger output must never leak secrets or raw credentials.
- Database models should remain focused on persistence constraints, indexes, and timestamps.
- Testing helpers should remove duplication, not create a second abstraction layer around the app.
