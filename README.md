# Lingo-Abyssinia Monorepo

This repository contains the backend API and the shared packages that support Lingo-Abyssinia.

## Workspace Layout

- `apps/api`: Express API and backend entrypoints
- `packages/contracts`: shared Zod schemas, DTOs, enums, and API envelopes
- `packages/config`: typed environment parsing
- `packages/database`: MongoDB connection helpers and persistence foundations
- `packages/logger`: structured logging utilities
- `packages/testing`: shared testing fixtures and helpers
- `docs`: architecture notes, phase plans, and engineering conventions

## Phase 01 Goal

Phase 01 establishes repository boundaries, shared engineering conventions, and the initial backend shells so later phases can build features without structural rework.

## Local Setup

Required toolchain:

- Node `24.x`
- `pnpm@10.8.0`

First-time setup:

```bash
pnpm install
```

Recommended checks before opening a pull request:

```bash
pnpm lint
pnpm openapi:check
pnpm typecheck
pnpm test
pnpm build
```

If you want tests to use an existing local MongoDB instance instead of `mongodb-memory-server`, set `TEST_DATABASE_URL_BASE`, for example:

```bash
TEST_DATABASE_URL_BASE=mongodb://127.0.0.1:27017 pnpm test
```

## API Docs

When `OPENAPI_ENABLED` is on, the API serves:

- `GET /openapi.json` for the generated OpenAPI 3.0 spec
- `GET /docs` for Swagger UI

The committed spec artifact lives at `apps/api/openapi/openapi.v1.json`.

Useful commands:

```bash
pnpm openapi:generate
pnpm openapi:check
```

See [docs/ci-collaboration.md](./docs/ci-collaboration.md) for the CI workflow and recommended branch protection settings.
