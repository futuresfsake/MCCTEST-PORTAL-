# MP-68 Findings Log

| Field | Value |
|---|---|
| **Ticket** | MP-68 (Trainer Trainee Records) |
| **Logged** | 2026-12-07 |
| **Branch** | MP-68-trainee-records |
| **Method** | Code read against acceptance.md, `eslint` run, and a check of the `mp68_audit_pg` database. TC-01 to TC-13 have not been run yet. |

All items below are **OPEN** (confirmed in code, not yet fixed).

## 1. Security and database

| # | Ref | Finding | Where |
|---|---|---|---|
| 1 | SEC-03, RC-33 | `roster_export_log` has no `ENABLE ROW LEVEL SECURITY` (DB shows `relrowsecurity = f`) | `prisma/migrations/20261206_add_roster_export_log/migration.sql` |
| 2 | RC-3, RC-8 | CANCELLED batches are still returned by `getBatchRoster` and `getBatchExportData` when called by id | `records.service.ts` |
| 3 | RC-7, TECH-07 | `search` accepts a NUL byte (`%00`), which causes a Postgres 500 | `dto/roster-query.dto.ts` |

## 2. Functional gaps

| # | Ref | Finding | Where |
|---|---|---|---|
| 4 | RC-23, RC-28 | Empty export returns 200 with a blank PDF and writes a `trainee_count = 0` log row. It should return 409 and write no row. The frontend does not disable the export buttons. | `records.controller.ts`, `records.service.ts`, `TrainerRecordsPage.tsx` |
| 5 | RC-10 | The roster returns `enrollmentId` but no `traineeId`, and the name is plain text, so there is no link to the Trainee Profile | `records.service.ts`, `TrainerRecordsPage.tsx` |
| 6 | RC-8, RC-9 | `getPrograms` has no trainee counts, status breakdown or enrolled/capacity figures | `records.service.ts` |
| 7 | RC-11, RC-15, TC-04 | Multi-word search ("Juan Cruz") matches nothing because the full string is tested per column | `records.service.ts` |
| 8 | RC-19 | The PDF has no "Page X of Y" footer (needs `bufferPages: true`) | `roster-pdf.service.ts` |
| 9 | RC-21 | The PDF uses built-in Helvetica, not an embedded Unicode font, so accents beyond Latin-1 fail | `roster-pdf.service.ts` |
| 10 | RC-21 | Fixed `rowHeight = 30` with `ellipsis: true` truncates long names | `roster-pdf.service.ts` |
| 11 | RC-22 | `createPdfFilename` has no fallback when `safeName` returns an empty string | `records.controller.ts` |

## 3. Frontend UX and state

| # | Ref | Finding |
|---|---|---|
| 12 | RC-35 (export), RC-36 (load) | Export and load errors show plain text with no Retry action. RC-35 requires Retry on export. RC-36 only requires an error state, so Retry on load is a UX improvement, not an AC miss |
| 13 | n/a | Roster load has no `AbortController` (the `active` flag only stops state updates) |
| 14 | n/a | `searchInput` initialises from the URL only on mount, so Back/Forward leaves it out of sync |
| 15 | n/a | Export Batch PDF is disabled while `loadingRoster` is true, though the export is independent |
| 16 | RC-38 | The batch limit 50 (and `take: 51`) is hardcoded in `records.service.ts` instead of a named constant beside `ROSTER_PAGE_SIZE` |

## 4. Engineering, lint and tests

| # | Finding |
|---|---|
| 17 | Backend ESLint: 33 problems (32 Prettier errors across the files in `users/trainer/records/`, plus 1 unused variable `pageWidth` in `roster-pdf.service.ts`) |
| 18 | Frontend: 2 `react-hooks/exhaustive-deps` warnings reported, not re-checked here |
| 19 | No `.spec.ts` files in `users/trainer/records/` (service logic, DTO validation, controller guards, PDF output and export logging are untested) |
| 20 | `acceptance.md` is 0 PASS / 38 NOT STARTED, `uat.md` is NOT RUN, and `audit-dod.md` does not exist yet |

## 5. Expected test case outcomes (prediction, not yet run)

| TC | Expected now |
|---|---|
| 01, 02, 06, 07, 11, 12, 13 | Likely pass |
| 03 | Fail (findings 2, 6) |
| 04 | Fail (findings 5, 7) |
| 05 | Fail (finding 8) |
| 08 | Fail (findings 9, 10) |
| 09 | Fail on 409 and disabled button (finding 4); the 51-batch 400 should pass |
| 10 | Fail (finding 4) |

Also expected: `?search=%00` returns 500 (finding 3).
