# Legacy Data Import (MP-44): Definition of Done Audit (final)

| Field | Value |
|-------|-------|
| **Date** | 2026-12-15 |
| **Audited** | Branch `feature/MP44-legacy-data-import` at `5ed012b` (the code). Pushed, same as `origin`, no uncommitted changes. `f52652b` (decision log only) and this report were added on top after the run. PR #168 into `dev`, open, no reviews yet |
| **Compared with** | `origin/dev` at `e708398`. The branch is 3 commits ahead and 40 behind. A trial merge (`git merge-tree`) has no conflicts. 22 files changed (+3,742 / -30), 1 migration added (`20261206_data_import_history`), no `package.json` or lock file change |
| **Jira** | MP-44 is **In Progress** (since 2026-12-10), Sprint 5 (ended 2026-12-07, still marked active). 12 Acceptance Criteria, the same as DI-1 to DI-12 in `acceptance.md`. No "Definition of Done" section. No comments |
| **How it was run** | A throwaway Postgres 17 cluster from the local install (port 55444, outside the repo): all 23 migrations applied to an empty database, then the enum drift script (TECH-03) so the database has the same shape as `schema.prisma` and Supabase. The backend built from `5ed012b` ran against it. 92 API checks with a script (every test file row by row against `expected/`), then 15 browser checks in headless Edge on a second, fresh database, with the frontend dev server. Supabase: read-only checks only |
| **Not audited** | Supabase timing (local timing only). Query counts per request (no statement logging). The `.xls` path with a real `.xls` file (only the file header was faked). A very large compressed workbook (memory use). Tests on the merged result of `dev` + this branch (only the trial merge for conflicts) |
| **Definition of Done used** | The 12 Jira Acceptance Criteria, `acceptance.md` (test cases TC-01 to TC-15), `uat.md` (11 scenarios), the test files in `test_xlsxfiles/` (8 files) and the project audit checklist (tests, database, security, hygiene) |

## Verdict

**Ready to merge into `dev`.** All four findings that blocked the 2026-12-10 audit are fixed and checked again on the running app. Every test file gives the expected result, the import is all or nothing, and only Admin gets in. What is still open is either a product owner decision or a step after the merge:

1. **DI-1 is PARTIAL by decision, not by bug:** `.xls` is refused with a "save as `.xlsx`" message (A-01, OPEN). Merging with `.xlsx` only is safe; `.xls` would be a separate change if the product owner asks for it.
2. **Rules 1 to 11 are still not confirmed by the product owner** (A-02, OPEN). The code follows all 11.
3. **Two weak unit tests** (F-10): the break-it check caught 10 of 12 breaks. The rule against names that look like formulas and the month-first date rule both work end to end (Files 2 and 3), but no unit test fails if they are removed.
4. **Test file documents still out of date** (F-5): the expected CSVs for Files 4, 5 and 8 and the README for File 6. The code is right.
5. **Release steps after the merge:** UAT sign-off by a person, the PM applies `20261205_clearance_history_kept` then `20261206_data_import_history` on Supabase, Jira to Done.

## 1. Engineering checks

| # | Check | Result |
|---|-------|--------|
| 1 | Backend `eslint` (whole project, no fix) | PASS, 0 problems |
| 2 | Backend `tsc --noEmit` and `nest build` | PASS |
| 3 | Backend `jest` | PASS, 377 of 377 (27 suites). The new code has 60 tests in 2 files |
| 4 | `prisma validate` | PASS |
| 5 | Frontend `eslint .` | PASS, 0 problems |
| 6 | Frontend `tsc -b` and `vite build` | PASS. The bundle size warning is existing |
| 7 | New dependencies | None. `exceljs` was already in the project |
| 8 | `npm audit` | Backend and frontend have existing advisories (frontend: 1 moderate, 1 high). None comes from this change: no package file changed |
| 9 | Break-it check | 10 of 12 caught (F-10) |

## 2. Migration and database

| # | Check | Result |
|---|-------|--------|
| 10 | Migrations added compared with `origin/dev` | PASS. Exactly 1 |
| 11 | All 23 migrations applied to an empty database | PASS, 0 errors (byte-order mark of `0_init` stripped in memory, TECH-02) |
| 12 | Database from migrations compared with `schema.prisma` | PASS for the new table (0 differences). The 3 enums and 5 trainer columns that differ are existing (TECH-03) |
| 13 | TECH-03 seen in use | A database built only from the migrations cannot take imported trainees: the insert fails with `invalid input value for enum highest_education_enum: "HIGH SCHOOL"`. Supabase has the spaced values (read-only check), so the import works there. Existing problem, logged as TECH-03; the audit applied the drift script to its throwaway database |
| 14 | Upgrade on existing data | PASS by design: the migration only creates a new table and its triggers. It changes no existing table or row |
| 15 | Foreign key | PASS. `imported_by` → `users`, delete blocked (NO ACTION) |
| 16 | Index for the history list | PASS. `(imported_at DESC, id DESC)`, the same order as the query |
| 17 | History cannot be changed | PASS. UPDATE, DELETE and TRUNCATE refused by `refuse_history_change` (from `20261201_competency_setup`, which is on Supabase) |
| 18 | Row level security on `data_import_history` | PASS. On (fixed since the last audit). Supabase has it on for all 46 tables |
| 19 | Supabase: migrations applied | Not yet: the last applied is `20261204_attendance_history_kept`; `20261205_clearance_history_kept` and `20261206_data_import_history` are pending. Expected: the PM applies them after the merge |
| 20 | Supabase: audit data | 0 audit users, 0 imported trainees, no `WELDING NC II` program (read-only counts). Nothing from this audit was written there |

## 3. Evidence from real use

None. The migration is not on Supabase, so the feature has not been used on the shared database.

## 4. Acceptance Criteria

Numbered as in Jira. The backlog uses DI-1 to DI-12 with the same wording, so the two sources agree.

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| DI-1 | Upload `.xlsx` / `.xls` from the import page | PARTIAL (A-01) | `.xlsx` works in the browser and the API. `.xls` is refused with a "Save as .xlsx" message. CSV, PDF, a CSV renamed to `.xlsx`, an empty file, a corrupt zip, no file and a file over 10 MB are refused with a message (API); a CSV in the browser shows "Only Excel files (.xlsx) can be imported." |
| DI-2 | Parse the file and map columns | PASS | Files 1, 5, 6, 7: every row has the outcome in its expected CSV (File 5: see F-5). File 5's renamed headers map; `Facebook Account` is listed as not imported |
| DI-3 | Clean: whitespace, dates, casing | PASS | File 2: all 100 rows match (94 ready, 74 cleaned, 6 rejected). File 8: 18 of 20 beneficiaries split exactly as the expected file; the other 2 are by design (TC-15) |
| DI-4 | Validate each row against the database before insert | PASS | File 3: all 100 rows match (22 rejected, 11 warnings). A 90-letter last name now imports with a 96-character username (F-4 fixed) |
| DI-5 | Preview with ready and flagged rows and clear reasons | PASS | Browser: counts, tabs, a reason on every flagged row (screenshot of File 3) |
| DI-6 | One transaction, nothing saved if it fails | PASS | A failure forced on the last insert (beneficiaries): 500 with no SQL in the body; users, trainees and history unchanged. Two confirms of the same file at once: one 201, one 400, the 30 rows added once |
| DI-7 | Download the rejected rows with the reason | PASS | File 3: 22 rows, each with a reason, no formula cell; the `=HYPERLINK(...)` and `+1+2` names are text (API and browser download) |
| DI-8 | Students already in the system are flagged, not duplicated | PASS | File 4 after File 1: 15 already in the system, 3 repeated in the file, +82. No (last name, first name, birth date) stored twice. File 1 again: all 92 show as already in the system; confirm refused |
| DI-9 | Status from system records, not from a column | PASS | Before any enrollment: "In the system, no enrollments", REMARKS created no enrollment. After a DROPPED enrollment was added in the test database: all 92 File 1 rows show "Dropped in AUDIT BATCH 71 (AUTOCAD)" |
| DI-10 | Admin only, others 403 | PASS | All 4 endpoints: no token 401; Registrar, Encoder, Trainer and Trainee 403 (20 checks). Browser: all four roles land on `/403` |
| DI-11 | 1,000+ rows without timeout | PASS | 1,200 rows: preview 0.1 s and import 0.8 s by API; 1.5 s and 2.1 s in the browser (local database, not Supabase). 10,001 rows refused with a "split it" message |
| DI-12 | History: who, when, inserted, rejected | PASS | One row per import with admin name, time, file, program, inserted and not imported (92 / 8, 82 / 18, ...). Paging works; `page=0`, `page=-1`, `limit=101`, `limit=abc` give 400. The rows cannot be changed or deleted |

**Totals: 11 PASS, 1 PARTIAL (DI-1, decision A-01), 0 NOT MET (12).**

### Test cases (run on `5ed012b`, 2026-12-15)

| TC | Result | Note |
|----|--------|------|
| TC-01 | PASS | 92 ready (89 valid, 3 cleaned), 8 rejected, row 59 skipped; every row matches the expected CSV |
| TC-02 | PASS | CSV, PDF, renamed CSV, empty, corrupt zip, `.xls` header, no file and over 10 MB refused with a message |
| TC-03 | PASS | 94 ready, 6 rejected, every row matches |
| TC-04 | PASS | 22 rejected, 11 warnings, every row matches |
| TC-05 | PASS | +92 trainees and users, all switched off; forced failure saves nothing |
| TC-06 | PASS | 22 rows, each with a reason, no formula |
| TC-07 | PASS | 15 / 3 / +82. The preview shows 7 warnings, not 3 (rows 27, 33, 74 same name, 89 age), as `acceptance.md` notes; the expected CSV is out of date (F-5) |
| TC-08 | PASS | Status from the system's enrollment; no enrollment created by the import |
| TC-09 | PASS | 97 ready, 3 rejected, 3 skipped. The rows show as Cleaned (PWD Y/N), the expected CSV says Valid (F-5) |
| TC-10 | PASS | API for all 4 roles on 4 endpoints, browser for all 4 roles |
| TC-11 | PASS | 1,200 rows, see DI-11 |
| TC-12 | PASS | History rows with the right counts; UPDATE, DELETE and TRUNCATE refused |
| TC-13 | PASS | On a database without File 1: 100 ready, no warnings, +100. Three trainees (Excel rows 9, 58, 108) match the sheet field by field, beneficiary included. After Files 1 and 4, 5 rows get a same-name warning (F-5) |
| TC-14 | PASS | `WELDING NC II` refused with the program named, in preview and confirm; nothing inserted |
| TC-15 | PASS | Re-run with File 8 (failed on 2026-12-10). 20 imported. 18 of 20 beneficiaries split exactly as `correct_*`. Row 22 "Juan Bautista Reyes" is saved as first "Juan Bautista", last "Reyes" with the "check the name" warning, as the test case says. "Mark De la Peña" keeps "De la" as typed (mixed casing is kept), where the CSV writes "De La". Rows 22 and 26 have the warning |

**Totals: 15 PASS of 15.**

### UAT (audit run, headless Edge, 2026-12-15, not accepted)

| UAT | Result | Note |
|-----|--------|------|
| 1 | PASS | 92 ready, 8 rejected, row 59 skipped |
| 2 | PASS | 94 ready, 74 cleaned, 6 rejected |
| 3 | PASS | 78 ready, 11 to check, 22 rejected |
| 4 | PASS | "92 trainees imported into AUTOCAD. 8 rows were not imported."; history row there after reload |
| 5 | PASS | 15 in the system, 3 repeated, 82 imported |
| 6 | PASS | The download gave `MP44_03_..._rejected_rows.xlsx`: 22 rows, each with a reason, no formula cell, the `=` and `+` names as text |
| 7 | PASS | 97 ready, 3 rejected, 3 skipped, extra column listed |
| 8 | PASS | 1,200 rows imported (preview 1.5 s, import 2.1 s); history lists every import with admin, time and counts |
| 9 | PASS | Registrar lands on `/403`. Encoder, Trainer and Trainee too (added checks) |
| 10 | PARTIAL | 100 imported and match the sheet, but 5 rows show "Check" (same name as a File 1 or File 4 trainee, another birth date). The scenario says "nothing flagged". The code follows rule 6; the test file overlaps the others (F-5) |
| 11 | PASS | "The program "WELDING NC II" in the title "BATCH 76 WELDING NC II" is not in the system." Nothing added |

**Totals: 10 PASS, 1 PARTIAL (UAT-10, test file issue). Audit run only, no user sign-off.**

## 5. Tests run (full inventory)

| Group | Checks | Result |
|-------|--------|--------|
| Unit tests, `import-row.spec.ts` (row checks, dates, phones, casing, beneficiary split) and `data-import.spec.ts` (header mapping, footer and blank rows, duplicates, status from the system, confirm, username length, file check, Admin only) | 60 | 60 PASS |
| Whole backend suite | 377 | 377 PASS |
| Break-it (12 deliberate breaks of the import code, each restored, `git status` clean after) | 12 | 10 caught, 2 missed (F-10) |
| Security: 4 endpoints × (no token + 4 roles), nothing written by refused calls, no `password_hash` or token in any body, imported account cannot log in (401) | 24 | 24 PASS |
| Bad files | 9 | 9 PASS |
| Preview of Files 1, 2, 3, 5, 6, 7, 8 and 4 (after File 1), row by row against `expected/` | 14 | 10 PASS; 4 differ, all explained: File 3 row 47 (the script misread the quoted name in the CSV; the row is rejected as expected), File 4 extra warnings, File 5 Cleaned for PWD, File 8 rows 22 and 26 warnings (the README says "2 warnings after the fix") |
| Counts per file | 5 | 5 PASS |
| TC-14 unknown program (preview and confirm) | 2 | 2 PASS |
| Rejected-rows download | 2 | 2 PASS |
| Transaction: forced failure, no SQL in the error, File 1 confirm, database counts | 5 | 5 PASS |
| Duplicates, re-import, status from the system | 7 | 7 PASS |
| Confirm Files 2 to 8 | 6 | 6 PASS |
| History: content, paging, bad paging values, immutability | 10 | 10 PASS |
| 1,200 rows, 10,001 rows refused, two confirms at the same time | 4 | 4 PASS |
| 90-letter last name (username length) | 1 | PASS |
| Registrar trainee search finds an imported trainee (A-03) | 1 | PASS |
| File 8 beneficiary split, saved values against `MP44_08_beneficiary_name_split.csv` | 20 | 18 as written, 2 by design (TC-15) |
| File 6, three trainees field by field | 3 | 3 PASS |
| Browser (UAT 1 to 11 plus 3 more roles and a bad file) | 15 | 15 PASS (UAT-10 recorded PARTIAL for its "nothing flagged" wording) |
| Supabase, read-only: migrations applied, row level security, enum values, audit data | 6 | Read only; see section 2 |

### Where the test data lived and what was cleaned up

| What | Where | Cleaned up |
|------|-------|------------|
| Audit users (one per role), the 6 programs, imported trainees, a test batch, trainer and enrollments | Throwaway Postgres 17 cluster from the local install, port 55444, databases `mp44` and `uat`, data folder in the session scratchpad | Servers stopped, cluster stopped and its data folder deleted |
| Scripts, generated files (1,200 and 10,001 rows, unknown program copy), screenshots, downloads | Session scratchpad, outside the repo | Left there; not in the repo |
| Supabase | Read-only queries in a read-only transaction | Nothing written |
| Repo | `git grep` for the audit account names and password: none | — |

## 6. Definition of Done

| Item | Status |
|------|--------|
| Criteria met | 11 of 12; DI-1 waits for A-01 (`.xls`) |
| Unit tests for new code | DONE, 60 tests. 2 weak spots (F-10) |
| Lint, types, build | DONE |
| Migration tested on a fresh database | DONE |
| Security (roles, no sensitive fields, no secrets, row level security) | DONE |
| Test cases run | DONE, 15 of 15 PASS |
| UAT accepted by a person | NOT DONE (audit run only) |
| Code reviewed and merged | NOT DONE (PR #168 open, no review) |
| Migration on Supabase | NOT DONE (PM, after the merge) |
| Jira and backlog up to date | PARTIAL: Jira still In Progress; backlog updated by this audit |

## 7. Product owner decisions

Logged in `backlogs/admin/decisions.md`.

| ID | Decision | Status | Code follows it |
|----|----------|--------|-----------------|
| A-01 | `.xls` refused with "save as `.xlsx`" | OPEN | Yes |
| A-02 | Rules 1 to 11 of `acceptance.md` | OPEN | Yes, checked with Files 1 to 8 |
| A-03 | Imported trainees are inactive user rows; the Registrar finds them when enrolling | DECIDED | Yes: saved switched off, login 401, Registrar search finds them |
| A-04 | No batch or enrollment created from the sheet; only the trainee's information is imported | DECIDED (confirmed 2026-12-15 by the ticket owner) | Yes |
| A-05 | Re-enrolled imported trainee cannot log in | SUPERSEDED by A-06 | — |
| A-06 | An imported trainee who is old and not currently enrolled is a historical record with no login | DECIDED (2026-12-15, ticket owner) | Yes. What happens when such a trainee is enrolled again belongs to enrollment (F-7) |

## 8. Findings

| ID | Finding | Severity | Suggested action |
|----|---------|----------|------------------|
| F-1 | No unit tests (2026-12-10) | FIXED | 60 tests |
| F-2 | Row level security off (2026-12-10) | FIXED | — |
| F-3 | A footer word in any cell ended the table (2026-12-10) | FIXED | Re-checked: Files 1 to 8 give their expected rows |
| F-4 | Long last name broke the insert (2026-12-10) | FIXED | Re-checked: 90 letters import, username 96 characters |
| F-9 | Beneficiary names split wrongly (2026-12-10) | FIXED | Re-checked with File 8 (TC-15) |
| F-6 | Unrelated files in the working copy (2026-12-10) | DONE | None in the PR |
| F-5 | Test file documents out of date: File 4 expected CSV (4 extra warnings), File 5 (PWD Y/N shown as Cleaned), File 8 expected CSV (rows 22 and 26 now warnings, as its README says), File 6 shares names with Files 1 and 4 (UAT-10 shows 5 "Check" rows). `test_xlsxfiles/` is linked from `acceptance.md` but not in the repo | Low | Regenerate the expected CSVs, rename the overlapping File 6 trainees, say where the files live |
| F-7 | Imported accounts carry the well-known default password. They stay switched off (A-06), but if enrollment ever switches one on, it opens with that password | Low | When enrollment switches an imported account on, give it a new password. Outside MP-44 |
| F-8 | The history page number is kept in component state, so a refresh goes back to page 1 | Low | Optional: keep it in the URL like other lists |
| F-10 | Break-it: 2 of 12 breaks not caught by unit tests. Accepting names that start with `=`, `+`, `-` or `@` (`import-row.ts` formula check) and reading `mm/dd/yyyy` dates day first both leave all 60 tests passing. Both behaviours are right end to end (File 3 rows 47 and 50 rejected; File 2 dates) | Low | Add a test for a name starting with `=` and for `03/04/1990` read as 4 March. Not needed for the merge |
| F-11 | The import lock only stops two imports at the same time. A Registrar enrolling a new trainee at the same moment can take the same `first3.last_mcctest` username; the import then fails with 500 and saves nothing | Low | Catch the unique-key error (P2002) and return "try again" |
| F-12 | The 10 MB limit is on the compressed file, and the row limit is checked after ExcelJS has loaded the whole workbook, so a crafted file could use a lot of memory | Low | Admin only. Optional: check the unzipped size before loading |
| E-1 | TECH-02 (byte-order mark) and TECH-03 (enum and trainer column drift; seen here as the import failing on a database built only from migrations) | existing | Already logged |

## 9. Questions for the product owner

1. Should `.xls` be supported (needs a new library), or is "save as `.xlsx`" enough? (A-01)
2. Are rules 1 to 11 right as written? Especially: dates month first, under 15 only a warning, duplicate means same name and birth date. (A-02)

## 10. Release steps still open

1. Review and merge PR #168 into `dev`.
2. PM applies `20261205_clearance_history_kept` then `20261206_data_import_history` on Supabase.
3. A person runs `uat.md` and signs it.
4. Move Jira MP-44 to Done after the merge.

## Earlier audit

The first audit (2026-12-10, `c2fdcab`) found the branch not ready: no unit tests (F-1), row level security off (F-2), footer rule could drop rows (F-3), long last names broke the insert (F-4), beneficiary names split wrongly (F-9). The fixes came in `5ed012b` (2026-12-13). The full report is in the history of this file (`git show 5ed012b:backlogs/admin/data-import/audit-dod.md`).
