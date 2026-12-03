# Trainer Grading (MP-71): Definition of Done Audit

| Field | Value |
|-------|-------|
| **Date** | 2026-12-01 |
| **Audited** | Branch `feature/MP-71` at `67555dc`, pushed, pull request #150 into `dev` open. No uncommitted change except `text.txt`, a personal notes file that is not tracked and not part of the ticket |
| **Compared with** | `origin/dev`: 0 commits behind, 37 ahead. 41 files changed (33 code and migration files, the rest backlog). 1 migration added: `20261202_grading` |
| **Jira status** | In Review (checked 2026-12-01) |
| **How it was run** | A new throwaway Postgres 17 in Docker (`mp71_audit`, port 55471) with three databases: `fresh` (all 19 migrations from nothing), `upgrade` (the state before the ticket, with real result rows), and `e2e` (a copy of the dummy data of the test database `mp69_uat`, plus 26 audit trainees, so that one batch has 30 trainees and another has 5). The audited code was built into a scratch folder and run on port 3101 against `e2e`. 69 end-to-end checks in one clean run, statement logging for the query counts, a break-it check on the service. Supabase was read with read-only queries only. Everything was removed afterwards |
| **Not audited** | The pages in a real browser by me: no browser could be driven in this audit. The owner ran every test case and UAT scenario in a browser on 2026-12-01 at `3fe8138`; the app code at `3fe8138` and `67555dc` is identical (only the migration and backlog files changed), but I did not see it. The deployed site. Supabase timing. A real save on Supabase (writes are not allowed there, and the migration is not applied) |
| **Definition of Done used** | The Jira ticket MP-71 (its description has no separate "Definition of Done" section): 36 acceptance criteria GR-1 to GR-36 and 15 test cases GR-TC-01 to GR-TC-15. The backlog `trainer/grading/acceptance.md` (36 criteria, 15 test cases) and `uat.md` (5 scenarios). The general DoD of the audit procedure (tests, migration on a throwaway database, security, branch hygiene, tracking) |

## Verdict

**Ready to merge into `dev`. Apply the migration to Supabase with the project leader right after the merge (O-42). F-1, the missing transaction around the migration, is logged as O-50 and not fixed, by decision of the ticket owner.**

1. **The code works as specified.** 69 of 69 end-to-end checks pass on the audited commit, covering every acceptance criterion that can be checked through the API. Backend and frontend lint, type check and build are clean, 302 of 302 unit tests pass, `prisma validate` is clean, and a trial merge into `dev` has no conflict.
2. **The migration applies cleanly** to an empty database, to the state before the ticket with existing results (24 rows, unchanged byte for byte), and to a copy of the Supabase structure. Supabase has no result row and no duplicate, so the new unique index cannot fail there.
3. **One migration weakness (F-1, Medium).** The migration file is not wrapped in a transaction. When it fails part-way (shown here with a planted duplicate), it leaves the history table and the new column behind and Prisma marks it as failed, which needs a manual recovery. It cannot fail that way on Supabase today, but the MP-69 migration uses `BEGIN` and `COMMIT`, and this one should too.
4. **35 of 36 criteria pass, 1 partial (GR-23).** The shared progress function is used by grading and the export. The Trainee Dashboard counts on its own (it shows the same numbers, checked on 28 outcomes), and MP-65 and MP-61 are not built. Tracked as O-45.
5. **Test cases: 14 PASS by this audit, 1 not run by the audit (GR-TC-12, screen only).** The owner's browser run of the same app code passed it. **UAT: 5 of 5 accepted by the project leader on 2026-12-01**; the audit itself could not run them in a browser.
6. **Not merged yet.** The Jira item "code reviewed and merged" stays open until PR #150 is merged.

## 1. Engineering checks

| # | Check | Result |
|---|-------|--------|
| 1 | Backend `eslint "{src,apps,libs,test}/**/*.ts"` (no fix) | PASS, 0 problems |
| 2 | Backend `tsc --noEmit` and build (`tsc -p tsconfig.build.json`, into a scratch folder so the running `dist` was not touched) | PASS |
| 3 | Backend `jest` | PASS, 302 of 302 (23 suites). The new code has 84 unit tests (section 7) |
| 4 | `prisma validate` | PASS |
| 5 | Frontend `eslint .` | PASS, 0 problems |
| 6 | Frontend `tsc -b` and `vite build` | PASS. A chunk over 500 kB (existing, not from this work) |
| 7 | `npm audit`, backend | 29 (25 moderate, 3 high, 1 critical). No `package.json` or lock file changed on this branch, so all are existing |
| 8 | `npm audit`, frontend | 12 (10 moderate, 1 high, 1 critical). Existing for the same reason |
| 9 | New dependencies | None |
| 10 | Break-it check on `trainer-grades.service.ts` | 13 of 14 breaks caught. Missed: totals that count withdrawn trainees (F-2) |

## 2. Migration and database

| # | Check | Result |
|---|-------|--------|
| 1 | Migrations added | 1, `20261202_grading`, as the ticket needs |
| 2 | Fresh database: all migrations from nothing | PASS, 19 of 19 applied. `0_init` has a byte-order mark (TECH-02): stripped in a scratch copy for the test only, the file was not changed |
| 3 | Fresh database against `schema.prisma` | Grading: no difference. The other differences (trainer columns nullable, enum spellings with spaces) are the known drift TECH-03, also on `dev` |
| 4 | Upgrade with existing rows | PASS. The database rolled back to the state before the ticket, with 24 current results. After the migration: 24 rows, same fingerprint (`md5` of every column) before and after, `updated_at` filled on all 24, `assessment_method` empty on all 24 (F-5) |
| 5 | Upgrade with a duplicate result | Fails as it should ("could not create unique index ... is duplicated"), **but leaves the history table and the new column behind and the migration marked as failed** (F-1) |
| 6 | Supabase structure copy (2026-12-01, earlier in the day, rehearsal recorded in `acceptance.md`) | PASS, applied with no error, no difference, triggers present |
| 7 | Foreign keys and delete behaviour | History to `enrollments`, `learning_outcome` and `users`: `ON DELETE NO ACTION`. Deleting an enrollment with history is refused (checked in a rolled-back transaction). Results to `enrollments`: `CASCADE` (unchanged from before) |
| 8 | History is append-only | In the database: UPDATE, DELETE and TRUNCATE on `outcome_assessment_history` are refused ("keeps its history"), checked on the `e2e` database (T-26) |
| 9 | Indexes | Unique `(enrollment_id, learning_outcome_id)` on results, unique `(enrollment_id, learning_outcome_id, attempt_number)` on history. Both match the queries in the service |
| 10 | Row level security | On for `outcome_assessment_history`. 45 of 45 tables in `public` have it on, the same as the others |
| 11 | Supabase, read only | `20261202_grading` not applied (expected). `trainee_outcome_status`: 0 rows, 0 duplicates. `outcome_assessment_history` does not exist yet. No audit or UAT account and no audit competency on Supabase |

## 3. Evidence from real use

None. The migration is not on Supabase, so grading has never run on the shared database (O-42, O-44).

## 4. Acceptance criteria

Status from this audit on `67555dc`. "E2E" is the end-to-end script on the throwaway database.

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| GR-1 | Only TRAINER opens the page and calls the endpoints | PASS | E2E: 6 of 6 endpoints 401 with no login, 24 of 24 calls 403 for Admin, Registrar, Encoder and Trainee, 5 of 5 reads 200 for the trainer. Route guarded by `ProtectedRoute allowedRoles={['TRAINER']}` (`AppRouter.tsx:404`) |
| GR-2 | Own batches only, 404 otherwise, name and system ID only | PASS | E2E: 6 calls on another trainer's batch or enrollment give 404, the batch list shows only own batches, a trainee row has only `enrollmentId, enrollmentStatus, name, systemId, progress`, no password, email, birth date, address or contact anywhere in the sheet |
| GR-3 | Assessor from the login | PASS | E2E: `assessedBy`, `assessed_by` and `checked_by` set to another trainer in the request; the saved result and history name the logged-in trainer |
| GR-4 | Input validated | PASS | E2E: 13 bad inputs give 400 (bad ids, status and method outside the lists, 501-character remark and reason, NUL character, bad date format, empty list, 201 results, the same cell twice, an outcome of another program), and nothing changes. Unknown fields are dropped (`whitelist: true`) |
| GR-5 | Sheet: enrolled trainees by outcome, grouped, in order | PASS | E2E: Basic, Common, Core in order, 30 of 30 enrolled trainees as rows |
| GR-6 | Setup changes reach the sheet | PASS | E2E through the MP-69 setup endpoints: a new competency shows "No outcomes set" for every trainee, a new outcome is a Not yet assessed column, also in the other ongoing batch of the program, retired outcome and competency disappear |
| GR-7 | Result, date, remark; method for Competent and NYC | PASS | E2E: Competent practical saved; Competent or NYC with no method 400; In progress with no method and a remark saved |
| GR-8 | Date not in the future (Manila), not before the start | PASS | E2E: tomorrow 400, the day before the batch start 400, 2026-02-30 400 |
| GR-9 | Only ONGOING can be graded, 409 otherwise | PASS | E2E: OPEN, CLOSED and CANCELLED give 409; the closed sheet has `canGrade: false` and keeps its results |
| GR-10 | Only ENROLLED graded, withdrawn keeps results | PASS | E2E: withdrawn trainee 400 "Only enrolled trainees can be graded", earlier result still on the sheet, left out of the totals |
| GR-11 | Retired outcome gets no new result | PASS | E2E: 409 after retiring through the setup endpoint |
| GR-12 | Bulk grading, all or none | PASS | E2E: 10 trainees in one save, 10 rows added; 9 plus one enrollment of another batch: 400, no row and no history added |
| GR-13 | One current result per trainee and outcome, also at the same moment | PASS | E2E: two saves sent together, one 200 and one 409, one row and one new attempt. No duplicate pair in the table. Unique index in the database |
| GR-14 | Save on old data gives 409 | PASS | E2E: 409 "A result was changed since you opened it", nothing changed |
| GR-15 | NYC can be reassessed | PASS | E2E: NYC written, NYC practical, Competent practical, all accepted, the last is current |
| GR-16 | One history row per change, none for no change | PASS | E2E: attempts `1:FAILED:WRITTEN`, `2:FAILED:PRACTICAL`, `3:PASSED:PRACTICAL` with date and the trainer; the unchanged save returned `saved: 0` and added nothing |
| GR-17 | Reason of 5 to 500 characters to change Competent | PASS | E2E: no reason, a 4-character reason and Competent to In progress without a reason give 400; with a reason it saves and the history shows it; a first save stores no reason; 501 characters 400 |
| GR-18 | History newest first, including retired outcomes | PASS | E2E: attempts 3, 2, 1, all marked retired after the outcome was retired, assessor shown by name |
| GR-19 | Result and history together or not at all; history cannot be changed | PASS | E2E: with the history insert forced to fail, the save returns 500 and no result is stored. The database refuses UPDATE, DELETE and TRUNCATE on the history, and the delete of an enrollment that has history |
| GR-20 | Competency result rules | PASS | E2E on a 3-outcome competency: Not yet assessed, In progress, NYC, Competent; In progress alone gives In progress. Unit tests in `competency-progress.spec.ts` |
| GR-21 | Retired items ignored, a new outcome sets In progress, nothing deleted | PASS | E2E: after retiring an outcome still Competent, after adding one In progress, the trainee's result rows unchanged |
| GR-22 | Progress per trainee and batch, by category and overall | PASS | E2E: all 30 trainees match a hand count (0 mismatches), batch totals are the sum of enrolled trainees overall and by category, the summary endpoint gives the same totals |
| GR-23 | One shared function for grading and the dashboards and clearance | PARTIAL | Grading and the export use `competency-progress.ts`. The Trainee Dashboard counts on its own (`dashboard.service.ts`), with the same result on all 28 outcomes checked. MP-65 and MP-61 are not built (O-45) |
| GR-24 | The trainee sees their own results only | PASS | E2E: the Trainee Dashboard of UAT-S01 has the same result as the sheet on 28 of 28 outcomes, the same passed count, and no other trainee's name |
| GR-25 | No numeric score | PASS | E2E: no score or percentage field in the sheet |
| GR-26 | Own sidebar item, batch and search in the address | PASS | Code reading: `Sidebar.tsx:210`, `TrainingPage.tsx:25` keeps them in `useSearchParams`. Owner's browser run (GR-TC-12) |
| GR-27 | Loading, empty and error states, typed values kept | PASS | Code reading: `GradingTab.tsx:70` (no batch), `:151` (no trainee, no match), error banners; owner's browser run |
| GR-28 | Leaving with unsaved values asks first | PASS | Code reading: `FormDialog.tsx:68` (`beforeunload`); owner's browser run |
| GR-29 | Words and icons, keyboard, own scroll area, phone width | PASS | Code reading: legend and short words with tooltips, sticky header and name column (`GradeTable.tsx:98,103`), labelled controls; owner's browser run at phone width |
| GR-30 | Fixed statements for the sheet and bulk save | PASS | Statement logging on the audited service: sheet 9 statements for 5 and for 30 trainees; bulk save 20 for 5 and for 30 (including the reload of the sheet) |
| GR-31 | Export CSV, named after the batch and date, whole batch | PASS | E2E: `attachment; filename="Cookery-2026-Batch-A_grades_2026-12-01.csv"`, `text/csv`, 30 of 30 trainees in sheet order |
| GR-32 | Row and column layout, full words, retired left out | PASS | E2E: header of 50 columns equal to the expected layout, the retired outcome absent |
| GR-33 | Values match the sheet | PASS | E2E: 1,500 of 1,500 cells match the sheet (results in full words, competency results, all counts) |
| GR-34 | Same access, closed batch exports | PASS | E2E: 401, 403 for 4 roles, 404 for another trainer, a closed batch with results and a closed empty batch both 200, no personal data beyond name and system ID |
| GR-35 | UTF-8 with byte-order mark, quoting, formula safety | PASS | E2E on the raw bytes: starts with `EF BB BF`, `Niño` as UTF-8, `"Dela Cruz, Jr., Niño ""Jun"""` quoted, a competency code `=AUD+1` exported as `'=AUD+1 LO 1` |
| GR-36 | Fixed statements, no writes, error shown | PASS | Statement logging: export 9 statements and 0 writes for 5 and for 30 trainees; three exports left the result and history counts unchanged. The error on a stopped server: code reading (`GradingTab.tsx`) and owner's browser run |

**Totals: 35 PASS, 1 PARTIAL (GR-23), 0 NOT MET. 36 criteria.**

### Test cases

Run on `67555dc` on 2026-12-01 by the end-to-end script, one clean run from a reset database.

| Test case | Result | Evidence |
|-----------|--------|----------|
| GR-TC-01 | PASS | 10 of 10 checks (GR-1 to GR-4) |
| GR-TC-02 | PASS | 7 of 7 (GR-5, GR-6), through the setup endpoints |
| GR-TC-03 | PASS | 6 of 6 (GR-7, GR-8) |
| GR-TC-04 | PASS | 5 of 5 (GR-9 to GR-11) |
| GR-TC-05 | PASS | 3 of 3 (GR-12, GR-13) |
| GR-TC-06 | PASS | 3 of 3 (GR-13, GR-14), two saves sent together |
| GR-TC-07 | PASS | 5 of 5 (GR-15, GR-16, GR-18) |
| GR-TC-08 | PASS | 3 of 3 (GR-17) |
| GR-TC-09 | PASS | 8 of 8 (GR-20 to GR-22, GR-25) |
| GR-TC-10 | PASS | 3 of 3 (GR-24). GR-23 stays PARTIAL |
| GR-TC-11 | PASS | 3 of 3 (GR-19) and the statement counts (GR-30) |
| GR-TC-12 | NOT RUN by the audit | Screen only and no browser could be driven. Owner's browser run on 2026-12-01 at `3fe8138` (same app code): PASS |
| GR-TC-13 | PASS | 5 of 5 (GR-31 to GR-33). Opening the file in Excel: owner's run |
| GR-TC-14 | PASS | 3 of 3 (GR-34) |
| GR-TC-15 | PASS | 5 of 5 (GR-35, GR-36) and the statement counts. The stopped-server step: owner's run |

**Totals: 14 PASS, 1 NOT RUN by the audit (GR-TC-12, passed in the owner's browser run). 15 test cases.**

### UAT

| Scenario | Audit run | Accepted by |
|----------|-----------|-------------|
| UAT-MP-71-1 to UAT-MP-71-5 | NOT RUN: no browser could be driven. The same steps passed through the API (GR-TC-03, 05, 07, 08, 10, 13, 14) | Chelsea Colaljo (project leader), 2026-12-01, 5 of 5 PASS, on `3fe8138` (same app code) |

**Totals: 5 of 5 accepted by the project leader. Audit run: 0 run, 5 not run (no browser).**

## 5. Tests run (full inventory)

**Unit tests for the new code (84, all pass):**

| File | Tests | What they check |
|------|-------|-----------------|
| `trainer-grades.service.spec.ts` | 24 | Own batch or 404, ongoing only, dates, enrolled only, retired outcome, stale 409, no-change save, reason on correction, attempt numbers, the row lock, duplicates in one save, export and its file name |
| `grades.dto.controller.spec.ts` | 18 | Request limits and bad values, method rule, routes, trainer role, the logged-in user passed on, export headers |
| `grades-csv.spec.ts` | 11 | Layout, full words, quoting, formula safety, byte-order mark, file name |
| `competency-progress.spec.ts` | 9 | Competency result rules, counts by category, retired items |
| `trainer-competencies.service.spec.ts` | 22 | MP-69 setup. Changed on this branch: past attempts, not only current results, now block deleting an outcome or competency and count in the impact warning (MP-69 CS-12). Covered by these unit tests only; the end-to-end run did not try such a delete |

Whole suite: 302 of 302 (23 suites). Coverage of the new code: 91 % of lines (service 90 %, CSV 100 %, progress 100 %, DTO 100 %, controller 85 %).

**Break-it check: 13 of 14 caught.** Breaks: no 409 on stale data, save with no change, grade a batch not ongoing, future date, date before the start, withdrawn trainee, retired outcome, no reason to change Competent, attempt always 1, trainee of another batch, reason stored on a normal save, the same cell twice, no row lock (all caught); totals counting withdrawn trainees (missed, F-2). The file was restored after each break and `git status` was clean afterwards.

**Engineering checks:** section 1.

**End-to-end script:** 69 of 69 checks in one run from a reset database, grouped by test case (section 4). Earlier runs of the same day stopped on mistakes in the script (a count that included older rows, `fetch` removing the byte-order mark before the check, "Ñ" checked for "ñ", and the API limit of 120 requests a minute); they were fixed in the script, not in the code, and the suite was run again in full.

**Statement counts:** sheet 9 and 9, export 9 and 9 (0 writes), bulk save 20 and 20, for 5 and 30 trainees.

**Migration and database checks:** section 2 (fresh, upgrade, duplicate, Supabase read-only).

**Security checks:** 401 and 403 on every endpoint, own batches only, no sensitive fields in any response or the file, unknown fields dropped, no secret or `.env` file in the diff, no test password in the repository.

**Manual checks by the owner:** every test case and the 5 UAT scenarios in a browser on 2026-12-01 at `3fe8138`, all PASS.

### Where the test data lived and what was cleaned up

| What | Where | Cleaned up |
|------|-------|------------|
| Fresh, upgrade and end-to-end databases | Docker container `mp71_audit` (port 55471) | Removed with `docker rm -f -v` |
| 26 audit trainees (`AUD-01` to `AUD-26`, one named "Niño "Jun" Dela Cruz, Jr."), audit competencies `AUD-NEW`, `AUD-WELD`, `=AUD+1` | `mp71_audit` only | Removed with the container |
| Copy of the dummy data of `mp69_uat`, built backend, migration copy | Scratch folder outside the repository | Deleted |
| Audit server on port 3101 | Local process | Stopped |
| Test database `mp69_uat` | Not changed by the audit | Kept (the owner's test database) |
| Supabase | Read only | Nothing written. No audit or UAT account and no audit competency found there |
| Repository | `git grep` for the audit names, codes and passwords | None found |

## 6. Definition of Done

| Item | Status |
|------|--------|
| Acceptance criteria met | 35 of 36, GR-23 partial (waits for MP-65, MP-61) |
| Test cases run | 14 by the audit, 1 by the owner in a browser |
| Unit tests for the new code | 84, 91 % of lines, break-it 13 of 14 |
| UAT signed off | Yes, project leader, 2026-12-01, 5 of 5 |
| Migration tested on a throwaway database | Yes: fresh, upgrade, duplicate, Supabase structure copy |
| Lint, types, build | Clean, backend and frontend |
| Security | Checked, no finding |
| Code reviewed and merged | Not done: PR #150 open |
| Migration applied to Supabase | Not done: after the merge, with the project leader (O-42) |
| Jira and backlog up to date | Backlog yes. Jira description partly out of date (F-3) |

## 7. Product owner decisions

All in `backlogs/trainer/decisions.md`. The code follows each one.

| ID | Decision | Code follows it |
|----|----------|-----------------|
| T-04 | Competent or NYC per outcome, no numbers, method per result | Yes (GR-7, GR-25) |
| T-05 | Reassess any time, every attempt kept | Yes (GR-15, GR-16) |
| T-06 | Words Competent and NYC | Yes, the full words in the file and tooltips |
| T-07 | Migrations only on throwaway databases; Supabase needs the project leader | Yes, followed in this audit |
| T-08, T-11 | Grading split into MP-71 on its own branch | Yes |
| T-12 | Audits run the test cases, UAT and migrations and log decisions | Yes, this report |
| T-16 (open, assumed) | No correction after a batch is closed | Built as read-only (GR-9) |
| T-18 | In progress has a date and an optional method | Yes |
| T-19 | A reason when Competent changes to In progress | Yes (GR-17) |
| T-20, T-26 | Past attempts cannot be edited or deleted; the database refuses it | Yes (GR-19) |
| T-25 | Export as CSV, no printing | Yes (GR-31 to GR-36) |
| T-27 | Enrollments are never hard deleted | Separate ticket (O-53). Not part of MP-71 |

No decision changes the ticket.

## 8. Findings

| ID | Finding | Severity | Suggested action |
|----|---------|----------|------------------|
| F-1 | `20261202_grading` has no `BEGIN`/`COMMIT`. A failure part-way (shown with a duplicate result) leaves the history table and the new column, and Prisma marks the migration as failed, which needs `prisma migrate resolve` and a manual clean-up. Supabase has no row that could cause it today | Medium | Wrap the file in `BEGIN;` and `COMMIT;` as in `20261201_competency_setup`, before it is applied to Supabase. This is open item O-50 ("make `20261202_grading` all or nothing"). Logged, not fixed, by decision of the ticket owner on 2026-12-01 |
| F-2 | No unit test notices if the batch totals count withdrawn trainees (break-it miss) | Low | Add a test for `matrix` or `summary` with one withdrawn trainee |
| F-3 | The Jira description is partly out of date: the UAT section says not run and no sign-off; "To be answered" lists questions already decided (T-16 assumed, T-18, T-19, T-26); GR-19 lacks "an enrollment with history cannot be deleted", which is in `acceptance.md` | Low | Update the Jira description |
| F-4 | GR-32 says counts "overall and by category". The file gives competencies and outcomes overall, but only competencies by category, not outcomes by category | Low | Ask the product owner whether outcomes by category are wanted, or reword GR-32 |
| F-5 | Results saved before this migration have no method; a Competent or NYC without a method cannot be saved through the API. Supabase has no such row | Low | None needed now. Note for any import of old results |
| F-6 | Known: TECH-02 (`0_init` byte-order mark), TECH-03 (migration drift outside grading), existing `npm audit` issues, a chunk over 500 kB | existing | Already logged |
| F-7 | Enrollments can be hard deleted when they have no grading history, and the delete cascades into results, attendance, clearance and checklists | existing, Medium | Decided T-27, separate ticket O-53 |

## 9. Gaps to ask the product owner

1. **F-4:** should the export also give learning outcomes done by category? Options: add 6 columns (outcomes done and total for Basic, Common, Core), or reword GR-32 to say competencies by category.

## 10. Release steps still open

1. F-1 (no transaction around the migration) is logged as O-50 and not fixed, by decision of the ticket owner on 2026-12-01.
2. Merge PR #150 into `dev`.
3. Apply `20261202_grading` to Supabase with `prisma migrate deploy`, with the project leader (O-42). Check `trainee_outcome_status` has no duplicate just before.
4. Check grading on the deployed site (O-44), then promote to `staging` and `main`.
5. Update the Jira description (F-3) and set MP-71 to Done after the release.
