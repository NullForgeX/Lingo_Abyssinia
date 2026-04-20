# API Endpoints Guide

This document describes the backend endpoints that are currently implemented in `apps/api`, how to call them, and what to expect back.

## Base URL

Local development default:

```text
http://localhost:4000
```

Public routes:

- `/healthz`
- `/readyz`

Versioned API routes:

- `/api/v1/platform/*`
- `/api/v1/auth/*`

## Authentication Model

The API uses cookie-based authentication.

When registration, login, or refresh succeeds, the server sets two HTTP-only cookies:

- `lingo_access_token`
- `lingo_refresh_token`

Important behavior:

- the access token is short-lived and used to authenticate protected requests
- the refresh token is persisted through the `sessions` collection
- clients should send cookies back on subsequent requests
- `POST /api/v1/auth/refresh` uses the refresh cookie to rotate the session token and issue fresh cookies
- `POST /api/v1/auth/logout` clears both cookies

## Response Format

All successful responses use this envelope:

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

`meta` is optional.

All error responses use this envelope:

```json
{
  "success": false,
  "error": {
    "code": "validation_error",
    "message": "Request validation failed.",
    "details": {},
    "requestId": "..."
  }
}
```

Current standardized error codes:

- `validation_error`
- `unauthorized`
- `forbidden`
- `conflict`
- `not_found`
- `rate_limited`
- `internal_error`

## Quick Start With `curl`

Using a cookie jar makes the auth flow easier to test:

```bash
curl -i -c cookies.txt -X POST http://localhost:4000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"learner@example.com\",\"password\":\"StrongPass123!\",\"displayName\":\"Learner One\"}"
```

Then reuse the saved cookies:

```bash
curl -i -b cookies.txt http://localhost:4000/api/v1/auth/me
```

Refresh the session:

```bash
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:4000/api/v1/auth/refresh
```

Logout:

```bash
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:4000/api/v1/auth/logout
```

## System Endpoints

### `GET /healthz`

Purpose:

- liveness check

Authentication:

- none

Success response:

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "timestamp": "2026-04-20T12:34:56.000Z"
  }
}
```

### `GET /readyz`

Purpose:

- readiness check
- includes database connection state

Authentication:

- none

Success response:

```json
{
  "success": true,
  "data": {
    "status": "ready",
    "database": {
      "readyState": 1,
      "state": "connected"
    },
    "timestamp": "2026-04-20T12:34:56.000Z"
  }
}
```

## Platform Endpoint

### `GET /api/v1/platform/bootstrap`

Purpose:

- return the minimal client bootstrap payload
- works for both anonymous and authenticated requests

Authentication:

- optional

Success response when not authenticated:

```json
{
  "success": true,
  "data": {
    "isAuthenticated": false,
    "user": null,
    "recommendedDashboard": "/login",
    "dashboards": {
      "learner": "/learner",
      "content_manager": "/content-manager",
      "system_admin": "/admin"
    }
  },
  "meta": {
    "requestId": "..."
  }
}
```

Success response when authenticated:

```json
{
  "success": true,
  "data": {
    "isAuthenticated": true,
    "user": {
      "id": "6804...",
      "email": "learner@example.com",
      "displayName": "Learner One",
      "avatarUrl": null,
      "role": "learner",
      "status": "active"
    },
    "recommendedDashboard": "/learner",
    "dashboards": {
      "learner": "/learner",
      "content_manager": "/content-manager",
      "system_admin": "/admin"
    }
  },
  "meta": {
    "requestId": "..."
  }
}
```

## Auth Endpoints

### `POST /api/v1/auth/register`

Purpose:

- create a new learner account
- create a session
- set auth cookies

Authentication:

- none

Rate limit:

- `10` requests per minute

Request body:

```json
{
  "email": "learner@example.com",
  "password": "StrongPass123!",
  "displayName": "Learner One"
}
```

Notes:

- `email` is normalized to lowercase
- password must be at least `8` characters
- `displayName` is optional
- newly registered users are created with:
  - `role: "learner"`
  - `status: "active"`

Success response:

```json
{
  "success": true,
  "data": {
    "isAuthenticated": true,
    "user": {
      "id": "6804...",
      "email": "learner@example.com",
      "displayName": "Learner One",
      "avatarUrl": null,
      "role": "learner",
      "status": "active"
    },
    "recommendedDashboard": "/learner",
    "dashboards": {
      "learner": "/learner",
      "content_manager": "/content-manager",
      "system_admin": "/admin"
    }
  },
  "meta": {
    "requestId": "..."
  }
}
```

Common errors:

- `400 validation_error`
- `409 conflict` if the email already exists
- `429 rate_limited`

Example:

```bash
curl -i -c cookies.txt -X POST http://localhost:4000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"learner@example.com\",\"password\":\"StrongPass123!\",\"displayName\":\"Learner One\"}"
```

### `POST /api/v1/auth/login`

Purpose:

- authenticate an existing user
- create a new session row
- set auth cookies

Authentication:

- none

Rate limit:

- `10` requests per minute

Request body:

```json
{
  "email": "learner@example.com",
  "password": "StrongPass123!"
}
```

Success response:

- same session/bootstrap shape as registration

Common errors:

- `400 validation_error`
- `401 unauthorized` with message `Invalid email or password.`
- `403 forbidden` if the account is suspended
- `429 rate_limited`

Example:

```bash
curl -i -c cookies.txt -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"learner@example.com\",\"password\":\"StrongPass123!\"}"
```

### `POST /api/v1/auth/refresh`

Purpose:

- rotate the refresh token on the current session
- issue fresh access and refresh cookies

Authentication:

- requires the `lingo_refresh_token` cookie

Request body:

- none

Success response:

- same session/bootstrap shape as registration and login

Common errors:

- `401 unauthorized` if the refresh cookie is missing, expired, revoked, or invalid
- `403 forbidden` if the related user is suspended

Example:

```bash
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:4000/api/v1/auth/refresh
```

### `POST /api/v1/auth/logout`

Purpose:

- revoke the current session when possible
- clear auth cookies

Authentication:

- works best with existing auth cookies

Request body:

- none

Success response:

```json
{
  "success": true,
  "data": {
    "loggedOut": true
  }
}
```

Example:

```bash
curl -i -b cookies.txt -c cookies.txt -X POST http://localhost:4000/api/v1/auth/logout
```

### `GET /api/v1/auth/me`

Purpose:

- return the current authenticated user

Authentication:

- required

Success response:

```json
{
  "success": true,
  "data": {
    "id": "6804...",
    "email": "learner@example.com",
    "displayName": "Learner One",
    "avatarUrl": null,
    "role": "learner",
    "status": "active"
  },
  "meta": {
    "requestId": "..."
  }
}
```

Common errors:

- `401 unauthorized` if not authenticated

Example:

```bash
curl -i -b cookies.txt http://localhost:4000/api/v1/auth/me
```

### `POST /api/v1/auth/password-reset/request`

Purpose:

- start the password reset flow

Authentication:

- none

Rate limit:

- `5` requests per minute

Request body:

```json
{
  "email": "learner@example.com"
}
```

Success response:

```json
{
  "success": true,
  "data": {
    "accepted": true
  }
}
```

Important behavior:

- the endpoint always returns success for valid input, even if the email does not exist
- this prevents account enumeration
- in non-production environments, the raw reset token is written to the server logs
- the reset token is persisted only as a hash in the database

Common errors:

- `400 validation_error`
- `429 rate_limited`

Example:

```bash
curl -i -X POST http://localhost:4000/api/v1/auth/password-reset/request \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"learner@example.com\"}"
```

### `POST /api/v1/auth/password-reset/confirm`

Purpose:

- complete the password reset flow
- mark the reset token as used
- revoke active sessions for that user

Authentication:

- none

Rate limit:

- `5` requests per minute

Request body:

```json
{
  "token": "raw-reset-token",
  "newPassword": "NewStrongPass456!"
}
```

Success response:

```json
{
  "success": true,
  "data": {
    "completed": true
  }
}
```

Important behavior:

- the token must exist, be unused, and not be expired
- suspended users cannot reset passwords successfully
- successful reset revokes active sessions with reason `password_changed`
- auth cookies are cleared on success

Common errors:

- `400 validation_error` for invalid or expired reset tokens
- `403 forbidden` if the user is suspended
- `429 rate_limited`

Example:

```bash
curl -i -X POST http://localhost:4000/api/v1/auth/password-reset/confirm \
  -H "Content-Type: application/json" \
  -d "{\"token\":\"raw-reset-token\",\"newPassword\":\"NewStrongPass456!\"}"
```

## Roles and Statuses

Current roles:

- `learner`
- `content_manager`
- `system_admin`

Current statuses:

- `active`
- `suspended`

Current dashboard mapping:

- `learner -> /learner`
- `content_manager -> /content-manager`
- `system_admin -> /admin`

## Notes For Frontend Usage

- send requests with credentials enabled so cookies are included
- use `/api/v1/platform/bootstrap` for session-aware app initialization
- use `/api/v1/auth/me` when the app specifically needs the authenticated user object
- after `401 unauthorized`, try `/api/v1/auth/refresh` once before forcing logout
- after a successful refresh, replace the stored cookie jar or browser cookie state with the new cookies
- password reset is currently operational through server logs in non-production; there is no email delivery flow yet
