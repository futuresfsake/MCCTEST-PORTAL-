# Trainer: Competency Setup (Per-Program Competencies and Learning Outcomes)

| Field | Value |
|-------|-------|
| **Jira** | MP-69 |
| **Type** | Feature (Competencies page, endpoints, one migration) |
| **Status** | On `dev` and `staging` with the review fixes (PR #138, #143, #144, #146), cleared for `main` by the final audit of `staging` (`2a45c31`). 24 PASS, 2 PARTIAL (CS-12, CS-13). Test cases: 10 PASS of 10. UAT signed off by Chelsea Colaljo (project leader), 2026-12-01. Migration `20261201_competency_setup` applied to Supabase on 2026-12-01. Code review done, not independent |
| **Assignee** | Chelsea Cllj |
| **Route** | `/trainer/competencies`, sidebar item **Competencies** |
| **Backend** | `/api/trainer/competencies` |
| **Blocks** | MP-71, grading (`trainer/grading`) |
| **Depends on** | Class Management (MP-66) |
| **Split** | 2026-11-30: grading moved to MP-71. This folder keeps the setup. The folder name is from the combined ticket |
| **Added** | 2026-11-23 |

---

## User Story

**As** a trainer,
**I want** to set up the competencies and learning outcomes of my program, and change them as the course changes,
**so that** every program has its own list of what is assessed, and grading, the dashboards and clearance use it.

## Background

- Courses are not the same. A program is a TESDA qualification with its own units of competency, so the list of what is graded must be different for each program. That is what "dynamic" means here: nothing is fixed in the code, each program has its own list kept in the database.
- TESDA groups units of competency into **Basic** (needed in all sectors), **Common** (needed across one sector) and **Core** (specific to the qualification). The database already has these three categories. See the sources at the end.
- The interview says the Trainer grades the **written, practical and oral** parts needed for completion. The Trainer clearance (MP-61) has a check "the assessments are done" that is ticked by hand until this exists.
- No page lets anyone define competencies or grade anyone today.

## What the Database Has Today (and What Is Missing)

All four tables were checked on 2026-11-23 and are empty (the three category rows are lookup values).

| Table | Has | Missing |
|---|---|---|
| `competency_category` | `category_id`, `category_name` (BASIC, COMMON, CORE). 3 rows | Nothing needed |
| `competency` | `competency_id`, `program_id`, `category_id`, `competency_code` (varchar 10), `competency_title`, `sort_order`. Index on `program_id`. Deletes with the program | **No unique key** on (`program_id`, `competency_code`). No active flag. No update information |
| `learning_outcome` | `learning_outcome_id`, `competency_id`, `outcome_number`, `outcome_description`, `sort_order`. Index on `competency_id`. Deletes with the competency | **No unique key** on (`competency_id`, `outcome_number`). No active flag. No update information |
| `trainee_outcome_status` | `id`, `enrollment_id`, `learning_outcome_id`, `status` (PENDING, PASSED, FAILED, NOT_YET_ASSESSED, default PENDING), `date_checked`, `remarks`, `checked_by`. Index on `enrollment_id` | **No unique key** on (`enrollment_id`, `learning_outcome_id`), so one trainee can have two current results for one outcome. **No assessment method.** No attempt history |
| History | None | No record of setup changes or of attempts |

Other facts used in the design:
- `competency.program_id` is the owner, so the list belongs to the **program**, not to a batch. Every batch and every trainer of that program shares it.
- `competency_code` was 10 characters. The migration widens it to 20 (Open Question 7, answered 2026-12-01).
- The Trainee Dashboard (`users/trainee/dashboard/dashboard.service.ts`) already reads `competency`, `learning_outcome` and `trainee_outcome_status` in the order BASIC, COMMON, CORE.

## What the Trainer Can Do

1. Choose a program the trainer teaches. The structure shows by category: **Basic, Common, Core**.
2. **Add, edit, reorder and retire competencies** (code and title) inside a category.
3. **Add, edit, reorder and retire learning outcomes** of a competency (number and description).
4. A competency or outcome that already has results **cannot be deleted**. It can be **retired**: it is hidden from new grading, kept in all history, and can be reactivated. One with no results can be deleted.
5. Every change is written to the setup history.
6. Because the list belongs to the program, a **warning** shows how many trainees and batches use it before a new outcome is added or one is retired.

Each competency added here becomes a group of columns in the grade sheet (MP-71), and each learning outcome a column. Trainees are the rows.

## Rules

- **Who.** Only `TRAINER`. The trainer comes from the login, never from a query, body or path value.
- **Setup scope.** A trainer can set up a program only if they teach, or taught, a non-cancelled batch of it.
- **Who is graded.** Enrollments with status `ENROLLED`. A trainee who withdrew keeps earlier results, read-only.
- **Setup edits and stale saves.** An edit carries the `updated_at` the trainer saw. If it changed (the other trainer of the program edited), the API returns 409 and changes nothing.
- **History.** Both history tables are append-only. The application has no update or delete for them.

## Schema Proposal (one migration)

**Added 2026-12-01:** the migration runs in one transaction, one code per program ignoring capital letters, and triggers that refuse any change to the setup history.

- `competency`: add `is_active` (boolean, default true), `updated_at`, `updated_by` (FK to users, nullable). Add **unique** (`program_id`, `competency_code`).
- `learning_outcome`: add `is_active`, `updated_at`, `updated_by`. Add **unique** (`competency_id`, `outcome_number`).
- `trainee_outcome_status`: add `assessment_method` (new enum `assessment_method_enum`: `WRITTEN`, `PRACTICAL`, `ORAL`, nullable) and `updated_at`. Add **unique** (`enrollment_id`, `learning_outcome_id`). It holds the **current** result only.
- New table `outcome_assessment_history`: `id`, `enrollment_id` (FK, cascade), `learning_outcome_id` (FK), `attempt_number`, `status`, `assessment_method`, `date_checked`, `remarks`, `reason`, `assessed_by` (FK to users), `assessed_at`. Index on (`enrollment_id`, `learning_outcome_id`, `attempt_number`). Append-only.
- New enum `competency_change_enum`: `CREATED`, `EDITED`, `RETIRED`, `REACTIVATED`, `REORDERED`, `DELETED`.
- New table `competency_setup_history`: `id`, `program_id` (FK), `entity_type` (`COMPETENCY` or `OUTCOME`), `entity_id`, `change_type`, `old_values` (jsonb), `new_values` (jsonb), `changed_by` (FK to users), `changed_at`. Index on (`program_id`, `changed_at` desc). Append-only.
- Widen `competency_code` from 10 to 20 characters (Open Question 7).
- `competency`: also add an optional `source_reference` (text, for example the Training Regulations name and version or date the trainer copied from), so a later revision can be traced. Assumed, not yet confirmed.
- All tables are empty, so the migration is safe. Test it on a fresh database. Known issues: the `0_init` byte-order mark (TECH-02) and the drift (TECH-03).

## Endpoints

All `TRAINER` only (`JwtAuthGuard` and `RolesGuard`).

### Setup (`/api/trainer/competencies`)

| Method and path | What |
|---|---|
| `GET /programs` | The programs the trainer teaches, with counts of competencies and outcomes and whether grading has started |
| `GET /programs/:programId` | The structure by category, with active and retired items and the number of results on each |
| `POST /programs/:programId/competencies` | Add a competency (category, code, title) |
| `PATCH /competencies/:competencyId` | Edit code or title, with the `updated_at` the trainer saw |
| `POST /competencies/:competencyId/retire` and `/reactivate` | Retire or bring back |
| `DELETE /competencies/:competencyId` | Delete only when it and its outcomes have no results |
| `POST /competencies/:competencyId/outcomes` | Add a learning outcome |
| `PATCH /outcomes/:outcomeId`, `POST /outcomes/:outcomeId/retire`, `/reactivate`, `DELETE /outcomes/:outcomeId` | The same for outcomes |
| `PUT /programs/:programId/order` | Reorder competencies and outcomes |
| `GET /programs/:programId/impact` | How many trainees and batches use the list now (for the warning) |
| `GET /programs/:programId/history` | The setup history timeline |

## Open Questions (TBA unless answered)

Numbers are kept from the combined ticket.

| # | Question | Answer or assumption |
|---|---|---|
| 1 | Who defines the competencies and outcomes? | **Answered 2026-11-23:** the trainer. Not the Admin |
| 7 | How long may a unit code be? | **Answered 2026-12-01:** up to 20 characters, for safety |
| 8 | Two trainers teach the same program. Do they share one list? | **Answered 2026-11-23:** yes, option 1: one shared list per program with the protections (no delete after results, retire instead, the setup history, the impact warning and the stale-edit check). Not chosen: a separate list per batch, and a list locked after grading starts |
| 9 | Must the Admin approve a trainer's setup before it is used? | **Assumed:** no. **TBA** |
| 10 | Who puts the TESDA Training Regulations content into the system, and can it be imported? | **Answered 2026-11-23:** the trainer types it by hand, at their own pace. **Later ticket (not decided):** a spreadsheet import and suggestions built from what trainers typed (the setup history). **Not chosen for now:** retrieval with AI (RAG) or reading the regulation PDFs automatically. See "Later: suggestions and import" |
| 12 | Does the Admin or Registrar see the structure or the grades? | **Assumed:** no, not in this ticket. The trainee sees their own on the Trainee Dashboard |

## Later: Suggestions and Import (not in this ticket)

The trainers type the lists by hand first. The setup history (`competency_setup_history`) and the live tables keep everything that was typed, so a later ticket can use it. Ideas, in the order of least risk:

1. **Suggestions while typing.** Autocomplete for a competency title or code from what other programs already have (plain text search, the database already has `pg_trgm`).
2. **Copy from another program.** Start a new program's list from an existing one, then edit.
3. **Spreadsheet import.** A template with category, code, title and outcomes, a preview, and an all-or-nothing save. Only for a program with no results.
4. **Reading a Training Regulation PDF** to propose a list, always shown to the trainer to review before saving. Only if 1 to 3 are not enough. This is extraction, not retrieval, and it can make mistakes, so nothing is saved without a human check.

Retrieval with AI (RAG) is not a good fit for building the list itself: the list is structured data with exact codes, and a wrong or invented unit would affect real grades. It could help a **chatbot answer questions** about a regulation, which is a separate idea.

## Scope

- **Backend:** the trainer competencies module; the migration with the two history tables.
- **Frontend:** the Competencies page (the list by category, add, edit, reorder, retire, history).
- **Tests:** unit tests for the setup service, DTOs and controller.

## Out of Scope

Grading trainees (MP-71), the spreadsheet import, suggestions and PDF reading (see "Later"), an Admin or Registrar screen for competencies, certificates and printing.

---

## Acceptance Criteria

Statuses and test case results are from the audit of `staging` on 2026-12-01 (`trainer/grades-competencies/audit-dod.md`). "Was GC" numbers refer to `trainer/grades-competencies/audit-dod-combined-2026-11-30.md`.

### Access and security

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| CS-1 | Only the TRAINER role opens the page and calls the setup endpoints (401 with no login, 403 for other roles) | PASS | 15 endpoints: 401 with no login, 403 as admin, registrar, encoder and trainee. Browser: another role goes to /403, no login goes to /landing |
| CS-2 | A trainer sets up only programs they teach or taught (a batch that is not cancelled). Any other program returns 404 | PASS | 14 endpoints give 404 on another trainer's program. Cancelled-only and unknown programs 404. A closed-batch program can be set up |
| CS-3 | The trainer comes from the login. Who changed something is never taken from the request | PASS | Sent changed_by, updated_by, is_active and program_id were ignored. The logged-in trainer was recorded |
| CS-4 | Input is validated: bad ids, unknown category, empty or too long code, title, note or description, outcome number out of range, extra fields | PASS | 26 bad bodies, ids and pages gave 400 and saved nothing. Limits accepted (code 20, title 200, note 200, description 500, number 999) |

### Competencies and outcomes

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| CS-5 | The list shows by category (Basic, Common, Core) in the chosen order. A program with nothing set up shows an empty state with a way to add | PASS | Empty state seen. Items under Basic, Common, Core, kept after a reload |
| CS-6 | Every program has its own list. A new competency or outcome needs no code change. The same code may exist in two programs | PASS | Same code accepted in a second program. Each program shows only its own list |
| CS-7 | The trainer adds a competency with category, code and title. A repeated code in one program is refused (409), whatever its capital letters | PASS | Added in all three categories. Repeats give 409, also with spaces, other capitals, a retired competency and two requests at once. `_` is an ordinary character. A competency can change the capitals of its own code |
| CS-8 | A competency has an optional source note, saved and shown | PASS | Source note saved, returned and shown |
| CS-9 | The trainer adds a learning outcome with a number and description. A repeated number in one competency is refused (409) | PASS | Outcomes added. A repeated number gives 409 |
| CS-10 | The trainer edits a competency or outcome. An edit made on old data returns 409 and changes nothing | PASS | Edit on old data 409, nothing changed. Two edits at once: one 200, one 409. The browser keeps the typed value. The list is not reloaded after discarding (F-4) |
| CS-11 | The trainer reorders competencies and outcomes. The order is the same everywhere it is shown | PASS | New order seen by both trainers and on the Trainee Dashboard. An incomplete order is 409. An old list is accepted, as decided (T-21) |

### Protections on the shared list

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| CS-12 | An item with no results can be deleted. One with any result, current or past, cannot (409) | PARTIAL | With a current result: delete 409 for the outcome and its competency, button disabled. Without: deleted. A past result (attempt history) belongs to MP-71 and cannot exist on this branch |
| CS-13 | Retiring hides an item from new grading and from the totals, keeps its results and history, and can be undone | PARTIAL | Retired items leave the list totals and the Trainee Dashboard, keep results and come back. "New grading" is MP-71 and was not run |
| CS-14 | Once grading has started, adding or retiring shows how many trainees and batches are affected and asks to confirm | PASS | Counts "3 trainees in 2 ongoing batches" shown before adding and retiring, and it waits. No warning before grading. The result was inserted in the test database |
| CS-15 | Adding, editing, retiring or reordering never deletes a result | PASS | Result rows identical after add, edit, retire, reactivate and reorder |

### History and integrity

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| CS-16 | Every change writes a history row with who, when, the type and the old and new values. A save that changes nothing writes nothing | PASS | All 12 kinds of change recorded with who, when and values. No-change saves wrote nothing |
| CS-17 | The history shows newest first. Neither the application nor the database allows it to be edited, deleted or emptied | PASS | Newest first, pages of 20 cover every row once, no route changes history. The database refuses delete, update and truncate |
| CS-18 | A change and its history row are saved together or not at all | PASS | With the history insert forced to fail, all 9 kinds of change returned an error and saved nothing |
| CS-19 | The history is never purged. There is no import, file upload or AI call in this ticket. A program that has setup history cannot be deleted | PASS | Deleting a program with history is refused by the foreign key. No import, upload or AI call in the code |

### Database and performance

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| CS-20 | The migration applies on a fresh database with no difference from the schema for the new objects, and removes no existing data | PASS | Fresh database and an upgrade with rows: no difference for the new objects, rows unchanged. Supabase after applying: no difference from the schema |
| CS-21 | Loading the list uses a fixed number of database queries, whatever its size | PASS | Same statement count with 1 and 150 competencies on 4 reads (6, 6, 6, 5) |

### Screen

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| CS-22 | Competencies is its own sidebar item. The chosen program stays in the address and survives a refresh | PASS | Opened from its sidebar item. The program stays in the address and survives a refresh |
| CS-23 | Loading, empty and error states exist. A failed save keeps the typed values | PASS | Loading, empty and error states with Retry seen. A failed save keeps the values |
| CS-24 | Leaving with unsaved values asks first | PASS | Cancel, browser Back and closing the tab ask first |
| CS-25 | The page works by keyboard and at phone width, and every button has a name | PASS | Keyboard only add, focus kept and returned, no sideways scroll at 390 and 320 px, every button named. Outcome buttons share names (F-8) |
| CS-26 | Limits and labels are defined in one place on each side and match the database | PASS | Limits and labels in one file on each side, matching the database. The reorder cap of 200 is written in the DTO only (F-11) |

---

## Test Cases

### CS-TC-01
- **AC:** CS-1 to CS-3
- **Steps:** Call as each role and with no login. Open another trainer's program. Send a changed-by field.
- **Expected:** 401, 403 and 404 as listed. The logged-in trainer is recorded.
- **Result:** PASS. Run 2026-12-01 on `staging`, commit `2a45c31`. API: 401, 403, 404 and the recorded trainer

### CS-TC-02
- **AC:** CS-5 to CS-9
- **Steps:** Open an empty program. Add a Basic, Common and Core competency, each with two outcomes and one source note.
- **Expected:** Empty state first, then each item under its category, kept after a refresh.
- **Result:** PASS. Run 2026-12-01 on `staging`, commit `2a45c31`. Browser UAT-MP-69-1 and API: empty state, three categories, two outcomes each, source note, reload

### CS-TC-03
- **AC:** CS-6
- **Steps:** Use the same code in a second program.
- **Expected:** Accepted. Each program shows only its own list.
- **Result:** PASS. Run 2026-12-01 on `staging`, commit `2a45c31`. API and browser: same code in a second program, separate lists

### CS-TC-04
- **AC:** CS-4, CS-7, CS-9
- **Steps:** Send a repeated code, a repeated number, empty and too long values.
- **Expected:** 409 for repeats, 400 for bad values, nothing saved.
- **Result:** PASS. Run 2026-12-01 on `staging`, commit `2a45c31`. API: 409 for repeats, 400 for bad values, nothing saved

### CS-TC-05
- **AC:** CS-10, CS-11
- **Steps:** Two trainers of one program edit the same item. Reorder.
- **Expected:** The second edit is refused. The new order shows everywhere.
- **Result:** PASS. Run 2026-12-01 on `staging`, commit `2a45c31`. API and browser with two trainers: second edit refused, new order shown to both and on the Trainee Dashboard

### CS-TC-06
- **AC:** CS-12, CS-13, CS-15
- **Steps:** Try to delete an item with a result and one without. Retire and reactivate.
- **Expected:** Refused for the first, done for the second. Results are kept.
- **Result:** PASS. Run 2026-12-01 on `staging`, commit `2a45c31`. API and browser: delete refused with a result, done without, retire and reactivate, results unchanged

### CS-TC-07
- **AC:** CS-14
- **Steps:** Add and retire in a program that is being graded.
- **Expected:** The warning shows the right counts and waits for confirmation.
- **Result:** PASS. Run 2026-12-01 on `staging`, commit `2a45c31`. API and browser: counts shown, waits for confirmation, cancel changes nothing

### CS-TC-08
- **AC:** CS-16 to CS-19
- **Steps:** Make each kind of change and one with no change. Force the history insert to fail.
- **Expected:** One row per change, none for no change, nothing saved on failure.
- **Result:** PASS. Run 2026-12-01 on `staging`, commit `2a45c31`. API: 12 kinds of change, no row for no change, forced failure saved nothing

### CS-TC-09
- **AC:** CS-20, CS-21
- **Steps:** Apply all migrations to an empty database and compare. Count queries for a small and a large list.
- **Expected:** No difference for the new objects. Same number of queries.
- **Result:** PASS. Run 2026-12-01 on `staging`, commit `2a45c31`. All migrations on an empty database and on a copy of the shared structure. Statement log with 1 and 150 competencies

### CS-TC-10
- **AC:** CS-22 to CS-26
- **Steps:** Open from the sidebar, refresh, leave with unsaved values, stop the server and save, use the keyboard, open on a phone.
- **Expected:** State kept, warning shown, values kept, usable by keyboard and phone.
- **Result:** PASS. Run 2026-12-01 on `staging`, commit `2a45c31`. Headless Edge: sidebar, refresh, leave warnings, requests blocked during a save, keyboard, widths 390 and 320 px (no real phone)

---

## Sources

- [TESDA TVET Glossary of Terms, 4th Edition](https://www.tesda.gov.ph/uploads/File/RelatedTvetInfo/The%20TVET%20Glossary%20of%20Terms,%204th%20Edition.pdf). Defines basic competencies (needed in all sectors), common competencies (needed across one sector) and core competencies (specific to the qualification).
- [TESDA 2024 TVET Glossary](https://www.tesda.gov.ph/Uploads/File/Glossary/2024%20TVET%20Glossary.pdf).
- [TESDA Training Regulations](https://tesda.gov.ph/Download/Training_Regulations?page=10). Each qualification's regulation lists its units of competency and is the basis for the curriculum and the competency assessment.
- [Example Training Regulations (Training Methodology Level I)](https://tesda.gov.ph/Downloadables/TR%20Trainers%20Methodology%20Level%20I%20(TrainorAssessor).pdf).

Searched 2026-11-23. The search confirmed the three categories and that the Training Regulations are the basis for competency assessment. It did **not** confirm the exact "Competent / Not Yet Competent" wording or a fixed list of assessment methods. The assessment methods in this file (written, practical, oral) come from the interview with MCCTEST (see the Trainer clearance, MP-61), and the wording was decided by the project leader on 2026-11-23 (Open Question 5).

---

## Summary: 24 PASS, 2 PARTIAL (CS-12, CS-13), 0 NOT MET. 26 criteria. Test cases: 10 PASS of 10
