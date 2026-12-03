# TECH-08: Technical — logout does not reach the server

| Field       | Value |
|-------------|-------|
| Category    | Technical Debt / Authentication |
| Priority    | Medium |
| Discovered  | 2026-12-01, while running the app for MP-69 |
| Affected    | `frontend/src/context/AuthContext.tsx` |
| Status      | **LOGGED, NOT FIXED** |
| Assignee    | Unassigned |

## Problem

Logout calls `${VITE_API_URL}/auth/logout`. The backend serves every route under `/api`, so the call gets 404. The browser clears its own login, but the session row stays on the server until it expires or the same user logs in again.

## How it was seen

On a local run, `POST /auth/logout` returned 404 and `POST /api/auth/logout` with no login returned 401. The code was read at the same time.

## Suggested fix

Call `/api/auth/logout`, building the address the same way the other API files do, and check that the session is deleted.
