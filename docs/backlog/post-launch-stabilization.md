# Post-Launch Stabilization Backlog

Items deferred from Phase 10 launch scope. Prioritize after initial release based on user feedback and monitoring.

## Frontend Integration

- Wire `lingo-abyssinia-frontend` to cookie-based API auth (replace `mockAuth` and `localStorage` tokens)
- Align frontend roles with backend (`system_admin`, `content_manager` vs `admin`)
- Add content-manager shell and routes (`/content-manager`)
- Consume `/api/v1/learning/*` and lesson runtime instead of `courseContent.ts`

## Content and Media

- Replace text-only audio exercises with reviewed audio assets and CDN URLs
- Linguistic review of generated seed phrases by native speakers
- Expand beyond 12 units per language when editorial pipeline is ready

## Operations

- Automated staging seed step in deploy pipeline
- MongoDB backup/restore drill documented per hosting provider
- Dashboards/alerts for API error rate, latency, and readiness failures

## Product (v1.1+)

- Public certificate verification flow (if required)
- Offline mode (explicitly out of v1 scope in thesis)
- Additional languages beyond Amharic, Oromo, Tigrinya

## Known Phase Alignment Notes

- Phase 09 hardening items may continue in parallel with stabilization
- Badge definitions are ensured at API runtime; no separate seed step required
