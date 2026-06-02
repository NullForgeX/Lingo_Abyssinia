# API Quickstart

This backend now publishes its API contract from the running app and from a committed artifact.

## Runtime Docs

When `OPENAPI_ENABLED` is enabled:

- `GET /openapi.json` returns the generated OpenAPI 3.0 spec
- `GET /docs` serves Swagger UI

By default:

- docs are enabled for `APP_ENV=local`
- docs are enabled for `APP_ENV=staging`
- docs are disabled for `APP_ENV=production`

You can override that behavior with `OPENAPI_ENABLED=true` or `OPENAPI_ENABLED=false`.

## Committed Spec

The generated spec artifact is committed at:

```text
apps/api/openapi/openapi.v1.json
```

Useful commands:

```bash
pnpm openapi:generate
pnpm openapi:check
```

## Auth Notes

The API uses cookie-based authentication.

Successful registration, login, and refresh responses set:

- `lingo_access_token`
- `lingo_refresh_token`

Send cookies back on later requests, especially for:

- `GET /api/v1/auth/me`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`

## Local Usage

Default local base URL:

```text
http://localhost:4000
```

Open the live docs in a browser:

```text
http://localhost:4000/docs
```

Fetch the spec directly:

```bash
curl http://localhost:4000/openapi.json
```
