# Engineering Conventions

These conventions are the baseline rules for implementing Lingo-Abyssinia across the API and shared packages.

## Repository Rules

- Organize code by application or package ownership first, then by feature.
- Keep reusable contracts, config, logging, database, and testing logic in `packages/*`.
- Do not place domain business rules in framework boot files or route registration files.

## API Rules

- Use `/api/v1` for versioned endpoints.
- Keep route handlers thin and move business logic into services.
- Keep Mongoose schemas focused on persistence constraints, indexes, timestamps, and minimal document helpers.
- Never return raw Mongoose documents directly from API routes.
- Standardize success and error envelopes across the API.
- Attach request context and auth context in middleware instead of rebuilding them inside handlers.

## Naming Rules

- Use singular names for models and types, plural names for collections of routes or lists.
- Use `*.routes.ts` for HTTP route registration and `*.service.ts` for business logic.
- Prefer domain-specific names over generic names such as `data`, `info`, or `handler`.

## Delivery Workflow Expectations

- Add or update shared contracts before wiring new API flows.
- Every new endpoint must include shared contract updates, OpenAPI route registration, integration tests, and a regenerated `apps/api/openapi/openapi.v1.json` artifact.
- Add `.env.example` updates when configuration changes.
- Include tests for new validation, route registration, or contract-sensitive behavior where practical.
- Document cross-package architectural decisions in `docs/architecture`.
