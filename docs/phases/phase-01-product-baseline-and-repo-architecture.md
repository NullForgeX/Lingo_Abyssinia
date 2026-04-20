# Phase 01: Product Baseline and Repo Architecture

## Objective
Establish the repository, application boundaries, and shared engineering conventions required to deliver the rest of the platform without structural rework.

## Why This Phase Exists
The current repository provides backend foundation pieces but does not yet define the full product shape. This phase prevents later churn by setting the architecture for the API, shared packages, and the new web application before feature-specific development begins.

## Scope Included in This Phase
- Confirm v1 scope for learner, content manager, and system admin roles.
- Add the `apps/web` application to the monorepo with a baseline route structure.
- Define shared conventions for contracts, environment loading, logging, error handling, auth propagation, and API response envelopes.
- Establish coding standards, naming conventions, repository layout rules, and delivery workflow expectations.
- Create the implementation backlog with acceptance criteria grouped by phase and subsystem.

## Out of Scope for This Phase
- Implementing full learner, content, quiz, community, or reporting features.
- Designing final UI polish beyond the minimum layout and navigation shell.
- Adding optional infrastructure such as background workers or real-time transport unless a concrete need is proven later.

## Dependencies and Prerequisites
- Existing packages: `apps/api`, `packages/contracts`, `packages/config`, `packages/database`, `packages/logger`, and `packages/testing`.
- Agreement that the initial release is web-first and targets 2-3 languages.
- Agreement to keep TypeScript strictness and shared contracts as the default implementation model.

## Deliverables
- Monorepo updated to include `apps/web`.
- Architecture decision documentation for app boundaries and shared package responsibilities.
- Initial route map for learner, content manager, and admin experiences.
- Standardized API error and success handling rules.
- Definition-of-done checklist applied to all future phases.

## Backend Work
- Review the current Express structure and formalize a route-service-data access split in `apps/api`.
- Define module boundaries for feature folders so new domains do not leak route concerns into services or database models.
- Standardize error translation, request validation, request context propagation, and structured logging.
- Reserve extension points for authorization middleware, pagination, filtering, and feature-specific routers.

## Frontend Work
- Add `apps/web` with a framework that supports server-safe routing, code splitting, and strong TypeScript integration.
- Define route groups for public pages, learner pages, content manager pages, and admin pages.
- Create the initial layout shell, auth boundary handling, API client layer, and shared state conventions.
- Establish UI primitives, design tokens, form handling patterns, and error/loading states for future reuse.

## Shared Package/Contracts Work
- Define contract authoring rules in `packages/contracts`, including request schemas, response schemas, DTO types, and pagination contracts.
- Keep `packages/config` responsible for typed environment parsing only, not business logic.
- Keep `packages/logger` focused on structured logging and consistent metadata shape.
- Expand `packages/testing` with helpers for API integration, auth fixtures, and future UI test utilities.

## Data Model or API Changes
- No major domain entities are added in this phase.
- Existing API conventions must be formalized: versioned routes under `/api/v1`, envelope-based responses, standardized error codes, and role-safe auth context.
- Define the contract for dashboard redirection and authenticated user bootstrapping so the frontend can safely initialize session-aware pages.

## Security and Reliability Requirements
- Keep security middleware enabled by default: Helmet, CORS restrictions, request validation, and rate limiting where relevant.
- Ensure logs never expose raw passwords, tokens, or other secrets.
- Centralize environment validation so misconfiguration fails fast during startup.
- Keep health and readiness endpoints stable for deployment automation.

## Code Quality and Best-Practice Requirements
- Use strict TypeScript across all packages and do not bypass typing with `any` unless explicitly justified and isolated.
- Separate route handlers from business logic and database persistence from transport schemas.
- Prefer narrow, readable abstractions over large framework-style utility layers.
- Document architectural decisions when they affect more than one package or team workflow.
- Ensure any new tooling or framework choice improves maintainability, not just developer convenience.

## Testing Requirements
- Validate that the web app boots within the monorepo and shares lint, build, and typecheck workflows.
- Add smoke tests for API app initialization and route registration.
- Add configuration tests for required web and API environment variables.
- Verify standardized error handling and auth context are preserved after refactoring.

## Acceptance Criteria
- The repository has a clear place for API, frontend, shared contracts, and database logic.
- Another engineer can add a new feature without guessing where routes, services, schemas, or UI code belong.
- The web app can authenticate against the API foundation using defined contracts and route boundaries.
- Build, lint, test, and typecheck workflows cover all active packages.
- Engineering standards are documented and referenced by subsequent phase docs.

## Risks and Implementation Notes
- Avoid overengineering the initial structure with plugin systems, event buses, or overly generic repository layers.
- Pick the simplest frontend architecture that supports role-based dashboards and contract-driven data access.
- If a convention is not enforced by tooling, document it explicitly and add it to code review expectations.
