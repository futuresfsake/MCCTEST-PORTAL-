# Trainer Competency Setup: User Acceptance Tests

| Field | Value |
|---|---|
| **Tickets** | MP-69 |
| **Written** | 2026-11-27. Scenarios 2 to 10 added 2026-12-01 |
| **Result** | 10 PASS of 10, **accepted by Chelsea Colaljo (project leader) on 2026-12-01**, on the `dev` code with the review fixes (`c5ab381`), in a throwaway Docker database with simulation data. Audit runs on `staging`: `129042a` and the final `2a45c31`, both 10 PASS of 10 |

Run these on a test environment with test accounts. Do not create test data on the shared database. Mark each **PASS**, **FAIL** or **BLOCKED** and sign with name and date.

| UAT | As | Do this | You should see | Audit run | Notes | Accepted by and date |
|---|---|---|---|---|---|---|
| UAT-MP-69-1 | Trainer | Open Competencies from the menu. On an empty program add a Basic, Common and Core competency with two outcomes each and a source note. Reload. Switch program | Saved for that program only, still there after a reload | PASS (8 of 8 checks) | Existing scenario, steps extended | Chelsea Colaljo (project leader), 2026-12-01 |
| UAT-MP-69-2 | Trainer | Edit a competency and an outcome. Move an outcome and a competency up. Reload | Changes and order are kept | PASS (4 of 4 checks) |  | Chelsea Colaljo (project leader), 2026-12-01 |
| UAT-MP-69-3 | Trainer | With a result on an outcome, try to delete it. Retire and reactivate it. Delete a competency with no result | Delete blocked, retire keeps the result, the empty one is deleted | PASS (7 of 7 checks) |  | Chelsea Colaljo (project leader), 2026-12-01 |
| UAT-MP-69-4 | Trainer | Once grading has started, add a competency, add an outcome, retire. Cancel | A warning with the affected trainees and batches, nothing changes on cancel | PASS (5 of 5 checks) | The result was inserted in the test database, grading is MP-71 | Chelsea Colaljo (project leader), 2026-12-01 |
| UAT-MP-69-5 | Trainer | Two trainers of one program edit the same competency | Both see one list. The second save is refused and keeps the typed text | PASS (4 of 4 checks) | The list shows the other change only after a reload (F-4) | Chelsea Colaljo (project leader), 2026-12-01 |
| UAT-MP-69-6 | Trainer | Read the setup history and open the older page | Newest first with name and time, no way to change it | PASS (4 of 4 checks) |  | Chelsea Colaljo (project leader), 2026-12-01 |
| UAT-MP-69-7 | Trainer | Type a long code, save empty fields, a repeated code, the same code in other capitals and number 1000 | Code stops at 20, clear refusals, typed values kept | PASS (6 of 6 checks) |  | Chelsea Colaljo (project leader), 2026-12-01 |
| UAT-MP-69-8 | Trainer | Type, then press Cancel, the browser Back button and close the tab | Asked each time, Discard closes without saving | PASS (5 of 5 checks) |  | Chelsea Colaljo (project leader), 2026-12-01 |
| UAT-MP-69-9 | Trainer | Watch loading, block the server, retry, save while offline. Open as another role and with no login | Loading and error states, values kept, other roles refused | PASS (8 of 8 checks) | The offline message reads "Failed to fetch" (F-9) | Chelsea Colaljo (project leader), 2026-12-01 |
| UAT-MP-69-10 | Trainer | Add with the keyboard only. Open at 390 and 320 px | Usable by keyboard, no sideways scroll | PASS (9 of 9 checks) | Emulated widths. Outcome buttons share names (F-8) | Chelsea Colaljo (project leader), 2026-12-01 |

## How the Audit Run Was Done

- 2026-12-01, `staging` at `2a45c31` (final). Headless Microsoft Edge, 1366 px wide unless stated, against the built backend, the Vite frontend and a throwaway PostgreSQL 17 database with made-up accounts.
- 60 checks in the scenarios, plus 1 for script errors in the browser (none). Screenshots are kept outside the repository.
- A first pass stopped on mistakes in the test script (a selector, too few history rows, a window left in a closing state). The script was fixed and the whole run repeated from an empty database. No application code changed.

## Earlier Runs

- 2026-12-01, `staging` at `129042a`: 10 PASS of 10.
- 2026-12-01, `dev` at `6397f54`: 10 PASS of 10.
- 2026-12-01, branch commit `bc668db`: 10 PASS of 10.
- 2026-11-30: UAT-MP-69-1 passed on the Setup tab and again on the separate pages.

## User Sign-off

- 2026-12-01: Chelsea Colaljo (project leader) ran the scenarios on the `dev` code after the review fixes (PR #144, `c5ab381`), on a throwaway Docker database with simulation data (two trainers of one program, a retired unit with a result, grading started, a trainee in two programs). All 10 scenarios PASS.
