# Trainer: Grading (Competent or Not Yet Competent per Learning Outcome)

| Field | Value |
|-------|-------|
| **Jira** | MP-71 |
| **Type** | Feature (Grading page, endpoints, one migration) |
| **Status** | ON `staging` (PR #154, 2026-12-02, `057541a`), not on `main`. Migration `20261202_grading` applied to Supabase 2026-12-02. Staging audit 2026-12-02: **35 PASS, 1 PARTIAL (GR-23)**, test cases 15 PASS of 15, UAT 5 of 5 (audit run). See `audit-staging.md`. Earlier: built on `feature/MP-71`; UAT accepted by Chelsea Colaljo (project leader), 2026-12-01, on `3fe8138`
| **Assignee** | Chelsea Cllj |
| **Route** | `/trainer/grades`, sidebar item **Grading** |
| **Backend** | `/api/trainer/grades` |
| **Depends on** | MP-69, the competencies and outcomes (`trainer/grades-competencies`), and Class Management (MP-66) |
| **Feeds** | Trainee Dashboard (MP-30), Trainer Dashboard (MP-65), Trainer clearance (MP-61) |
| **Migration** | `20261202_grading` (needs `20261201_competency_setup` from MP-69). Not applied to Supabase. Includes the database block on changing the attempt history (T-26). Rehearsed on a copy of the Supabase structure 2026-12-01, again after the block was added: applies cleanly (see Migration Rehearsal) |
| **Split** | Taken out of MP-69 on 2026-11-30 |

---

## User Story

**As** a trainer,
**I want** to grade each trainee of my batch as Competent or NYC (Not Yet Competent) on every learning outcome, with how they were assessed,
**so that** the system knows each trainee's progress toward the qualification, and the dashboards and clearance can use it.

## What the Trainer Can Do

1. Choose one of the trainer's batches. A **matrix**: trainees as rows, learning outcomes as columns, grouped by category and competency.
2. Each result is **Competent**, **Not Yet Competent** or not yet assessed, with the **assessment method** (written, practical or oral), the **date checked** and an optional remark.
3. **Bulk grading.** Pick one outcome and several trainees, set one result, method and date for all (for example after a group demonstration).
4. **Reassess.** A Not Yet Competent result can be graded again at any time. The new attempt is added to the history and becomes the current result.
5. **Competency result** is worked out, not typed (see Rules).
6. **Progress** per trainee and per batch: outcomes and competencies done out of the total, by category.
7. **History** of every attempt for a trainee and an outcome: who, when, method, result, remark.

The columns come from the program's list (MP-69). A new competency adds a group of columns and a new learning outcome adds a column, marked Not yet assessed, with no code change. Until MP-69 is merged, this can be built and tested with seeded dummy competencies.

## Words on screen (decided 2026-11-23)

| Database value | Shown as |
|---|---|
| `PASSED` | Competent |
| `FAILED` | NYC (Not Yet Competent). The full words show in a tooltip and in exports |
| no row, or `NOT_YET_ASSESSED` | Not yet assessed |
| `PENDING` | In progress (the assessment was started, the result is not final) |

The wording is **Competent** and **NYC**, decided by the project leader (Open Question 5). The short form NYC is used on the matrix and badges. The full words "Not Yet Competent" are used in the tooltip, the history and any text sentence.

## Rules

- **Who.** Only `TRAINER`. The trainer comes from the login, never from a query, body or path value.
- **Grading scope.** A trainer grades only trainees (enrollments) in their own batches. Another trainer's batch returns 404.
- **Batch status.** Grading needs the batch to be `ONGOING`. After `CLOSED` it is read-only (assumed, the same as attendance, Open Question 6).
- **Who is graded.** Enrollments with status `ENROLLED`. A trainee who withdrew keeps earlier results, read-only.
- **Date checked.** Not in the future (Asia/Manila) and not before the batch start date.
- **Method.** One of `WRITTEN`, `PRACTICAL`, `ORAL`. Required for a Competent or Not Yet Competent result.
- **Attempts.** Each save of a result that changes the status, the method, the date or the remark adds one history row with the next attempt number. The current row holds the latest. A save that changes nothing writes nothing.
- **Changing a Competent result** to Not Yet Competent (a correction) needs a reason of 5 to 500 characters, logged.
- **Competency result** (worked out): **Competent** when every active outcome of the competency has a current result of Competent. **Not Yet Competent** when at least one active outcome is Not Yet Competent and the rest are not all Competent. **In progress** when some have a result and none is Not Yet Competent. **Not assessed** when none has a result. Retired outcomes are ignored.
- **Qualification progress** = competencies Competent out of active competencies, by category and in total. No score, no percentage grade.
- **One shared function** works out the competency result and the progress, and is used by the Trainer Dashboard (MP-65), the Trainee Dashboard (MP-30) and the Trainer clearance (MP-61), so the numbers always agree.
- **All or nothing.** A result, its history row and any update to the current row are saved in one transaction. A bulk grading is all or nothing.
- **History.** Both history tables are append-only. The application has no update or delete for them.

## Endpoints

All `TRAINER` only (`JwtAuthGuard` and `RolesGuard`).

### Grading (`/api/trainer/grades`)

| Method and path | What |
|---|---|
| `GET /batches` | My `ONGOING` batches (and batches with results) |
| `GET /batches/:batchId/matrix` | Trainees, active outcomes grouped by category and competency, the current results, the competency results and the progress |
| `PUT /batches/:batchId/results` | Save one or many results (also the bulk case), all or nothing |
| `GET /batches/:batchId/trainees/:enrollmentId` | One trainee's results and the attempt history |
$1| `GET /batches/:batchId/export` | The grade sheet of the batch as a CSV file (GR-31 to GR-36) |

## Open Questions (TBA unless answered)

Numbers are kept from the combined ticket.

| # | Question | Answer or assumption |
|---|---|---|
| 2 | How are trainees graded? | **Answered 2026-11-23:** Competent or Not Yet Competent per learning outcome, no numbers |
| 3 | Is the assessment method recorded? | **Answered 2026-11-23:** yes, written, practical or oral, chosen per result. **Not chosen:** a rule that an outcome needs all three methods |
| 4 | What happens on Not Yet Competent? | **Answered 2026-11-23:** reassess any time, every attempt kept in a history |
| 5 | The wording on screen | **Answered 2026-11-23:** Competent and NYC (Not Yet Competent) |
| 6 | Can grades be corrected after the batch is closed? | **TBA.** Assumed: no, read-only after `CLOSED` |
| 11 | Can the grade sheet be printed or exported (as in MP-67)? | **Answered 2026-12-01 by the project leader:** yes, export as CSV (GR-31 to GR-36). Printing stays out of this ticket |
| 12 | Does the Admin or Registrar see the structure or the grades? | **Assumed:** no, not in this ticket. The trainee sees their own on the Trainee Dashboard |
| 13 | What does `PENDING` mean? | **Assumed:** the assessment was started and the result is not final. Shown as In progress |

## Scope

- **Backend:** the trainer grades module and the one shared function for the competency result and progress.
- **Frontend:** the Grading page (the grade sheet, bulk grading, the attempt history).
- **Tests:** unit tests for the grading service, DTOs, controller and the shared function.

## Out of Scope

Setting up competencies (MP-69), the Progress page (`/trainer/progress`), numeric grades, printing the grade sheet, exporting the attempt history, correcting grades after a batch is closed, certificates, and filling the MP-61 clearance checks automatically.

---

## Acceptance Criteria

Statuses are carried over from the combined audit of 2026-11-30 (`trainer/grades-competencies/audit-dod.md`, numbered GC-1 to GC-52 and TC-01 to TC-17). On 2026-12-01 the test cases were run again in a browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`), and passed. GR-TC-11 and the API-only steps (bad values, a wrong enrollment in a bulk save, another trainer's batch by its address) keep their earlier API results.

### Access and security

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| GR-1 | Only the TRAINER role opens the grading page and calls its endpoints (401 with no login, 403 for other roles) | PASS | Was GC-1, GC-2 |
| GR-2 | A trainer grades and reads only trainees of their own batches. Another trainer's batch or enrollment returns 404. Responses show name and system ID only, no personal data | PASS | Was GC-4, GC-6 |
| GR-3 | The trainer comes from the login. The assessor is never taken from the request | PASS | Was GC-5 |
| GR-4 | Input is validated: bad ids, values outside the allowed status and method lists, too long remark or reason, extra fields | PASS | Was GC-7 |

### Grade sheet

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| GR-5 | Choosing an ongoing batch shows enrolled trainees as rows and active outcomes as columns, grouped by category and competency in the setup order, with the current results | PASS | Was GC-19 |
| GR-6 | A competency or outcome added in the setup appears in the grade sheet of every ongoing batch of that program, as Not yet assessed. A competency with no outcome shows "No outcomes set". A retired one disappears from the sheet | PASS | Was GC-12, GC-34, GC-36, GC-40 |

### Grading

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| GR-7 | A result is Competent, NYC or In progress, with a date checked and an optional remark. Competent and NYC need a method | PASS | In progress has an optional method (audit D-1). Was GC-20 |
| GR-8 | The date checked is not in the future (Asia/Manila) and not before the batch start date | PASS | Was GC-21 |
| GR-9 | Only an ONGOING batch can be graded. Otherwise the sheet is read-only and a save returns 409 | PASS | Was GC-22 |
| GR-10 | Only ENROLLED trainees can be graded. A withdrawn trainee keeps earlier results, read-only | PASS | Was GC-23 |
| GR-11 | A retired outcome cannot get a new result | PASS | Also in 20 races with a retire (audit F-2). Was GC-24 |
| GR-12 | Bulk grading sets one outcome for several trainees. It saves all or none | PASS | Was GC-25 |
| GR-13 | A trainee has at most one current result per outcome, also when two saves arrive together | PASS | Was GC-26 |
| GR-14 | A save made on old data returns 409 and changes nothing | PASS | Was GC-32 |

### Attempts and history

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| GR-15 | An NYC result can be reassessed at any time. The new attempt becomes the current result | PASS | Was GC-27 |
| GR-16 | Every save that changes a result adds one history row with the attempt number, result, method, date, remark, who and when. A save that changes nothing writes nothing | PASS | Was GC-28, GC-30 |
| GR-17 | Changing a Competent result to NYC or In progress needs a reason of 5 to 500 characters | PASS | The In progress case is audit D-2. Was GC-29 |
| GR-18 | The history shows every attempt of a trainee, newest first, including attempts on retired outcomes | PASS | Was GC-31, GC-14 |
| GR-19 | The result and its history row are saved together or not at all. History cannot be edited or deleted, and an enrollment with history cannot be deleted | PASS | Was GC-42, GC-41. Since 2026-12-01 the database itself refuses UPDATE, DELETE and TRUNCATE on `outcome_assessment_history` (T-26), checked on Docker: all three refused, while saving a new result and a reassessment through the app still work (attempts 1 and 2 added) |

### Result and progress

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| GR-20 | A competency is Competent when every active outcome is Competent. It is NYC when at least one is NYC, In progress when some have a result and none is NYC, and Not yet assessed when none has a result | PASS | Was GC-34, GC-35 |
| GR-21 | Retired items are ignored. Adding an outcome sets that competency back to In progress and deletes no result | PASS | Was GC-36, GC-40 |
| GR-22 | Progress shows outcomes and competencies done out of the total, per trainee and for the batch, by category and overall | PASS | Was GC-37 |
| GR-23 | One shared function works out results and progress, used by grading, the Trainee Dashboard, the Trainer Dashboard (MP-65) and the Trainer clearance (MP-61) | PARTIAL | Grading uses it. The Trainee Dashboard counts itself. MP-65 and MP-61 are not built (audit F-8). Was GC-38 |
| GR-24 | The trainee sees their own results on the Trainee Dashboard, and nobody else's | PASS | Was GC-39 |
| GR-25 | There is no numeric score or percentage grade | PASS | Was GC-33 |

### Screen and performance

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| GR-26 | Grading is its own sidebar item. The chosen batch and the search stay in the address and survive a refresh | PASS | Was GC-46 |
| GR-27 | Loading, empty (no batch, no outcome, no trainee, no match) and error states exist. A failed save keeps the typed values | PASS | Was GC-47 |
| GR-28 | Leaving with unsaved values asks first | PASS | Was GC-48 |
| GR-29 | Results have words and icons, not colour alone. The sheet works by keyboard, scrolls inside its own area with the names fixed, and works at phone width | PASS | Was GC-49 |
| GR-30 | Loading the sheet and saving in bulk use a fixed number of database statements, whatever the class size | PASS | Was GC-43 |

---

### Export (added 2026-12-01, project leader)

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| GR-31 | An **Export CSV** button on the Grading page downloads the grade sheet of the chosen batch as a CSV file, named after the batch and the date (Asia/Manila), for example `Cookery-2026-Batch-A_grades_2026-12-01.csv` | PASS | Built 2026-12-01. Browser: the button downloaded `Cookery-2026-Batch-A_grades_2026-12-01.csv` with all 6 trainees while the search showed 1 |
| GR-32 | One row per trainee in the sheet order: system ID, name, enrollment status, then one column per active learning outcome (headed by competency code and outcome number) with its current result in full words (Competent, Not Yet Competent, In progress, Not yet assessed), one result column per competency, and competencies and outcomes done out of the total, overall and by category | PASS | API: one row per trainee, columns per active outcome and competency in sheet order, full words |
| GR-33 | The exported values match the grade sheet exactly, including the competency results and the progress, because both use the same shared function | PASS | API: competency and outcome totals equal the grade sheet for every trainee |
| GR-34 | Same access as the sheet: TRAINER only (401, 403), own batches only (404 for another trainer's batch). A closed batch can still be exported. Only name and system ID, no other personal data | PASS | API: 401 with no login, 403 for encoder, registrar, admin and trainee, 404 for another trainer, 400 for a bad id, a closed batch exports |
| GR-35 | The file opens correctly in Excel and Google Sheets: UTF-8 with a byte-order mark so names like "Ñ" show correctly, commas, quotes and line breaks in names or titles are quoted, and a value starting with `=`, `+`, `-` or `@` is made safe so it is never run as a formula | PASS | API: byte-order mark present, a name with "Ñ", a comma and quotes kept, a code starting with `=` exported as text. Unit tests for quoting and formula safety |
| GR-36 | Exporting uses a fixed number of database statements whatever the class size, writes nothing to the database, and a failed export shows an error without leaving the page | PASS | Reuses the grade sheet queries (fixed count, GR-30) and writes nothing (unit test). Browser: with the server unreachable an error shows and the page stays. Measured 2026-12-01 on a throwaway Docker database: 9 statements, all reads, for both 5 and 30 trainees |

---

## Test Cases

### GR-TC-01
- **AC:** GR-1 to GR-4
- **Steps:** Open and call as each role and with no login. Open another trainer's batch. Send bad values and an assessor field.
- **Expected:** 401, 403 and 404 as listed. 400 for bad values. The assessor is the logged-in trainer.
- **Result:** PASS. 2026-12-01, browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`). Earlier: carried over from TC-01, TC-02 of the combined audit
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, 10 of 10 checks
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 11 of 11: 401 and 403 on 6 endpoints, 404 for the second trainer, assessor from the login, 400 for bad values

### GR-TC-02
- **AC:** GR-5, GR-6
- **Steps:** Open a batch. Add a competency with no outcome, then add an outcome, then retire it.
- **Expected:** "No outcomes set", then a new column marked Not yet assessed for every trainee, then the column is gone.
- **Result:** PASS. 2026-12-01, browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`). Earlier: carried over from TC-06, TC-12 of the combined audit
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, 7 of 7 checks, through the setup endpoints
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 6 of 6 through the setup endpoints: empty competency, new column in both ongoing batches, retired column gone

### GR-TC-03
- **AC:** GR-7, GR-8
- **Steps:** Grade Competent, practical, today. Try no method, a future date, a date before the start.
- **Expected:** The first saves. The others are refused and change nothing.
- **Result:** PASS. 2026-12-01, browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`). Earlier: carried over from TC-07 of the combined audit
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, 6 of 6 checks
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 7 of 7

### GR-TC-04
- **AC:** GR-9 to GR-11
- **Steps:** Save on an open, closed and cancelled batch, for a withdrawn trainee and for a retired outcome.
- **Expected:** All refused. A closed batch is read-only.
- **Result:** PASS. 2026-12-01, browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`). Earlier: carried over from TC-08 of the combined audit
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, 5 of 5 checks
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 7 of 7. A cell of the closed batch opens read-only in the browser

### GR-TC-05
- **AC:** GR-12, GR-13
- **Steps:** Grade 10 trainees at once, then repeat with one wrong enrollment.
- **Expected:** 10 saved, then none. One current result per trainee and outcome.
- **Result:** PASS. 2026-12-01, browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`). Earlier: carried over from TC-09 of the combined audit
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, 3 of 3 checks
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 5 of 5

### GR-TC-06
- **AC:** GR-13, GR-14
- **Steps:** Save the same result from two browsers and at the same moment.
- **Expected:** The second is refused with 409. One current result.
- **Result:** PASS. 2026-12-01, browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`). Earlier: carried over from TC-14 of the combined audit
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, 3 of 3 checks, two saves sent together
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 2 of 2: stale copy 409, and 5 pairs of saves sent together each give one 200, one 409 and one row

### GR-TC-07
- **AC:** GR-15, GR-16, GR-18
- **Steps:** NYC written, NYC practical, Competent practical, then save with no change. Retire the outcome and open History.
- **Expected:** Attempts 1, 2, 3 in order. The no-change save adds nothing. History still shows them.
- **Result:** PASS. 2026-12-01, browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`). Earlier: carried over from TC-10, TC-05 of the combined audit
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, 5 of 5 checks
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 4 of 4

### GR-TC-08
- **AC:** GR-17
- **Steps:** Change Competent to NYC without a reason, then with one.
- **Expected:** Refused, then saved with the reason shown.
- **Result:** PASS. 2026-12-01, browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`). Earlier: carried over from TC-11 of the combined audit
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, 3 of 3 checks
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 4 of 4. In the browser the reason was asked and shown in History

### GR-TC-09
- **AC:** GR-20 to GR-22, GR-25
- **Steps:** Grade a 3-outcome competency step by step, then retire an outcome and add one.
- **Expected:** The result and the totals match a hand count.
- **Result:** PASS. 2026-12-01, browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`). Earlier: carried over from TC-12 of the combined audit
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, 8 of 8 checks, 30 trainees match a hand count
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 5 of 5

### GR-TC-10
- **AC:** GR-23, GR-24
- **Steps:** Compare the grade sheet with the dashboards as trainer and trainee.
- **Expected:** Same numbers. The trainee sees only their own.
- **Result:** PASS. 2026-12-01, browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`): the grade sheet and the Trainee Dashboard of UAT-S01 show the same numbers, and the trainee sees only their own. Earlier PARTIAL (TC-13 of the combined audit). Criterion GR-23 stays PARTIAL: the dashboard still counts on its own, and MP-65 and MP-61 are not built
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, 3 of 3 checks, 28 of 28 outcomes equal on the Trainee Dashboard. GR-23 stays PARTIAL
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 2 of 2 by API, and the Trainee Dashboard checked in the browser ("2 of 5 Competent", same as the sheet). GR-23 stays PARTIAL

### GR-TC-11
- **AC:** GR-19, GR-30
- **Steps:** Force the history insert to fail. Count statements for 5 and 30 trainees.
- **Expected:** Nothing saved. Same number of statements.
- **Result:** PASS, carried over from TC-15, TC-16 of the combined audit. Not a browser step: the failure is forced in a test and the statements are counted with logging. The same count was measured for the export on 2026-12-01 (GR-TC-15)
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, forced history failure saves nothing, the database refuses changes to the history, statement counts fixed (sheet 9, bulk save 20, for 5 and 30 trainees)
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 6 of 6: forced history failure saves nothing, the database refuses UPDATE, DELETE and TRUNCATE on the history. Statements fixed for 6 and 30 trainees: sheet 11, bulk save 24, each including 2 for the login check

### GR-TC-12
- **AC:** GR-26 to GR-29
- **Steps:** Open from the sidebar, refresh, leave with unsaved values, stop the server and save, use the keyboard, open on a phone.
- **Expected:** State kept, warning shown, values kept, usable by keyboard and phone.
- **Result:** PASS. 2026-12-01, browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`). Earlier: carried over from TC-17 of the combined audit
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): NOT RUN by the audit: screen only and no browser could be driven. The owner's browser run above stands (same app code at `3fe8138`)
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS in Chromium, 7 of 7: sidebar, refresh keeps batch and search, unsaved warning, network cut on save keeps the values, keyboard only, 390 px phone width, no script errors. The error text is the raw "Failed to fetch" (G-1)

---

### GR-TC-13
- **AC:** GR-31 to GR-33
- **Steps:** Grade a few outcomes in a batch (Competent, NYC, In progress), retire one outcome, then export. Open the file in Excel or Google Sheets.
- **Expected:** One row per trainee, one column per active outcome and one per competency, full words, totals equal to the sheet, no retired outcome, file named after the batch and date.
- **Result:** PASS. 2026-12-01, API and browser on a throwaway Docker database. Run again the same day as a browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`), including the retired-outcome step and opening the file in a spreadsheet
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, 5 of 5 checks, 1,500 of 1,500 cells equal to the sheet
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 5 of 5 by API and a browser download. Excel itself not opened

### GR-TC-14
- **AC:** GR-34
- **Steps:** Call the export with no login, as each other role, for another trainer's batch, and for a closed batch.
- **Expected:** 401, 403, 404, and the closed batch exports.
- **Result:** PASS. 2026-12-01, API: 401, 403 for 4 roles, 404, closed batch 200. In the browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`): Welding 2026 Batch A graded, closed and exported
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, 3 of 3 checks
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 4 of 4

### GR-TC-15
- **AC:** GR-35, GR-36
- **Steps:** Use a trainee name with "Ñ", a comma and a quote, and a competency title starting with `=`. Export a batch of 5 and of 30 trainees with statement logging on. Stop the server and export.
- **Expected:** Names shown correctly, values quoted, the `=` title shown as text and not run. Same number of statements. An error message, nothing written.
- **Result:** PASS. 2026-12-01: names, quoting, the `=` value and the stopped server all PASS. Statement count measured on a throwaway Docker database with every statement logged: 9 statements for 5 trainees and 9 for 30, all reads, nothing written. The stopped-server step was repeated in the browser run by Chelsea Colaljo (project leader) on a throwaway Docker database (`mp69_uat`)
- **Audit 2026-12-01** (`67555dc`, end-to-end script on a throwaway Docker database, `audit-dod.md`): PASS, 5 of 5 checks on the raw bytes, export 9 statements and 0 writes for 5 and 30 trainees
- **Staging audit 2026-12-02** (`057541a`, throwaway database and browser, `audit-staging.md`): PASS, 3 of 3 on the raw bytes. Export 11 statements and 0 writes for 6 and 30 trainees. With the network cut the page shows "Export failed" and downloads nothing

---

## Migration Rehearsal (2026-12-01)

Before applying `20261202_grading` to Supabase, it was checked on Supabase (read only) and tried on a copy of its structure.

**Supabase, read only** (a read-only session, SELECT only):

| Check | Result |
|---|---|
| Rows in `trainee_outcome_status` | 0. Nothing has been graded |
| Two results for the same trainee and outcome (would break the new unique index) | 0 |
| Rows with no enrollment or no outcome | 0 |
| `20261201_competency_setup` | Applied |
| `20261202_grading`, `outcome_assessment_history` | Not applied, table does not exist |

**Rehearsal on Docker** (database `mp71_rehearsal` in the `mp69_uat` container, removed afterwards):

1. A structure-only `pg_dump` of the Supabase `public` schema, with no data, plus the rows of `_prisma_migrations`, restored into an empty database. 44 tables, 19 migrations recorded, the latest MP-69's `20261201_competency_setup`. The `pg_trgm` extension was created first, because a schema dump leaves out extensions and Supabase already has it.
2. `prisma migrate status`: only `20261202_grading` pending, the same as Supabase.
3. `prisma migrate deploy`: applied with no error. Status after: up to date.
4. `prisma migrate diff` between the database and `schema.prisma`: no difference.
5. Created: the table `outcome_assessment_history` with row level security on, the unique indexes `outcome_assessment_history_attempt_key` and `trainee_outcome_status_enrollment_id_learning_outcome_id_key`, and the column `trainee_outcome_status.assessment_method`.
6. Added the same day (T-26): the triggers `outcome_assessment_history_no_change` and `outcome_assessment_history_no_truncate`, which use `refuse_history_change` from MP-69. The rehearsal was run again from a new copy of the Supabase structure: applied with no error, no difference from `schema.prisma`, both triggers present.
7. On `mp69_uat` the triggers were added to the applied migration (checksum updated, status up to date). `UPDATE`, `DELETE` and `TRUNCATE` on the history are refused with "keeps its history". Saving a new result and then a reassessment through the app returned 200 and added attempts 1 and 2.

**Result:** the migration applies cleanly to the current Supabase structure. Apply it with `prisma migrate deploy` together with the MP-71 merge, with the project leader (O-42). The duplicate check holds only while `trainee_outcome_status` is empty, so run it again if it has rows by then.

---

## Summary: 35 PASS, 1 PARTIAL (GR-23). 36 criteria. Test cases: 15 PASS of 15. UAT: 5 PASS of 5, accepted 2026-12-01

Final Definition of Done audit 2026-12-01 on `67555dc` (`audit-dod.md`): 35 PASS, 1 PARTIAL (GR-23). Test cases: 14 PASS by the audit, GR-TC-12 not run by the audit (screen only, passed in the owner's browser run). Ready to merge; wrap the migration in a transaction first (F-1)
