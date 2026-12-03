# MP-67 Trainer Attendance Tracking: final Definition of Done audit

| Field | Value |
|-------|-------|
| **Date** | 2026-12-01 (final run, replaces the 2026-11-27 run, which is kept in `audit-dod-2026-11-27.md`) |
| **Audited** | Branch `feature/MP-67` at `59cf08a` (pushed, pull request #151 into `dev`). No uncommitted changes in the audited code |
| **Compared with** | `origin/dev`. At the branch's last merge `dev` was `3c2cd84` (0 behind). Since then PR #150 (MP-71) was merged and `dev` is now `d472bee`: the branch is **47 behind, 9 ahead**, and a trial merge **conflicts in `schema.prisma`** |
| **Jira status** | In Review (checked 2026-12-01) |
| **How it was run** | A fresh Postgres 17 in Docker (`mp67_final`): all 19 migrations applied from nothing, the backend built from the branch and run against it with made-up data, a 38-check end-to-end script, a statement count script, and the 7 UAT scenarios in a real browser (Edge, headless) against the frontend built from the branch. A second container (`mp67_upgrade`) applied the migrations in the order Supabase will see them. Supabase was read with read-only queries only. Both containers were removed afterwards |
| **Not audited** | The deployed site. Supabase timing. A real trainer account or real batch (none is `ONGOING` on Supabase). Print preview in a real printer dialog (print was checked with the browser's print media). The `CANCELLED` batch status (code path shared with `CLOSED`, which was run) |
| **Definition of Done used** | The Jira ticket has no Acceptance Criteria list and no "Definition of Done" section. Its description points to `acceptance.md` (52 criteria, 17 test cases), used here, plus the Jira comment on migration safety. The Jira description and the backlog agree |

---

## Verdict

**The feature works. The pull request is not ready to merge as it stands.**

Every blocker of the 2026-11-27 audit is fixed and was checked again on a real backend and in a browser: a real trainer sees their batches (old F-1), stale saves return 409 (old F-2), same-moment saves give one winner (old F-3), same-day enrollees are on the roster (old F-4), the Trainee Dashboard percentage is capped and relabelled (old F-5), and saves run a fixed number of statements (old F-8).

What still stops the merge:

1. **Merge conflict with `dev` in `schema.prisma`** (F-1). `dev` moved after the branch was last updated (MP-71, PR #150). GitHub shows the pull request as conflicting.
2. **The migration runs out of order on Supabase** (F-2). `20261123_trainer_attendance` sorts before four migrations that are already applied there, including `20261130_enable_row_level_security`. Applied after it, the new `attendance_history` table is left **without row level security**. Reproduced on a throwaway database.
3. **`schema.prisma` carries changes that are not part of this ticket** (F-3), from a database pull: a `uuid-ossp` extension in the `extensions` schema (drift on a fresh database), removed comments on `withdrawal_request`, and reordered fields. The developer flagged this too.
4. **Unit tests are thin** (F-4): 6 tests, the break-it check caught 5 of 14 deliberate faults. Not a merge blocker on its own; the end-to-end and browser runs cover the gaps.

Acceptance Criteria: **46 PASS, 3 PARTIAL, 0 NOT MET, 3 DEFERRED** (52). Test cases: **12 PASS, 5 PARTIAL** (17). UAT: **7 PASS** of 7 (audit run, no user sign-off).

---

## 1. Engineering checks

| # | Check | Result |
|---|---|---|
| 1 | Backend `eslint` (no fix) | PASS, 0 problems |
| 2 | Backend `tsc --noEmit` | PASS |
| 3 | Backend `nest build` | PASS |
| 4 | Backend `jest` | **184 of 184 pass, 17 suites**. The new code has one spec file with 6 tests |
| 5 | `prisma validate` and `generate` | PASS |
| 6 | Frontend `eslint .` | PASS, 0 problems |
| 7 | Frontend `tsc -b` and `vite build` | PASS. The existing large-chunk warning remains |
| 8 | `npm audit`, backend (production) | New: `exceljs` 4.4.0 brings `uuid` 8.3.2 (moderate). Existing: `prisma` chain (`effect` high, `cross-spawn` critical through `@prisma/dev`) |
| 9 | `npm audit`, frontend | Existing moderate issues only. No frontend dependency changed |
| 10 | New dependencies | `exceljs` ^4.4.0, which adds 156 packages to the lock file |
| 11 | Coverage of the new code | `attendance.service.ts` 23.8% of lines, controller 64%, DTO 100%, hours helper 80% |
| 12 | Break-it check | **5 of 14 caught.** See section 6 |

## 2. Migration and database

Migration added by this ticket: `20261123_trainer_attendance` (one).

| # | Check | Result |
|---|---|---|
| 1 | All 19 migrations on an empty Postgres 17 | PASS. `0_init` byte-order mark stripped in a scratch copy only (TECH-02) |
| 2 | `migrate status` after deploy | "Database schema is up to date" |
| 3 | `migrate diff` database against `schema.prisma` | The known TECH-03 drift (3 enums, 5 `trainer` columns) **plus one new line**: `CREATE EXTENSION "uuid-ossp" WITH SCHEMA "extensions"`, from the unrelated schema change (F-3). No drift for the attendance objects |
| 4 | Unique keys and hours check | PASS. A second row for the same session and trainee (`attendance_session_id_enrollment_id_key`), a second session for the same batch and date (`training_session_batch_id_session_date_key`) and hours 0 (`training_session_hours_check`) are all refused |
| 5 | Foreign keys and indexes | `attendance_history.session_id` is `ON DELETE SET NULL`, and history rows now keep `batch_id` and `session_date`, so a deleted session's history keeps its batch and date. Three history indexes (session, enrollment, batch and date) |
| 6 | **Order on Supabase** | Supabase already has `20261127`, `20261128`, `20261130` and `20261201`. `migrate deploy` will apply `20261123` after them. Rehearsed on `mp67_upgrade`: it applies, but `attendance_history` has `relrowsecurity = false` while `attendance` and `training_session` are `true` (F-2) |
| 7 | Upgrade with existing session rows | `hours` is added `NOT NULL` with no default, so the migration fails if `training_session` has any row (shown in the 2026-11-27 run). Supabase has 0 rows today (F-5) |
| 8 | Supabase (read only) | Migration **not applied**. `training_session` 0 rows, `attendance` 0 rows, no `attendance_history`. RLS on for `attendance`, `batch`, `enrollments`, `training_session`. `uuid-ossp` exists there in schema `extensions`. 2 trainers, both with a user. 7 batches with a trainer, all `OPEN`, none `ONGOING`. One `20260914_add_program_schedule` row is recorded unfinished next to a finished one (existing) |
| 9 | Row level security | See row 6 |

## 3. Evidence from real use

None. The migration is not on Supabase, and no batch there is `ONGOING`.

## 4. Acceptance Criteria

| # | Criteria (short) | Status | Evidence |
|---|---|---|---|
| AT-1 | Page is Trainer only | PASS | `AppRouter.tsx` `ProtectedRoute allowedRoles={['TRAINER']}` on `/trainer/attendance` (code). Sidebar entry under Trainer |
| AT-2 | 401 and 403 on every endpoint | PASS | 8 endpoints by 5 callers: 401 without a token, 403 for Admin, Registrar, Encoder, Trainee |
| AT-3 | Own batches only | PASS | With real data shapes (`trainer.id` differs from the user id): owner lists Cookery A and Welding A. The other trainer gets 404 on all 7 batch calls |
| AT-4 | Trainer comes from the login | PASS | Saved rows have `recorded_by` = the logged-in user. Extra body fields are dropped by the global `whitelist` pipe |
| AT-5 | No personal data | PASS | No password, email or contact fields in sheet, session list, history or export |
| AT-6 | Input validated | PASS | 11 bad inputs return 400: hours 0, 25, 4.1, text, future date, date before start, bad status, extra field with bad hours, remark of 501 characters, row from another batch, missing row. History without or with a bad `batchId` returns 400 (was 500) |
| AT-7 | Lists my ONGOING batches and roster | PASS | API and browser (UAT-1) |
| AT-8 | Today by default, scheduled and extra days | PASS | Default date is Manila today. "Scheduled class day" or "Extra session day" shown; missing days listed as buttons |
| AT-9 | Mark all present, running counts | PASS | Browser (UAT-2) |
| AT-10 | Missing status is 400 and names the trainee | PARTIAL | API: "Missing attendance status for: <name>". The page checks first and shows "Every enrolled trainee must have a status before saving." without the name (F-7) |
| AT-11 | One call, one session per date | PASS | One PATCH created the session and 5 rows. A second save without the version returns 409 |
| AT-12 | Default hours, extra day needs hours | PASS | 4 hours from a 08:00 to 12:00 schedule. On an extra day the hours are 0 and the save is refused (message is raw, F-8) |
| AT-13 | Hours limits and 0.25 steps | PASS | See AT-6 |
| AT-14 | Date limits | PASS | Message: "Session date must be from the batch start date through today" |
| AT-15 | Not ONGOING returns 409 | PASS | `CLOSED` save returns 409. `OPEN` and `CANCELLED` use the same check (code) |
| AT-16 | Roster by status and enrollment date | PASS | A trainee enrolled today at 09:00 Manila is on today's roster and not on yesterday's. A withdrawn trainee is not on it. A row from another batch returns 400 |
| AT-17 | Withdrawn rows kept, read-only | PASS | A row for the withdrawn trainee on a session returns 400. Existing rows are shown read-only (code) |
| AT-18 | Topics can be saved | PASS | "Knife skills" saved; a later save without `topics` keeps them |
| AT-19 | Reopen and change, closed is read-only | PASS | Changes saved on `ONGOING`; `CLOSED` save 409; closed batch listed and readable |
| AT-20 | History for first save and changes | PASS | `RECORDED` 5, `STATUS_CHANGED` 1, `REMARK_CHANGED` 1, `HOURS_CHANGED` 1, `TOPICS_CHANGED` 1 |
| AT-21 | Reason for past sessions | PASS | API 400 without a reason; browser UAT-3 shows the message, then saves with a reason |
| AT-22 | No-op save writes nothing | PASS | 200, history count unchanged, version unchanged |
| AT-23 | History timeline | PASS | API newest first with the name; "View history" dialog on the page |
| AT-24 | History cannot be changed | PASS | No update or delete route. Append-only by the application only, the database does not block it |
| AT-25 | Delete empty session only | PASS | With rows 409, empty 200, again 404. The `SESSION_DELETED` row keeps batch and date |
| AT-26 | Session list with last editor | PASS | "Last updated by Maria Santos" (API and browser) |
| AT-27 | Missing days | PARTIAL | `ONGOING`: 40 missing weekdays listed, today excluded. A `CLOSED` batch keeps listing days after its end date up to today: 282 extra days for a batch that ended 2025-10-31 (F-6) |
| AT-28 | Summary, never above 100% | PASS | 4 h of 300 h = 1.33%. With program hours set to 4 the maximum shown is 100 |
| AT-29 | "Program hours not set" | PASS | API returns no percentage; the page shows "Program hours not set." (browser) |
| AT-30 | One shared hours rule | PASS | `common/attendance/attendance-hours.ts`, used by the trainer service, the export and the Trainee Dashboard |
| AT-31 | Trainee Dashboard shows new data | PASS | API percentage capped at 100. Browser: "8.00 of 300 program hours", 2.67% |
| AT-32 | Trainer Dashboard uses the function | DEFERRED | Moved to MP-65 (T-33) |
| AT-33 | Clearance can read hours | DEFERRED | Moved to MP-61 (T-33) |
| AT-34 | Both start date rules agree | DEFERRED | Recording rule works (AT-14). Class Management side moved to MP-66 (T-33) |
| AT-35 | Stale save returns 409 | PASS | After a status change, a save with the old version returned 409 and the row stayed `LATE`/"Traffic". Browser UAT-4: "This session changed elsewhere. Reload before saving." |
| AT-36 | Same-moment saves give one winner | PASS | Existing session: 10 of 10 pairs had one winner. New date: 10 of 10 pairs had one winner |
| AT-37 | No duplicate rows | PASS | Unique key refuses it (section 2) |
| AT-38 | All or nothing | PASS | A forced failure on the history insert returned 500 and left no session |
| AT-39 | Fixed query counts | PASS | Statement logging: first save 20, change save 21, sheet 15, summary 12, session list 10, the same for 2 and 24 trainees. Local, not Supabase timing |
| AT-40 | Migration on a fresh and the shared database | PARTIAL | Fresh database PASS. On Supabase it would run after the row level security migration and leave `attendance_history` without it (F-2). One new drift line from F-3 |
| AT-41 | URL keeps batch and date | PASS | Browser: `?batch=…&date=…` survives a reload. The page has no tabs |
| AT-42 | Empty, loading, error states | PASS | "No batches with attendance access…", "No enrolled trainees are on this roster…", "Loading attendance...", error banner (code); error banner seen in browser |
| AT-43 | Warn before leaving | PASS | `beforeunload`, and a confirm on batch or date change (code). Unsaved-changes banner seen in browser |
| AT-44 | Accessible and phone width | PASS | Status and remark controls have labels. At 390 px the page is 390 px wide; the table is replaced by cards below the `sm` width |
| AT-45 | Constants in one place per side | PASS | `attendance.constants.ts` on each side. The frontend repeats the values of the backend (24, 0.25, lengths) |
| AT-46 | Clean print layout | PASS | Browser print media: the print sheet shows batch, roster and a signature line; controls hidden |
| AT-47 | Print saved data, warn if unsaved | PASS | Banner "You have unsaved changes. Printing will show the saved session." seen in browser. The print sheet is built from saved data (code) |
| AT-48 | Excel export grid | PASS | Real `.xlsx` (ExcelJS), one row per trainee, one column per date, totals; percentage capped |
| AT-49 | File header and session hours | PASS | Rows 1 to 6: title, program, batch, trainer, date range, generated (Manila). Row 8: "4.00 h" above each date |
| AT-50 | No personal data in export | PASS | Name, system ID, status letters, totals, remarks |
| AT-51 | Formula text is plain text | PASS | Name `=HYPERLINK("x")` written as `'=HYPERLINK("x")…`, 0 formula cells. Remark `+1+1` stays text |
| AT-52 | Export rules | PASS | Closed 200, open batch 404, empty range 409, `from` after `to` 400, another trainer 404. A 3-session range gives 3 date columns |

**Totals: 46 PASS, 3 PARTIAL, 0 NOT MET, 3 DEFERRED = 52.** The branch's `acceptance.md` said 49 PASS; AT-10, AT-27 and AT-40 are PARTIAL on this run.

### Test cases

All 17 were run on the audited commit `59cf08a` against the throwaway database. Results and evidence are under each test case in `acceptance.md`.

| TC | Result | Note |
|---|---|---|
| TC-01 Access | PASS | 40 calls; `recorded_by` from the login |
| TC-02 Ownership | PASS | Two trainers; 404 on all foreign calls |
| TC-03 Take attendance today | PARTIAL | Works; the page does not name the missing trainee (F-7). Run with 5 trainees, not 10 |
| TC-04 Dates and batch status | PARTIAL | Bad dates and hours 400, `CLOSED` 409, past date saves. `OPEN` and `CANCELLED` saves not run |
| TC-05 Extra day | PASS | Hours 0 by default, save refused until hours are set |
| TC-06 Roster rules | PARTIAL | Late enrollee, withdrawn and foreign rows correct. Old rows of a trainee who withdrew later not shown in a browser |
| TC-07 Correction with history | PASS | Same-day change, reason rule, no-op, timeline, closed 409 |
| TC-08 Delete a session | PASS | 409, 200, 404; history keeps batch and date |
| TC-09 Session list and Missing | PASS | 40 missing weekdays, no weekend days; see F-6 for closed batches |
| TC-10 Summary and hours rule | PARTIAL | Cap and "not set" run; the exact 6/2/1/1 = 32 h case was not built. Trainer Dashboard part deferred |
| TC-11 Other dashboards | PARTIAL | Trainee Dashboard run. Trainer Dashboard and MP-66 parts deferred |
| TC-12 Stale save and double save | PASS | API and two browser tabs |
| TC-13 Constraints and one transaction | PASS | Both unique keys and the hours check refuse; forced failure leaves nothing; fresh migrate |
| TC-14 Query count | PASS | Same counts for 2 and 24 trainees, and for two batches with different numbers of sessions |
| TC-15 Print | PASS | Print media and the unsaved banner |
| TC-16 Export | PASS | Header, hours row, formula and `+1+1` text, range, refusals |
| TC-17 Screen behaviour | PASS | Refresh, phone width, labels; leave warning and states by code |

**Test cases: 12 PASS, 5 PARTIAL = 17.**

### UAT

All 7 scenarios in `uat.md` were run in Edge (headless) against the throwaway backend and the frontend built from the branch. **Audit run**, not a user sign-off.

| UAT | Result |
|---|---|
| UAT-MP-67-1 Open Attendance as a trainer | PASS |
| UAT-MP-67-2 Mark all present, change one, save | PASS ("Attendance saved at …") |
| UAT-MP-67-3 Past session without, then with a reason | PASS |
| UAT-MP-67-4 Old copy from a second tab | PASS (told to reload, first save kept) |
| UAT-MP-67-5 Trainee enrolled today is on the roster | PASS |
| UAT-MP-67-6 Print and export | PASS |
| UAT-MP-67-7 Trainee dashboard, never above 100% | PASS |

**UAT: 7 PASS of 7.** Accepted by: nobody yet.

---

## 5. Tests run (full inventory)

| Group | What was run |
|---|---|
| Unit tests, `attendance.service.spec.ts` | 6 tests: percentage cap and unset hours; ownership filter through `trainer.user_id`; stale version 409 with no write; DTO refuses extra fields, hours 24.5 and a bad status; the hours rule for all four statuses; controller path and `TRAINER` role |
| Whole suite | 184 tests, 17 suites, all pass |
| Coverage of the new code | Service 23.8% of lines, controller 64%, DTO 100%, hours helper 80% |
| Break-it check | 14 deliberate faults, one at a time, files restored after each (`git status` clean). **5 of 14 caught**: stale-version 409, ownership filter, 100% cap, EXCUSED counting, hours cap. **Missed**: save without a version on an existing session, no row lock, no `ONGOING` check, no reason for past dates, any hours step, missing trainee not named, roster cut-off at midnight UTC, deleting a session with rows, no-op save that writes. These are the weak spots of the unit tests (F-4); each of them was checked by the end-to-end script instead |
| Engineering checks | Section 1 |
| End-to-end script | 38 checks, 37 pass. Groups: access (40 calls), ownership with real data shapes, roster and enrollment date, validation (11 inputs), first save, no-op, stale save, history, concurrency (20 pairs), statement counts, withdrawn trainee, closed and open batches, session list and missing days, delete, history API, summary and cap, Trainee Dashboard, export (content, header, formula, rules), forced rollback, log check. The one failure is F-6 |
| Statement counts | Save, sheet, summary and session list with 2 and 24 trainees: identical counts |
| Extra checks | Duplicate attendance, duplicate session, hours 0 refused by the database; `+1+1` remark and a 3-session range export |
| Browser | 7 UAT scenarios, URL after reload, phone width 390 px |
| Migration | Fresh apply of 19, status, drift, constraints; Supabase-order rehearsal with row level security check |
| Security | 401/403 matrix, foreign batch 404, no sensitive fields in responses, extra body fields dropped, no tokens or test passwords in the server log (294 lines), `git ls-files` has no `.env`, no secrets in the diff (one throwaway Docker password `localonly` in `review-test-cases.md` steps, not a real secret) |
| Supabase | One read-only transaction, rolled back: migration records, row counts, session columns, RLS flags, extensions, trainers, batch statuses |
| Manual checks by the owner | None in this run |

| Where the test data lived | What was cleaned up |
|---|---|
| Containers `mp67_final` (database `mp67`) and `mp67_upgrade`, on ports 55467 and 55468. Made-up people (`AUD-*` accounts, one password for all) | Both removed with their volumes (`docker rm -f -v`). The backend (port 3967) and the frontend dev server (port 5967) were stopped. A container `mp67_test` from an earlier session was left alone |
| Scripts, seed SQL, screenshots and the exported file | In the temp scratch folder, outside the repo. `git grep` finds no test names or passwords in the repo |
| Supabase | Nothing written. No test data there |

## 6. Definition of Done section items

The ticket has none. From the Jira migration comment and the project's release flow:

| Item | Status |
|---|---|
| Migration tested only on a throwaway database | Done |
| Drift checked | Done: TECH-03 plus one new line (F-3) |
| Nothing written to Supabase | Confirmed |
| Throwaway containers removed | Done |
| Code reviewed and merged into `dev` | **NOT DONE.** PR #151 has no review and conflicts with `dev` |
| UAT accepted by a person | **NOT DONE.** Audit run only |

## 7. Product owner decisions

Logged in `backlogs/trainer/decisions.md`:

| ID | Decision | Status | Code follows it |
|---|---|---|---|
| T-28 | One session per class day; hours default from the schedule, editable | DECIDED 2026-11-23 | Yes |
| T-29 | Any date from the batch start to today, never the future | DECIDED 2026-11-23 | Yes |
| T-30 | Corrections while `ONGOING`, every change logged, locked after close | DECIDED 2026-11-23 | Yes |
| T-31 | Status and optional remark, no time in or out | DECIDED 2026-11-23 | Yes |
| T-32 | The sheet can be printed and exported | DECIDED 2026-11-23 | Yes (browser print, `.xlsx`) |
| T-33 | AT-32 to MP-65, AT-33 to MP-61, the Class Management side of AT-34 to MP-66 | DECIDED 2026-11-27 | Yes |
| T-34 | How LATE and EXCUSED count | OPEN | Built: LATE full, EXCUSED and ABSENT 0 |
| T-35 | Hours carry over on a transfer | OPEN | Built: no |
| T-36 | Export layout | OPEN | Built: `.xlsx` grid with header and session hours |
| T-37 | Trainee Dashboard percentage | OPEN | Built: hours over program hours, capped |
| T-38 | Roster of a past date | OPEN | Built as assumed |
| T-39 | Reason for a past-date change | OPEN | Built as assumed |
| T-40 | Only an empty session can be deleted | OPEN | Built as assumed |

### Decisions that change the ticket

| ID | What was built | Earlier |
|---|---|---|
| D-1 | CSV export | **Superseded**: `.xlsx` is built |
| D-2 | `PATCH …/batches/:batchId/session` and `GET …/session?date=` instead of `PUT …/sessions/:date` and `…/sheet?date=` | Still different from the proposal in `acceptance.md`. Only the frontend calls it |
| D-3 | Trainee Dashboard percentage = hours over program hours | Now T-37 (OPEN) |
| D-4 | `event_type` text | **Superseded**: the `attendance_change_enum` is built, with `TOPICS_CHANGED` added |

## 8. Findings

| ID | Finding | Severity | Suggested action |
|---|---|---|---|
| F-1 | PR #151 conflicts with `dev` in `backend-nestjs/prisma/schema.prisma` after PR #150 (MP-71, migration `20261202_grading`). Branch 47 behind | High | Merge `dev` into the branch, keep both sets of models, then run `prisma validate`, the fresh migration test and the tests again |
| F-2 | `20261123_trainer_attendance` sorts before four migrations already on Supabase. Applied after `20261130_enable_row_level_security`, `attendance_history` has no row level security (rehearsed). The API roles have no rights on new tables, so it is not open today, but it differs from every other table | Medium | Rename the folder to sort last (for example `20261203_trainer_attendance`) or add `ALTER TABLE "attendance_history" ENABLE ROW LEVEL SECURITY;` to it. The migration is not applied anywhere, so it can still change |
| F-3 | `schema.prisma` has changes outside this ticket from a database pull: the `uuid-ossp` extension in schema `extensions` (new drift line, and a plain Postgres has no `extensions` schema), the explanatory comments on `withdrawal_request` removed, `map:` names dropped, fields reordered | Medium | Keep only the attendance changes; take the rest of the file from `dev` |
| F-4 | Unit tests are thin: 6 tests, service 23.8% covered, break-it 5 of 14 | Medium | Add service tests for the nine missed faults |
| F-5 | `hours` is added `NOT NULL` with no default. The migration fails if `training_session` has any row. Supabase has 0 today | Medium | Check the row count just before applying, as a release step |
| F-6 | The session list keeps listing Missing days after a batch's end date (`attendance.service.ts:153` loops to today). 282 extra days for a closed batch | Low | Stop at the earlier of the end date and today |
| F-7 | The page's own check says "Every enrolled trainee must have a status before saving." without the names (`TrainerAttendancePage.tsx:207`) | Low | Name the trainees, as the API does |
| F-8 | On an extra day with no schedule the hours start at 0 and the error is the raw validator text "hours must not be less than 0.01" | Low | Leave the field empty and say "Enter the hours for this extra day" |
| F-9 | `exceljs` adds 156 packages and `uuid` 8.3.2 (moderate advisory). Last `exceljs` release is 4.4.0 | Low | Accept, or track with the other audit items |
| F-10 | The roster and summary queries load whole trainee rows (address, birth date) from the database, though only names are returned | Low | Select only the name fields |
| F-11 | A no-op save on a past date without a reason returns 400 instead of saving nothing | Low | Check for changes before asking for a reason, or accept |
| F-12 | `acceptance.md` said the page names the missing trainees (AT-10) and 49 PASS | Low | Corrected in this audit |

## 9. Gaps to ask the product owner

| Question | Options |
|---|---|
| T-34: how do LATE and EXCUSED count toward hours? | LATE full and EXCUSED 0 (built); LATE partial; EXCUSED counted |
| T-36: does the `.xlsx` layout match the sheets MCCTEST uses? | Accept as built; ask MCCTEST for a sample sheet |
| T-37: which percentage does the trainee see? | Hours over program hours (built); present over sessions (old) |

## 10. Release steps still open

1. Fix F-1 (merge `dev`, resolve `schema.prisma`), F-2 and F-3, then run the fresh migration test again with `20261202_grading` included.
2. A review on PR #151.
3. UAT by a person, then record who accepted it in `uat.md`.
4. Apply the migration to Supabase only with the project leader's approval (T-07), and right before that check `training_session` is still empty (F-5) and that row level security is on for `attendance_history` afterwards.
5. The Trainee Dashboard reads `training_session.hours`, so the migration must be on Supabase before this code runs there.
