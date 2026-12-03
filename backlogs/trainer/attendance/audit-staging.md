# Trainer Attendance (MP-67): Definition of Done Audit on Staging

| Field | Value |
|-------|-------|
| **Date** | 2026-12-02 |
| **Audited** | `origin/staging` at `057541a` (merge of PR #154). Run from a local checkout of `dev` at `7172db6`, whose files are identical to `origin/staging` (`git diff` empty). Nothing uncommitted except `text.txt`, a personal notes file that is not tracked |
| **Compared with** | `origin/main` at `4e26cc7`. `staging` is 76 commits ahead of `main`. Two tickets are on `staging` and not on `main`: MP-67 and MP-71. **This audit covers MP-67 only.** MP-71 has its own report (`trainer/grading/audit-staging.md`) |
| **MP-67 in the release** | Code: `backend-nestjs/src/users/trainer/attendance/` (6 files), `common/attendance/attendance-hours.ts`, the Trainee Dashboard (2 backend, 5 frontend files), `frontend/src/pages/users/trainer/attendance/` (2 files), `trainer.api.ts`, `exceljs` in `package.json`. Migrations: `20261123_trainer_attendance` and `20261204_attendance_history_kept`. Shared with MP-71: `schema.prisma` and `AppRouter.tsx`, only the MP-67 parts were checked here |
| **Jira status** | Done (resolved 2026-12-02 10:23). Assignee Vince Jon Gonzalez. Not on `main` yet |
| **How it was run** | Engineering checks on the checkout. A throwaway local PostgreSQL 17 cluster (127.0.0.1:55470) with its own databases for this ticket: `fresh` (all 21 migrations), `mp67` (the database before the ticket with made-up rows, then only MP-67's two migrations, then the grading migration so the app can start), `mp67fail` (failure case). The `staging` backend build on port 3970 and the frontend dev server on 5175, against `mp67` only. 83 API checks for the test cases, 25 screen checks and the 7 UAT scenarios in Chromium (headless, Playwright), a break-it check of the unit tests. Supabase: read-only queries in `BEGIN READ ONLY ... ROLLBACK` |
| **Not audited** | The deployed staging site (none is configured for this repo). Timing on Supabase. Real trainer data (Supabase has no `ONGOING` batch and no attendance). Excel itself: the export was read with ExcelJS, not opened in Excel. The project leader did not re-run UAT on this commit (see section 11) |
| **Definition of Done used** | Jira MP-67 (description, rules, the migration safety comment; no separate Definition of Done section), `acceptance.md` (52 criteria, 17 test cases), `uat.md` (7 scenarios), the decision log `trainer/decisions.md` (T-28 to T-42), the earlier audits (`audit-dod.md`, `../audit-dev-pre-staging-mp67-mp71.md`) |

---

## Verdict

**MP-67 on `staging` is ready for `main`.** Nothing blocks the release. The open items are small and known, and none breaks a decided rule.

1. **It works on the released code.** 82 of 83 API checks, 25 of 25 screen checks and 7 of 7 UAT scenarios pass on `057541a`. The one API miss is the known AT-27 gap (a closed batch lists missing days after its end date).
2. **The R-3 and R-4 fixes work in practice.** A 08:00 to 11:50 class now suggests 3.75 hours on the screen and the save is accepted. With the browser clock moved past midnight and no reload, the date limit moves to the new day, the reason box appears and Save asks for a reason before sending anything.
3. **The database is correct on Supabase and in the tests.** Both migrations are recorded as finished on Supabase, with the unique keys, the hours check, the history table, its two triggers, row level security and indexes. On a copy of the database before the ticket, they change no existing row. A blocking old session now stops `20261123` with nothing left behind.
4. **Engineering checks are clean.** Lint, type check and build in both projects, 309 of 309 backend tests.
5. **Weak spot: unit tests.** The break-it check catches 6 of 12 faults (F-3, open since the branch audit). The end-to-end checks cover the six misses.
6. **Records to tidy:** the Jira comment still shows the branch numbers (F-12), and the Jira description does not mention the second migration (F-15).

## 1. Engineering checks

| # | Check | Result |
|---|-------|--------|
| 1 | Backend `prisma generate`, `eslint "{src,apps,libs,test}/**/*.ts"` (no fix) | PASS, 0 problems |
| 2 | Backend `tsc --noEmit`, `nest build` | PASS |
| 3 | Backend `jest` | PASS, 309 of 309, 24 suites. MP-67 has 7 tests in `attendance.service.spec.ts` |
| 4 | `prisma validate` | PASS |
| 5 | Frontend `eslint .`, `tsc -b`, `vite build` | PASS. Existing warning: a chunk over 500 kB |
| 6 | `npm audit --omit=dev` | Backend 7 (1 critical, 4 high, 2 moderate), frontend 2. From MP-67: only `exceljs` → `uuid` 8.3.2, moderate (F-14). The rest were there before |

## 2. Migrations and database

| # | Check | Result |
|---|-------|--------|
| 1 | All 21 migrations on an empty database (`0_init` byte-order mark stripped in memory, TECH-02) | PASS |
| 2 | `prisma migrate diff` against `schema.prisma` | Only TECH-03 (3 enums, 5 trainer columns). Nothing for `training_session`, `attendance` or `attendance_history` |
| 3 | Upgrade: the 18 migrations before the ticket, TECH-03 matched to Supabase, made-up rows in 12 of 43 tables, then `20261123` and `20261204` only | PASS. Every existing row unchanged (hash per table) |
| 4 | After the upgrade | `attendance_history` with row level security, triggers `attendance_history_no_change` and `attendance_history_no_truncate`, constraints `training_session_hours_check`, `training_session_batch_id_session_date_key`, `attendance_session_id_enrollment_id_key` |
| 5 | Failure: one session row already exists | `20261123` stops ("hours contains null values") and leaves nothing behind: 0 new columns, types or tables, the row kept. Since PR #152 the file is one transaction |
| 6 | History block in practice (TC-07) | UPDATE, DELETE and TRUNCATE on `attendance_history` refused: "keeps its history" |
| 7 | Delete behaviour | Deleting an empty session sets `session_id` to null in its history and keeps batch and date (TC-08). `ON DELETE SET NULL` checked on Supabase |
| 8 | **Supabase, read only** | `20261123_trainer_attendance` and `20261204_attendance_history_kept` recorded as finished, not rolled back. `training_session.hours` numeric(5,2) not null. The three constraints, the history foreign key (set null), both triggers, the function, three indexes. Row level security on every public table. 0 sessions, 0 attendance rows, 0 history rows |

## 3. Evidence from real use

None yet. Supabase has 7 batches, all `OPEN`, and no attendance. Facts that matter for this ticket: all 10 program schedules are on the quarter hour (R-3 could not have shown up yet), and all 7 programs have total hours set.

## 4. Acceptance criteria

All 52 checked on `057541a`. Evidence: the API script (TC numbers), the screen script, or the database.

| # | Status | Evidence on `057541a` |
|---|---|---|
| AT-1 | PASS | Admin, Registrar, Encoder and Trainee are sent to `/403` (screen) |
| AT-2 | PASS | 8 endpoints: 401 with no token, 403 for 4 roles (40 calls) |
| AT-3 | PASS | Second trainer: 404 on all 7 batch calls, own list only |
| AT-4 | PASS | `recorded_by` in the body is dropped; rows carry the trainer from the login |
| AT-5 | PASS | No password, email, contact, birth date in 5 responses |
| AT-6 | PASS | Bad id, bad date, unknown status, remark, reason and topics over 500 all 400; extra field dropped |
| AT-7 | PASS | Own `ONGOING` batches and roster. Closed batches with sessions are also listed, read-only |
| AT-8 | PASS | Default date today; Sunday marked extra (`scheduled: false`) |
| AT-9 | PASS | Mark all present and counts (screen, UAT-2) |
| AT-10 | PASS | Missing status: 400 naming Ana |
| AT-11 | PASS | One session, 6 rows; second save updates the same session |
| AT-12 | PASS | 4 h default; 08:00 to 11:50 suggests 3.75 and saves (API and screen); extra day has 0 |
| AT-13 | PASS | 0, 25 and 3.3 hours: 400 |
| AT-14 | PASS | Future date and a date before the start: 400 naming the limit |
| AT-15 | PASS | `OPEN`, `CLOSED`, `CANCELLED`: 409 |
| AT-16 | PASS | Kim (enrolled 2026-12-01) not on earlier dates; rows for her before that, for another batch, for withdrawn Fred: 400 |
| AT-17 | PASS | Fred's old row shown read-only, not on new sessions |
| AT-18 | PASS | Topics saved; over 500: 400 |
| AT-19 | PASS | Closed batch opens read-only, every control disabled (screen) |
| AT-20 | PASS | Change writes old, new, who and reason |
| AT-21 | PASS | Past change: no reason, under 5 and over 500 refused; with a reason saved. Same day: none needed. After midnight on an open page the reason is asked for (screen) |
| AT-22 | PASS | No-change save: no history, same `updated_at` |
| AT-23 | PASS | Timeline newest first with who and reason |
| AT-24 | PASS | No update or delete route (404); the database refuses UPDATE, DELETE, TRUNCATE |
| AT-25 | PASS | Session with rows 409; empty session deleted with `SESSION_DELETED` kept; again 404 |
| AT-26 | PASS | List shows hours, counts, last editor |
| AT-27 | **PARTIAL** | Correct for `ONGOING`. A closed batch still lists 14 missing days after its end date (F-6, R-2) |
| AT-28 | PASS | 6 present, 2 late, 1 excused, 1 absent of 4 h = 32 h, 10.67 %; never above 100 |
| AT-29 | PASS | Program with no hours: hours and counts, no percentage |
| AT-30 | PASS | One shared function (`attendance-hours.ts`), used by the summary, export and Trainee Dashboard |
| AT-31 | PASS | Trainee Dashboard shows 32 h and 10.67 % for the same trainee; a trainee sees only their own data |
| AT-32 | DEFERRED | Moved to MP-65 (T-33) |
| AT-33 | DEFERRED | Moved to MP-61 (T-33) |
| AT-34 | PASS | Moving a start date after a recorded session: 400 naming 2026-11-20; recording before the start: 400 |
| AT-35 | PASS | Stale save 409, nothing changed (hash) |
| AT-36 | PASS | 5 of 5 pairs of saves at the same moment: one 200, one 409, one session |
| AT-37 | PASS | Unique key refuses a second row for one trainee and session |
| AT-38 | PASS | History insert forced to fail mid-save: 500 with a plain message, no session, no rows |
| AT-39 | PASS | Same statement count for 6 and 25 trainees: sheet 15, list 10, summary 12, save the same for both. Save of 25 trainees 96 ms locally |
| AT-40 | PASS | Fresh, upgrade and Supabase checks (section 2) |
| AT-41 | PASS | Batch and date survive a refresh (screen) |
| AT-42 | PASS | Empty state with no batch; failed save keeps typed values and shows an error (screen) |
| AT-43 | PASS | Date change asks first and cancel keeps the draft; leaving the site is warned (screen) |
| AT-44 | PASS | Statuses are labelled selects, keyboard focus moves, no sideways scroll at 375 px (screen) |
| AT-45 | PASS | One constants file on each side (code) |
| AT-46 | PASS | Print shows the sheet with signature line, hides menus and buttons (screen) |
| AT-47 | PASS | With unsaved changes: warning, and the printed sheet says it shows the saved values (screen) |
| AT-48 | PASS | `.xlsx`, one row per trainee, totals equal the summary |
| AT-49 | PASS | Header with MCCTEST, program, batch, trainer, range, generated date |
| AT-50 | PASS | No contact, address, email, birth date in the file |
| AT-51 | PASS | `=HYPERLINK("x")` name and `+1+1` remark stored as text, no formula cell |
| AT-52 | PASS | `ONGOING` and `CLOSED` export; other trainer 404; no session 409; `from` after `to` 400 |

**Totals: 49 PASS, 1 PARTIAL (AT-27), 2 DEFERRED (AT-32, AT-33) = 52.**

## 5. Test cases

| TC | Result on `057541a` | Notes |
|---|---|---|
| TC-01 | PASS | 40 calls; page `/403` for four roles; `recorded_by` from the login |
| TC-02 | PASS | 4 of 4 |
| TC-03 | PASS | 7 of 7. Run with 6 trainees, not 10 |
| TC-04 | PASS | 9 of 9 |
| TC-05 | PASS | 3 of 3, plus the R-3 check. The extra-day error is still the raw validator text (F-7) |
| TC-06 | PASS | 6 of 6 |
| TC-07 | PASS | 13 of 13 |
| TC-08 | PASS | 3 of 3 |
| TC-09 | PASS | For an `ONGOING` batch. The closed batch part is AT-27 (F-6) |
| TC-10 | PARTIAL | Summary, export and Trainee Dashboard agree (32 h, 10.67 %). The Trainer Dashboard part is MP-65 |
| TC-11 | PARTIAL | Trainee Dashboard and both start date rules pass. Trainer Dashboard deferred (MP-65); Trainee Information profile not opened |
| TC-12 | PASS | API pairs and two browser tabs |
| TC-13 | PASS | 5 of 5 |
| TC-14 | PASS | 6 and 25 trainees. Sessions per batch were 13 to 14, not 10 and 60 |
| TC-15 | PASS | Print media with and without unsaved changes |
| TC-16 | PASS | 11 of 11. File read with ExcelJS |
| TC-17 | PASS | Refresh, leave warnings, failed save, empty state, keyboard, 375 px |

**Totals: 15 PASS, 2 PARTIAL (deferred parts) of 17.**

## 6. UAT

Audit run on `057541a`, Chromium headless driven by a script, throwaway database and made-up accounts.

| UAT | Result | Seen |
|---|---|---|
| UAT-MP-67-1 | PASS | Batch list: Welding A, Cookery A, Cookery Big, Cookery E. The other trainer's Cookery B is not listed. (The script's own check matched "Cookery B" inside "Cookery Big" and reported a fail; the list itself is right. Cookery E is `OPEN` and appears only because the audit planted a session on it for AT-34) |
| UAT-MP-67-2 | PASS | "Attendance saved at …" |
| UAT-MP-67-3 | PASS | Without a reason: "This session is now in the past. Give a reason of at least 5 characters." With one: saved |
| UAT-MP-67-4 | PASS | Second tab: "This session changed elsewhere. Reload before saving."; the first tab's value kept |
| UAT-MP-67-5 | PASS | A trainee enrolled today 09:00 Manila is on today's roster |
| UAT-MP-67-6 | PASS | Print sheet with signature line; Export Excel downloads a 16-row file |
| UAT-MP-67-7 | PASS | Trainee: "39.50 of 300 program hours", 13.17 % |

**7 of 7 PASS (audit run).** Accepted by the project leader on 2026-12-02 at `0e0ee40` (T-41). Not re-accepted on `057541a`; see section 11.

## 7. Tests run (full inventory)

| What | Count and result |
|---|---|
| Backend unit tests, whole suite | 309 of 309, 24 suites |
| MP-67 unit tests | `attendance.service.spec.ts`, 7 tests: percentage cap and unset hours, suggested hours on the 0.25 step (every length 1 minute to 24 hours), ownership through `trainer.user_id`, stale save without writes, DTO whitelist and bad values, the shared hours rule for all statuses, the trainer role on the controller |
| Break-it check | **6 of 12 caught.** Caught: stale version compare, ownership relation, suggested hours rounding, LATE hours, percentage cap, percentage rounding. Missed: 409 for an existing session without a version, the 0.25 step, the past-date reason, the future date, the `ONGOING` check, the withdrawn row lock. Files restored, `git diff` clean |
| Engineering checks | 6, all PASS (section 1) |
| Migration and database | Fresh 21 of 21, drift, upgrade with row hashes, failure case, history block, Supabase read only (section 2) |
| API test-case script | 82 of 83 (TC-01 to TC-16 and security). The miss is AT-27 |
| Screen script | 25 of 25: role pages, refresh, R-3 on screen, print (4), leave warnings, failed save, keyboard, 375 px, empty state, two tabs, closed batch, R-4 after midnight (3), console errors |
| UAT | 7 of 7 (section 6) |
| Earlier findings rechecked | F-7 (still raw text), F-11 (still 400), R-2 (a save after the end date is accepted while `ONGOING`), R-8 (an empty-text remark on a withdrawn row blocks the save; null works), R-10 (0 program hours: dashboard gets 0 and no percentage) |
| Security | 401 and 403 matrix, ownership 404, no sensitive fields, input limits, no SQL in the 500 message, no test data in the repo, no audit accounts on Supabase |

| Where the test data lived | Cleaned up |
|---|---|
| Throwaway PostgreSQL 17 cluster on 127.0.0.1:55470 in a temporary folder outside the repo (databases `fresh`, `mp67`, `mp67_base`, `mp67fail`) | Stopped and the folder deleted at the end of the staging audits |
| Backend on 3970 and frontend dev server on 5175 | Stopped |
| Seed SQL, scripts, screenshots, the downloaded `.xlsx`, `playwright-core` | Same temporary folder, deleted. `git grep` finds no test data in the repo |
| Supabase | Read only. 0 audit accounts there |

## 8. Definition of Done

| Item | Status |
|---|---|
| Acceptance criteria met | 49 PASS, 1 PARTIAL, 2 DEFERRED by decision |
| Test cases run | 15 PASS, 2 PARTIAL (deferred parts) |
| UAT | 7 of 7 in the audit run; project leader acceptance on the branch (T-41) |
| Unit tests | Present, weak (F-3) |
| Lint, types, build | PASS |
| Migration tested on a throwaway database | PASS, and applied to Supabase with approval (O-61) |
| Code reviewed and merged | Reviewed in the `dev` audit; merged to `dev` (PR #151) and `staging` (PR #154). Not on `main` |
| Documentation and tracking | Backlog up to date. Jira comment out of date (F-12) |

## 9. Decisions

T-28 to T-42 in `trainer/decisions.md` apply. All are followed by the code on `staging`: one session per class day (T-28), dates from the start to today (T-29), corrections while `ONGOING` and locked after (T-30), four statuses and a remark (T-31), print and export (T-32), deferred criteria (T-33), the hours rule (T-34), no carry-over on transfer (T-35), the `.xlsx` layout (T-36), percentage over program hours (T-37), the past-date roster (T-38), the reason rule (T-39), only an empty session can be deleted (T-40), UAT accepted (T-41), the database blocks history changes (T-42). The R-3 and R-4 fixes (O-58, O-59) were decided by the project leader on 2026-12-02 and change no rule. No new decision in this audit.

## 10. Findings

| ID | Finding | Severity | Suggested action |
|---|---|---|---|
| F-3 | Unit tests catch 6 of 12 faults. The six misses are covered only by end-to-end checks | Medium | Add service tests for the six rules |
| F-6 / R-2 | A closed batch lists 14 missing days after its end date. A save after the end date is accepted while the batch is still `ONGOING` | Low | Stop both at the earlier of end date and today (O-60) |
| F-7 | Extra day saved without hours: three raw validator messages ("hours must not be greater than 24", …) | Low | Say that hours must be entered |
| F-11 | An unchanged save of a past date without a reason returns 400 | Low | Check for changes first, or accept |
| R-8 | A withdrawn trainee's stored remark of `''` makes the session unsaveable. The app itself stores null, so only imported data can cause it | Low | Normalize the stored remark before comparing (O-60) |
| R-10 | A program with 0 total hours: the dashboard gets hours 0 and no percentage ("0.00 of 0" next to "—") | Low | Treat 0 like unset (O-60) |
| R-5 | The Trainee Dashboard loads every attendance row of an enrollment to add up hours (code reading) | Low | Sum in the database (O-60) |
| R-9 | `20261123_trainer_attendance` is named before migrations applied earlier. No effect on `deploy`, already applied on Supabase | Low | None |
| F-5, F-8, F-9, F-10 | From the branch audit, not rechecked: fast date changes, the refused export message, zeros for enrollments with no rows, whole trainee rows loaded | Low | As in `audit-dod.md` |
| F-12 | The Jira comment still says "49 PASS, 0 PARTIAL, 3 DEFERRED", UAT pending and the migration not on Supabase | Low | Update the comment |
| F-13 | Merge commit `502b13a` carries a `Co-authored-by: Copilot` line and is now on `staging` | Low | Accept; removing it needs a history rewrite of shared branches |
| F-14 | `exceljs` brings `uuid` 8.3.2 (moderate advisory) | Low | Accept or track |
| F-15 (new) | The Jira description says "one migration" and "only batches that are ONGOING". The release has two migrations (T-42) and also lists closed batches with sessions, read-only (needed for AT-19 and AT-52) | Low | Add a note to the Jira description |

## 11. Questions for the project leader

1. **UAT on the released code.** The acceptance (T-41) was given on `0e0ee40`. Since then, R-3 and R-4 changed what the trainer sees (rounded hours; the reason asked after midnight), and the audit run passes. Is the earlier acceptance enough, or do you want to look at the attendance page again before `main`?

## 12. Release steps still open

1. Decide question 1.
2. Promote `staging` to `main`. No migration step: Supabase already has both.
3. Update the Jira comment (F-12) and add the note for F-15.
4. Later: F-3 tests and the low findings (O-60).
