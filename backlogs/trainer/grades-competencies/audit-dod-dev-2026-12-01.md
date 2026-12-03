# MP-69 Trainer Competency Setup: Definition of Done Audit of `dev`

| Field | Value |
|-------|-------|
| **Date** | 2026-12-01 |
| **Audited** | `dev` at `6397f54` (merge of PR #138), after `20261201_competency_setup` was applied to Supabase. No uncommitted code. Untracked `text.txt` is not part of the work |
| **Compared with** | `dev` before the merge, `2b3f217`: 38 files, 1 migration added, no package file changed |
| **How it was run** | Throwaway local PostgreSQL 17, made-up accounts, the built backend, the Vite frontend, API script, headless Edge. Supabase was only read during this audit. Docker was not used |
| **Not audited** | Grading (MP-71) and the grading half of CS-12 and CS-13. The deployed site. Saving on Supabase. A real phone, screen readers, browsers other than Edge. Load, and timing on Supabase |
| **Definition of Done used** | `acceptance.md`, Jira MP-69 and its migration safety comment |
| **Earlier audits** | Branch: `audit-dod-branch-2026-12-01.md`. Combined with grading: `audit-dod-combined-2026-11-30.md` |

---

## 1. Verdict

**Works on `dev`. The Definition of Done is not met yet, so not ready for `staging` or `main`.** No criterion fails.

1. PR #138 was merged with **no recorded review** (F-13).
2. No user has accepted the UAT scenarios.
3. CS-12 and CS-13 stay partial until MP-71.
4. Jira is still In Progress and out of date.

**Criteria: 24 PASS, 2 PARTIAL, 0 NOT MET (26). Test cases: 10 PASS of 10. UAT: 10 PASS of 10 (audit run).**

## 2. Engineering Checks

| Area | Result |
|------|--------|
| Backend lint, whole project, no fix | PASS, 0 problems |
| Backend `tsc --noEmit`, `nest build`, Prisma validate | PASS |
| Backend tests | PASS, 234 of 234 in 19 suites |
| Frontend `eslint .`, `tsc -b`, `vite build` | PASS. Bundle over 500 kB warning (735 kB) |
| `npm audit` | Backend 28 (3 high), frontend 9 moderate. No package file changed, so not new |

## 3. Migration and Database

| # | Check | Result |
|---|-------|--------|
| 1 | All 18 migrations on an empty database | PASS |
| 2 | `migrate diff` against the schema | Only the old drift (TECH-03), identical to `dev` before the merge |
| 3 | Upgrade from before the merge with 20 competencies and 60 outcomes | PASS, rows unchanged. A second deploy has nothing to do |
| 4 | Forced failures: repeated code, code differing in capitals, repeated number | PASS, all three stop and leave nothing behind. After fixing the data the migration applied. The message no longer names the cause (F-15) |
| 5 | History protection, as the database owner | Update, delete, truncate, truncate by cascade and deleting a program are refused |
| 6 | Row level security, foreign keys | On for every table. History to program and user: no action |
| 7 | Supabase, read-only | Applied 2026-12-01 02:10 UTC. Up to date, **no difference** from the schema. Both triggers enabled, lower-case index present, 3 categories, competency, outcome, result and history tables empty |
| 8 | Before the apply (same day) | Rehearsed on a copy of the Supabase structure with no difference. A backup of the structure and affected tables was saved outside the repository |

## 4. Evidence From Real Use

None. The competency tables on Supabase are empty.

## 5. Acceptance Criteria

| # | Status | Evidence |
|---|--------|----------|
| CS-1 | PASS | 15 endpoints: 401 with no login, 403 as admin, registrar, encoder and trainee. Browser: another role goes to /403, no login goes to /landing |
| CS-2 | PASS | 14 endpoints give 404 on another trainer's program. Cancelled-only and unknown programs 404. A closed-batch program can be set up |
| CS-3 | PASS | Sent changed_by, updated_by, is_active and program_id were ignored. The logged-in trainer was recorded |
| CS-4 | PASS | 26 bad bodies, ids and pages gave 400 and saved nothing. Limits accepted (code 20, title 200, note 200, description 500, number 999) |
| CS-5 | PASS | Empty state seen. Items under Basic, Common, Core, kept after a reload |
| CS-6 | PASS | Same code accepted in a second program. Each program shows only its own list |
| CS-7 | PASS | Added in all three categories. Repeats give 409, also with spaces, other capitals, a retired competency and two requests at once. `_` is an ordinary character. A competency can change the capitals of its own code |
| CS-8 | PASS | Source note saved, returned and shown |
| CS-9 | PASS | Outcomes added. A repeated number gives 409 |
| CS-10 | PASS | Edit on old data 409, nothing changed. Two edits at once: one 200, one 409. The browser keeps the typed value. The list is not reloaded after discarding (F-4) |
| CS-11 | PASS | New order seen by both trainers and on the Trainee Dashboard. An incomplete order is 409. An old list is accepted, as decided (T-21) |
| CS-12 | PARTIAL | With a current result: delete 409 for the outcome and its competency, button disabled. Without: deleted. A past result (attempt history) belongs to MP-71 and cannot exist on this branch |
| CS-13 | PARTIAL | Retired items leave the list totals and the Trainee Dashboard, keep results and come back. "New grading" is MP-71 and was not run |
| CS-14 | PASS | Counts "3 trainees in 2 ongoing batches" shown before adding and retiring, and it waits. No warning before grading. The result was inserted in the test database |
| CS-15 | PASS | Result rows identical after add, edit, retire, reactivate and reorder |
| CS-16 | PASS | All 12 kinds of change recorded with who, when and values. No-change saves wrote nothing |
| CS-17 | PASS | Newest first, pages of 20 cover every row once, no route changes history. The database refuses delete, update and truncate |
| CS-18 | PASS | With the history insert forced to fail, all 9 kinds of change returned an error and saved nothing |
| CS-19 | PASS | Deleting a program with history is refused by the foreign key. No import, upload or AI call in the code |
| CS-20 | PASS | Fresh database and an upgrade with rows: no difference for the new objects, rows unchanged. Supabase after applying: no difference from the schema |
| CS-21 | PASS | Same statement count with 1 and 150 competencies on 4 reads (6, 6, 6, 5) |
| CS-22 | PASS | Opened from its sidebar item. The program stays in the address and survives a refresh |
| CS-23 | PASS | Loading, empty and error states with Retry seen. A failed save keeps the values |
| CS-24 | PASS | Cancel, browser Back and closing the tab ask first |
| CS-25 | PASS | Keyboard only add, focus kept and returned, no sideways scroll at 390 and 320 px, every button named. Outcome buttons share names (F-8) |
| CS-26 | PASS | Limits and labels in one file on each side, matching the database. The reorder cap of 200 is written in the DTO only (F-11) |

**Totals: 24 PASS, 2 PARTIAL, 0 NOT MET = 26.**

### Test cases

All run again on `6397f54`.

| Test case | Result | How |
|-----------|--------|-----|
| CS-TC-10 | PASS | Headless Edge: sidebar, refresh, leave warnings, requests blocked during a save, keyboard, widths 390 and 320 px (no real phone) |
| CS-TC-01 | PASS | API: 401, 403, 404 and the recorded trainer |
| CS-TC-02 | PASS | Browser UAT-MP-69-1 and API: empty state, three categories, two outcomes each, source note, reload |
| CS-TC-03 | PASS | API and browser: same code in a second program, separate lists |
| CS-TC-04 | PASS | API: 409 for repeats, 400 for bad values, nothing saved |
| CS-TC-05 | PASS | API and browser with two trainers: second edit refused, new order shown to both and on the Trainee Dashboard |
| CS-TC-06 | PASS | API and browser: delete refused with a result, done without, retire and reactivate, results unchanged |
| CS-TC-07 | PASS | API and browser: counts shown, waits for confirmation, cancel changes nothing |
| CS-TC-08 | PASS | API: 12 kinds of change, no row for no change, forced failure saved nothing |
| CS-TC-09 | PASS | All migrations on an empty database and on a copy of the shared structure. Statement log with 1 and 150 competencies |

**10 PASS of 10.**

### User acceptance tests

| Scenario | Audit run | Subject |
|----------|-----------|---------|
| UAT-MP-69-1 | PASS | Open Competencies from the menu |
| UAT-MP-69-2 | PASS | Edit a competency and an outcome |
| UAT-MP-69-3 | PASS | With a result on an outcome, try to delete it |
| UAT-MP-69-4 | PASS | Once grading has started, add a competency, add an outcome, retire |
| UAT-MP-69-5 | PASS | Two trainers of one program edit the same competency |
| UAT-MP-69-6 | PASS | Read the setup history and open the older page |
| UAT-MP-69-7 | PASS | Type a long code, save empty fields, a repeated code and number 1000 |
| UAT-MP-69-8 | PASS | Type, then press Cancel, the browser Back button and close the tab |
| UAT-MP-69-9 | PASS | Watch loading, block the server, retry, save while offline |
| UAT-MP-69-10 | PASS | Add with the keyboard only |

**10 PASS of 10. Accepted by a user: 0.**

## 6. Tests Run (Full Inventory)

| Test | Count | What it covers |
|------|-------|----------------|
| `trainer-competencies.service.spec.ts` | 16 | Scope, stale edit, repeats and capitals, delete, retire, order, row lock |
| `competency-setup.dto.controller.spec.ts` | 14 | Input limits, role and guards |
| Whole backend suite | 234 of 234 | 19 suites |
| Coverage of the new code | | Constants and category order 100%, input rules 97% of lines, **setup service 54%**, controller 60% of lines and no route called, **trainee dashboard service 0%** |
| Break-it check | **14 of 17 caught** | Missed: the taught-program check inside a change, the repeated-number check (the database key still refuses it), the history order. Source files restored |
| API script | 119 of 119 | Criteria and test cases, security, concurrency, forced failure, statement counts |
| Browser run (UAT) | 61 of 61 | See `uat.md` |
| Security and hygiene | | No `.env` tracked, no test accounts or passwords in the repository, answers and log free of hashes and tokens |
| Manual checks by the owner | Not recorded | |

### Where the test data lived and what was cleaned up

| Item | State |
|------|-------|
| Throwaway audit databases | Dropped |
| Audit backend (3100) and frontend (5174) | Stopped |
| Scripts, results, screenshots | Temporary folder outside the repository |
| Local databases `mp69` and `devlocal` | Kept for the owner to look at the app (made-up data) |
| Shared database | Read only in this audit. 0 test accounts, 0 test programs |
| Containers and volumes | None used |

## 7. Definition of Done Items

| Item | Status |
|------|--------|
| Acceptance criteria met | PARTIAL: 24 of 26, 2 wait for MP-71 |
| Test cases run | DONE, 10 of 10 |
| UAT run | DONE by the audit. User sign-off NOT DONE |
| Unit tests cover the new code | PARTIAL (F-3) |
| Lint, type check and build clean | DONE |
| Migration tested on throwaway databases | DONE |
| Migration applied to the shared database | DONE 2026-12-01, approved by the project leader |
| Code reviewed and merged | PARTIAL: merged into `dev`, no review recorded |
| Backlog updated | DONE with this audit, not committed |
| Jira updated | NOT DONE |

## 8. Product Owner Decisions

Logged in `trainer/decisions.md`. Apply here: T-01, T-02, T-03, T-07 to T-12, T-21 to T-24. The code follows them. The approval T-07 asks for was given by the project leader (chlseacllj) for this migration (T-24).

## 9. Findings

| ID | Finding | Severity | Suggested action |
|----|---------|----------|------------------|
| F-13 | PR #138 was merged with no review recorded | Medium | Have someone review the merged change |
| F-14 | **Closed.** chlseacllj confirmed on 2026-12-01 that they are the project leader, so the instruction to apply was the approval | Closed | None |
| F-3 | Weak unit tests: setup service about half covered, no controller route called, dashboard change untested, 3 breaks missed | Medium | Add tests |
| F-4 | After a refused stale edit the old list stays until a reload | Low | Reload the list when the dialog closes |
| F-8 | Outcome row buttons share the names "Edit", "Retire", "Delete" | Low | Add the outcome number |
| F-9 | With the server unreachable the message is "Failed to fetch" | Low | Plain message |
| F-10 | No index for result lookups by learning outcome | Low | Add one, here or in MP-71 |
| F-11 | A reorder accepts at most 200 competencies, adding has no limit | Low | Put the cap in the constants and apply it on add |
| F-12 | Jira and parts of `acceptance.md` are out of date | Low | Update both |
| F-15 | When the migration fails it reports only "current transaction is aborted" | Low | For any other database, read the cause in the PostgreSQL log |
| TECH-08 | Logout does not reach the server | Medium, existing | Logged |

Closed since the branch audit: F-1, F-2, F-6, F-7. No change by decision: F-5.

## 10. Questions for the Product Owner

1. Who reviews the merged change?
2. MP-71: is the attempt history of an enrollment also never to be deleted? (T-20)

## 11. Release Steps Still Open

1. Review the merged change.
2. Get user sign-off in `uat.md`.
3. Promote `dev` to `staging` and `main` (7 commits are not on `main`). The Supabase migration is already applied.
4. Check the deployed site.
5. Update Jira MP-69.
6. MP-71: merge `dev`, apply the same fixes, then its own review and migration.
