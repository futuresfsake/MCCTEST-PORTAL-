# Trainer Grading (MP-71): Definition of Done Audit on Staging

| Field | Value |
|-------|-------|
| **Date** | 2026-12-02 |
| **Audited** | `origin/staging` at `057541a` (merge of PR #154). Run from a local checkout of `dev` at `7172db6`, whose files are identical to `origin/staging` (`git diff` empty). Nothing uncommitted except `text.txt`, a personal notes file that is not tracked |
| **Compared with** | `origin/main` at `4e26cc7`. Two tickets are on `staging` and not on `main`: MP-67 and MP-71. **This audit covers MP-71 only.** MP-67 has its own report (`trainer/attendance/audit-staging.md`) |
| **MP-71 in the release** | Code: `backend-nestjs/src/users/trainer/grades/` (8 files), `src/competency/competency-progress.ts`, `frontend/src/pages/users/trainer/grades/` (9 files), `frontend/src/types/grades.type.ts`. Migration: `20261202_grading` (wrapped in `BEGIN`/`COMMIT` by `4ee4ae4`). Shared with MP-67: `schema.prisma` and `AppRouter.tsx`, only the MP-71 parts were checked here |
| **Jira status** | Done. Assignee Chelsea Cllj. Not on `main` yet |
| **How it was run** | A throwaway local PostgreSQL 17 cluster (127.0.0.1:55470) with its own databases for this ticket: `mp71` (the database before the ticket with made-up rows, then only `20261202_grading`, then the two attendance migrations so the app can start, then MP-71 test data), `mp71fail` (failure case). The `staging` backend build on port 3970 and the frontend dev server on 5175, against `mp71` only. 76 API checks for the test cases, 13 screen and UAT checks in Chromium (headless, Playwright), a break-it check of the unit tests. Supabase: read-only queries in `BEGIN READ ONLY ... ROLLBACK`. The engineering checks were run once on this commit for both tickets (see the MP-67 report, section 1) |
| **Not audited** | The deployed staging site (none is configured for this repo). Timing on Supabase. Real grading data (Supabase has no competency, outcome or result yet). Excel and Google Sheets themselves: the CSV was checked byte by byte and parsed, not opened in a spreadsheet. The project leader did not re-run UAT on this commit (see section 11) |
| **Definition of Done used** | Jira MP-71 (description, 36 criteria, 15 test cases; no separate Definition of Done section), `acceptance.md` (36 criteria, 15 test cases), `uat.md` (5 scenarios), the decision log `trainer/decisions.md` (T-04 to T-27), the earlier audits (`audit-dod.md`, `../audit-dev-pre-staging-mp67-mp71.md`) |

---

## Verdict

**MP-71 on `staging` is ready for `main`.** Nothing blocks the release.

1. **It works on the released code.** 76 of 76 API checks, 13 of 13 screen checks and 5 of 5 UAT scenarios pass on `057541a`.
2. **The migration is safe.** On a copy of the database before the ticket, `20261202_grading` changes no existing row in 43 tables. With a planted duplicate result it stops with nothing left behind (the wrap fixed F-1). On Supabase it is recorded as finished, with the enum, the two new columns, both unique keys, the history table, its two triggers and row level security.
3. **The unit tests are strong.** The break-it check catches 14 of 14 faults, and `git diff` is clean afterwards.
4. **Open items are small:** GR-23 stays PARTIAL (MP-65 and MP-61 are not built), two low findings from the dev audit are confirmed (R-6, R-7), the network error text is shown as is (G-1), and the Jira description is out of date (F-3).

## 1. Engineering checks

Run once on `057541a` for both tickets (details in the MP-67 report, section 1).

| # | Check | Result |
|---|-------|--------|
| 1 | Backend lint (no fix), `tsc --noEmit`, `nest build`, `prisma validate` | PASS, 0 problems |
| 2 | Backend `jest` | PASS, 309 of 309. MP-71 has 33 tests: `trainer-grades.service.spec.ts` 19, `grades-csv.spec.ts` 6, `grades.dto.controller.spec.ts` 6, `competency-progress.spec.ts` 2 |
| 3 | Frontend `eslint .`, `tsc -b`, `vite build` | PASS. Existing warning: a chunk over 500 kB |
| 4 | `npm audit --omit=dev` | MP-71 adds no package. The issues found were there before (F-6) |

## 2. Migrations and database

| # | Check | Result |
|---|-------|--------|
| 1 | Fresh database, all 21 migrations | PASS (shared run, MP-67 report). Drift only TECH-03, outside grading |
| 2 | Upgrade: the database before the ticket, seeded (2 old `PENDING` results), then only `20261202_grading` | PASS. Every existing row in 43 tables unchanged (results compared on their old columns). The old rows got `updated_at` filled and no method |
| 3 | Shape after the upgrade | `outcome_assessment_history` with row level security on, triggers `outcome_assessment_history_no_change` and `_no_truncate`, unique keys `trainee_outcome_status_enrollment_id_learning_outcome_id_key` and `outcome_assessment_history_attempt_key` |
| 4 | Failure: a duplicate result pair planted before the migration | PASS. `could not create unique index`, and nothing is left: 0 types, 0 columns, 0 tables, all 3 result rows kept |
| 5 | The database refuses UPDATE, DELETE and TRUNCATE on the history | PASS, message "keeps its history" for all three |
| 6 | An enrollment with history cannot be deleted | PASS, foreign key error |
| 7 | Supabase, read-only | `20261202_grading` finished, not rolled back. Enum `WRITTEN, PRACTICAL, ORAL`. `assessment_method` (nullable) and `updated_at` (not null) on `trainee_outcome_status`. Both unique keys. History foreign keys to `users`, `enrollments` and `learning_outcome`, all NO ACTION. Both triggers. Row level security on. 0 results, 0 history rows, 0 competencies, 0 active outcomes |

## 3. Evidence from real use

None. Supabase has no competency, outcome, result or history row, so no trainer has graded yet.

## 4. Acceptance criteria

| AC | Criterion | Status | Evidence on `057541a` |
|----|-----------|--------|----------|
| GR-1 | TRAINER only | PASS | 6 endpoints: 401 with no login, 403 for Admin, Registrar, Encoder and Trainee (30 calls) |
| GR-2 | Own batches only, no personal data | PASS | 404 on 5 batch calls by the second trainer and for an enrollment of another batch. No phone, address, birth date or password in any response |
| GR-3 | Assessor from the login | PASS | An `assessedBy` field in the body is dropped. The history row has the logged-in trainer |
| GR-4 | Input validated | PASS | Bad id, status, method, remark over the limit, reason over 500, oversized save: all 400 |
| GR-5 | Grade sheet | PASS | 6 trainees (withdrawn Fred included, read-only), 5 active outcomes in 3 competencies, grouped by category |
| GR-6 | Setup changes show on the sheet | PASS | A new competency appears with no columns (the screen label is "No outcomes set", `grades.type.ts:35`). A new outcome adds a column in both ongoing batches, not yet assessed. Retired, it disappears |
| GR-7 | Result and method | PASS | Competent and NYC without a method 400. In progress without a method 200 (T-18) |
| GR-8 | Date limits | PASS | Today 200, tomorrow 400, before the batch start 400, nothing saved |
| GR-9 | ONGOING only | PASS | Closed 409 and `canGrade` false, open and cancelled refused. In the browser a cell of the closed batch opens "Read only" |
| GR-10 | Enrolled only | PASS | A withdrawn trainee cannot get a new result. The earlier result stays readable |
| GR-11 | No result on a retired outcome | PASS | Refused |
| GR-12 | Bulk all or nothing | PASS | 10 trainees saved with 10 history rows. 9 good and 1 wrong enrollment: none saved |
| GR-13 | One current result | PASS | Duplicate pair in one save 400. 5 pairs of first saves sent together: each one 200 and one 409, one row |
| GR-14 | Stale save 409 | PASS | Old copy 409, row unchanged |
| GR-15 | Reassess | PASS | NYC written, NYC practical, Competent practical |
| GR-16 | One history row per change | PASS | Attempts 1, 2, 3. A save with no change adds nothing |
| GR-17 | Reason for a correction | PASS | Competent to NYC and to In progress without a reason 400, reason of 3 characters 400, with a reason saved and shown in History |
| GR-18 | History newest first, retired included | PASS | `[3, 2, 1]`, and the 3 attempts stay after the outcome is retired, marked retired |
| GR-19 | Together or not at all, history locked | PASS | A forced history failure gives 500, no result saved, no SQL in the message. The database refuses changes (section 2) |
| GR-20 | Competency result | PASS | Not assessed, In progress, NYC, Competent step by step |
| GR-21 | Retired ignored, new outcome resets | PASS | Adding an outcome: In progress, no result deleted. Retiring it again: Competent |
| GR-22 | Progress | PASS | 1 competency and 2 outcomes done, equal to a hand count |
| GR-23 | One shared function for all users | PARTIAL | Grading and export use `competency-progress.ts`. The Trainee Dashboard shows the same numbers but counts on its own. MP-65 and MP-61 are not built |
| GR-24 | Trainee sees only their own | PASS | API and browser: Ana sees "2 of 5 Competent", the same as the sheet, and no other trainee |
| GR-25 | No numeric grade | PASS | No score or percentage in the sheet |
| GR-26 | Sidebar, state in the address | PASS | Browser: opened from the sidebar. Batch and search kept after a refresh |
| GR-27 | States, failed save keeps values | PASS | Browser: with the network cut the dialog shows an error and keeps the values. The retry saves. The message is the raw "Failed to fetch" (G-1) |
| GR-28 | Unsaved warning | PASS | Browser: Escape with a changed value asks first. "Keep editing" keeps the value |
| GR-29 | Words and icons, keyboard, phone | PASS | Cells have letters, an icon and a full spoken label. Graded with the keyboard only. At 390 px the page does not overflow and the dialog fits (358 px) |
| GR-30 | Fixed statements | PASS | Sheet 11 and 11 for 6 and 30 trainees. Bulk save 24 and 24 for 5 and 30. Each count includes the 2 statements of the login check; the sheet itself is 9, as in the dev audit |
| GR-31 | Export CSV | PASS | Browser download `Cookery-A_grades_2026-12-02.csv`, the whole batch |
| GR-32 | Columns | PASS | One row per trainee, outcome and competency columns, full words, totals. By category the file gives competencies only, not outcomes (F-4, open) |
| GR-33 | Same as the sheet | PASS | Outcomes and competencies done equal the sheet for every trainee (API and browser) |
| GR-34 | Export access | PASS | 401, 403 for 4 roles, 404 for another trainer, closed batch exports |
| GR-35 | Opens correctly | PASS | Byte-order mark present. `"Dela Cruz, Testperson, Niño ""Jr"""` quoted correctly. No cell starts with `=`, `+`, `-` or `@`: the title `=SUM(1,1) Apply safety` is made safe |
| GR-36 | Export: fixed statements, no writes, error shown | PASS | 11 and 11 statements, 0 writes. With the network cut the page shows "Export failed: Failed to fetch", stays and downloads nothing |

**Totals: 35 PASS, 1 PARTIAL (GR-23), 0 NOT MET. 36 criteria.**

## 5. Test cases

| Test case | Status | Checks on `057541a` |
|-----------|--------|---------------------|
| GR-TC-01 | PASS | 11 of 11 |
| GR-TC-02 | PASS | 6 of 6, through the setup endpoints |
| GR-TC-03 | PASS | 7 of 7 |
| GR-TC-04 | PASS | 7 of 7 |
| GR-TC-05 | PASS | 5 of 5 |
| GR-TC-06 | PASS | 2 of 2 (stale copy, and 5 pairs sent together) |
| GR-TC-07 | PASS | 4 of 4 |
| GR-TC-08 | PASS | 4 of 4 |
| GR-TC-09 | PASS | 5 of 5 |
| GR-TC-10 | PASS | 2 of 2 by API, and the dashboard checked in the browser. GR-23 stays PARTIAL |
| GR-TC-11 | PASS | 6 of 6 |
| GR-TC-12 | PASS | Browser: sidebar, refresh, unsaved warning, network cut on save, keyboard, phone, no script errors (7 of 7) |
| GR-TC-13 | PASS | 5 of 5 by API, plus the browser download |
| GR-TC-14 | PASS | 4 of 4 |
| GR-TC-15 | PASS | 3 of 3 on the raw bytes, statement counts in GR-TC-11, export with the network cut in the browser |

**Totals: 15 PASS of 15.** API checks: 76 of 76 (including 5 extra security checks).

## 6. UAT

Audit run in Chromium on `057541a`. This is not a sign-off.

| UAT | Result | What was seen |
|-----|--------|---------------|
| UAT-MP-71-1 | PASS | Ana graded Competent, practical (the cell shows C). Ben and Dino ticked and graded NYC, oral, in one save |
| UAT-MP-71-2 | PASS | Ben: NYC, then Competent, then NYC. Save asked for a reason; with it, History showed the 3 attempts and the reason |
| UAT-MP-71-3 | PASS | Ana's Trainee Dashboard: "2 of 5 Competent", CK-CORE-01 LO1 and LO2 Competent, no other trainee |
| UAT-MP-71-4 | PASS | Export CSV: 6 rows, totals equal to the sheet, full words, "Niño" correct, byte-order mark |
| UAT-MP-71-5 | PASS | The closed Welding A batch exports, and its cells open read-only. Another trainer's batch does not show |

**Totals: 5 PASS of 5.** The project leader's acceptance of 2026-12-01 was on `3fe8138`. See section 11.

## 7. Tests run (full inventory)

| Group | What | Result |
|-------|------|--------|
| Unit tests | 33 MP-71 tests in 4 files (section 1), 309 in the whole suite | PASS |
| Break-it | 14 faults put in one at a time: stale 409, no-change save, reason, future date, start date, non-ONGOING batch, withdrawn trainee, retired outcome, duplicate pair, attempt number, method for Competent, NYC competency result, CSV formula guard, CSV quotes | **14 of 14 caught**, `git diff` clean |
| API script `tc71.js` | 76 checks in GR-TC-01 to 11, 13 to 15, and security | 76 of 76 |
| Browser script `ui71.js` | 7 screen checks and the 5 UAT scenarios | 12 of 12 |
| Browser script `ui71b.js` | Export with the network cut | PASS |
| Migrations | Upgrade with row compare, shape, failure case, history locked, enrollment delete | PASS |
| Supabase | Read-only shape and counts | As expected |
| Dev-audit findings | R-6 and R-7 checked again on the staging code | Both still there (section 10) |

| Where the test data lived | What was cleaned up |
|---|---|
| Databases `mp71`, `mp71_base` and `mp71fail` on the throwaway cluster at 127.0.0.1:55470. Made-up people (`DEV-` system IDs, password only on that cluster). Scripts, seed SQL, screenshots and the downloaded CSV in a temp folder outside the repo | `mp71fail` dropped after use. The cluster, both servers and the temp folder are removed at the end of both audits. Nothing written to Supabase; no test data in the repo |

## 8. Definition of Done

| Item | State |
|------|-------|
| Criteria met | 35 of 36, GR-23 PARTIAL by design until MP-65 and MP-61 |
| Tests | 33 unit tests, 14 of 14 faults caught, end-to-end and browser runs pass |
| Migration tested on a throwaway database | Done: fresh, upgrade and failure |
| Migration on Supabase | Applied 2026-12-02, checked read-only |
| Code reviewed and merged | Merged to `dev` and `staging` (PR #154). Not on `main` |
| UAT | Accepted by the project leader on `3fe8138` (2026-12-01). Audit run passes on `057541a` |
| Jira | Done, description out of date (F-3) |

## 9. Decisions

The code follows T-04, T-05, T-06 (words on screen), T-16 (closed batch read-only), T-18 (In progress without a method), T-19 (reason for Competent to In progress), T-25 (CSV export, no printing) and T-26 (grade again to edit, every save adds an attempt, history locked in the database). T-27 (no hard delete of enrollments) is partly in place: an enrollment with history cannot be deleted; the rest is O-53. No new decision in this audit.

## 10. Findings

| ID | Finding | Severity | Suggested action |
|----|---------|----------|------------------|
| R-6 | The grading save locks the batch row before it checks that the trainer owns the batch (`trainer-grades.service.ts:383`). Confirmed on `057541a` | Low | Check ownership in the locking query |
| R-7 | A result saved before the release has no history row. Confirmed: an old `PENDING` result, saved again as Competent, shows only attempt 1 Competent | Low | None needed while Supabase has no results. Note for any import |
| G-1 | **New.** When the network fails, the save dialog and the export show the browser's own text "Failed to fetch" | Low | Show a plain message such as "Could not reach the server. Try again." |
| F-2 | No unit test notices if the batch totals count withdrawn trainees (from `audit-dod.md`, not in this break-it set) | Low | Add one test |
| F-3 | The Jira description is out of date: it says `20261202_grading` is not applied to Supabase, UAT-4 and 5 not run, and lists questions already decided (T-16, T-18, T-19, T-26) | Low | Update the description |
| F-4 | GR-32: by category the file gives competencies, not outcomes | Low | Ask the project leader (open since `audit-dod.md`) |
| F-5 | Results from before the migration have no method | Low | None, Supabase has none |
| F-6 | TECH-02, TECH-03, existing `npm audit` issues, a chunk over 500 kB | existing | Already logged |
| F-7 | Enrollments without history can still be hard deleted | existing, Medium | T-27, O-53 |

## 11. Questions for the project leader

1. Is UAT accepted again on `057541a`, or does the acceptance of 2026-12-01 on `3fe8138` stand? Since then no grading code or screen changed; only the migration did (history locked in the database, `5037af6`, and the all-or-nothing wrap, `4ee4ae4`).
2. F-4: should the export also give outcomes done by category?

## 12. Release steps still open

1. Release `staging` to `main` (together with MP-67).
2. Update the Jira description (F-3).
3. Optional, separate tickets: R-6, G-1, F-2.
