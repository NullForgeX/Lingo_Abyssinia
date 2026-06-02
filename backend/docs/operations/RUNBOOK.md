# Operations Runbook

## Local Bootstrap

1. Copy env files:
   - `cp apps/api/.env.example apps/api/.env`
   - `cp apps/seeder/.env.example apps/seeder/.env`
2. Start MongoDB locally.
3. Seed launch content: `pnpm seed`
4. Verify seed: `pnpm seed:check`
5. Start API: `pnpm --filter @lingo/api dev`
6. Smoke check: `BASE_URL=http://127.0.0.1:4000 SMOKE_USE_SEED_DEMO=true pnpm --filter @lingo/api smoke:check`

## Staging Deploy Verification

After deploy:

1. `GET /healthz` → 200
2. `GET /readyz` → 200 (database connected)
3. Run smoke check against staging base URL
4. If staging was freshly provisioned, run seeder against staging `DATABASE_URL` from a trusted runner (not from end-user machines)

## Production Guardrails

- Keep `OPENAPI_ENABLED=false` in production unless explicitly required.
- Set `COOKIE_SECURE=true` and non-localhost `CORS_ORIGINS`.
- Use secrets ≥ 32 characters for JWT keys in production.
- Do not seed production without `SEED_ALLOW_PRODUCTION=true` and an approved window.

## Rollback Criteria

Rollback the deployment if any of the following persist after a release:

- `/readyz` reports database unavailable
- Smoke check fails on health, auth, or learner language listing (when demo seed is present)
- Error rate spike on auth or learning routes
- Seed check fails immediately after a planned seed operation

## Logs

API logs are structured JSON via `@lingo/logger`. Correlate client issues with `requestId` from API error envelopes.

## Recovery

1. Roll back to the last known-good deployment artifact.
2. Confirm `/healthz` and `/readyz`.
3. Re-run smoke check.
4. If data migration or seed failure is suspected, restore MongoDB from backup and re-run `pnpm seed:check`.

See also [SEEDING.md](./SEEDING.md) and [LAUNCH_CHECKLIST.md](./LAUNCH_CHECKLIST.md).
