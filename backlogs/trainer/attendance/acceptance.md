# Trainer: Attendance Tracking

| Field | Value |
|-------|-------|
| **Jira** | MP-67 |
| **Type** | Feature (new Trainer page, new endpoints, two migrations: `20261123_trainer_attendance` and `20261204_attendance_history_kept` (T-42)) |
| **Status** | ON `staging` (PR #154, 2026-12-02, `057541a`), not on `main`. Staging audit 2026-12-02: **49 PASS, 1 PARTIAL (AT-27), 2 DEFERRED**, test cases 15 PASS and 2 PARTIAL, UAT 7 of 7 (audit run). See `audit-staging.md`. Earlier: on `dev` (PR #151, `4f3e93f`). Branch audit 2026-12-01 on `f3ea65d`: 49 PASS, 1 PARTIAL, 2 DEFERRED. `dev` audit 2026-12-02 with a code review: 47 PASS, 3 PARTIAL; after the R-3 and R-4 fixes the same day **49 PASS, 1 PARTIAL (AT-27), 2 DEFERRED**. UAT accepted by the project leader 2026-12-02. See `audit-dod.md` and `../audit-dev-pre-staging-mp67-mp71.md` |
| **Assignee** | Vince Jon Gonzalez (Jira default, reassign if needed) |
| **Route** | `/trainer/attendance` (implemented and route-protected) |
| **Backend** | `/api/trainer/attendance` (new) |
| **Requirement** | FUNC-006 (attendance), REQ-4.6 in the capstone paper |
| **Depends on** | Class Management (MP-66): the batch must be `ONGOING` and its start date is the first date that can be recorded |
| **Feeds** | Trainer Dashboard (MP-65: hours progress, behind pace, today's classes), Trainer clearance (MP-61: hours check), Trainee Dashboard (MP-30: attendance counts) |
| **Decided 2026-11-23** | One session per class day, hours default from the program class time and the trainer can adjust. Any date from the batch start up to today, never the future. Corrections allowed while the batch is `ONGOING`, every change logged. Status and an optional remark per trainee, no time in or out. **The attendance sheet can be printed and exported** (answered 2026-11-23) |
| **TBA (to be announced)** | Two things remain undecided: how **LATE and EXCUSED** count toward hours, and whether hours **carry over on a transfer** to another batch. Current assumptions are documented below |
| **Added** | 2026-11-23 |

---

## User Story

**As** a trainer,
**I want** to record the attendance of my trainees for each class session, with the hours of the session,
**so that** the system knows how many training hours each trainee completed, and the dashboards and the clearance check can use it.

## Background

- Attendance is kept on paper and in Excel today. `training_session` and `attendance` exist in the database, both empty, and nothing writes to them.
- The Trainee Dashboard (MP-30) already reads attendance counts. The Trainer Dashboard (MP-65) needs hours progress and "behind pace". The Trainer clearance (MP-61) needs hours completed. None of them can show real data until this ticket records attendance.
- TESDA sets training hours per qualification (nominal duration) and training is competency-based. So the system needs **hours per session**, not only present and absent counts. See the sources in `trainer/dashboard/acceptance.md`.

## What the Database Has Today (and What Is Missing)

| Table | Has | Missing |
|---|---|---|
| `training_session` | `session_id`, `batch_id`, `session_date`, `topics_covered`, `created_by`. Index on `batch_id` | **No hours.** **No unique key on (`batch_id`, `session_date`)**, so two sessions can exist for one day. No update time or editor |
| `attendance` | `id`, `session_id`, `enrollment_id`, `status` (PRESENT, ABSENT, LATE, EXCUSED), `recorded_by`, `remarks`, `created_at`. Indexes on `session_id` and `enrollment_id`. Cascade delete from session and enrollment | **No unique key on (`session_id`, `enrollment_id`)**, so one trainee can be recorded twice for one session. No update time or editor |
| History | None | No record of corrections |
| `enrollments` | `enrollment_status` (PENDING, ENROLLED, WITHDRAWN, COMPLETED, DROPPED), unique (`trainee_id`, `batch_id`) | |
| `program_schedule` | `days` (MON to SUN), `start_time`, `end_time`, per program | Used for the default hours |
| `programs` | `total_training_hours` | Used for the percentage |

Both tables are empty on the shared database (checked 2026-11-23), so adding constraints is safe. Test the migration on a fresh database. Known issues: the `0_init` byte-order mark (TECH-02) and the drift (TECH-03).

## What the Trainer Can Do

The page works on the trainer's own batches that are `ONGOING`.

1. **Pick a batch and a date.** The date defaults to today. Scheduled class days (from the program schedule) are suggested. Other days are marked **Extra day**.
2. **Take attendance.** A roster of the enrolled trainees. Each gets a status (present, absent, late, excused) and an optional remark. **Mark all present** fills everyone, then the trainer changes the exceptions. A running count shows the four totals.
3. **Set the hours** of the session. The default is the length of the class time for that weekday in the program schedule. The trainer can change it. For an extra day with no scheduled time the hours must be entered.
4. **Save.** The session and every trainee's attendance are saved in one step. Every trainee on the roster must have a status.
5. **Correct a saved session.** Open the date again and change statuses, remarks or hours. Every change is logged. A reason is required for a session dated before today.
6. **Session list.** The sessions of the batch: date, hours, the four counts, and who last changed it. Scheduled class days with no session yet are highlighted as **Missing**.
7. **Trainee summary.** Per trainee: hours completed, percentage of the program's total hours, the counts of each status.
8. **Print a session sheet.** A print layout of one session (one date): batch, program, date, hours, the roster with each status and remark, the four counts, and a line for the trainer's signature. Uses the browser print, no server file.
9. **Export the attendance grid.** An Excel file for a batch and a date range (the whole batch by default): one row per trainee, one column per session date with a letter for the status, and totals per trainee (the four counts, hours completed, percentage). This mirrors the paper and Excel sheets used today.

## Rules

- **Who.** Only `TRAINER`, only for batches where the logged-in user is the batch trainer. The trainer is never taken from a query, body or path value.
- **Which batch.** The batch must be `ONGOING` to record or correct. An `OPEN`, `CLOSED` or `CANCELLED` batch can be viewed (if it has sessions) but not changed.
- **Which date.** On or after the batch `start_date` (the real date confirmed in MP-66) and not after today in Asia/Manila. One session per batch per date.
- **Roster.** The trainees of the batch with enrollment status `ENROLLED` whose enrollment date is on or before the session date. A trainee who withdrew or dropped keeps the rows already recorded, shown read-only. Edge cases are in the Open Questions.
- **Complete roster.** Saving needs a status for every trainee on the roster. No blanks.
- **Hours.** Greater than 0 and at most 24 (also a database check). In steps of 0.25 on the screen.
- **Hours completed** (per enrollment) = the sum of the session hours where the trainee was `PRESENT`. **Assumed until MCCTEST decides (Open Question 1):** `LATE` counts in full, `EXCUSED` and `ABSENT` count 0. This rule is in **one shared function**, used by the Trainer Dashboard (MP-65), the Trainer clearance (MP-61) and the Trainee Dashboard, so the numbers always agree.
- **Corrections.** Allowed while the batch is `ONGOING`. Every change writes a history row. A reason (5 to 500 characters) is required when the session date is before today. After the batch is `CLOSED` everything is read-only.
- **Deleting.** A session with attendance rows cannot be deleted. An empty session (saved by mistake with no rows) can.
- **Stale save.** The save carries the version of the session the trainer loaded. If it changed, the API returns 409 and changes nothing. Two saves at the same moment give one winner.
- **All or nothing.** The session, the attendance rows and the history rows are saved in one transaction.
- **History.** Append-only. The application has no update or delete for it, and the database refuses UPDATE, DELETE and TRUNCATE on `attendance_history` (T-42). The only change it allows is its own: setting `session_id` to null when an empty session is deleted.
- **Print.** Done in the browser from the saved data on screen. Shows the saved session, not unsaved edits (a warning shows when there are unsaved changes).
- **Export.** Only the trainer's own batches. Allowed for `ONGOING` and `CLOSED` batches (read-only data). Built on the server from the saved data and sent as a download, not stored. The file has names and system IDs, statuses, remarks and hours, **no contact number, address or other personal data**.
- **Spreadsheet safety.** A remark or name that starts with `=`, `+`, `-` or `@` is written as plain text so it cannot run as a formula.

## Schema Proposal (one migration)

- `training_session`: add `hours` (decimal(4,2), not null, check greater than 0 and at most 24), `updated_at` (timestamptz), `updated_by` (uuid, FK to users, nullable), and a **unique** (`batch_id`, `session_date`).
- `attendance`: add `updated_at`, `updated_by` (uuid, FK to users, nullable), and a **unique** (`session_id`, `enrollment_id`).
- New enum `attendance_change_enum`: `RECORDED`, `STATUS_CHANGED`, `REMARK_CHANGED`, `HOURS_CHANGED`, `SESSION_DELETED`.
- New table `attendance_history`: `id`, `session_id` (uuid, no cascade delete so history survives an empty-session delete), `enrollment_id` (nullable, null for hours changes), `change_type`, `old_status`, `new_status`, `old_remarks`, `new_remarks`, `old_hours`, `new_hours`, `reason`, `changed_by` (FK to users), `changed_at`. Index on (`session_id`, `changed_at` desc).
- Because the tables are empty, `hours` can be added as not null with no default.
- No change to the `attendance_status_enum` (PRESENT, ABSENT, LATE, EXCUSED).

## Endpoints (all `TRAINER` only, `JwtAuthGuard` and `RolesGuard`)

| Method and path | What |
|---|---|
| `GET /api/trainer/attendance/batches` | My `ONGOING` batches (and batches with sessions) with the schedule |
| `GET /api/trainer/attendance/batches/:batchId/sheet?date=YYYY-MM-DD` | The roster for a date, the saved session if there is one (statuses, remarks, hours, version), the default hours, and whether the date is a scheduled day |
| `PUT /api/trainer/attendance/batches/:batchId/sessions/:date` | Create or update the session and all attendance rows in one call. Body: hours, topics (optional), the rows, the version, and the reason when needed |
| `DELETE /api/trainer/attendance/batches/:batchId/sessions/:date` | Delete an empty session |
| `GET /api/trainer/attendance/batches/:batchId/sessions` | The session list with counts, and the missing scheduled days |
| `GET /api/trainer/attendance/batches/:batchId/summary` | Per trainee hours completed, percentage and counts |
| `GET /api/trainer/attendance/sessions/:date/history?batchId=` | The history timeline of a session |
| `GET /api/trainer/attendance/batches/:batchId/export.xlsx?from=&to=` | The attendance grid of the batch for a date range (whole batch by default) as an Excel file |

## Open Questions (TBA unless answered)

| # | Question | Answer or assumption |
|---|---|---|
| 1 | How do **LATE** and **EXCUSED** count toward hours? Must EXCUSED hours be made up? | **TBA, MCCTEST to decide** (the same open decision as MP-65). Assumed until then: LATE counts in full, EXCUSED and ABSENT count 0. The rule is one function so it can change |
| 2 | Do hours **carry over** when a trainee is transferred to another batch? | **TBA.** A transfer makes a new enrollment, so today the new enrollment starts at zero hours. The old rows stay with the old enrollment |
| 3 | Can the attendance sheet be printed or exported? | **Answered 2026-11-23:** yes, it can be printed and exported. One saved session uses browser print; the batch grid exports as `.xlsx` with the columns in AT-48 and the header/session hours in AT-49. A separate PDF grid remains out of scope |
| 4 | One session per day or two? | **Answered 2026-11-23:** one session per class day |
| 5 | Hours: default or typed? | **Answered 2026-11-23:** default from the program class time, the trainer can adjust |
| 6 | Which dates can be recorded? | **Answered 2026-11-23:** from the batch start date up to today, never the future |
| 7 | Can the trainer correct after saving? | **Answered 2026-11-23:** yes while the batch is `ONGOING`, every change logged |
| 8 | What is recorded per trainee? | **Answered 2026-11-23:** status and an optional remark. No time in or out |
| 9 | Who is on the roster of a past date? | **Assumed:** trainees now `ENROLLED` whose enrollment date is on or before that date. Trainees who withdrew keep their earlier rows, read-only |
| 10 | Is a reason required for a correction? | **Assumed:** yes when the session date is before today. Not required for the same day |
| 11 | Does the Trainee, Registrar or Admin see attendance? | **Assumed:** the trainee sees their own through the Trainee Dashboard (MP-30). No Admin or Registrar view in this ticket |
| 12 | Can a session be deleted? | **Assumed:** only an empty one. A session with attendance can only be corrected |

## Scope

- **Backend:** a trainer attendance module (controller, service, DTOs) under `/api/trainer/attendance`; a shared hours function (hours completed, percentage) that MP-65, MP-61 and the Trainee Dashboard call; the Excel export (a spreadsheet library is a new dependency, none is installed today); one migration.
- **Frontend:** the Attendance page (batch and date picker, roster, counts, hours, save, session list with Missing days, trainee summary, history timeline, Print and Export buttons), kept in the URL.
- **Tests:** unit tests for the service (every unhappy path), the DTOs, the controller (role, guards, the logged-in user passed on) and the shared hours function.

## Out of Scope

Time in and out, notifications to trainees about absences, an Admin or Registrar attendance view, automatic warnings, a PDF of the grid (Open Question 3), the My Batches and Class Records pages, and competency results (FUNC-007).

---

## Acceptance Criteria

### Access and security

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| AT-1 | Only `TRAINER` can open `/trainer/attendance`. Other roles go to `/403` | PASS | `ProtectedRoute` with `TRAINER` role |
| AT-2 | Every endpoint needs a login (401) and the `TRAINER` role (403 for Admin, Registrar, Encoder, Trainee) | PASS | JWT and role guards |
| AT-3 | A trainer reads and changes only batches where they are the batch trainer. Another trainer's batch returns 404 on every call | PASS | Ownership resolves through `trainer.user_id`; throwaway integration verified own/foreign batches |
| AT-4 | The trainer comes from the login. No query, body or path value picks a trainer. The `recorded_by` and `updated_by` values come from the login, never from the body | PASS | Trainer ID comes from `req.user.id` |
| AT-5 | Responses have no password hash, email, contact number, address or birth date. Trainees appear by name and system ID only | PASS | Typed/select responses |
| AT-6 | Input is validated: bad ids and dates, a status outside the four values, hours out of range, a remark or reason too long, rows for enrollments not in the batch, and extra fields are rejected or dropped | PASS | DTO and route validation; focused tests and throwaway integration checks |

### Taking attendance

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| AT-7 | The page lists my `ONGOING` batches. Choosing a batch and a date shows the roster of enrolled trainees with a status control and a remark for each | PASS | Correct owner relation and throwaway integration verified |
| AT-8 | The date defaults to today. Scheduled class days are suggested and other days are marked Extra day | PASS | Defaults to Manila today; scheduled/missing dates are surfaced and selected dates are identified |
| AT-9 | **Mark all present** sets every trainee to present and the trainer can change the exceptions. A running count shows present, absent, late and excused | PASS |  |
| AT-10 | Saving needs a status for every trainee on the roster. A missing status returns 400 and the page shows which trainee | PASS | Audit 2026-12-01 `502b13a`: API and page both name the missing trainees |
| AT-11 | Saving creates the session and all attendance rows in one call, with `recorded_by` set to the trainer. A second save of the same date updates the same session and does not create another | PASS |  |
| AT-12 | The default hours are the length of the class time for that weekday in the program schedule. The trainer can change them. For an extra day with no scheduled time, hours must be entered | PASS | Fixed 2026-12-02 (R-3, PR fix/attendance-hours-and-today): the suggested hours are rounded to the 0.25 step, at least 0.25 when the class has any time. Was PARTIAL: a schedule not on a quarter hour suggests hours the save refuses (08:00 to 11:50 gives 3.83, save 400). No Supabase schedule is affected today. See `trainer/audit-dev-pre-staging-mp67-mp71.md` |
| AT-13 | Hours must be greater than 0 and at most 24, in steps of 0.25 on the screen. Anything else returns 400 | PASS | Screen step and backend 0.25 validation |
| AT-14 | A date before the batch start date, or after today (Asia/Manila), returns 400 and names the limit | PASS |  |
| AT-15 | A batch that is not `ONGOING` (`OPEN`, `CLOSED`, `CANCELLED`) cannot be recorded or changed. The API returns 409 | PASS | Writes reject non-ongoing batches with 409; closed batches remain readable |
| AT-16 | The roster has only trainees with status `ENROLLED` whose enrollment date is on or before the session date. A row for any other enrollment returns 400 | PASS | Manila end-of-day cutoff includes same-day enrollments; foreign rows rejected |
| AT-17 | A trainee who withdrew or dropped keeps the rows already recorded, shown read-only, and does not appear on new sessions | PASS |  |
| AT-18 | Optional topics covered (existing column) can be saved with the session, with a length limit | PASS | Topics input and validation are included; omitted values are preserved |

### Corrections and history

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| AT-19 | A saved session can be reopened and changed while the batch is `ONGOING`. A closed batch is read-only | PASS | Closed sessions can be viewed but not changed |
| AT-20 | Every first save writes `RECORDED` history rows. Every later change of a status, a remark or the hours writes a row with the old and new value, who and when | PASS |  |
| AT-21 | Changing a session dated before today needs a reason of 5 to 500 characters. Without it the API returns 400. The same day needs no reason | PASS | Fixed 2026-12-02 (R-4): the page reads Manila today when it is needed (every 30 seconds, on return to the tab, and on Save) and asks for the reason before sending. Was PARTIAL: the API rule works, but the page keeps "today" from when it was opened. Past midnight the reason box is hidden while the server asks for it |
| AT-22 | A save that changes nothing writes no history and no new `updated_at` | PASS |  |
| AT-23 | The history timeline of a session shows each change newest first with who, when, old and new value and the reason | PASS | History timeline is available in the page; integration verified history contents |
| AT-24 | History cannot be changed or deleted through the application. There is no update or delete route for it. The database itself refuses UPDATE, DELETE and TRUNCATE on `attendance_history`; it only sets `session_id` to null when an empty session is deleted | PASS | Changed 2026-12-02 by T-42: was "by the application only". Migration `20261204_attendance_history_kept`, checked 2026-12-02 on a throwaway database (see `audit-dod.md`, T-42 follow-up) |
| AT-25 | An empty session can be deleted and writes a `SESSION_DELETED` row. A session with attendance rows returns 409 on delete | PASS | Empty-session delete preserves batch/date in history; non-empty delete is rejected |

### Session list and summary

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| AT-26 | The session list shows date, hours, the four counts and who last changed each session | PASS | Includes last editor |
| AT-27 | Scheduled class days between the batch start date and today that have no session are shown as Missing | PARTIAL | Staging audit 2026-12-02 `057541a`: still 14 days listed after a closed batch's end date. Audit 2026-12-01 `502b13a`: correct for `ONGOING`. A closed batch keeps listing days after its end date (F-6) |
| AT-28 | The trainee summary shows, per trainee, hours completed, the percentage of the program's `total_training_hours` (never above 100), and the four counts | PASS |  |
| AT-29 | A program with no `total_training_hours` shows the hours and counts but no percentage ("Program hours not set") and no error | PASS | Summary and trainee dashboard show the explicit unset-hours state |
| AT-30 | Hours completed use the one shared function (PRESENT in full, LATE in full, EXCUSED and ABSENT 0, until decided) and nowhere else is the rule written | PASS |  |

### Integration with the other tickets

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| AT-31 | The Trainee Dashboard (MP-30) shows the counts and percentage from the new rows without a change to its endpoint. A trainee sees only their own attendance | PASS | Shared hours and percentage helpers; label now describes program-hour completion and percentage is capped |
| AT-32 | The Trainer Dashboard (MP-65) uses the shared function for hours progress, behind pace and "Attendance recorded" for today | DEFERRED | Moved to MP-65 (decided 2026-11-27) |
| AT-33 | The Trainer clearance check "hours complete" (MP-61) can read hours completed from the shared function. It stays ticked by hand until MCCTEST decides the minimum | DEFERRED | Moved to MP-61 (decided 2026-11-27) |
| AT-34 | Changing a batch start date (MP-66) to a date after a recorded session is refused. Recording a session before the batch start date is refused. The two rules agree | PASS | Audit 2026-12-01 `502b13a`: both rules refuse, MP-66 is now in the branch |

### Integrity, concurrency and performance

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| AT-35 | A stale save (the session changed since it was loaded) returns 409 and changes nothing | PASS | Throwaway integration verified stale 409 with no write |
| AT-36 | Two saves of the same batch and date at the same moment give one winner and one session. The database unique key (`batch_id`, `session_date`) holds | PASS | Row locks and unique key; concurrent throwaway integration produced one winner |
| AT-37 | The same trainee cannot get two rows for one session. The database unique key (`session_id`, `enrollment_id`) holds | PASS |  |
| AT-38 | The session, the attendance rows and the history rows are saved together or not at all. A failure in the middle leaves nothing behind | PASS | `$transaction` |
| AT-39 | The sheet, the session list and the summary run a fixed number of queries whatever the number of trainees or sessions. Saving 25 trainees runs a fixed number of statements, not one per trainee | PASS | Bulk attendance/history writes; query-count checks showed constant statement count |
| AT-40 | The migration applies on a fresh database, `prisma migrate diff` shows no drift for the new objects, and it runs on the empty shared tables | PASS | Audit 2026-12-01 `f3ea65d`: fresh and shared-database order on a throwaway database, row level security on. Not applied to Supabase |

### Print and export

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| AT-46 | Print on a session opens the browser print with a clean layout: batch, program, date, hours, the roster with status and remark, the four counts, and a trainer signature line. No menus, buttons or sidebar are printed | PASS | Emulated browser print showed the sheet, roster, counts and signature; interactive controls/sidebar were hidden |
| AT-47 | The printed sheet shows the saved session. With unsaved changes the page warns and prints the saved version | PASS | Browser check showed the warning; the saved remark printed and the draft remark did not |
| AT-48 | Export downloads an Excel file for the batch and a date range (whole batch by default). One row per trainee, one column per session date with a status letter, and totals per trainee: the four counts, hours completed and percentage | PASS | ExcelJS `.xlsx` export; throwaway integration checked workbook content and formula-safe cells |
| AT-49 | The file header shows MCCTEST, program, batch, trainer, the date range and the date generated (Asia/Manila). The hours of each session are shown above its column | PASS | Workbook header and per-session hour row implemented and verified |
| AT-50 | The export has no contact number, address, email, birth date or other personal data, only name, system ID, statuses, remarks and hours | PASS | Export includes only name, system ID, attendance statuses, remarks and totals |
| AT-51 | A name or remark starting with `=`, `+`, `-` or `@` is written as plain text and does not run as a formula | PASS | Formula-safe XLSX content verified in throwaway integration |
| AT-52 | Export works for `ONGOING` and `CLOSED` batches of the trainer. Another trainer's batch returns 404, a batch with no session returns 409, and a range with `from` after `to` returns 400. Nothing is stored on the server | PASS | Own ongoing/closed exports and foreign/empty/range cases checked against throwaway data |

### Frontend

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| AT-41 | The selected batch and date are kept in the URL and survive a refresh | PASS | Browser refresh restored the selected synthetic batch and date. This page has no tabs |
| AT-42 | Empty, loading and error states exist: no ONGOING batch, no trainees on the roster, a failed save with the typed values kept | PASS | Empty roster, loading/error states and retained form values are implemented |
| AT-43 | The page warns before leaving with unsaved changes | PASS | Browser confirmed the prompt; cancel retained the draft and accept navigated away |
| AT-44 | Status colors are not the only signal (labels or icons as well), the roster is usable by keyboard, and the page works at phone width without sideways scroll | PASS | At 375px the document had no horizontal overflow; status/remark controls were accessible and keyboard-tab reachable |
| AT-45 | Constants (status list, hours step and limit, reason length) are in one place on each side, and the status list matches the database enum | PASS | Central frontend limits/status list and backend constants; server status list comes from Prisma enum |

---

## Test Cases

### TC-01: Access
- **AC:** AT-1, AT-2, AT-4
- **Priority:** Critical
- **Steps:** Open the page as Admin, Registrar, Encoder and Trainee. Call each endpoint with those tokens and with none. Send a body with `recorded_by` of another user.
- **Expected:** Page goes to `/403`. API returns 403, and 401 with no token. The `recorded_by` in the body is ignored and the saved row has the trainer's id.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. 8 endpoints by 5 callers; page `/403` for other roles; `recorded_by` from the login
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. 40 calls, page /403 for four roles, recorded_by from the login

### TC-02: Ownership
- **AC:** AT-3, AT-5
- **Priority:** Critical
- **Precondition:** Two trainers with a batch each.
- **Steps:** As trainer A, list batches and try to read and save for B's batch.
- **Expected:** Only A's batch is listed. B's batch returns 404 for every call. No personal data fields in the responses.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. Two trainers; 404 on all foreign calls; no personal data
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. 404 on all 7 batch calls for the second trainer

### TC-03: Take attendance for today
- **AC:** AT-7 to AT-12
- **Priority:** Critical
- **Precondition:** An `ONGOING` batch with 10 enrolled trainees and a Monday to Friday 8:00 to 12:00 schedule.
- **Steps:** Open the batch on a class day. Click Mark all present, change two trainees to absent and late, add a remark. Try to save with one status cleared, then save properly.
- **Expected:** Default hours are 4. The counts show 8, 1, 1, 0. The incomplete save returns 400 and names the trainee. The full save creates one session and 10 rows with `recorded_by` set.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. Default 4 h, counts, page names missing trainees, one session. Run with 5 trainees, not 10
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. Default 4 h, counts, missing status named, one session. 6 trainees

### TC-04: Dates and batch status
- **AC:** AT-13 to AT-15
- **Priority:** High
- **Steps:** Try a future date, a date before the batch start date, hours of 0 and 25, and a date on an `OPEN`, a `CLOSED` and a `CANCELLED` batch. Then record a date three days ago.
- **Expected:** 400 for the future date, the early date and the bad hours. 409 for the three statuses. The date three days ago saves.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. Future, early, 0 and 25 h 400; `OPEN`, `CLOSED`, `CANCELLED` 409; past dates save
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. Future, early, 0, 25 and 3.3 h refused; OPEN, CLOSED, CANCELLED 409

### TC-05: Extra day
- **AC:** AT-8, AT-12
- **Priority:** Medium
- **Steps:** Pick a Sunday that is not scheduled.
- **Expected:** Marked Extra day. Hours have no default and must be entered. A save without hours returns 400.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. "Extra session day", hours 0, save refused (raw message, F-7)
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. Extra day, hours required (raw message, F-7). R-3: 08:00-11:50 suggests 3.75 and saves

### TC-06: Roster rules
- **AC:** AT-16, AT-17
- **Priority:** High
- **Precondition:** One trainee withdrew after two sessions, one trainee enrolled yesterday.
- **Steps:** Open a past date before yesterday, and today. Send a row for the withdrawn trainee on a new session, and a row for a trainee of another batch.
- **Expected:** The late enrollee is not on the old date. The withdrawn trainee's old rows show read-only and the trainee is not on new sessions. Both bad rows return 400.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. Late enrollee, withdrawn and foreign rows; old rows read-only in the browser
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. Late enrollee, withdrawn and foreign rows

### TC-07: Correction with history
- **AC:** AT-19 to AT-24
- **Priority:** Critical
- **Steps:** Change one status the same day. Change a status of a session from three days ago with no reason, then with a reason. Save with no change. Open the history. Close the batch and try to edit.
- **Expected:** The same-day change needs no reason and writes a row. The old session without a reason returns 400, with a reason it writes a row. The no-change save writes nothing. The timeline lists the rows newest first with who, when, old and new value and reason. After closing, edits return 409. No update or delete route for history exists.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. Reason rule, no-op, old and new values checked in the database, closed 409
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. Reason rule, no-op, timeline, database refuses history changes, closed read-only

### TC-08: Delete a session
- **AC:** AT-25
- **Priority:** Medium
- **Steps:** Create an empty session directly in a test database (a session with no attendance rows) and delete it through the API. Then try to delete a session that has attendance.
- **Expected:** The empty session deletes and writes `SESSION_DELETED`. The session with attendance returns 409.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. 409, 200, 404; history keeps batch and date
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. 409, 200 with SESSION_DELETED, then 404

### TC-09: Session list and Missing days
- **AC:** AT-26, AT-27
- **Priority:** Medium
- **Precondition:** A batch started 10 days ago, Monday to Friday schedule, with 6 recorded days.
- **Steps:** Open the session list.
- **Expected:** The six sessions show hours, counts and last editor. The scheduled days without a session are marked Missing. Weekend days are not.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. Counts, last editor, 40 missing weekdays. Different dates from the precondition; closed batch see F-6
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS for ONGOING. Closed batch lists 14 days after its end date (AT-27, F-6)

### TC-10: Trainee summary and the hours rule
- **AC:** AT-28 to AT-30
- **Priority:** High
- **Precondition:** A 300-hour program. A trainee with 10 sessions of 4 hours: 6 present, 2 late, 1 excused, 1 absent.
- **Steps:** Open the summary. Open a program with no total hours.
- **Expected:** Hours completed are 32 (6 present and 2 late, 4 hours each), the percentage is 10.67, and the counts are 6, 2, 1, 1. The program with no total shows the counts and "Program hours not set". The same number appears on the Trainer Dashboard and the Trainee Dashboard.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PARTIAL. 6/2/1/1 = 32 h, 10.67% in database, summary, export and Trainee Dashboard. Trainer Dashboard does not use it yet (MP-65)
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PARTIAL. 32 h, 10.67 % in summary, export and Trainee Dashboard. Trainer Dashboard is MP-65

### TC-11: Other dashboards
- **AC:** AT-31 to AT-34
- **Priority:** High
- **Steps:** After recording, open the Trainee Dashboard as a trainee, the Trainer Dashboard as the trainer, and the Trainee Information profile. Then try to move a batch start date after a recorded session (MP-66) and to record before the start date.
- **Expected:** The trainee sees only their own counts. The trainer dashboard shows hours progress and "Attendance recorded". Both date rules refuse and name the date.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PARTIAL. Trainee Dashboard and both start date rules pass. Trainer Dashboard part deferred; Trainee Information profile not opened
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PARTIAL. Trainee Dashboard and both start date rules pass. Trainer Dashboard deferred, profile not opened

### TC-12: Stale save and a double save
- **AC:** AT-35, AT-36
- **Priority:** Critical
- **Steps:** Open the same date in two browsers, save in one, then save in the other. Fire two saves for the same new date at the same moment.
- **Expected:** The second save returns 409 and changes nothing. In the race exactly one session exists and one save wins.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. Two browser tabs; 10 of 10 pairs on an existing and a new date had one winner
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. 5 of 5 races and two browser tabs

### TC-13: Database constraints and one transaction
- **AC:** AT-37, AT-38, AT-40
- **Priority:** High
- **Steps:** Insert two attendance rows for the same session and enrollment, and two sessions for the same batch and date, directly in a test database. Force the history insert to fail during a save. Apply all migrations to an empty database and run `prisma migrate diff`.
- **Expected:** Both inserts fail on the unique keys. The forced failure leaves no session and no rows. No drift for the new objects.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. Unique keys and hours check refuse; forced failure leaves nothing; fresh migrate
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. Unique keys, hours check, forced failure leaves nothing

### TC-14: Query count
- **AC:** AT-39
- **Priority:** Medium
- **Steps:** Statement logging on. Load the sheet and save for 5 trainees, then for 25. Load the session list for a batch with 10 and with 60 sessions.
- **Expected:** The same number of queries and statements in both cases. Record the timing and say it is local.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. Same statement counts for 2 and 24 trainees. Not run with 60 sessions
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. Same statements for 6 and 25 trainees (sheet 15, list 10, summary 12)

### TC-15: Print the session sheet
- **AC:** AT-46, AT-47
- **Priority:** Medium
- **Steps:** Open a saved session and print preview. Change a status without saving and print again.
- **Expected:** A clean sheet with the batch, program, date, hours, roster, counts and a signature line, and no menus or buttons. With unsaved changes a warning shows and the printed sheet has the saved values.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. Browser print media, with and without unsaved changes
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. Print media with and without unsaved changes

### TC-16: Export the attendance grid
- **AC:** AT-48 to AT-52
- **Priority:** High
- **Precondition:** A batch with 10 sessions and 12 trainees, one trainee named `=HYPERLINK("x")` and one remark `+1+1`.
- **Steps:** Export the whole batch, then a range of 3 sessions. Try another trainer's batch, a batch with no session, and `from` after `to`. Open the file in Excel.
- **Expected:** One row per trainee, one column per date with status letters, totals match the on-screen summary, the header and session hours are correct. No contact data. The formula-looking text shows as text. 404, 409 and 400 for the three refused cases. No file stored on the server.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. Header, hours, letters, totals equal the summary, formula text, range, refusals. Read with a library, not opened in Excel
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. 11 of 11, file read with ExcelJS

### TC-17: Screen behaviour
- **AC:** AT-41 to AT-44
- **Priority:** Medium
- **Steps:** Pick a batch and date, then refresh. Edit and try to leave. Stop the API and save. Open with no `ONGOING` batch. Tab through the roster. Open at 375 px wide.
- **Expected:** Batch and date survive the refresh. A warning shows before leaving with changes. The failed save keeps the typed values and shows an error. The empty states show. The roster works by keyboard, statuses show a label as well as a color, and nothing scrolls sideways.
- **Result (audit 2026-12-01, `f3ea65d`, throwaway database and browser):** PASS. Refresh, leave warning, failed save, empty states, keyboard, 390 px
- **Result (staging audit 2026-12-02, `057541a`, throwaway database and browser):** PASS. Refresh, leave warnings, failed save, empty state, keyboard, 375 px, and R-4 after midnight

---

## Audit: 2026-11-27

Full report: `audit-dod.md`. **Not ready to merge.** A real trainer cannot use the page (F-1), stale saves overwrite data, and same-day enrollees are left off the roster. Statuses above show what works once F-1 is fixed.

## Follow-up after merging `dev`: 2026-12-01

The current branch is at merge commit `175843c` with `dev` at `3c2cd84`.
Comparing the audited attendance implementation with this branch shows no
changes to the MP-67 attendance service, migration, or page that resolve the
audit blockers. The trainer relation in the merged Prisma schema still links
`batch.trainer_id` to `trainer.id`, with `trainer.user_id` linking to `users.id`.
The existing audit findings therefore still apply; this source comparison is
not a new full runtime audit.

The leader's SQL screenshot shows three attendance rows for a session dated
`2026-11-23`, all joined to the same `training_session.updated_at` value
(`2026-11-27 09:00:34.264731` Manila time). A shared version value across rows
is expected because the version belongs to the session, not each attendance
row. The later update date is allowed because the task permits recording or
correcting past dates. The screenshot alone does not prove a stale-save failure
because it contains no before/after comparison. It is consistent with the
existing F-2 defect: status/remark changes update attendance rows but do not
advance `training_session.updated_at`; the stale-save failure was independently
reproduced in the 2026-11-27 audit.

## Final audit: 2026-12-01

Full report: `audit-dod.md` (the 2026-11-27 run is in `audit-dod-2026-11-27.md`). Run on `59cf08a` against a throwaway database, with the backend and the page in a real browser.

- **Acceptance criteria: 46 PASS, 3 PARTIAL (AT-10, AT-27, AT-40), 3 DEFERRED (AT-32, AT-33, part of AT-34) = 52.** The earlier "49 PASS" counted AT-10, AT-27 and AT-40 as PASS.
- **Test cases: 12 PASS, 5 PARTIAL (TC-03, TC-04, TC-06, TC-10, TC-11) = 17.** All were run on the audited commit.
- **UAT: 7 PASS of 7**, audit run in a browser. Accepted by the project leader on 2026-12-02 (T-41).
- **Not ready to merge:** PR #151 conflicts with `dev` in `schema.prisma` (F-1), the migration would leave `attendance_history` without row level security on Supabase (F-2), and `schema.prisma` carries unrelated changes (F-3).
- **Migration:** not applied to Supabase. Nothing was written there.

## Audit: 2026-12-01 on `502b13a`

Full report: `audit-dod.md`. **48 PASS, 2 PARTIAL (AT-27, AT-40), 2 DEFERRED (AT-32, AT-33).** Test cases 15 PASS, 2 PARTIAL (TC-10, TC-11). UAT 7 PASS, audit run. Finding numbers in the results above are from this report.

## Audit: 2026-12-01 on `f3ea65d`, after the fixes

Full report: `audit-dod.md`. **49 PASS, 1 PARTIAL (AT-27), 2 DEFERRED (AT-32, AT-33).** Test cases 15 PASS, 2 PARTIAL (TC-10, TC-11). UAT 7 PASS, audit run. Finding numbers in the results above are from this report.
