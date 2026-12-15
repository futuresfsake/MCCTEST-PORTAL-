# TECH-09: Technical — times written by the app are 8 hours off when the database is not in UTC

| Field       | Value                                                                                   |
|-------------|-----------------------------------------------------------------------------------------|
| Category    | Technical Debt / Dates and times                                                        |
| Priority    | Low                                                                                     |
| Discovered  | 2026-12-02, MP-62 audit (F-10), confirmed in the audit of `dev` before staging (`shared/clearance-request/audit-dev-mp61-mp62.md`) |
| Affected    | Every column declared `@default(now())` in `schema.prisma` and filled when the app creates a row, for example `clearance_status_history.changed_at` |
| Status      | **LOGGED, NOT FIXED**                                                                   |
| Assignee    | Unassigned                                                                              |
| Related     | Supabase runs in UTC, so production is not affected today                               |

---

## Problem

With `@default(now())`, Prisma fills in the time itself and sends it to PostgreSQL without a time zone. PostgreSQL then reads that value in the session's time zone. In UTC the value is right. In any other zone it is shifted by the zone's offset.

## How it was seen

A throwaway PostgreSQL 17 cluster made with `initdb` on a computer set to Philippine time used `Asia/Shanghai` (+08). The Registrar validated a request at 21:54 local time. The history row written by the app read 13:54 (+08), 8 hours early. The Trainer's row, written earlier by SQL with the database's own `now()`, read 20:53. Ordered by `changed_at`, the newer row came first, so two MP-62 checks failed and the timeline order was wrong. With the cluster switched to UTC, both checks passed.

## Why it is low

Supabase reports `TimeZone = UTC`, so the shared and production database store the right times. Only a database set to another zone shows the problem, for example a local test database.

## Suggested fix

Keep every database in UTC (set `timezone = 'UTC'` on local and test clusters). For a lasting fix, let the database fill in the time (`@default(dbgenerated("now()"))`, or leave the column out of the insert so the column default applies), or make the driver send times with their zone. Add a check to the test set-up that the session zone is UTC.
