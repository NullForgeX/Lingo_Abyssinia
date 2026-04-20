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
