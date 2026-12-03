# Trainer Grading: User Acceptance Tests

| Field | Value |
|---|---|
| **Tickets** | MP-71 |
| **Written** | 2026-11-27, from the acceptance criteria and test cases |
| **Result** | 5 PASS of 5, **accepted by Chelsea Colaljo (project leader), 2026-12-01**, browser run on a throwaway Docker database (`mp69_uat`) with test accounts, `feature/MP-71` at `3fe8138`. Run together with test cases GR-TC-01 to GR-TC-15. **Staging audit run 2026-12-02 on `057541a`: 5 PASS** |

Run these on a test environment with test accounts. Do not create test data on the shared database. Mark each **PASS**, **FAIL** or **BLOCKED** and sign with name and date.

| UAT | As | Do this | You should see | Result | Tester and date |
|---|---|---|---|---|---|
| UAT-MP-71-1 | Trainer | Grade one trainee, then several | Competent or Not Yet Competent saved with method | PASS | Chelsea Colaljo (project leader), 2026-12-01. Earlier run 2026-11-30 also PASS. Checked with GR-TC-03, GR-TC-05 |
| UAT-MP-71-2 | Trainer | Reassess and correct a result | Attempts and history are kept | PASS | Chelsea Colaljo (project leader), 2026-12-01. Earlier run 2026-11-30 also PASS. Checked with GR-TC-07, GR-TC-08 |
| UAT-MP-71-3 | Trainee | Open the dashboard | Your results | PASS | Chelsea Colaljo (project leader), 2026-12-01. Earlier run 2026-11-30 also PASS. Checked with GR-TC-10 (trainee UAT-S01) |
| UAT-MP-71-4 | Trainer | Grade a few outcomes, then press **Export CSV** and open the file in Excel or Google Sheets | One row per trainee, the same results and totals as the grade sheet, in full words, names shown correctly | PASS | Chelsea Colaljo (project leader), 2026-12-01. Cookery 2026 Batch A, file opened in a spreadsheet. Checked with GR-TC-13 (GR-31 to GR-35) |
| UAT-MP-71-5 | Trainer | Export a closed batch. Try to open another trainer's batch export | The closed batch exports. The other batch is refused | PASS | Chelsea Colaljo (project leader), 2026-12-01. Welding 2026 Batch A graded, closed, then exported. The page lists only the trainer's own batches. Checked with GR-TC-14 (GR-34) |

## Notes From the Run of 2026-11-30

- UAT-MP-71-1: one trainee graded Competent (practical), then two together Not Yet Competent (oral).
- UAT-MP-71-2: Not Yet Competent, reassessed Competent, then corrected back. The page asked for a reason, and the History button showed all three attempts with it.
- UAT-MP-71-3: the trainee saw their own outcomes and count, and nothing about other trainees. The trainee view was the Trainee Dashboard.
- These were UAT-MP-69-2 to UAT-MP-69-4 before the ticket was split.
- After the run, the two parts became separate sidebar pages with a new layout. The browser run was repeated on them the same day and passed.

## Notes From the Run of 2026-12-01

- Run by the project leader in a browser on a throwaway Docker database (`mp69_uat`), not on Supabase. Accounts: trainer UAT-T1 (main), UAT-T2 (other trainer), trainee UAT-S01, and UAT-A1, UAT-R1, UAT-E1 for the role checks. The test accounts were given one shared test password on that database only.
- All five scenarios and the browser test cases GR-TC-01 to GR-TC-15 passed. Results are in `acceptance.md`.
- UAT-MP-71-5: the closed batch Welding 2026 Batch A was graded first and then closed in Classes, because the seeded closed batch has no trainees.

## Audit Run of 2026-12-01 (`67555dc`)

- NOT RUN in a browser by the audit: no browser could be driven. The same steps passed through the API in the end-to-end run (GR-TC-03, 05, 07, 08, 10, 13, 14). See `audit-dod.md`.
- The project leader's acceptance above (5 of 5, `3fe8138`) stands. The app code is the same at `67555dc`; only the migration (database block on the history, T-26) and backlog files changed.

## Audit Run on Staging: 2026-12-02

| Field | Value |
|---|---|
| **Commit** | `057541a` on `staging` (PR #154). No grading code or screen changed since `3fe8138`; only the migration (`5037af6`, `4ee4ae4`) |
| **How** | Chromium, headless, driven by a script. `staging` backend build and frontend dev server on a throwaway local PostgreSQL 17 cluster with made-up people. Screenshots and the downloaded CSV kept outside the repo, then removed |
| **Sign-off** | None. This is an audit run, not an acceptance |

| UAT | Result | Tester and date |
|---|---|---|
| UAT-MP-71-1 | PASS. One trainee Competent, practical; two ticked trainees NYC, oral, in one save | Audit run, 2026-12-02 |
| UAT-MP-71-2 | PASS. NYC, Competent, then NYC with a reason. History shows 3 attempts and the reason | Audit run, 2026-12-02 |
| UAT-MP-71-3 | PASS. Trainee Dashboard "2 of 5 Competent", the same as the sheet, no other trainee | Audit run, 2026-12-02 |
| UAT-MP-71-4 | PASS. CSV with 6 rows, totals equal to the sheet, full words, "Niño" correct. Read as bytes, not opened in Excel | Audit run, 2026-12-02 |
| UAT-MP-71-5 | PASS. Closed batch exports and opens read-only; another trainer's batch not shown | Audit run, 2026-12-02 |
