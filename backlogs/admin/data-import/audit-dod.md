# Legacy Data Import (MP-44): Definition of Done Audit

| Field | Value |
|-------|-------|
| **Date** | 2026-12-10 |
| **Audited** | Branch `feature/MP44-legacy-data-import` at `c2fdcab` (one commit, pushed, same as `origin`). PR #168 into `dev`, open, no reviews. The working copy also has uncommitted changes that are **not** MP-44 (clearance service and spec, other backlogs, `text.txt`). Lint, type-check, build and tests ran on that working copy; none of those files are in the PR |
| **Compared with** | `origin/dev`. The branch is 1 commit ahead and 0 behind. 16 files changed (+2,706 / -18), 1 migration added (`20261206_data_import_history`). No `package.json` change |
| **Jira status** | In Review (checked 2026-12-10). Sprint 5, which ended 2026-12-07. No comments. Jira has 12 Acceptance Criteria and **no "Definition of Done" section** |
| **How it was run** | A throwaway Postgres 17 in Docker (`mp44-audit-pg`, port 55444): all 23 migrations applied from nothing, then the backend built from this branch run against it with audit users for all 5 roles and the 6 programs from `test_xlsxfiles/README.md`. 98 API checks with a script (every test file row by row against `expected/`), then 11 UAT scenarios in headless Edge on a second, fresh database in the same container. Supabase: read-only checks only. The servers were stopped afterwards; the container still has to be removed (section 5) |
| **Not audited** | Supabase timing. The `.xls` path with a real `.xls` file (only the file header was faked). A very large compressed workbook (memory use). Registrar is the only non-admin role checked in the browser; the other three roles were checked through the API only. The UAT screenshots were overwritten by a second run on a non-empty database (see section 6c) |
| **Definition of Done used** | The 12 Jira Acceptance Criteria (DI-1 to DI-12 in the backlog), the backlog `acceptance.md` with test cases TC-01 to TC-14, `uat.md` (11 scenarios), the test files in `test_xlsxfiles/` and the project audit checklist (tests, database, security, hygiene) |

## Verdict

**Not ready to merge as it stands, but close. The importer works: every test file gives the expected result, the import is all or nothing, and only Admin gets in. Four things should be fixed first, and the product owner still has to answer the open rules.**

1. **No unit tests for about 1,850 lines of new backend code** (F-1). The 385 passing tests are the project's existing ones.
2. **Row level security is off on the new table** (F-2). Every one of the 46 tables on Supabase has it on, and the last two migrations that added a table turned it on. One line in the migration.
3. **Beneficiary names are split wrongly and silently** (F-9). File 8: 16 of 20 beneficiaries would be saved with the wrong first and last name ("Ana Dela Cruz" becomes first "Ana Dela", last "Cruz"), with no warning.
4. **A trainee row with a cell that starts with "Total", "Legend", "Prepared by", "Approved by" or "Noted by" ends the table** (F-3). All rows below it are dropped without a message: not imported, not rejected, not counted.
5. **The product owner has not confirmed rules 1 to 11, `.xls`, or the login gap for re-enrolled imported trainees** (D-1 to D-5, all OPEN). DI-1 stays PARTIAL until `.xls` is decided.
6. **The test files' documents are out of date in three places** (F-5). The code is right; the expected CSVs and README need fixing, or the next tester will think the code is wrong.
7. **Release steps open:** PR review and merge, `uat.md` sign-off by a person, PM applies the migration on Supabase (`20261205_clearance_history_kept` is also not applied yet).

## 1. Engineering checks

| # | Check | Result |
|---|-------|--------|
| 1 | Backend `eslint` (whole project, no fix) | PASS, 0 problems |
| 2 | Backend `tsc --noEmit` and `nest build` | PASS |
| 3 | Backend `jest` | PASS, 385 of 385 (28 suites). **None cover the new code** (F-1) |
| 4 | `prisma validate` | PASS |
| 5 | Frontend `eslint .` | PASS, 0 problems |
| 6 | Frontend `tsc -b` and `vite build` | PASS. Bundle size warning is existing |
| 7 | New dependencies | None. `exceljs` was already in the project |
| 8 | `npm audit` | Not re-run: no `package.json` or lock file changed |
| 9 | Break-it check | NOT RUN: there are no unit tests to break |

## 2. Migration and database

| # | Check | Result |
|---|-------|--------|
| 10 | Migrations added compared with `origin/dev` | PASS. Exactly 1 |
| 11 | All 23 migrations applied to an empty database | PASS, 0 errors (byte-order mark of `0_init` stripped in memory, TECH-02) |
| 12 | Database from migrations compared with `schema.prisma` | PASS for the new table (0 differences). The 3 enums and 5 trainer columns that differ are existing (TECH-03) |
| 13 | Upgrade on existing data | PASS by design: the migration only creates a new table and its triggers. It changes no existing table or row |
| 14 | Foreign key | PASS. `imported_by` → `users`, delete blocked (NO ACTION) |
| 15 | Index for the history list | PASS. `(imported_at DESC, id DESC)`, matches the query order |
| 16 | History cannot be changed | PASS. UPDATE, DELETE and TRUNCATE are refused by `refuse_history_change` (from `20261201_competency_setup`, so it must be applied after that one) |
| 17 | Row level security on `data_import_history` | **FAIL** (F-2). Off. Supabase has it on for all 46 tables; `20261201` and `20261202` enabled it on their new tables |
| 18 | Supabase: migration applied | Not yet (`migrate status`: `20261205_clearance_history_kept` and `20261206_data_import_history` pending). Expected: the PM applies it |
| 19 | Supabase: imported trainees present | 0 (read-only count). Nothing from this audit was written there |

## 3. Evidence from real use

None. The migration is not on Supabase, so the feature has not been used on the shared database.

## 4. Acceptance Criteria

Numbered as in Jira. The backlog uses DI-1 to DI-12 in the same order and the same wording, so the two sources agree.

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| DI-1 | Upload `.xlsx` / `.xls` from the import page | PARTIAL (D-1) | `.xlsx` works in the browser and API. `.xls` is refused with a "Save as .xlsx" message. CSV, PDF, a CSV renamed to `.xlsx`, an empty file, a corrupt zip, an empty workbook and a file over 10 MB are all refused with a clear message |
| DI-2 | Parse the file and map columns | PASS | Files 1, 5, 6 and 7: every row is where the expected CSV puts it. File 5's renamed headers map, `Facebook Account` and `Notes` are listed as not imported, the `Notes` sheet is not read |
| DI-3 | Clean: whitespace, dates, casing | PASS | File 2: all 100 rows match (20 valid, 74 cleaned, 6 rejected) |
| DI-4 | Validate each row against the database before insert | PASS | File 3: all 100 rows match (22 rejected, 11 warnings). One gap: a last name over about 88 letters passes the check but breaks the insert (F-4) |
| DI-5 | Preview with ready and flagged rows and clear reasons | PASS | Browser: counts, tabs and a reason on every flagged row |
| DI-6 | One transaction, nothing saved if it fails | PASS | A failure forced on the last insert (beneficiaries): 500, no user, trainee or history row added. Two confirms of the same file at once: one 201, one 400, the rows added once |
| DI-7 | Download the rejected rows with the reason | PASS | File 3: 22 rows, each with a reason, no formula cells; `=HYPERLINK(...)` and `+1+2` are text |
| DI-8 | Students already in the system are flagged, not duplicated | PASS | File 4 after File 1: 15 already in the system, 3 repeated in the file, +82, nobody stored twice |
| DI-9 | Status from system records, not from a column | PASS | After giving the File 1 trainees a DROPPED enrollment in the test database, File 1 shows "Dropped in AUDIT BATCH 71 (AUTOCAD)" for all 92. REMARKS created or changed no enrollment |
| DI-10 | Admin only, others 403 | PASS | All 4 endpoints: no token 401; Registrar, Encoder, Trainer and Trainee 403. Registrar in the browser is sent to `/403` |
| DI-11 | 1,000+ rows without timeout | PASS | 1,200 rows: preview 0.1 s, import 1.3 s (local database, not Supabase) |
| DI-12 | History: who, when, inserted, rejected | PASS | File 1: 92 / 8, File 4: 82 / 18, with admin name, time and file name. The rows cannot be changed or deleted |

**Totals: 11 PASS, 1 PARTIAL, 0 NOT MET (12).**

### Test cases (run on `c2fdcab`, 2026-12-10)

| TC | Result | Note |
|----|--------|------|
| TC-01 | PASS | 92 ready (89 valid, 3 cleaned), 8 rejected, row 59 skipped, every ready row has start, end, schedule and hours |
| TC-02 | PASS | CSV, PDF, renamed CSV, empty file and empty workbook refused |
| TC-03 | PASS | 94 ready, 6 rejected, every row matches |
| TC-04 | PASS | 22 rejected, 11 warnings, every row matches |
| TC-05 | PASS | +92 exactly; forced failure saves nothing |
| TC-06 | PASS | 22 rows, no formula |
| TC-07 | PASS | 15 / 3 / +82. The preview shows 7 warnings, not 3: rows 27, 33, 74 (same name as a File 1 trainee) and 89 (age) are documented in `acceptance.md` but not in the expected CSV (F-5) |
| TC-08 | PASS | Status shown from the system's enrollment |
| TC-09 | PASS | 97 ready, 3 rejected, 3 skipped. All 97 show as Cleaned, not Valid, because PWD `Y`/`N` is recased (documented, expected CSV not updated, F-5) |
| TC-10 | PASS | API for all 4 roles, browser for Registrar |
| TC-11 | PASS | 1,200 rows |
| TC-12 | PASS | Two entries, right counts, cannot be changed |
| TC-13 | PASS | On a fresh database: 100 ready, no warnings, +100, three trainees checked field by field with their beneficiary. If File 1 is imported first, 2 rows get a same-name warning (F-5) |
| TC-14 | PASS | `WELDING NC II` refused with the program named; nothing inserted |
| TC-15 | FAIL | Added by this audit (File 8, beneficiary name split). Run with the built `parseSheet` and `checkRow`: rows 13 to 28 (16 of 20) split wrongly, 0 warnings. See F-9 |

**Totals: 14 PASS, 1 FAIL (TC-15, added) of 15.**

### UAT (audit run, headless Edge, 2026-12-10, not accepted)

| UAT | Result | Note |
|-----|--------|------|
| 1 | PASS | 92 ready, 8 rejected, row 59 skipped |
| 2 | PASS | 94 ready, 74 cleaned, 6 rejected |
| 3 | PASS | 78 ready, 11 to check, 22 rejected |
| 4 | PASS | "92 trainees imported into AUTOCAD"; history row there after reload |
| 5 | PASS | 15 in the system, 3 repeated, 82 imported |
| 6 | PASS | The "Download rejected rows (22)" button gave `MP44_03_..._rejected_rows.xlsx`: 22 rows, each with a reason, no formula cells, `=HYPERLINK(...)` and `+1+2` as text. Captured in the page, because headless Edge does not save downloads to disk |
| 7 | PASS | 97 ready, 3 rejected, extra columns listed. After Files 1 and 4, 4 rows get a same-name warning, as rule 6 says |
| 8 | PASS | 1,200 rows imported; history lists all four imports with admin, time and counts |
| 9 | PASS | Registrar lands on `/403` |
| 10 | PARTIAL | 100 imported, but 5 rows show "Check" (same name as a File 1 or File 4 trainee, different birth date). The scenario says "nothing flagged". The code is right; the test file is not (F-5) |
| 11 | PASS | Refused: "The program "WELDING NC II" ... is not in the system" |

**Totals: 10 PASS, 1 PARTIAL (UAT-10, test file issue). Audit run only, no user sign-off.**

## 5. Tests run (full inventory)

| Group | Checks | Result |
|-------|--------|--------|
| Security (401 / 403 on 4 endpoints × 5 cases, no password in responses, imported trainee cannot log in, no SQL in the 500 body) | 31 | 31 PASS |
| Bad files | 9 | 9 PASS |
| Preview of Files 1 to 7 against `expected/` | 16 | 14 PASS, 2 differ (File 5 PWD shown as cleaned, File 4 extra same-name warnings; both documented, F-5) |
| TC-14, TC-06, history paging (`page=0`, `limit=101`, `limit=abc` give 400) | 11 | 11 PASS |
| Transaction, forced failure, File 1 confirm, re-confirm refused | 10 | 10 PASS |
| Duplicates, status from the system | 6 | 5 PASS, 1 test setup error fixed and re-run PASS |
| History immutability | 6 | 6 PASS |
| File 6 field by field (3 trainees) | 4 | 4 PASS |
| Two confirms at the same time | 1 | PASS |
| Files 3, 5, 7 confirm; 1,200 rows | 5 | 5 PASS |
| Probes beyond the criteria | 3 | 1 PASS ("Senior High School Graduate" maps), 2 FAIL (F-3, F-4) |
| File 8 beneficiary split, built `parseSheet` + `checkRow` (no database) | 20 | 4 right (controls), 16 wrong, 0 warnings (F-9) |
| Registrar finds an imported trainee in `/registrar/enrollments/search/trainees` | 1 | PASS |
| Unit tests for the new code | 0 | None exist (F-1) |

### Where the test data lived and what was cleaned up

| What | Where | Cleaned up |
|------|-------|------------|
| Audit users, programs, imported trainees, enrollments | Throwaway Docker Postgres `mp44-audit-pg` (databases `mp44` and `uat`, port 55444) | Servers stopped. **Container not removed yet**: the Docker engine stopped answering at cleanup time. Remove it with `docker rm -f -v mp44-audit-pg` once Docker Desktop is running |
| Scripts, generated 1,200-row files, screenshots, downloads | Session scratchpad, outside the repo | Left there; not in the repo |
| Supabase | Read-only: `migrate status`, row level security list, a count of imported trainees (0) | Nothing written |
| Repo | `git grep` for the audit user names: none outside this report | — |

## 6. Definition of Done

| Item | Status |
|------|--------|
| Criteria met | 11 of 12, DI-1 waits for D-1. DI-2 and DI-3 hold for the trainee fields; the beneficiary name is not mapped right (F-9) |
| Unit tests for new code | NOT MET (F-1) |
| Lint, types, build | DONE |
| Migration tested on a fresh database | DONE |
| Security (roles, no sensitive fields, no secrets) | DONE, except row level security (F-2) |
| Test cases run | DONE, 14 of 14 |
| UAT accepted by a person | NOT DONE |
| Code reviewed and merged | NOT DONE (PR #168 open, no review) |
| Migration on Supabase | NOT DONE (PM) |
| Jira and backlog up to date | PARTIAL: `uat.md` still said NOT RUN while `acceptance.md` says the page was checked (updated by this audit) |

## 7. Product owner decisions

Logged in `backlogs/admin/decisions.md`. None of them has been confirmed by the product owner.

| ID | Decision | Status | Code follows it |
|----|----------|--------|-----------------|
| D-1 | `.xls` refused with "save as `.xlsx`" | OPEN | Yes |
| D-2 | Rules 1 to 11 of `acceptance.md` (month-first dates, phone format, under 15 is a warning, duplicate = name + birth date, REMARKS ignored, ...) | OPEN | Yes, checked with Files 1 to 7 |
| D-3 | Imported trainees are inactive user rows with the default password; Registrar finds them when enrolling | DECIDED (team lead, per `acceptance.md`) | Yes |
| D-4 | No batch or enrollment created from the sheet | OPEN | Yes |
| D-5 | A re-enrolled imported trainee cannot log in (enrollment does not switch the account on) | OPEN, for the PM | Gap is real: confirmed in `auth.service.ts:77` |

## 8. Findings

| ID | Finding | Severity | Suggested action |
|----|---------|----------|------------------|
| F-1 | No unit tests for `import-row.ts`, `import-sheet.ts`, `data-import.service.ts` or the controller (about 1,850 lines) | Medium | Add specs for the row checks, header mapping, footer and skip rules, duplicate classification and the controller's file check, then a break-it run |
| F-2 | `data_import_history` has row level security off; all 46 Supabase tables have it on | Medium | Add `ALTER TABLE "data_import_history" ENABLE ROW LEVEL SECURITY;` to the migration before the PM applies it |
| F-3 | `import-sheet.ts:486`: any cell in a row starting with "Total", "Legend", "Prepared by", "Approved by", "Noted by" or "End of batch" ends the table. A street "Total Village" made the whole file "No trainee rows were found"; in a longer file every row below would be dropped without a message | Medium | Only treat a row as the footer when it has no trainee name, or look only at the first columns |
| F-9 | `import-row.ts:359` `splitName`: with no middle initial, every word but the last becomes the first name. Surname prefixes (Dela, Delos, Del, De la, San, Sta., Sto.), suffixes (Jr., III), "LN, FN" order and a one-word name all come out wrong, and the row gets no warning. File 8: 16 of 20 wrong, e.g. "Ana Dela Cruz" → "Ana Dela" / "Cruz", "Pedro Santos Jr." → "Pedro Santos" / "Jr.", "Maria" → last name blank | Medium | Treat the prefixes (one and two words) as part of the last name; keep Jr., Sr., II, III, IV with the last name; read "LN, FN" when there is a comma; when the split is still unsure (one word, or three or more words with no initial and no prefix) add a warning naming the split, e.g. "Beneficiary read as first 'Juan Bautista', last 'Reyes'; check the name". Unit tests for every File 8 row |
| F-4 | `data-import.service.ts:455`: the username `abc.<last name>_mcctest` is not shortened. A last name over about 88 letters passes the preview but the import fails with 500 (users.system_id is 100 characters). Nothing is saved | Low | Cut the username to 100 characters, or reject the row in the preview |
| F-5 | Test file documents out of date: File 4 expected CSV says 3 warnings (code gives 7, as `acceptance.md` notes); File 5 expected CSV says VALID (code says CLEANED for PWD Y/N); README says File 6 has no overlap with File 1, but 2 names overlap (5 with Files 1 and 4), so UAT-10 shows 5 "Check" rows. `test_xlsxfiles/` is linked from `acceptance.md` but not in the repo; File 7 is not mentioned in `acceptance.md` | Low | Regenerate the expected CSVs and fix the README, or rename the overlapping File 6 trainees; say where the files live |
| F-6 | The working copy has unrelated uncommitted changes and a stray `text.txt` | Low | Keep them out of this PR |
| F-7 | Imported accounts carry the well-known default password; if one is switched on, it opens with it | Low (D-3, D-5) | Decide with D-5: force a new password when the account is switched on |
| F-8 | History page number is kept in component state, so a refresh goes back to page 1 | Low | Optional: keep it in the URL like other lists |
| E-1 | TECH-02 (byte-order mark) and TECH-03 (enum and trainer column drift) | existing | Already logged |

## 9. Questions for the product owner

1. Should `.xls` be supported (needs a new library), or is "save as `.xlsx`" enough? (D-1)
2. Are rules 1 to 11 right as written? Especially: dates month first, under 15 only a warning, duplicate means same name and birth date. (D-2)
3. When the Registrar enrolls an imported trainee, should the account be switched on and given a new password? (D-5)

## 10. Release steps still open

1. Fix F-1, F-2, F-3 and F-9 (F-2 before the PM applies the migration).
2. Review and merge PR #168 into `dev`.
3. PM applies `20261205_clearance_history_kept` then `20261206_data_import_history` on Supabase.
4. A person runs `uat.md` and signs it.
5. Move Jira MP-44 to Done after the merge; it is still in Sprint 5, which has ended.

## 11. Follow-up (2026-12-13)

Fixes for the findings in section 8, made after this audit on the same branch. Not a re-audit: the API and browser runs above were not repeated.

| ID | Status | What changed |
|----|--------|--------------|
| F-1 | FIXED | `import-row.spec.ts` and `data-import.spec.ts`: 60 tests for the row checks, the beneficiary split, header mapping, blank and footer rows, duplicates and status from the system, confirm (switched-off accounts, history counts, username length), the file check and Admin-only access. Break-it check: undoing each fix below makes at least one test fail |
| F-2 | FIXED | `ALTER TABLE "data_import_history" ENABLE ROW LEVEL SECURITY;` added to `20261206_data_import_history`, which is still not on Supabase |
| F-3 | FIXED | A footer word ends the table only when it is in the No. or name columns or in a column that is not imported, and the row has no birth date and no contact number. "Total Village" as a street, "Legend Homes" as a barangay and a trainee surnamed "Legend" are read as trainees |
| F-4 | FIXED | The last name part of the username is cut to 84 characters, so the username with a number still fits in 100 |
| F-9 | FIXED, TC-15 to re-run | Surname prefixes (De, Del, Dela, De la, De los, Delos, San, Sta., Sto., ...) and Jr., Sr., II, III, IV stay with the last name; "LN, FN" is read last name first; the casing of each part is fixed ("Maria de luna" -> last name "De Luna"); a one-word name, two given names with no initial, or more than one word after the prefix ("Rosa de Luna Reyes", where "de Luna" may be the middle name) is imported with the warning "Beneficiary read as first '...', last '...'; check the name". File 8 is not in the shared test folder, so it was checked with unit tests built from the examples in F-9 |
| F-5 | OPEN | The test files and expected CSVs live outside the repository; not changed |
| F-6 | DONE | No unrelated files in the PR |
| F-7, F-8 | OPEN | Wait for D-5; F-8 optional |

The six test files give the same result for every row as before the fixes, and none of their 459 beneficiaries is split differently. Backend lint, type-check, build and all 377 unit tests pass. Trainee last names with spaces ("de la cruz", "DE LUNA") keep their spaces and get their casing fixed; they are never split.
