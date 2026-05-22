# Launch Checklist

Use this checklist for staging sign-off and production go/no-go.

## Engineering

- [ ] `pnpm lint` passes
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes
- [ ] `pnpm openapi:check` passes
- [ ] `pnpm build` passes
- [ ] `pnpm seed:check` passes on the target environment (after `pnpm seed`)
- [ ] Post-deploy smoke check passes (`smoke:check`, with `SMOKE_USE_SEED_DEMO=true` when demo seed is present)

## Security and Configuration

- [ ] Production JWT secrets meet length and uniqueness requirements
- [ ] `COOKIE_SECURE=true` in production
- [ ] `CORS_ORIGINS` lists real frontend origins (including port `8080` if using the Vite app)
- [ ] `OPENAPI_ENABLED` disabled in production unless explicitly approved
- [ ] Database backups configured for the target environment

## Content

- [ ] Amharic, Oromo, and Tigrinya launch languages are `active`
- [ ] Published units, lessons, and exercises match expected catalog counts (see [SEEDING.md](./SEEDING.md))
- [ ] Demo or real reviewer accounts can complete at least one lesson attempt end-to-end

## UAT

- [ ] Learner journey signed off (see [UAT_SCENARIOS.md](./UAT_SCENARIOS.md))
- [ ] Content manager journey signed off
- [ ] System admin journey signed off
- [ ] Launch blockers triaged (fix, defer with owner, or accept)

## Go / No-Go

**Go** when all blocking items above are checked and rollback steps in [RUNBOOK.md](./RUNBOOK.md) are understood.

**No-Go** when seed verification fails, smoke checks fail, or unresolved P0/P1 defects remain in learner auth, curriculum discovery, or assessment submission.
