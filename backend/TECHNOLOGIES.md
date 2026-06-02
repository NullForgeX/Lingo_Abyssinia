# Backend Technologies Guide

This file is the authoritative backend technology guideline for future LLMs and contributors working on Lingo-Abyssinia. Treat these choices as the default backend stack for v1 unless a newer repository document explicitly overrides them.

## Primary Backend Stack

| Area | Technology | Version / Choice | Why it is used |
| --- | --- | --- | --- |
| Runtime | Node.js | 24 LTS | Primary backend runtime for the API and supporting services. |
| Language | TypeScript | 5.x | Strict typing across the backend, shared contracts, and tooling. |
| Package management | pnpm | Workspace-based monorepo | Manages apps and shared packages in one repository. |
| API framework | Express | 5.x | Main HTTP API framework in `apps/api`. |
| Database | MongoDB Atlas | 8.2 | Primary managed database for users, lessons, progress, community data, notifications, and certificates. |
| ODM | Mongoose | 9.x | Schema modeling, validation, indexes, and database access for MongoDB. |
| Authentication | JWT | Access + refresh token flow | Auth model for learner, admin, and system admin sessions. |
| Session transport | Secure HTTP-only cookies | Required | Carries auth tokens securely between browser and API. |
| Password hashing | bcrypt | Current stable release | Hashes passwords with an adaptive algorithm. |
| Validation and contracts | Zod | Current 4.x-compatible project choice | Request validation, response validation, and shared DTO/schema contracts. |
| Media storage | Cloudinary | v1 default | Stores lesson audio, images, badge graphics, and similar media assets. |
| Certificate generation | pdf-lib | Current stable release | Generates certificate artifacts behind a dedicated rendering service boundary. |

## Supporting Backend Technologies

| Area | Technology / Approach | Role in the system |
| --- | --- | --- |
| Security headers | Helmet | Enables secure default HTTP headers. |
| Cross-origin protection | CORS restrictions | Limits allowed client origins and cross-origin access. |
| Abuse protection | Rate limiting | Protects login, registration, reset, notification, and forum endpoints from abuse. |
| Environment safety | Centralized environment validation | Fails fast on invalid or missing configuration. |
| Logging | `packages/logger` | Structured backend logging with a consistent metadata shape. |
| Health checks | Health and readiness endpoints | Supports deployment checks and operational monitoring. |
| Testing | Vitest | Backend unit and service-level test runner. |
| API integration testing | Supertest | Integration testing for Express routes and HTTP behavior. |
| Deployment | Render | Hosts the backend API in v1. |
| Database hosting | MongoDB Atlas | Managed cloud database hosting. |
| CI/CD | GitHub Actions | Build, lint, typecheck, test, and deployment automation. |
| API organization | Versioned REST endpoints under `/api/v1` | Stable and explicit API versioning model. |
| API shape | Shared contracts / DTOs | Keeps API consumers aligned on request and response shapes. |
| Notification delivery | Polling / revalidation | In-app notification refresh strategy for v1 without heavy real-time infrastructure. |

## Deferred / Not In v1

The following technologies are intentionally not part of the default backend for v1. Future LLMs should not introduce them unless a later specification explicitly requires them.

| Technology / Pattern | Status | Reason |
| --- | --- | --- |
| Redis | Not in v1 | No approved requirement yet for caching, queues, or distributed session storage. |
| Background workers / job queues | Not in v1 | Keep the initial system operationally simple unless proven necessary later. |
| WebSockets / Socket.IO | Not in v1 | Notifications should use polling or revalidation in v1. |
| Real-time chat infrastructure | Not in v1 | Community scope is discussion-oriented, not chat-oriented. |
| Email infrastructure | Not in v1 by default | Do not assume transactional email delivery unless a later phase explicitly adds it. |
| Search engine infrastructure | Not in v1 | Do not add Elasticsearch, Meilisearch, or similar systems without an approved scope change. |
| AWS S3 as the default media store | Deferred | Cloudinary is the selected v1 media platform. |
| Dedicated certificate verification portal | Not in v1 | Certificate generation is in scope; public verification is not required by default. |

## Backend Conventions

- Use versioned routes under `/api/v1`.
- Keep a route-service-data access separation in `apps/api`.
- Keep route handlers thin; put business logic in services.
- Do not hide major application behavior inside large Mongoose hooks.
- Keep Mongoose schemas focused on persistence constraints, indexes, and storage concerns.
- Use shared contracts and DTOs as the API source of truth.
- Return sanitized DTOs only.
- Never expose password hashes, raw tokens, secrets, internal security metadata, or other sensitive internals in API responses.
- Prefer compact, pagination-friendly APIs for notifications, community threads, reports, and other list endpoints.
- Keep notification creation decoupled from notification presentation.
- Use structured logging consistently through `packages/logger`.
- Keep health and readiness endpoints stable for deployment and monitoring.
- Enforce role-based access server-side for learner, admin, and system admin capabilities.
- Use centralized validation for incoming requests and environment configuration.
- Prefer simple in-app notification refresh via polling or revalidation over heavy real-time infrastructure.
- Do not add Redis, background workers, WebSockets, email delivery infrastructure, or search engines unless a later spec explicitly expands the platform.

## Implementation Notes for Future LLMs

- This document is normative, not exploratory.
- When making backend decisions, prefer the technologies listed here over inventing new stack elements.
- If a new requirement appears to need extra infrastructure, confirm that the requirement is explicit before adding it.
- If another repository document later overrides a choice here, follow the newer explicit project decision and update this file.
