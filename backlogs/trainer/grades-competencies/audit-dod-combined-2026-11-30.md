# Trainer Grades and Competencies (MP-69): Definition of Done Audit

> **Split on 2026-11-30, after this audit.** MP-69 is now the competency setup (CS-1 to CS-26, `acceptance.md`) and MP-71 is the grading (GR-1 to GR-30, `trainer/grading/acceptance.md`). This report covers both and keeps the old numbers (GC-1 to GC-52, TC-01 to TC-17). Each new criterion lists the old numbers it came from.
>
> **Screens changed after this audit (2026-11-30).** The one page with Setup and Grading tabs became two sidebar pages, **Competencies** (`/trainer/competencies`) and **Grading** (`/trainer/grades`), with a new layout. No backend or database change. Checked again: frontend type check, lint and build, 29 extra checks, 4 screen state checks and the UAT run. The 83-check script passed on the new layout while it still had tabs, and was not run after the pages were separated.

| Field | Value |
|-------|-------|
| **Date** | 2026-11-30 |
| **Audited** | Branch `feature/MP-69` on `1e74d51` (`origin/dev`). **Nothing committed:** 6 changed files and 24 new files, plus an untracked `text.txt` that is not part of the work. The audit changed no source code. F-1 to F-7 were fixed afterwards and checked again (section 13) |
| **Compared with** | `origin/dev` at `1e74d51`: 0 commits behind, 1 migration added |
| **Jira status** | To Do (checked 2026-11-30, when the work started). MP Sprint 5 |
| **How it was run** | A throwaway local PostgreSQL 17, test accounts and data, the built backend and the Vite frontend. 83 API and headless Edge checks, 20 extra checks, 4 screen state checks, statement logging for the query counts, a break-it check, and a migration rehearsal on a structure copy of Supabase. Supabase was only read. Docker was not used |
| **Not audited** | The deployed site. Browsers other than Edge. Screen readers. A real touch device. Saving against Supabase. Timing on Supabase. A load test. The Trainer Dashboard (MP-65) and Trainer clearance (MP-61), which are not built. The UAT scenarios (not run) |
| **Definition of Done used** | The Jira ticket has **no Acceptance Criteria or Definition of Done section**. It points to the 52 criteria and 17 test cases in `acceptance.md`. Used those, the Sprint 5 migration safety comment, and the project's usual checks |

## Verdict

**Ready for review into `dev`. Not ready for `main`.** This verdict is after the fixes of section 13. The first audit run found 41 PASS, 11 PARTIAL and two concurrency faults.

1. **50 of 52 criteria pass, 2 are partial** (38 and 52), none is unmet.
2. **F-1 to F-7 are fixed** and checked again in the running application.
3. **F-8 to F-11 stay open** (low).
4. **Nothing is committed, reviewed or merged, and the migration is not on Supabase.**

## 1. Engineering checks

| # | Check | Result |
|---|-------|--------|
| 1 | Backend `eslint` (whole project, no fix) | PASS, 0 problems |
| 2 | Backend `tsc --noEmit` and `nest build` | PASS |
| 3 | Backend `jest` | PASS, 276 of 276 (21 suites). 72 cover the new code |
| 4 | `prisma validate` | PASS |
| 5 | Frontend `eslint .` and `tsc -b` | PASS |
| 6 | Frontend `vite build` | PASS. Main bundle 741 kB, over the 500 kB warning (existing, larger with this page) |
| 7 | `npm audit`, backend | 3 high in production dependencies, 28 in total. No `package.json` changed, so existing |
| 8 | `npm audit`, frontend | 0 in production dependencies, 9 moderate in development ones. Existing |
| 9 | New dependencies | None |
| 10 | Frontend tests | The frontend has no test script |

## 2. Migration and database

| # | Check | Result |
|---|-------|--------|
| 11 | Migrations added | PASS. Exactly 1, `20261201_grades_competencies` |
| 12 | All migrations on an empty database, in order | PASS (byte-order mark of `0_init` stripped for the test, TECH-02) |
| 13 | Compared with `schema.prisma` on a fresh database | PASS for the new objects. Only the known TECH-03 differences |
| 14 | Rehearsal on a structure copy of Supabase with `prisma migrate deploy` | PASS. It was the only pending migration. Applied, up to date, no difference from `schema.prisma` |
| 15 | Structure before and after the rehearsal | 0 columns, constraints or indexes removed or changed, 45 added |
| 16 | Row level security after the rehearsal | 45 of 45 tables on, no table grants for `anon` or `authenticated` |
| 17 | Categories | The 3 existing rows are not duplicated. A database without them gets them |
| 18 | Data that breaks the new unique keys | The migration stops on the first duplicate and, run in one transaction, leaves nothing behind. Supabase holds no competency, outcome or result, so this cannot happen there today |
| 19 | Foreign keys | New history rows block deleting an outcome that has attempts. Deleting a program cascades to its competencies and setup history (F-9) |
| 20 | Indexes | Unique keys on program and code, competency and number, enrollment and outcome, and attempt number. Setup history by program and time |
| 21 | Supabase: new objects | None present. **The migration is not applied** |
| 22 | Supabase: data | 0 competencies, 0 outcomes, 0 results, 3 categories, 7 programs, **0 ongoing batches**, 0 test accounts |
| 23 | Stored data after the tests | No current result without an attempt in the history |

## 3. Evidence from real use

None. The shared database has no competency or result, and cannot have the new data until the migration is applied.

## 4. Acceptance Criteria

| GC | Criterion (short) | Status | Evidence |
|---|---|---|---|
| 1 | Only trainers open the page | PASS | Browser: four other roles go to `/403` |
| 2 | 401 and 403 on every endpoint | PASS | 20 endpoints with no token and four roles; forged token and wrong session 401 |
| 3 | Setup only for programs taught | PASS | 404 for another program |
| 4 | Grading only own batches | PASS | 404 for another batch |
| 5 | Trainer and authors from the login | PASS | Authors sent in the body are ignored |
| 6 | No personal data | PASS | Name and system ID only |
| 7 | Input validation | PASS | API and unit tests |
| 8 | Structure by category, empty state | PASS | API and browser |
| 9 | Duplicate competency code 409 | PASS | Also two at the same moment |
| 10 | Duplicate outcome number 409 | PASS | API |
| 11 | Stale edit 409 | PASS | Two trainers of one program |
| 12 | Order kept everywhere | PASS | Matrix and Trainee Dashboard |
| 13 | No delete when there are results | PASS | Refused, also in 20 races with a save (F-1 fixed) |
| 14 | Retire hides, keeps history, reactivates | PASS | The History button shows retired attempts (F-4 fixed) |
| 15 | Impact warning and confirm | PASS | Browser |
| 16 | One history row per change, none for no change | PASS | API and unit tests |
| 17 | History timeline, no edit or delete | PASS | By convention |
| 18 | Setup change all or nothing | PASS | Forced failure saved nothing |
| 19 | Matrix of an ongoing batch | PASS | Browser |
| 20 | Result with method, date, remark | PASS | No method 400 |
| 21 | Date rules | PASS | Future and before the start 400 |
| 22 | Only ongoing batches graded, others read-only | PASS | OPEN and CLOSED by API, CANCELLED by unit test, read-only view in the browser |
| 23 | Only enrolled trainees | PASS | Withdrawn trainee keeps results, 400 on save |
| 24 | No new result on a retired outcome | PASS | 409, and no result after a retire in 20 races (F-2 fixed) |
| 25 | Bulk all or nothing | PASS | One bad row saved nothing |
| 26 | One current result, also at the same moment | PASS | 5 rounds, one result and one attempt |
| 27 | Reassess, earlier kept | PASS | API |
| 28 | Attempt numbers without gaps | PASS | 1 to 4 in order |
| 29 | Correction needs a reason | PASS | API and browser |
| 30 | No change writes nothing | PASS | API and unit test |
| 31 | Attempt history shown | PASS | API and browser dialog |
| 32 | Stale save 409 | PASS | API |
| 33 | No numeric score | PASS | Code search, input test |
| 34 | Competency Competent rule, "No outcomes set" | PASS | Result column shows it (F-3 fixed) |
| 35 | Competency result states | PASS | Result column per competency (F-3 fixed) |
| 36 | Retired ignored | PASS | Matrix, totals, Trainee Dashboard |
| 37 | Progress per trainee and batch, by category | PASS | By category for the batch and each trainee (F-3 fixed) |
| 38 | One shared function used everywhere | PARTIAL | Grading uses it. The Trainee Dashboard counts outcomes itself; MP-65 and MP-61 are not built (F-8) |
| 39 | Trainee Dashboard shows results and wording | PASS | Same endpoint shape, own results only |
| 40 | Results survive setup changes | PASS | New outcome sets In progress, nothing deleted |
| 41 | History tables append-only | PASS | No route. By convention |
| 42 | Result and history saved together | PASS | Forced failure saved nothing |
| 43 | Fixed query counts | PASS | Matrix, summary, setup view and bulk save of 5 and 30 |
| 44 | Migration clean | PASS | Section 2 |
| 45 | Program delete behaviour | PASS | Stated: cascades list and setup history when the program has no batch |
| 46 | Choices kept in the URL | PASS | The selector shows the batch from the address (F-7 fixed) |
| 47 | Empty, loading, error states | PASS | Browser, failed save keeps the typed values |
| 48 | Warn before leaving with unsaved changes | PASS | Cancel, tab close and Back warn (F-5 fixed) |
| 49 | Labels, keyboard, wide matrix, phone | PASS | Focus moves in, stays in, Escape closes, focus returns (F-6 fixed) |
| 50 | Constants in one place on each side | PASS | Code reading |
| 51 | Source note | PASS | Saved, shown, in history, length limit |
| 52 | Everything typed is kept | PARTIAL | Manual typing only. **Deleting a program removes its setup history** (F-9) |

Totals: **50 PASS, 2 PARTIAL (38, 52), 0 NOT MET**. That is 52.

### 4a. Test cases

| TC | Status | Note |
|----|--------|------|
| TC-01 to TC-04 | PASS | Access, ownership, setup, two lists |
| TC-05 | PASS | After the fix of F-4 |
| TC-06 to TC-11 | PASS | CANCELLED in TC-08 by unit test |
| TC-12 | PASS | After the fix of F-3 |
| TC-13 | PARTIAL | Trainee Dashboard only (MP-65, MP-61 not built) |
| TC-14 to TC-16 | PASS | |
| TC-17 | PASS | After the fixes of F-5 and F-6 |

Totals: 16 PASS, 1 PARTIAL (TC-13). That is 17.

### 4b. Jira description against the criteria

The Jira description agrees with the backlog on the setup, grading, shared list, wording, history and out of scope. It has no criteria of its own and points to the 52 in `acceptance.md`.

## 5. Security, integrity and performance

| # | Check | Result |
|---|-------|--------|
| 1 | Sign-in, role and ownership | PASS |
| 2 | Bad input | PASS, nothing saved |
| 3 | `.env` or secrets tracked | None |
| 4 | Tokens or password hashes in the server log | None found |
| 5 | All or nothing | PASS |
| 6 | Two saves at once | PASS (one winner) |
| 7 | Save against delete, 12 rounds | First run **FAIL** (500 on one side in 12 of 12). After the fix PASS: 20 rounds, one winner each, no 500 |
| 8 | Save against retire, 12 rounds | First run **FAIL** (9 attempts timed after the retire). After the fix PASS: 20 rounds, 0 after the retire |
| 9 | Query counts | Fixed. Local figures only |
| 10 | Values defined on both sides | Limits, methods, categories, statuses |

## 6. Browser checks (headless Edge)

Seen: other roles kept out, matrix with labels, unsaved warning on Cancel, method message, save, correction reason and attempts, bulk save, failed save keeping values, search and batch after refresh, closed batch read-only, setup add, retire and disabled delete, impact warning, tab and program after refresh, error and Retry, keyboard open of a cell, phone width on both tabs, fixed names in a wide matrix, empty states, Trainee Dashboard wording, no page errors.

## 7. Tests run (full inventory)

| Group | Count | What it checks |
|-------|-------|----------------|
| `competency-progress.spec.ts` | 9 | Result rule and progress counts |
| `trainer-grades.service.spec.ts` | 21 | Save rules and refusals, attempts, Manila date |
| `trainer-competencies.service.spec.ts` | 11 | Scope, stale edit, duplicates, delete, retire, order |
| `grades.dto.controller.spec.ts` | 31 | Input limits, role and guards, logged-in user |
| Whole backend suite | 276 of 276 | 21 suites |
| Coverage of the new code | | Progress rule 100%, grading service 90% of lines, **setup service 51%**, setup controller routes not called by a test (F-10) |
| Break-it check | 15 of 16 caught | Missed: removing the program row lock. A first run had a wrong test filter and was repeated. Source files restored |
| API and browser script | 83 of 83 | 61 API, 22 browser |
| Extra checks | 14 of 20 | The 6 failures are findings F-1/F-2 (one check), F-3 (two), F-5, F-6, F-7 |
| Screen state checks | 4 of 4 | No ongoing batch, no outcome, no trainee, closed batch |
| Migration and database | | Section 2 |
| Manual checks by the owner | None yet | UAT-MP-69-1 to 4 NOT RUN |

### Where the test data lived and what was cleaned up

| Item | State |
|------|-------|
| Database | Throwaway local database `mp69`, **kept running for the owner to look at the page**. Rehearsal databases dropped, structure copy files deleted |
| Servers | Backend and frontend still running for the same reason |
| Scripts and test passwords | In a temporary folder outside the repository |
| Shared database | Read only. 0 test accounts |
| Containers and volumes | None used |

## 8. Definition of Done items

| Item | Status |
|------|--------|
| Acceptance criteria met | PARTIAL: 50 of 52 (section 4) |
| Unit tests pass and cover the new code | PARTIAL (F-10) |
| Lint, type-check and build clean | DONE |
| Migration tested only on a throwaway database | DONE |
| Migration applied to the shared database | NOT DONE |
| Browser check | DONE in headless Edge. Owner check not done |
| Code committed, reviewed and merged | NOT DONE |
| UAT | 4 PASS in a browser run (`uat.md`). User sign-off pending |
| Backlog updated | DONE with this audit |
| Push log updated | Nothing pushed yet |
| Jira updated | NOT DONE |

## 9. Decisions that change the ticket

| ID | Decision |
|----|----------|
| D-1 | A started assessment (In progress) needs a date. The method is optional for it |
| D-2 | A correction needs a reason when Competent changes to Not Yet Competent **or** In progress |
| D-3 | The Trainee Dashboard says Competent, Not Yet Competent and In progress instead of Passed, Failed and Pending, and hides retired items |
| D-4 | Assumed answers kept: grading only while ongoing, no Admin approval, no export, one shared list per program |

D-1 and D-2 were made while building and need the product owner's agreement.

## 10. Findings

| ID | Finding | Severity | Suggested action |
|----|---------|----------|------------------|
| F-1 | A grade save and an outcome delete at the same time ended in a server error | High, **fixed** | Grading takes a shared lock on the program row |
| F-2 | A save could succeed while its outcome was being retired | Medium, **fixed** | The same lock |
| F-3 | The page left out each competency result, "No outcomes set" and competencies by category | Medium, **fixed** | Result column and totals by category |
| F-4 | The history of a retired outcome could not be reached | Medium, **fixed** | History button per trainee |
| F-5 | Browser Back discarded typed values | Medium, **fixed** | The dialog asks first |
| F-6 | Dialog focus and Escape did not work | Medium, **fixed** | Focus moves in and is kept, Escape closes, focus returns |
| F-7 | The selector showed another batch for an unlisted batch | Low, **fixed** | The batch from the address is listed |
| F-8 | The Trainee Dashboard counts Competent outcomes itself instead of using the shared function. MP-65 and MP-61 must use it | Low | Return the progress from the dashboard API |
| F-9 | Deleting a program removes its setup history | Low | Decide whether history must outlive a program. No page deletes programs |
| F-10 | The setup service is only partly covered and its routes are not tested one by one. The missing lock is now caught by tests | Low | Add tests |
| F-11 | Whether real TESDA codes fit in 10 characters is not confirmed | Low | Check real codes before applying the migration |

## 11. Questions for the product owner

1. Grading after a batch is closed: still not allowed?
2. Must an Admin approve a trainer's list?
3. Do real unit codes fit in 10 characters?
4. Is printing or exporting the grade sheet needed?
5. Must setup history survive the deletion of a program (F-9)?
6. Are D-1 and D-2 acceptable?

## 12. Release steps still open

1. ~~Fix F-1 to F-7~~ Done 2026-11-30.
2. Commit, push, open a pull request into `dev` and have it reviewed.
3. Apply `20261201_grades_competencies` to Supabase with the project leader's approval.
4. Get user sign-off on the UAT scenarios (run in a browser 2026-11-30). Supabase has no ongoing batch today, so grading needs a trainer to start one.
5. Update Jira and the push log.


## 13. Fixes and second check (2026-11-30)

| Check | Result |
|-------|--------|
| Backend tests, lint, type-check, both builds | PASS, 278 of 278 |
| API and browser script on a fresh database | 83 of 83 |
| Extra checks, including the fixes | 29 of 29 |
| Screen state checks | 4 of 4 |
| Save against delete, 20 rounds | 7 saves won, 13 deletes won, no server error |
| Save against retire, 20 rounds | 0 results after a retire |
| Break-it check, with the two lock cases | 17 of 17 caught |
| Migration | Unchanged, still not applied to Supabase |

Sections 1, 6 and 7 describe the first run. The counts above replace them where they differ.

| User acceptance scenarios | 4 of 4 PASS in a browser run with fresh test accounts, every step through the screens |

---

## Update of 2026-12-01 (after this audit)

- MP-69 and MP-71 were put on separate branches. The one migration became two: `20261201_competency_setup` (MP-69) and `20261202_grading` (MP-71).
- F-9 fixed: a program with setup history cannot be deleted. The same rule protects the attempt history of an enrollment (MP-71).
- F-11 fixed: unit codes may be up to 20 characters.
