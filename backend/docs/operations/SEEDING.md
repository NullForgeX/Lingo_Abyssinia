# Launch Content Seeding

Phase 10 provides a repeatable seeder for local, staging, and approved production maintenance windows.

## Package

- App: `apps/seeder` (`@lingo/seeder`)
- Catalog source: `apps/seeder/src/data/course-catalog.ts` (mirrors the frontend launch curriculum shape)

## What Gets Seeded

| Resource | Count (launch catalog) |
| --- | --- |
| Languages | 3 (`amharic`, `oromo`, `tigrinya`) |
| Units | 36 (12 per language) |
| Lessons | 180 (5 per unit) |
| Exercises | 720 (4 per lesson) |
| Demo users | 3 (learner, content manager, system admin) |

All curriculum entities are upserted by stable `slug` (languages, units, lessons) or `lessonId + order` (exercises) and published for learner discovery routes.

## Setup

```bash
cp apps/seeder/.env.example apps/seeder/.env
```

Required:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | MongoDB connection string |
| `SEED_DEMO_PASSWORD` | Password applied to demo accounts (default `LaunchDemo123!`) |

Optional:

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_ENV` | `local` | Blocks production unless explicitly allowed |
| `SEED_RESET` | `false` | Delete launch-language curriculum before seeding |
| `SEED_ALLOW_PRODUCTION` | `false` | Must be `true` to seed when `APP_ENV=production` |
| `BCRYPT_SALT_ROUNDS` | `12` | Password hashing cost for demo users |

## Commands

From the repository root:

```bash
pnpm install
pnpm seed
pnpm seed:check
pnpm seed:reset
```

`seed:reset` runs `seed --reset`, which deletes launch-language curriculum and recreates it. Demo users are upserted but not deleted.

## Demo Accounts

| Email | Role |
| --- | --- |
| `learner@lingoabyssinia.com` | `learner` |
| `manager@lingoabyssinia.com` | `content_manager` |
| `admin@lingoabyssinia.com` | `system_admin` |

Password: value of `SEED_DEMO_PASSWORD` in `apps/seeder/.env`.

## Post-Seed Smoke Check

With the API running:

```bash
BASE_URL=http://127.0.0.1:4000 SMOKE_USE_SEED_DEMO=true pnpm --filter @lingo/api smoke:check
```

## Production Guard

The seeder refuses `APP_ENV=production` unless `SEED_ALLOW_PRODUCTION=true`. Prefer seeding staging first, then promoting data or re-running against production during a maintenance window.

## Verification

`pnpm seed:check` asserts catalog counts and demo user presence without mutating curriculum. Automated coverage lives in `apps/seeder/src/seed.test.ts`.
