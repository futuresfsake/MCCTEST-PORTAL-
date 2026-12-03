# UAT: Trainer Attendance

| Field | Value |
|---|---|
| **Tickets** | MP-67 |
| **Written** | 2026-11-27, from the acceptance criteria and test cases |
| **Result** | 7 scenarios, **7 PASS in an audit run** (2026-12-01, `f3ea65d`). **Accepted by the project leader on 2026-12-02** (`0e0ee40`). **Staging audit run 2026-12-02 on `057541a`: 7 PASS** |

Run these on a test environment with test accounts. Do not create test data on the shared database. Mark each **PASS**, **FAIL** or **BLOCKED** and sign with name and date.

Detailed steps are in `review-test-cases.md` and `acceptance.md`.

## Audit run: 2026-12-01

| Field | Value |
|---|---|
| **Commit** | `f3ea65d` on `feature/MP-67` (earlier runs on `59cf08a` and `502b13a` gave the same results) |
| **How** | Edge, headless, driven by a script. Backend built from the branch on a throwaway local PostgreSQL 17 cluster with made-up people. Frontend dev server from the branch. Screenshots kept outside the repo |
| **Accounts** | Made-up trainer, second trainer and trainee accounts in the throwaway database only |

| UAT | As | Do this | You should see | Result | Tester and date |
|---|---|---|---|---|---|
| UAT-MP-67-1 | Trainer | Open Attendance with a normal trainer account | Your ongoing batches and roster | PASS. Own batches listed (two `ONGOING`, one `CLOSED` with sessions); the other trainer's batch not listed | Audit run, 2026-12-01 |
| UAT-MP-67-2 | Trainer | Mark all present, change exceptions and save | Saved, counts correct | PASS. "Attendance saved at …" | Audit run, 2026-12-01 |
| UAT-MP-67-3 | Trainer | Correct a past session without and then with a reason | Reason required | PASS. Without a reason: "A reason of at least 5 characters is required when saving a past session". With one: saved. On an extra day the hours must be typed first (F-7 in the latest audit) | Audit run, 2026-12-01 |
| UAT-MP-67-4 | Trainer | Save an old copy from a second tab | Told to reload, nothing overwritten | PASS. "This session changed elsewhere. Reload before saving." The first tab's value was kept | Audit run, 2026-12-01 |
| UAT-MP-67-5 | Trainer | Open today after a trainee enrolls today | The trainee is on the roster | PASS. A trainee enrolled today at 09:00 Manila is on today's roster | Audit run, 2026-12-01 |
| UAT-MP-67-6 | Trainer | Print a session and export the batch | Clean sheet and complete export | PASS. Print media shows the sheet with a signature line and no controls. The `.xlsx` has the header, hours row and one row per trainee. With no saved session the page only says "Unable to export attendance." | Audit run, 2026-12-01 |
| UAT-MP-67-7 | Trainee | Open the dashboard | Your attendance, percentage never above 100% | PASS. "4.00 of 300 program hours", 1.33% | Audit run, 2026-12-01 |

Also seen in the browser: the batch and date stay in the URL after a reload, and at 390 px the page has no sideways scroll.

## Project leader check: 2026-12-02

| Field | Value |
|---|---|
| **Commit** | `0e0ee40` on `feature/MP-67` (code as audited at `f3ea65d`; later commits change only documents) |
| **How** | The project leader used the screens in a browser. Backend and frontend run locally from the branch on a throwaway PostgreSQL 17 database with made-up accounts. Supabase was not used. The test database and servers were removed afterwards |
| **Note** | The first save was refused with "entries.N.enrollmentId must be a UUID". The cause was the hand-made test IDs, which were not valid UUIDs. The database was rebuilt with valid IDs and the save worked. Not a defect: real IDs come from `gen_random_uuid()` |

**Accepted by:** Project leader (chlseacllj), 2026-12-02. "final signoff by me its okay now" (T-41)

## Audit run on staging: 2026-12-02

| Field | Value |
|---|---|
| **Commit** | `057541a` on `staging` (PR #154), with the R-3 and R-4 fixes |
| **How** | Chromium, headless, driven by a script. `staging` backend build and frontend dev server on a throwaway local PostgreSQL 17 cluster with made-up people. Screenshots kept outside the repo, then deleted |

| UAT | Result | Tester and date |
|---|---|---|
| UAT-MP-67-1 | PASS. Own batches listed; the other trainer's batch not listed | Audit run, 2026-12-02 |
| UAT-MP-67-2 | PASS. "Attendance saved at …" | Audit run, 2026-12-02 |
| UAT-MP-67-3 | PASS. Without a reason the page asks: "This session is now in the past. Give a reason of at least 5 characters." With one: saved | Audit run, 2026-12-02 |
| UAT-MP-67-4 | PASS. "This session changed elsewhere. Reload before saving."; first tab's value kept | Audit run, 2026-12-02 |
| UAT-MP-67-5 | PASS. Trainee enrolled today 09:00 Manila on today's roster | Audit run, 2026-12-02 |
| UAT-MP-67-6 | PASS. Print sheet with signature line; Export Excel downloads the grid | Audit run, 2026-12-02 |
| UAT-MP-67-7 | PASS. "39.50 of 300 program hours", 13.17 % | Audit run, 2026-12-02 |

Not re-accepted by the project leader on this commit (question 1 in `audit-staging.md`).
