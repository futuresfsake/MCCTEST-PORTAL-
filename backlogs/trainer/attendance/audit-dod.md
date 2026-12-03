# MP-67 Trainer Attendance Tracking: Definition of Done audit

| Field | Value |
|-------|-------|
| **Date** | 2026-12-01, run after the fixes. The run that found them is in `audit-dod-2026-12-01-502b13a.md` |
| **Audited** | `feature/MP-67` at `f3ea65d` (code fix on top of `502b13a`). Later commits on the branch change only documents. PR #151 into `dev` |
| **Compared with** | `origin/dev` at `d472bee`: 0 behind, trial merge clean |
| **Jira status** | In Review |
| **How it was run** | Throwaway local PostgreSQL 17 cluster on port 55467: all 20 migrations from nothing, upgrade-order and existing-row rehearsals. Backend built from the commit with made-up data, end-to-end, statement count, constraint and data scripts, and a real browser (Edge, headless). The test database was given the same enum labels and nullable trainer columns as the shared one (TECH-03). Supabase read inside a read-only transaction |
| **Not audited** | Deployed site, Supabase timing, a real trainer or batch (none is `ONGOING`), a real printer dialog, the export opened in Excel, a session list with 60 sessions |
| **Definition of Done used** | The Jira ticket has no Acceptance Criteria list or Definition of Done section. It points to `acceptance.md` (52 criteria, 17 test cases), used here, plus the Jira migration safety comment |

---

## Verdict

**The three fixes work. No code blocker is left from this audit. Not ready to merge until a review is done.** The UAT was accepted by the project leader on 2026-12-02 (T-41).

Fixed and retested:

1. F-1: `attendance_history` has row level security, also when the migration is applied in the shared database's order.
2. F-2: `schema.prisma` differs from `dev` only by the attendance additions. The extra drift line is gone.
3. F-5: the page shows nothing from an earlier date while loading or after a failed load, ignores late answers, and loads the selected date after a save.

Still open: no code review, thin unit tests (F-3), one partial criterion (AT-27) and the low findings.

Acceptance Criteria: **49 PASS, 1 PARTIAL (AT-27), 0 NOT MET, 2 DEFERRED (AT-32, AT-33)** = 52. Test cases: **15 PASS, 2 PARTIAL** (17). UAT: **7 PASS** of 7 (audit run).

---

## 1. Engineering checks

| Check | Result |
|---|---|
| Backend `eslint`, `tsc --noEmit`, `nest build` | PASS |
| Backend `jest` | 246 of 246, 21 suites. The new code has 1 spec file, 6 tests. No frontend test setup; the page fix was tested in a browser |
| `prisma validate`, `generate` | PASS |
| Frontend `eslint`, `tsc -b`, `vite build` | PASS (existing large-chunk warning) |
| `npm audit` backend (production) | 6: 1 critical, 3 high, 2 moderate. From this ticket: `uuid` through `exceljs` (moderate). The rest is the existing `prisma` chain |
| `npm audit` frontend | 12: 1 critical, 1 high, 10 moderate. No frontend dependency changed |
| Coverage of the new code | Service 23.8% of lines, controller 64%, DTO 100%, hours helper 80% |
| Break-it check | **5 of 14 caught** |

## 2. Migration and database

One migration at the time of this run: `20261123_trainer_attendance`. A second one, `20261204_attendance_history_kept`, was added on 2026-12-02 (T-42); see the follow-up below.

| Check | Result |
|---|---|
| 20 migrations on an empty database | PASS (`0_init` byte-order mark stripped in a scratch copy, TECH-02) |
| `migrate status` | Up to date |
| Drift against `schema.prisma` | TECH-03 only: the same lines as `dev`'s schema gives. None for the attendance objects |
| Row level security, fresh database | On for `attendance_history` |
| Upgrade in Supabase order | Applies through `migrate deploy`; `attendance_history` **rls=true**; no table without row level security |
| Upgrade with one existing session row | Fails: `column "hours" ... contains null values`. Rolled back, the row is kept (F-4) |
| Unique keys and hours check | Refuse duplicates and hours 0 |
| Data after the test runs | 0 rows from another batch, 0 outside the date range, 0 duplicates, 0 bad hours, 0 rows without a `RECORDED` history row, 0 rows differing from their last history status |

The migration file was changed (one statement added). It is not applied to Supabase. A local database that already applied the earlier file must be reset.

## 3. Shared database (read only)

Neither `20261123_trainer_attendance` nor `20261202_grading` is applied. `training_session` 0 rows, `attendance` 0 rows, no `attendance_history`, no duplicates. 2 trainers, both with a user. 7 batches with a trainer, all `OPEN`. By default, new tables made by `postgres` give `anon` and `authenticated` no rights. **There is no real attendance data to check.**

## 4. Acceptance Criteria

| # | Criteria (short) | Status | Evidence |
|---|---|---|---|
| AT-1 | Page is Trainer only | PASS | Browser: Admin, Registrar, Encoder and Trainee land on `/403` |
| AT-2 | 401 and 403 on every endpoint | PASS | 8 endpoints by 5 callers: 401 without a token, 403 for Admin, Registrar, Encoder, Trainee |
| AT-3 | Own batches only | PASS | With real data shapes (`trainer.id` differs from the user id): owner lists Cookery A and Welding A. The other trainer gets 404 on all 7 batch calls |
| AT-4 | Trainer comes from the login | PASS | Saved rows have `recorded_by` = the logged-in user. Extra body fields are dropped by the global `whitelist` pipe |
| AT-5 | No personal data | PASS | No password, email or contact fields in sheet, session list, history or export |
| AT-6 | Input validated | PASS | 11 bad saves in the end-to-end script and 20 malformed requests, all 400 or 404, no 500 |
| AT-7 | Lists my ONGOING batches and roster | PASS | API and browser (UAT-1) |
| AT-8 | Today by default, scheduled and extra days | PASS | Default date is Manila today. "Scheduled class day" or "Extra session day" shown; missing days listed as buttons |
| AT-9 | Mark all present, running counts | PASS | Browser: after Mark all present and two changes the counts read 3, 1, 1, 0 for 5 trainees |
| AT-10 | Missing status is 400 and names the trainee | PASS | API names the trainee. The page shows "Select a status for: <names>" and disables Save. The earlier run missed this message |
| AT-11 | One call, one session per date | PASS | One PATCH created the session and 5 rows. A second save without the version returns 409 |
| AT-12 | Default hours, extra day needs hours | PASS | 4 hours from a 08:00 to 12:00 schedule. Extra day starts at 0 and the save is refused (raw message, F-7) |
| AT-13 | Hours limits and 0.25 steps | PASS | See AT-6 |
| AT-14 | Date limits | PASS | Message: "Session date must be from the batch start date through today" |
| AT-15 | Not ONGOING returns 409 | PASS | `OPEN`, `CLOSED` and `CANCELLED` saves all 409 |
| AT-16 | Roster by status and enrollment date | PASS | A trainee enrolled today at 09:00 Manila is on today's roster and not on yesterday's. A withdrawn trainee is not on it. A row from another batch returns 400 |
| AT-17 | Withdrawn rows kept, read-only | PASS | Trainee withdrawn after 10 sessions: old row read-only in the API and browser, change 400, omit 400, rows kept, not on today |
| AT-18 | Topics can be saved | PASS | "Knife skills" saved; a later save without `topics` keeps them |
| AT-19 | Reopen and change, closed is read-only | PASS | Changes saved on `ONGOING`; `CLOSED` save 409; closed batch listed and readable |
| AT-20 | History for first save and changes | PASS | `RECORDED` 5, `STATUS_CHANGED` 1, `REMARK_CHANGED` 1, `HOURS_CHANGED` 1, `TOPICS_CHANGED` 1 |
| AT-21 | Reason for past sessions | PASS | API 400 without a reason; browser UAT-3 shows the message, then saves with a reason |
| AT-22 | No-op save writes nothing | PASS | 200, history count unchanged, version unchanged |
| AT-23 | History timeline | PASS | API newest first with the name; "View history" dialog on the page |
| AT-24 | History cannot be changed | PASS | No update or delete route. Since 2026-12-02 (T-42) the database also refuses UPDATE, DELETE and TRUNCATE; see the T-42 follow-up below |
| AT-25 | Delete empty session only | PASS | With rows 409, empty 200, again 404. The `SESSION_DELETED` row keeps batch and date |
| AT-26 | Session list with last editor | PASS | "Last updated by Maria Santos" (API and browser) |
| AT-27 | Missing days | PARTIAL | `ONGOING`: 40 missing weekdays, today excluded. A closed batch keeps listing days after its end date (282 extra), F-6 |
| AT-28 | Summary, never above 100% | PASS | 4 h of 300 h = 1.33%. With program hours set to 4 the maximum shown is 100 |
| AT-29 | "Program hours not set" | PASS | API returns no percentage; the page shows "Program hours not set." (browser) |
| AT-30 | One shared hours rule | PASS | `common/attendance/attendance-hours.ts`, used by the trainer service, the export and the Trainee Dashboard |
| AT-31 | Trainee Dashboard shows new data | PASS | API percentage capped at 100. Browser: "8.00 of 300 program hours", 2.67% |
| AT-32 | Trainer Dashboard uses the function | DEFERRED | Moved to MP-65 (T-33) |
| AT-33 | Clearance can read hours | DEFERRED | Moved to MP-61 (T-33) |
| AT-34 | Both start date rules agree | PASS | Recording before the start date 400. With `dev` merged, My Classes refuses to move the start date past a recorded session and names the date. Admin and Registrar get 403 on an `ONGOING` batch. The refusal was triggered by setting the batch back to `OPEN` in the test database, which the app does not allow |
| AT-35 | Stale save returns 409 | PASS | After a status change, a save with the old version returned 409 and the row stayed `LATE`/"Traffic". Browser UAT-4: "This session changed elsewhere. Reload before saving." |
| AT-36 | Same-moment saves give one winner | PASS | Existing session: 10 of 10 pairs had one winner. New date: 10 of 10 pairs had one winner |
| AT-37 | No duplicate rows | PASS | Unique key refuses it (section 2) |
| AT-38 | All or nothing | PASS | A forced failure on the history insert returned 500 and left no session |
| AT-39 | Fixed query counts | PASS | Statement logging: first save 20, change save 21, sheet 15, summary 12, session list 10, the same for 2 and 24 trainees. Local, not Supabase timing |
| AT-40 | Migration on a fresh and the shared database | PASS | Fresh database PASS, no drift for the new objects, row level security on. Run on empty tables in the shared database's order on a throwaway database. Applying it to Supabase is a release step |
| AT-41 | URL keeps batch and date | PASS | Browser: `?batch=…&date=…` survives a reload. The page has no tabs |
| AT-42 | Empty, loading, error states | PASS | Browser: no batch, empty roster and failed save (typed value kept) |
| AT-43 | Warn before leaving | PASS | Browser: confirm on batch change and on a sidebar link, cancel keeps the draft |
| AT-44 | Accessible and phone width | PASS | Browser: 390 px with no sideways scroll, Tab moves through status and remark, controls have labels |
| AT-45 | Constants in one place per side | PASS | `attendance.constants.ts` on each side. The frontend repeats the values of the backend (24, 0.25, lengths) |
| AT-46 | Clean print layout | PASS | Browser print media: the print sheet shows batch, roster and a signature line; controls hidden |
| AT-47 | Print saved data, warn if unsaved | PASS | Browser print media: warning shown, saved remark printed, draft remark not printed |
| AT-48 | Excel export grid | PASS | Real `.xlsx` (ExcelJS), one row per trainee, one column per date, totals; percentage capped |
| AT-49 | File header and session hours | PASS | Rows 1 to 6: title, program, batch, trainer, date range, generated (Manila). Row 8: "4.00 h" above each date |
| AT-50 | No personal data in export | PASS | Name, system ID, status letters, totals, remarks |
| AT-51 | Formula text is plain text | PASS | Name `=HYPERLINK("x")` written as `'=HYPERLINK("x")…`, 0 formula cells. Remark `+1+1` stays text |
| AT-52 | Export rules | PASS | Closed 200, open batch 404, empty range 409, `from` after `to` 400, another trainer 404. A 3-session range gives 3 date columns |

**Totals: 49 PASS, 1 PARTIAL, 0 NOT MET, 2 DEFERRED = 52.**

### Test cases

| TC | Result | Note |
|---|---|---|
| TC-01 Access | PASS | 8 endpoints by 5 callers; page `/403` for other roles; `recorded_by` from the login |
| TC-02 Ownership | PASS | Two trainers; 404 on all foreign calls; no personal data |
| TC-03 Take attendance today | PASS | Default 4 h, counts, page names missing trainees, one session. Run with 5 trainees, not 10 |
| TC-04 Dates and batch status | PASS | Future, early, 0 and 25 h 400; `OPEN`, `CLOSED`, `CANCELLED` 409; past dates save |
| TC-05 Extra day | PASS | "Extra session day", hours 0, save refused (raw message, F-7) |
| TC-06 Roster rules | PASS | Late enrollee, withdrawn and foreign rows; old rows read-only in the browser |
| TC-07 Correction with history | PASS | Reason rule, no-op, old and new values checked in the database, closed 409 |
| TC-08 Delete a session | PASS | 409, 200, 404; history keeps batch and date |
| TC-09 Session list and Missing | PASS | Counts, last editor, 40 missing weekdays. Different dates from the precondition; closed batch see F-6 |
| TC-10 Summary and hours rule | PARTIAL | 6/2/1/1 = 32 h, 10.67% in database, summary, export and Trainee Dashboard. Trainer Dashboard does not use it yet (MP-65) |
| TC-11 Other dashboards | PARTIAL | Trainee Dashboard and both start date rules pass. Trainer Dashboard part deferred; Trainee Information profile not opened |
| TC-12 Stale save and double save | PASS | Two browser tabs; 10 of 10 pairs on an existing and a new date had one winner |
| TC-13 Constraints and one transaction | PASS | Unique keys and hours check refuse; forced failure leaves nothing; fresh migrate |
| TC-14 Query count | PASS | Same statement counts for 2 and 24 trainees. Not run with 60 sessions |
| TC-15 Print | PASS | Browser print media, with and without unsaved changes |
| TC-16 Export | PASS | Header, hours, letters, totals equal the summary, formula text, range, refusals. Read with a library, not opened in Excel |
| TC-17 Screen behaviour | PASS | Refresh, leave warning, failed save, empty states, keyboard, 390 px |

**Test cases: 15 PASS, 2 PARTIAL = 17.**

### UAT

UAT-MP-67-1 to 7: **7 PASS** (audit run, 2026-12-01, `f3ea65d`). UAT-6 needs a saved session first; without one, Export shows only "Unable to export attendance." (F-8). Accepted by: nobody yet.

## 5. Code review

Read: attendance service, controller, DTO, module, hours helper, migration, schema diff, page, API client, Trainee Dashboard backend change.

Sound: ownership through `trainer.user_id` on every call and again under a row lock; one transaction; stale version and unique key give 409; raw SQL is parameterised; set-based writes; Manila date cutoffs.

Problems are in the findings. Also seen: the roster is read before the transaction, so an enrollment changed during a save is not re-checked (by code, not reproduced).

Page fix: each load has a number and answers to an earlier one are dropped; the roster, hours, topics, reason and history are cleared when a load starts; after a save or delete the page loads the date selected at that moment.

## 6. Tests run (full inventory)

| Group | Result |
|---|---|
| Unit tests | 246 of 246; `attendance.service.spec.ts` 6 (percentage cap, ownership filter, stale 409, DTO limits, hours rule, controller role) |
| Break-it | 14 faults, 5 caught (stale 409, ownership, 100% cap, EXCUSED, hours cap). Missed: save without version, row lock, `ONGOING` check, past reason, hours step, missing names, roster cutoff, delete with rows, no-op write. Files restored |
| End-to-end script | 38 checks, 37 pass; the failure is F-6 |
| Gap and data script | 13 checks, 12 pass; the failure is F-9 |
| Statement counts (local) | First save 20, change 21, sheet 15, summary 12, list 10, same for 2 and 24 trainees |
| Constraints and range export | All as expected |
| Browser | 7 UAT scenarios, URL and 390 px, and checks for roles, sidebar, leave warning, missing names, withdrawn rows, history, failed save, empty states, extra day, counts, unsaved print, keyboard |
| Browser, page fix | 9 of 9: slow earlier answer, nothing old while loading, load after the wait, refused date, recovery, failed load with a draft, date change during a save, closed batch, back to the ongoing batch |
| Security | 401 and 403 matrix, foreign 404, no sensitive fields, no tokens or test password in the server log, no tracked `.env`. The diff holds one throwaway Docker password in `review-test-cases.md` |

| Where the test data lived | What was cleaned up |
|---|---|
| Local throwaway cluster, made-up people | Cluster stopped and deleted. Backend and frontend servers stopped. Ports 3967, 5967, 55467 free |
| Scripts and screenshots | Temp scratch folder, outside the repo. No test names or passwords in the repo |
| Supabase | Nothing written |

## 7. Definition of Done items

| Item | Status |
|---|---|
| Migration tested only on a throwaway database, drift checked | Done |
| Nothing written to Supabase | Confirmed |
| Reviewed and merged into `dev` | **NOT DONE** (PR #151 has no review) |
| UAT accepted by a person | DONE: project leader, 2026-12-02 (T-41, `uat.md`) |

## 8. Product owner decisions

No new product decision. The ticket owner asked on 2026-12-01 for the three fixes, the audit files on this branch, and a push. T-28 to T-33 (DECIDED) are followed by the code. T-34 to T-40 stay OPEN and are built as assumed. T-33 deferred the Class Management side of AT-34 to MP-66; that work is now in the branch, so AT-34 is PASS. The entries are in `trainer/decisions.md` on this branch.

## 9. Findings

| ID | Finding | Severity | Suggested action |
|---|---|---|---|
| F-1 | In Supabase order the new `attendance_history` table has no row level security. Not exposed through the API roles today | FIXED | FIXED: the migration enables row level security on the table |
| F-2 | `schema.prisma` has unrelated edits: `uuid-ossp` extension (new drift, needs an `extensions` schema), `withdrawal_request` comments removed, `map:` names dropped, many lines reordered | FIXED | FIXED: `dev`'s schema plus the attendance additions |
| F-3 | Unit tests are thin: break-it 5 of 14 | Medium | Add service tests for the nine missed faults |
| F-4 | `hours` is `NOT NULL` with no default. The Trainee Dashboard also reads it | Medium (release) | Check `training_session` is empty, apply the migration before the code runs |
| F-5 | Changing the date twice with a slow first response leaves the date box on the second date and the roster, counts and print sheet on the first. A failed load also keeps the old roster under the new date with Save enabled. In the tests the server refused the save. If neither date had a saved session, a draft kept after a failed load could be saved to the new date (by code) | FIXED | FIXED: see section 5 |
| F-6 | Missing days continue after a batch's end date, also for batches closed in My Classes | Low | Stop at the earlier of end date and today |
| F-7 | Extra day error reads "hours must not be less than 0.01" | Low | Say that hours must be entered |
| F-8 | A refused export shows only "Unable to export attendance." | Low | Show the server's message |
| F-9 | Summary and export list every enrollment, including `PENDING` and withdrawn trainees with no rows, as zeros | Low | Ask the product owner (section 10) |
| F-10 | Roster and summary queries load whole trainee rows; only names are returned | Low | Select name fields only |
| F-11 | An unchanged save of a past date without a reason returns 400 | Low | Check for changes first, or accept |
| F-12 | Tracking is split: decisions T-28 to T-40, README and push log updates are on `docs/mp67-final-audit` only. The Jira comment still says 49 PASS | PARTLY FIXED | Records are now on this branch. Still open: update the Jira comment |
| F-13 | The merge commit `502b13a` has an assistant co-author line | Low | Ticket owner to decide; changing a pushed commit needs a force push |
| F-14 | `exceljs` brings `uuid` 8.3.2 (moderate advisory) | Low | Accept or track |

## 10. Questions for the product owner

| Question | Options |
|---|---|
| T-34: how do LATE and EXCUSED count? | LATE full, EXCUSED 0 (built); LATE partial; EXCUSED counted |
| T-36: does the `.xlsx` layout match MCCTEST's sheets? | Accept; ask for a sample |
| T-37: which percentage does the trainee see? | Hours over program hours (built); present over sessions |
| Who appears in the summary and export? | Everyone enrolled in the batch (built); only `ENROLLED` plus trainees with rows |

## 11. Release steps still open

1. Review on PR #151.
2. ~~UAT by a person, recorded in `uat.md`.~~ Done 2026-12-02 by the project leader (T-41).
3. Apply the two migrations (`20261123_trainer_attendance`, then `20261204_attendance_history_kept`) to Supabase only with the project leader's approval, after checking `training_session` is empty, and before the new code runs there. Then check row level security and the two `attendance_history` triggers.

---

## 12. Follow-up: database block on the attendance history (T-42), 2026-12-02

The project leader decided after the UAT that the database must refuse changes to `attendance_history` (T-42). Added as migration `20261204_attendance_history_kept`. No application code changed.

**Why a new migration and its own function.** `refuse_history_change` exists only from `20261201_competency_setup`, after `20261123_trainer_attendance`. And `attendance_history.session_id` is `ON DELETE SET NULL`: deleting an empty session (AT-25) makes the database update the history rows. Reusing `refuse_history_change` for UPDATE would have broken that delete. The new function `refuse_attendance_history_change` refuses every UPDATE and DELETE, except an update that comes from the foreign key action (nested trigger) and changes nothing but `session_id` to null. TRUNCATE uses `refuse_history_change`. The file is wrapped in `BEGIN` and `COMMIT`.

How it was run: throwaway local PostgreSQL 17 cluster (port 55468), made-up rows, the backend built from the branch. Supabase was not used. The cluster was deleted afterwards.

| Check | Result |
|---|---|
| 21 migrations on an empty database | PASS. Both triggers present. Drift against `schema.prisma`: TECH-03 lines only |
| Upgrade: database before the migration, with a session, an attendance row and two history rows | PASS. Rows identical before and after (hash of every row) |
| Direct `UPDATE` (a field, and `session_id` to null by hand), `DELETE`, `TRUNCATE`, `TRUNCATE ... CASCADE` | All refused: "The table attendance_history keeps its history". Rows unchanged |
| Direct delete of an empty session | Allowed. Its history rows keep batch, date, hours, topics and reason; only `session_id` becomes null |
| Migration fails part way (TRUNCATE trigger already there) | Rolled back: the new function and the first trigger are not left behind |
| API, first save, status change, past correction with a reason | 200, history rows written (`RECORDED`, `HOURS_CHANGED`, `TOPICS_CHANGED`, `STATUS_CHANGED`, `REMARK_CHANGED`) |
| API, delete a session with rows / an empty session / again (AT-25) | 409 / 200 / 404. The `SESSION_DELETED` row and the older rows are kept, readable through the history endpoint |
| Backend `jest`, `prisma validate` | 308 of 308, 24 suites. Schema valid (no schema change) |

Not run again: the browser UAT. The block does not change any screen; the screen path it touches (delete an empty session) was checked through the API.

Known limit: a database role that can create triggers could still get round the block with a nested trigger of its own. The same is true of the other history tables.
