# MP-69 Trainer Competency Setup: Definition of Done Audit of `staging`

| Field | Value |
|-------|-------|
| **Date** | 2026-12-01 |
| **Audited** | `staging` at `2a45c31` (merge of PR #146 from `dev`), with the review fixes and the sign-off. Code identical to `dev` `c5ab381`. First run on `129042a` the same day; this is the final run. Untracked `text.txt` is not part of the work |
| **Compared with** | `main` at the time of the audit: 19 commits behind `staging`, 1 migration (already applied to Supabase), no package file changed. Trial merge into `main` clean |
| **How it was run** | Throwaway local PostgreSQL 17, made-up accounts, the built backend, the Vite frontend, API script, headless Edge. Supabase was only read. Docker was not used |
| **Not audited** | The deployed staging and production sites (no deployment record or status check on GitHub). Saving on Supabase. Grading (MP-71) and the grading half of CS-12 and CS-13. A real phone, screen readers, other browsers. Load and timing on Supabase |
| **Definition of Done used** | `acceptance.md`, Jira MP-69 and its migration safety comment. The Jira ticket has no separate Definition of Done section |
| **Earlier audits** | `dev`: `audit-dod-dev-2026-12-01.md`. Branch: `audit-dod-branch-2026-12-01.md`. Combined with grading: `audit-dod-combined-2026-11-30.md` |

---

## 1. Verdict

**Ready to release to `main`.** No criterion fails, every check passed on `staging` at `2a45c31`, the review findings are fixed and the project leader signed off the UAT.

Accepted as they are:
1. The code review was not independent (section 12).
2. CS-12 and CS-13 stay partial until grading (MP-71).
3. The deployed site was not checked. Check it after the release.

**Criteria: 24 PASS, 2 PARTIAL, 0 NOT MET (26). Test cases: 10 PASS of 10. UAT: 10 PASS of 10 (audit run), accepted by the project leader on 2026-12-01.**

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
| 2 | `migrate diff` against the schema | Only the old drift (TECH-03), identical to `dev` before MP-69 |
| 3 | Upgrade from before MP-69 with 20 competencies and 60 outcomes | PASS, rows unchanged. A second deploy has nothing to do |
| 4 | Forced failures: repeated code, code differing in capitals, repeated number | PASS, nothing left behind. Recovery after fixing the data works. The message says only "current transaction is aborted" (F-15) |
| 5 | History protection, as the database owner | Update, delete, truncate, truncate by cascade and deleting a program are refused |
| 6 | Row level security | On for every table |
| 7 | Supabase, read-only | Migration applied 2026-12-01 02:10 UTC. Up to date, **no difference** from the schema. Both triggers enabled, lower-case index present, 3 categories, competency tables empty, no test accounts or programs |
| 8 | Releasing to `main` | Needs no database change. The migration is already on Supabase |

## 4. Evidence From Real Use

None. The competency tables on Supabase are empty.

## 5. Acceptance Criteria

Evidence as in the audit of `dev`, confirmed again on `129042a`.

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

All run again on `129042a`.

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

**10 PASS of 10. Accepted by Chelsea Colaljo (project leader), 2026-12-01.**

## 6. Tests Run (Full Inventory)

| Test | Count | What it covers |
|------|-------|----------------|
| `trainer-competencies.service.spec.ts` | 22 | Scope, stale edit, repeats and capitals, delete and its outcome history, retire and reactivate, order and its history, row lock, a result saved during a delete |
| `competency-setup.dto.controller.spec.ts` | 14 | Input limits, role and guards |
| Whole backend suite | 240 of 240 | 19 suites |
| Coverage of the new code | | Constants and category order 100%, input rules 97% of lines, **setup service 75%**, controller 60% of lines and no route called, **trainee dashboard service 0%** |
| Break-it check | **14 of 17 caught**, plus 5 of 5 for the review fixes | Missed: the taught-program check inside a change, the repeated-number check (the database key still refuses it), the history order. Source files restored |
| API script | 119 of 119 | Criteria and test cases, security, concurrency, forced failure, statement counts |
| Review fixes, API | 6 of 6 | R-3 to R-6 against a real database, R-6 with a result written at the moment of the delete. A seventh check expected a fixed order for three history rows that share one time; the rows were correct |
| Review fixes, browser | 6 of 6 | R-1, R-5, R-8 |
| Browser run (UAT) | 61 of 61 | See `uat.md` |
| Migration checks | 8 | Section 3 |
| Security and hygiene | | No `.env` tracked, no test accounts or passwords in the repository |
| Manual checks by the owner | Not recorded | |

### Where the test data lived and what was cleaned up

| Item | State |
|------|-------|
| Throwaway audit databases | Dropped |
| Audit backend (3100) and frontend (5174) | Stopped |
| Scripts, results, screenshots | Temporary folder outside the repository |
| Local databases `mp69` and `devlocal` | Kept for the owner (made-up data) |
| Shared database | Read only. 0 test accounts, 0 test programs |
| Containers and volumes | None used |

## 7. Definition of Done Items

| Item | Status |
|------|--------|
| Acceptance criteria met | PARTIAL: 24 of 26, 2 wait for MP-71 |
| Test cases run | DONE, 10 of 10 |
| UAT run | DONE. Signed off by the project leader, 2026-12-01 |
| Unit tests cover the new code | PARTIAL (F-3) |
| Lint, type check and build clean | DONE |
| Migration tested on throwaway databases | DONE |
| Migration applied to the shared database | DONE 2026-12-01, approved by the project leader |
| Code reviewed | DONE 2026-12-01, not independent (section 12) |
| Merged into `dev` and `staging` | DONE (PR #138, #142 to #146) |
| Released to `main` | Next step, cleared by this audit |
| Deployed site checked | NOT DONE |
| Backlog updated | DONE with this audit |
| Jira updated | PARTIAL: Done, ticket text still describes the old migration and CS-19 (F-12, F-17) |

## 8. Product Owner Decisions

Logged in `trainer/decisions.md`. Apply here: T-01, T-02, T-03, T-07 to T-12, T-21 to T-24. The code follows them.

## 9. Findings

| ID | Finding | Severity | Suggested action |
|----|---------|----------|------------------|
| F-13 | **Closed.** Reviewed after the merge (section 12) | Closed | None |
| F-16 | **Closed.** The UAT task MP-72 is gone from Jira; the sign-off is recorded in `uat.md` instead | Closed | None |
| F-17 | Jira MP-69 is Done before the review and the user sign-off | Low | Keep, and record the reason, or reopen |
| F-3 | Weak unit tests: setup service about half covered, no controller route called, dashboard change untested, 3 breaks missed | Medium | Add tests |
| F-4 | After a refused stale edit the old list stays until a reload | Low | Reload when the dialog closes |
| F-8 | Outcome row buttons share the names "Edit", "Retire", "Delete" | Low | Add the outcome number |
| F-9 | With the server unreachable the message is "Failed to fetch" | Low | Plain message |
| F-10 | No index for result lookups by learning outcome | Low | Add one, here or in MP-71 |
| F-11 | A reorder accepts at most 200 competencies, adding has no limit | Low | One cap for both |
| F-12 | Jira and parts of `acceptance.md` describe the old migration and CS-19 | Low | Update both |
| F-15 | A failed migration reports only "current transaction is aborted" | Low | Read the cause in the PostgreSQL log |
| TECH-08 | Logout does not reach the server | Medium, existing | Logged |

## 10. Questions for the Product Owner

1. Release to `main` without a recorded review and user sign-off? If yes, it is logged as a decision.
2. Accept CS-12 and CS-13 as partial until MP-71?

## 11. Release Steps

1. Decide question 1.
2. Open and merge `staging` → `main` with a merge commit. No migration is needed.
3. Check the deployed Competencies page and Trainee Dashboard. Do not add test data on Supabase.
4. Update the push log and Jira MP-69.

## 12. Code Review of PR #138, 2026-12-01

Requested by the project leader. Run on the merged code (same as `staging`). **Not independent:** the reviewer also wrote or changed parts of this code.

| ID | Finding | Severity | Checked | Suggested action |
|----|---------|----------|---------|------------------|
| R-1 | A `?program=` id the trainer cannot open (bookmark, batch cancelled, trainer removed) shows only an error with Retry. The program list is hidden, so the trainer cannot pick another program | Important | Confirmed in the code (`SetupTab.tsx`: `selected = programId || **Fixed** in PR #144 |
| R-2 | The case-insensitive code index exists only in the migration, not in `schema.prisma`. A later `prisma migrate dev` might drop it | Reported important | **Not confirmed.** `migrate diff` from Supabase and from throwaway databases (index and triggers present) to the schema reported no difference | Check again whenever a new migration is generated |
| R-3 | A reorder can log REORDERED for items the trainer did not move (one order number across categories, gaps after deletes) | Nit | Not run | **Fixed** in PR #144 |
| R-4 | Deleting a competency cascades to its outcomes, but only the competency gets a history row | Nit | Not run | **Fixed** in PR #144 |
| R-5 | An outcome of a retired competency can be reactivated, with no effect on progress | Nit | Not run | **Fixed** in PR #144 |
| R-6 | A result written between the results check and a delete gives a 500 instead of the 409 message | Nit | Not run. Nothing on `staging` writes results yet; matters once MP-71 is released | **Fixed** in PR #144 |
| R-7 | A program with history cannot be deleted | By decision | T-09, T-22 | None |
| R-8 | After switching program, the old history shows until the new one loads | Nit | Not run | **Fixed** in PR #144 |

## 14. Final Audit of `staging` at `2a45c31`

| Check | Result |
|-------|--------|
| Lint, type check, builds, Prisma validate | PASS, backend and frontend |
| Backend tests | 240 of 240 |
| Migrations, throwaway databases | All 18 on an empty database. Upgrade from `staging` before MP-69 (`37973ac`) with 20 competencies and 60 outcomes: rows unchanged. Three forced failures left nothing behind and recovery worked. History protection refused update, delete, truncate and deleting a program |
| Supabase, read only | Up to date, no difference from the schema, triggers enabled, no test data |
| Acceptance criteria and test cases | 24 PASS, 2 PARTIAL. 10 of 10 test cases |
| Browser | 10 of 10 UAT scenarios and 6 of 6 fix checks in headless Edge |
| Security and hygiene | No `.env` tracked, no test accounts or passwords in the code |
| Commit authorship | Commits are linked to the GitHub account `futuresfsake` |
| Test data | Throwaway databases dropped, audit servers stopped. The UAT Docker database `mp69_uat` is kept for the owner |

A first run of the upgrade and failure tests started from `staging`'s previous commit, which already had the migration. It was repeated from `37973ac`.

## 13. Fixes and Sign-off, 2026-12-01

- PR #144 (`fix/mp69`) fixed R-1, R-3, R-4, R-5, R-6 and R-8 and was merged into `dev` (`c5ab381`). No migration. Checks: 240 of 240 backend tests (6 new, 5 of 5 deliberate breaks caught), lint, type check and builds; on a throwaway database 119 of 119 API checks, the fixes through the API and in a browser, and all 10 UAT scenarios.
- UAT signed off by Chelsea Colaljo (project leader) on the same code. See `uat.md`.
- Still open: the review was not independent, CS-12 and CS-13 wait for MP-71, the fixes are not on `staging` or `main`, and the deployed site was not checked.
