# CI and Collaboration Setup

This repository uses GitHub Actions to protect the `main` branch from breaking changes.

## What CI Runs

The main workflow is:

- `.github/workflows/ci.yml`

It runs on:

- pull requests targeting `main`
- pushes to `main`
- manual `workflow_dispatch`

Required jobs:

- `lint`
- `typecheck`
- `test`
- `build`

All jobs use:

- Node `24.x`
- `pnpm@10.8.0`

The `test` job also starts a MongoDB service container and sets `TEST_DATABASE_URL_BASE` so the integration tests use a shared CI database instead of downloading MongoDB binaries with `mongodb-memory-server`.

## Local Contributor Workflow

Before opening a pull request, contributors should run:

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Notes:

- `pnpm` is the canonical package manager for this repo.
- `.nvmrc` is committed so local Node versions can match CI.
- Tests resolve MongoDB in this order:
  - `TEST_DATABASE_URL_BASE`, if set
  - a discovered or explicitly configured local `mongod` binary
  - `mongodb-memory-server`
- You can set `TEST_DATABASE_URL_BASE=mongodb://127.0.0.1:27017` locally if you want tests to use an existing MongoDB instance explicitly.
- You can set `MONGOD_SYSTEM_BINARY` if you want the fallback harness to use a specific local MongoDB binary path.
- `/healthz` and `/readyz` are runtime health endpoints, not CI checks.

## Recommended Branch Protection For `main`

In GitHub repository settings, enable these rules for `main`:

- require a pull request before merging
- require status checks to pass before merging
- require branches to be up to date before merging
- optionally block direct pushes except for maintainers
- optionally require conversations to be resolved before merging

Mark these checks as required:

- `lint`
- `typecheck`
- `test`
- `build`

## Why This Matters

This setup helps collaborators catch:

- lint regressions
- type errors
- broken tests
- broken builds

before changes are merged into `main`.
