# MP-69 Trainer Competency Setup: Definition of Done Audit

| Field | Value |
|-------|-------|
| **Date** | 2026-12-01 |
| **Audited** | Branch `feature/MP-69`, commit `bc668db`. Only untracked file: `text.txt` (not part of the work). The fixes of section 12 are commit `25916ad`. Pushed on 2026-12-01 |
| **Compared with** | `origin/dev` `2b3f217`: 2 commits behind, 4 ahead, trial merge clean. 35 files, 1 migration added |
| **How it was run** | Throwaway local PostgreSQL 17 (own cluster, port 55432), made-up accounts, the built backend, the Vite frontend, API script, headless Edge. Supabase was only read. Docker was not used |
| **Not audited** | Grading (MP-71) and the grading half of CS-12 and CS-13. A real phone, screen readers, browsers other than Edge. The deployed site, load, and timing on Supabase. A race between a delete and a grade save (nothing on this branch saves grades). Acceptance by a user |
| **Definition of Done used** | `acceptance.md`, Jira MP-69 and its migration safety comment |

---

## 1. Verdict

**Not ready to merge yet.** No criterion fails. What blocks it is the release state (updated after the fixes in section 12):

1. The title and description of PR #138 still describe the combined work.
2. The pull request has no review.
3. `20261201_competency_setup` is not applied to Supabase. Without it the new page **and the existing Trainee Dashboard** would fail.
4. No user has accepted the UAT scenarios.

The code is fit for review into `dev`. F-3 is worth fixing too. Not for `main`.

**Criteria: 24 PASS, 2 PARTIAL, 0 NOT MET (26). Test cases: 10 PASS of 10. UAT: 10 PASS of 10 (audit run).**

## 2. Engineering Checks

| Area | Result |
|------|--------|
| Backend lint, whole project, no fix | PASS, 0 problems |
| Backend `tsc --noEmit` and `nest build` | PASS |
| Backend tests | PASS, 230 of 230 in 19 suites |
| Prisma validate | PASS |
| Frontend `eslint .`, `tsc -b`, `vite build` | PASS. Bundle over 500 kB warning (735 kB) |
| `npm audit`, backend | 28 (25 moderate, 3 high: `prisma`, `@prisma/config`, `effect`). No package file changed, so not new |
| `npm audit`, frontend | 9 moderate, in lint tooling. No package file changed |

## 3. Migration and Database

One new migration: `20261201_competency_setup`.

| # | Check | Result |
|---|-------|--------|
| 1 | All 18 migrations on an empty database (`0_init` byte-order mark removed in a copy, TECH-02) | PASS |
| 2 | `migrate diff` against `schema.prisma` | Only the old drift (3 enums, 5 trainer columns, TECH-03), identical on `origin/dev`. Nothing for the new objects |
| 3 | Upgrade of a **copy of the shared structure** (read-only dump) with 20 competencies and 60 outcomes | PASS. "No difference detected". Competency, outcome and user rows unchanged. Missing categories added (1 to 3) |
| 4 | Second `migrate deploy` | Nothing pending |
| 5 | MP-71's `20261202_grading` on top of it | PASS, rows unchanged, only the old drift on the fresh database |
| 6 | Rows that break a new unique key (repeated code, repeated number) | Migration fails with a clear message, but **leaves part of its changes** (F-1) |
| 7 | Foreign keys | History to program and to user: no action. Program to competency to outcome: cascade |
| 8 | Row level security | On for every table in `public`, including the new one |
| 9 | Indexes | History indexed by program and time. No index on `trainee_outcome_status.learning_outcome_id` (F-10) |
| 10 | Shared database, read-only | PostgreSQL 17.6. 17 earlier migrations applied (one older rolled-back row), this one pending. Competency, outcome and result tables empty, 3 categories, row level security on |

## 4. Evidence From Real Use

None. The tables are empty on Supabase and the feature is not deployed.

## 5. Acceptance Criteria

| # | Status | Evidence |
|---|--------|----------|
| CS-1 | PASS | 15 endpoints: 401 with no login, 403 as admin, registrar, encoder and trainee. Browser: another role goes to /403, no login goes to /landing |
| CS-2 | PASS | 14 endpoints give 404 on another trainer's program. Cancelled-only and unknown programs 404. A closed-batch program can be set up |
| CS-3 | PASS | Sent changed_by, updated_by, is_active and program_id were ignored. The logged-in trainer was recorded |
| CS-4 | PASS | 26 bad bodies, ids and pages gave 400 and saved nothing. Limits accepted (code 20, title 200, note 200, description 500, number 999) |
| CS-5 | PASS | Empty state seen. Items under Basic, Common, Core, kept after a reload |
| CS-6 | PASS | Same code accepted in a second program. Each program shows only its own list |
| CS-7 | PASS | Added in all three categories. Repeats 409, also with spaces, with a retired competency and when sent at the same moment. A code that differs only in case is accepted (F-7) |
| CS-8 | PASS | Source note saved, returned and shown |
| CS-9 | PASS | Outcomes added. A repeated number gives 409 |
| CS-10 | PASS | Edit on old data 409, nothing changed. Two edits at once: one 200, one 409. Browser keeps the typed value. The list is not reloaded after discarding (F-4) |
| CS-11 | PASS | New order seen by both trainers and on the Trainee Dashboard. An incomplete order is 409. An order sent from an old list is accepted (F-5) |
| CS-12 | PARTIAL | With a current result: delete 409 for the outcome and its competency, button disabled. Without: deleted. A past result (attempt history) belongs to MP-71 and cannot exist on this branch |
| CS-13 | PARTIAL | Retired items leave the list totals and the Trainee Dashboard, keep results and come back. "New grading" is MP-71 and was not run |
| CS-14 | PASS | Counts "3 trainees in 2 ongoing batches" shown before adding and retiring, and it waits. No warning before grading. The result was inserted in the test database |
| CS-15 | PASS | Result rows identical after add, edit, retire, reactivate and reorder |
| CS-16 | PASS | All 12 kinds of change recorded with who, when and values. No-change saves wrote nothing |
| CS-17 | PASS | Newest first, pages of 20 cover every row once, no route changes history. Protected by the application only (F-6) |
| CS-18 | PASS | With the history insert forced to fail, all 9 kinds of change returned an error and saved nothing |
| CS-19 | PASS | Deleting a program with history is refused by the foreign key. No import, upload or AI call in the code |
| CS-20 | PASS | Fresh database and a copy of the shared structure: no difference for the new objects, existing rows unchanged |
| CS-21 | PASS | Same statement count with 1 and 150 competencies on 4 reads (6, 6, 6, 5) |
| CS-22 | PASS | Opened from its sidebar item. The program stays in the address and survives a refresh |
| CS-23 | PASS | Loading, empty and error states with Retry seen. A failed save keeps the values |
| CS-24 | PASS | Cancel, browser Back and closing the tab ask first |
| CS-25 | PASS | Keyboard only add, focus kept and returned, no sideways scroll at 390 and 320 px, every button named. Outcome buttons share names (F-8) |
| CS-26 | PASS | Limits and labels in one file on each side, matching the database. The reorder cap of 200 is written in the DTO only (F-11) |

**Totals: 24 PASS, 2 PARTIAL, 0 NOT MET = 26.**

### Test cases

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
| `trainer-competencies.service.spec.ts` | 12 | Scope, stale edit, repeats, delete, retire, order, row lock |
| `competency-setup.dto.controller.spec.ts` | 14 | Input limits, role and guards |
| Whole backend suite | 230 of 230 | 19 suites |
| Coverage of the new code | | Constants and category order 100%, input rules 97% of lines, **setup service 51%**, controller 60% of lines and no route called, **trainee dashboard service 0%** |
| Break-it check | **12 of 15 caught** | Missed: the taught-program check inside a change, the repeated-number check (the database key still refuses it), the history order. Source files restored |
| API script | 112 of 112 | Criteria and test cases, security, concurrency, forced failure, statement counts, answers and log free of hashes and tokens. A first run had 4 wrong expectations in the script (200 instead of 201) and was repeated from an empty database |
| Browser run (UAT) | 60 of 60 | See `uat.md` |
| Migration checks | 10 | Section 3 |
| Security and hygiene | | No `.env` tracked, no secret in the diff, no test accounts or passwords in the repository |
| Manual checks by the owner | Not recorded | The owner said on 2026-12-01 that they had tested the page, before the code-length and history changes |

### Where the test data lived and what was cleaned up

| Item | State |
|------|-------|
| Databases `aud_fresh`, `aud_dev`, `aud_copy`, `aud_bad`, `aud_e2e` | Dropped |
| Structure copy of the shared database | Deleted |
| Audit backend (port 3100) and frontend (port 5174) | Stopped |
| Scripts, results and screenshots | Temporary folder outside the repository |
| Local database `mp69` and its cluster | Kept running for the owner to look at the page (made-up data) |
| Shared database | Read only. 0 audit accounts, 0 audit programs, no new table |
| Containers and volumes | None used |

## 7. Definition of Done Items

| Item | Status |
|------|--------|
| Acceptance criteria met | PARTIAL: 24 of 26, 2 wait for MP-71 |
| Test cases run | DONE, 10 of 10 |
| UAT run | DONE by the audit. User sign-off NOT DONE |
| Unit tests cover the new code | PARTIAL (F-3) |
| Lint, type check and build clean | DONE |
| Migration tested only on throwaway databases | DONE |
| Migration applied to the shared database | NOT DONE (needs the project leader) |
| Code pushed, reviewed and merged | PARTIAL: pushed, not reviewed or merged |
| Backlog updated | DONE with this audit |
| Jira updated | NOT DONE (F-12) |

## 8. Product Owner Decisions

Logged in `backlogs/trainer/decisions.md`. Those that apply here: T-01, T-02, T-03, T-08, T-09, T-10, T-11, T-12. The code follows each of them as far as this ticket goes.

Changes to the ticket on 2026-12-01:
- **D-1** CS-19: history is kept, a program with setup history cannot be deleted (T-09).
- **D-2** Unit codes up to 20 characters (T-10).
- **D-3** Grading code and its migration moved to `feature/MP-71` (T-11).

## 9. Findings

| ID | Finding | Severity | Suggested action |
|----|---------|----------|------------------|
| F-1 | The migration is not all or nothing. When a unique key failed, the new history table, columns and wider code stayed | Medium | Wrap the script in `BEGIN` and `COMMIT` before it is applied anywhere. The tables are empty today |
| F-2 | The latest commit is not pushed and PR #138 shows other code | Medium | **Done** 2026-12-01: pushed. Review still open |
| F-3 | Weak unit tests: setup service half covered, no controller route called, dashboard change untested, 3 breaks missed | Medium | Add tests |
| F-4 | After a refused stale edit, discarding leaves the old list on screen, so another edit is refused again until a reload | Low | Reload the list when the dialog closes after a 409 |
| F-5 | A reorder made from an old list is accepted and replaces the other trainer's order | Low | Ask the owner (gap 1) |
| F-6 | History is append-only in the application only. Direct SQL can delete rows | Low | Ask the owner (gap 2) |
| F-7 | `BAS-1` and `bas-1` are both accepted in one program | Low | Ask the owner (gap 3) |
| F-8 | Every outcome row's buttons are named only "Edit", "Retire" and "Delete" | Low | Add the outcome number to the name |
| F-9 | With the server unreachable the message is "Failed to fetch" | Low | Show a plain message |
| F-10 | Result lookups by learning outcome have no index | Low | Add one, here or in MP-71 |
| F-11 | A reorder accepts at most 200 competencies, but adding has no limit | Low | Put the cap in the constants and apply it on add |
| F-12 | Jira and parts of `acceptance.md` are out of date: old migration name, one migration, grading tables and a cascade in the schema proposal, old CS-19 text, code length still open | Low | Update both |
| TECH-08 | Logout calls `/auth/logout` without `/api` and gets 404, so the server session stays | Medium, existing | `technical/logout-wrong-address` |
| TECH-02, TECH-03 | Byte-order mark in `0_init`, old schema drift | Existing | Already logged |

## 10. Questions for the Product Owner

1. Should a reorder from an old list be refused, like an edit? Options: refuse (409), or keep "last save wins".
2. Must the database itself block deleting history? Options: add a trigger, or keep it in the application.
3. Are codes that differ only in upper and lower case the same code? Options: refuse them, or allow.
4. The attempt history of an enrollment is now also protected from deletion (built in MP-71 under T-09). Is that intended?

## 11. Release Steps Still Open

1. Update the title and description of PR #138.
2. Review and merge PR #138 into `dev` with a merge commit.
3. With the project leader's approval, apply `20261201_competency_setup` to Supabase together with the deploy.
4. Get user sign-off in `uat.md`.
5. Update Jira MP-69.
6. Then MP-71.

---

## 12. Fixes and Re-test, 2026-12-01 (commit `25916ad`)

The sections above describe `bc668db`. These findings changed afterwards.

| Finding | Now |
|---------|-----|
| F-1 | **Fixed.** The migration runs in one transaction |
| F-5 | **No change, decided** (T-21) |
| F-6 | **Fixed** (T-22). Triggers refuse update, delete and truncate of `competency_setup_history` |
| F-7 | **Fixed** (T-23). Checked in the service and by a unique index on the lower-case code |

| Re-test | Result |
|---------|--------|
| Fresh database | All 18 migrations applied. Only the old drift. Both triggers present, row level security on every table |
| Upgrade of the `origin/dev` structure with 20 competencies and 60 outcomes | Rows unchanged. The copy of the shared structure was not taken again |
| Failure with a repeated code, a code differing in capitals, a repeated number | Nothing left behind in all three. After fixing the data, `migrate resolve --rolled-back` and `migrate deploy` succeeded |
| History protection, as the database owner | Update, delete, truncate, truncate by cascade and deleting a program are all refused |
| Backend tests | 234 of 234 (service spec now 16). Lint, type check, build and Prisma validate pass |
| Break-it check on the new code check | 3 of 3 caught |
| API script | 118 of 118 |
| UAT browser run | **Not repeated.** No screen code changed |

Limit: an owner of the database can still remove the triggers on purpose. They stop deletion by the application, by scripts and by ordinary SQL.
