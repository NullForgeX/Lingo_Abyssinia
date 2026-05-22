# Implementation Backlog Baseline

This backlog groups the project into implementation phases so future work can build on the repository scaffold without redefining ownership every time.

## Phase Queue

1. `Phase 01`: Repository baseline, API shell, shared conventions, and route contracts
2. `Phase 02`: Core domain models and DTO contracts
3. `Phase 03`: Identity, accounts, roles, and session-aware bootstrapping
4. `Phase 04`: Curriculum and content management
5. `Phase 05`: Assessment and learning engine
6. `Phase 06`: Progress, gamification, certificates, and reports
7. `Phase 07`: Community and notifications
8. `Phase 08`: Frontend role dashboards and integrated user flows in the separate frontend codebase
9. `Phase 09`: Quality, security, and performance hardening
10. `Phase 10`: Content seeding, UAT, and launch readiness

## Phase Status Notes

- `Phase 09A`: Release readiness baseline and quality inventory is complete for the backend repository. See [`phase-09a-release-readiness-baseline.md`](./phase-09a-release-readiness-baseline.md).
- `Phase 09B`: Automated regression and contract coverage is complete. See [`phase-09b-regression-and-contract-coverage.md`](./phase-09b-regression-and-contract-coverage.md).
- `Phase 09C`: Security, authorization, and privacy hardening is complete. See [`phase-09c-security-and-privacy-hardening.md`](./phase-09c-security-and-privacy-hardening.md).
- `Phase 09D`: Observability, reliability, and operational safeguards is complete. See [`phase-09d-observability-and-ops.md`](./phase-09d-observability-and-ops.md).
- `Phase 09E`: Performance, index, and load hardening is complete. See [`phase-09e-performance-and-indexes.md`](./phase-09e-performance-and-indexes.md).
- `Phase 09F`: Final hardening gate and release-candidate freeze is complete. See [`phase-09f-final-hardening-gate.md`](./phase-09f-final-hardening-gate.md).
- `Phase 10`: Backend launch seeder (`apps/seeder`), operations docs (`docs/operations/`), and post-launch backlog are in place. UAT execution and frontend verification against seeded content remain ongoing.

## Definition of Done for New Work

- Route, service, and persistence ownership are obvious from file placement.
- New request and response shapes are added to `packages/contracts`.
- Configuration changes are reflected in `packages/config` and relevant `.env.example` files.
- Sensitive data is redacted from logs and excluded from DTOs.
- API additions use versioned routes and standardized envelopes.
- Build, lint, typecheck, and relevant tests are updated together.
- Architectural decisions that affect more than one package are documented.

## Immediate Follow-Up After Phase 01

- Expand `packages/contracts` with user profile, session, and admin user-management schemas.
- Add session-aware auth middleware that replaces the debug auth shim used by the current scaffold.
- Keep API contracts frontend-agnostic so the separate frontend codebase can consume them cleanly.
- Add domain models and indexes in `packages/database` without leaking raw documents through API routes.
