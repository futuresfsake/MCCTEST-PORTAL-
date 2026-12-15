# MP-44: Legacy Data Import from Excel

Route `/admin/import-data`, `ADMIN` only. Criteria copied from Jira on 2026-11-27. Test with `uat.md`. Test files and per-row expected results are in [test_xlsxfiles/](../../../test_xlsxfiles/README.md) (added 2026-12-02).

**Status key:** NOT VERIFIED means the criterion has not been checked for this file. It does not mean it fails.

---

## Acceptance Criteria

## MP-44: Legacy Data Import — Excel Student Records Ingestion

Jira status on 2026-12-15: **In Progress** (Sprint 5, ended). 12 criteria. **Built, PR #168 open, not merged**. Final audit 2026-12-15 on `5ed012b` ([audit-dod.md](audit-dod.md)): **ready to merge into `dev`**. 11 PASS, 1 PARTIAL (DI-1, `.xls`, decision A-01); test cases 15 of 15 PASS; UAT 10 PASS, 1 PARTIAL (audit run, not accepted by a user). F-1 to F-4 and F-9 fixed and re-checked. Open: A-01 and A-02 (product owner), F-5 (test file documents), F-10 (two weak unit tests). The PM applies the migration to Supabase after the merge.

### Acceptance Criteria

| # | Criteria | Status | Notes |
|---|---|---|---|
| DI-1 | Admin can upload an Excel file (`.xlsx` / `.xls`) from the import page. | PARTIAL | TC-01, TC-02, TC-13. Files 1 and 6. .xlsx passes. An .xls file is refused with a message to save it as .xlsx: the project's Excel library (ExcelJS) cannot read .xls, and adding one that can needs the team's OK |
| DI-2 | The system parses the file and maps columns to the expected database fields. | PASS | TC-01, TC-09, TC-13, TC-14. Files 1, 5 and 6. Every row of Files 1, 5 and 6 matched the expected CSV. Title, trainer block, merged batch cells, two header rows, footer and the second sheet handled |
| DI-3 | Data is cleaned: whitespace trimmed, dates standardized, casing normalized. | PASS | TC-03. File 2. Every row of File 2 matched |
| DI-4 | Each row is validated against database constraints before insertion. | PASS | TC-04. File 3. 22 rejected and 11 warnings in File 3, the same rows as the expected CSV |
| DI-5 | A preview screen shows valid rows (ready to import) and flagged rows (errors/warnings) with clear reasons. | PASS | TC-01, TC-03, TC-04. Files 1 to 3. Checked in the browser with File 3 |
| DI-6 | On confirmation, valid rows are inserted in a single transaction — if the transaction fails, nothing is inserted. | PASS | TC-05, TC-13. Files 1 and 6. A failure forced on the last insert left no user, trainee or history row |
| DI-7 | Rejected/flagged rows can be downloaded as an annotated Excel file showing why each was rejected. | PASS | TC-06. File 3. 22 rows with the reason. The `=HYPERLINK` and `+1+2` names are text cells; the sheet has no formula |
| DI-8 | Duplicate detection: students already in the system are flagged, not duplicated. | PASS | TC-07. File 4, after File 1 is imported. 15 already in the system, 3 repeated in the file, +82 trainees, nobody twice |
| DI-9 | Enrollment status is inferred from existing system records, not from a column in the Excel file. | PASS | TC-08. Files 1 and 4. The preview shows the status from the trainee's latest enrollment in the system. REMARKS creates or changes nothing |
| DI-10 | Only Admin role can access the import page and endpoints; other roles get 403. | PASS | TC-10. No file needed. Registrar, Encoder, Trainer and Trainee get 403 on every endpoint; the page sends the Registrar to /403 |
| DI-11 | Large files (1,000+ rows) are handled without timeout — use streaming or chunked processing if needed. | PASS | TC-11. No test file in `test_xlsxfiles/`; a generated file of 1,200 rows: preview 0.1 s, import 0.8 s by API, 1.5 s and 2.1 s in the browser (local database, 2026-12-15). 10,001 rows are refused with a "split it" message |
| DI-12 | Import history is logged: who imported, when, how many records inserted, how many rejected. | PASS | TC-12. Files 1 and 4. File 1: 92 inserted, 8 not imported. File 4: 82 and 18. The history cannot be changed or deleted |

---

## Test Files

All files are in `test_xlsxfiles/`, with 100 dummy trainee rows each. Files 1 to 4 and 6 use all 40 columns of the MIS template. `test_xlsxfiles/expected/<file>_expected.csv` gives the expected outcome of every row.

| File | Name | Importable | Flagged |
|---|---|---|---|
| File 1 | `MP44_01_batch71_autocad_baseline.xlsx` | 92 | 8 rejected, 1 blank row skipped |
| File 2 | `MP44_02_batch72_css_messy_formatting.xlsx` | 94 (74 after cleaning) | 6 rejected |
| File 3 | `MP44_03_batch73_bpp_validation_errors.xlsx` | 78 (11 with warnings) | 22 rejected |
| File 4 | `MP44_04_batch74_dressmaking_duplicates.xlsx` | 82 (3 with warnings) | 15 already in system, 3 in-file duplicates |
| File 5 | `MP44_05_batch75_eim_layout_variants.xlsx` | 97 | 3 rejected, 3 non-trainee rows skipped |
| File 6 | `MP44_06_batch76_cookery_all_valid.xlsx` | 100 | none (every field valid) |

**Shared precondition:** test database with the five programs listed in `test_xlsxfiles/README.md`, no trainees from these files yet, logged in as an admin test account.

### Rules to confirm with product owner

The importer is not built yet. The expected outcomes assume these rules:

1. Dates of birth are read as `mm/dd/yyyy` (the template header). `25/12/1998` is rejected, not read as `dd/mm`.
2. Phone numbers are normalized to `09XXXXXXXXX`, including numbers without the leading 0 (the template sample `9366965283` is stored that way).
3. A trainee under 15 at training start is a warning, not a rejection.
4. A blank Middle Name is a warning. `users.middle_name` is `NOT NULL`, so it would be stored as an empty string.
5. If the beneficiary columns are only partly filled, the trainee is still imported, without a beneficiary, and the row gets a warning.
6. A duplicate means the same last name, first name and date of birth after cleaning. A shared phone number alone is not a duplicate.
7. REMARKS (COMPLETE / INCOMPLETE / DROPPED) is not used for enrollment status (DI-9). An unknown value is a warning.
8. Religion and Client Type have no column in `trainee` and are ignored, whatever their value.
9. `trainee.employment_type` is required, but the template has no column for it, so it defaults to `NA`.
10. The Trainer's Profile block and SESSION are not imported, so errors in them do not affect trainee rows.
11. If the program in the batch title (for example `BATCH 71 AUTOCAD`) is not in the system, the whole file is refused before the preview.

### How It Was Checked

On a throwaway Postgres 17 outside the repository, then shut down. Nothing was run on Supabase.

- All 23 migrations applied to an empty database. The schema on `dev` plus only `20261206_data_import_history` shows no drift.
- 116 API checks against the built backend, all passed: every role, wrong files (.csv, .pdf, renamed .csv, .xls, empty, over 10 MB), the unknown program, every row of the six test files against `expected/`, the download, the imports, duplicates, the status from the system, a forced failure, two imports of the same file at the same moment (one wins, the other imports nothing), history and paging, and 1,200 rows.
- 20 checks on the real page in headless Edge as Admin and Registrar.
- The 317 existing unit tests pass.

### Decisions Made While Building

| # | Decision | Why |
|---|----------|-----|
| 1 | Rules 1 to 11 above are applied as written | No other answer from the product owner yet |
| 2 | Imported trainees are stored as history: a user row (`first3.lastname_mcctest`, default password) with `is_active = false`, so they cannot log in. The Registrar finds them with the existing trainee search when enrolling | Team lead's call (A-03). The trainee's name is stored on the user row, so the row is still needed. **Decided 2026-12-15 (A-06):** a trainee who is old and not currently enrolled is a historical record with no login account; this is intended. What happens when such a trainee is enrolled again belongs to enrollment, outside MP-44 |
| 3 | No batch or enrollment is created. The training dates, schedule and hours are checked and shown, not saved | DI-9: the status comes from the system's records. Confirmed by the ticket owner on 2026-12-15 (A-04): only the trainee's information is imported for now |
| 4 | A name that matches a trainee in the system with a different date of birth is a warning | Rule 6, and File 4 rows 24 to 26 |
| 5 | Confirm reads and checks the file again, then inserts under a lock, one import at a time | The database may change between preview and confirm |
| 6 | The history keeps the file name and program, and cannot be changed, like the other histories | DI-12 and TC-12 |

### Notes on the Test Files

- File 4: rows copied from File 1 kept their own Age, so the rows already in the system and row 89 also get an "Age does not match" warning. The import counts are not affected.
- File 4 rows 27 (Fernandez Queenie), 33 (Monteclaro Nestor) and 74 (Tan Princess) share a name with a File 1 trainee and get the same-name warning.
- File 5: PWD written as Y / N is shown as cleaned.
- `test_xlsxfiles/` is linked above but is not in the repository.

---

## Test Cases

**Totals (final audit 2026-12-15, `5ed012b`): 15 PASS of 15.** Earlier run (2026-12-10, `c2fdcab`): 14 PASS, 1 FAIL (TC-15).

### TC-01: Upload the template as is (File 1)
- **AC:** DI-1, DI-2, DI-5
- **Priority:** Critical
- **Precondition:** Shared precondition
- **Steps:**
  1. Go to `/admin/import-data` and upload `MP44_01_batch71_autocad_baseline.xlsx`
  2. Check the preview counts and the 8 flagged rows against `expected/MP44_01_..._expected.csv`
  3. Open a valid row and check its training dates, schedule and hours
- **Expected:** 92 rows ready (3 cleaned: phone number restored to `09...`, blank Age computed from DOB, District trimmed and recased), 8 rejected, each naming the missing field. The blank row at Excel row 59 is skipped. Every row gets the batch dates, schedule and hours from the merged cells. The trainer block, totals, signatories and legend are not read as trainees
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS. 92 ready (89 valid, 3 cleaned), 8 rejected, row 59 skipped; every ready row has the batch dates, schedule and hours
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. 92 ready (89 valid, 3 cleaned), 8 rejected, row 59 skipped; every row matches the expected CSV (API and browser)

### TC-02: Reject a file that is not Excel
- **AC:** DI-1
- **Priority:** High
- **Precondition:** Shared precondition
- **Steps:**
  1. Save File 1 as `.csv` and upload it
  2. Upload any `.pdf`
  3. Upload an empty `.xlsx`
- **Expected:** Each upload is refused with a clear message. Nothing reaches the preview
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS. CSV, PDF, renamed CSV, zero-byte file, corrupt zip, empty workbook and a file over 10 MB refused with a message
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. CSV, PDF, renamed CSV, empty file, corrupt zip, `.xls` header, no file and a file over 10 MB refused with a message

### TC-03: Cleaning (File 2)
- **AC:** DI-3, DI-5
- **Priority:** Critical
- **Precondition:** Shared precondition
- **Steps:**
  1. Upload `MP44_02_batch72_css_messy_formatting.xlsx`
  2. Check rows 9 to 82 in the preview against the expected CSV
  3. Check the 6 rejected rows (Excel rows 89, 92, 95, 99, 103, 106)
- **Expected:** 94 rows ready. Names are trimmed with consistent casing, dates use one format, gender, civil status, education and employment map to their allowed values, phones are `09XXXXXXXXX`, a blank PWD means No. The 6 rejected rows say which value could not be read
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS. Every row matches the expected CSV
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. 94 ready (74 cleaned), 6 rejected, every row matches the expected CSV

### TC-04: Database constraint checks (File 3)
- **AC:** DI-4, DI-5
- **Priority:** Critical
- **Precondition:** Shared precondition
- **Steps:**
  1. Upload `MP44_03_batch73_bpp_validation_errors.xlsx`
  2. Compare each flagged row with the expected CSV
- **Expected:** 22 rejected (invalid allowed values, text too long, future DOB, `#VALUE!` cell, finish before start, bad hours, missing required fields including District, name with digits or starting with `=` / `+`). 11 warnings that can still be imported (age mismatch, `#REF!` age, under 15, hours over the program total, unknown REMARKS, blank middle name, and 5 rows with bad beneficiary data, which are imported without a beneficiary). Blank Citizenship becomes FILIPINO. Row 108 has junk Client Type and Religion and is still valid. The bad trainer date, the `N/A` trainer contact and SESSION `NIGTH` cause no errors
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS. Every row matches: 22 rejected, 11 warnings
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. 22 rejected, 11 warnings, every row matches the expected CSV

### TC-05: Insert in one transaction (File 1)
- **AC:** DI-6
- **Priority:** Critical
- **Precondition:** Shared precondition; note the trainee count
- **Steps:**
  1. Upload File 1 and confirm
  2. Check the trainee count
  3. On a fresh test database, upload File 1, make the insert fail partway (for example stop the database or add a conflicting row from a test script after the preview) and confirm
- **Expected:** Step 2: count goes up by exactly 92. Step 3: an error is shown and the count does not change at all
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS. +92 exactly. A failure forced on the beneficiary insert gave 500 and saved no user, trainee or history row
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. +92 trainees and users, all switched off, 1 history row. A failure forced on the beneficiary insert gave 500 (no SQL in the body) and saved no user, trainee or history row

### TC-06: Download rejected rows (File 3)
- **AC:** DI-7
- **Priority:** High
- **Precondition:** File 3 preview is open
- **Steps:**
  1. Download the rejected rows
  2. Open the file in Excel
  3. Look at Excel rows 47 and 50 from the upload
- **Expected:** 22 rows, the original columns plus a reason for each. The `=HYPERLINK(...)` and `+1+2` names show as plain text. Excel does not run them as formulas
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS. 22 rows with a reason, no formula cell; the `=` and `+` names are text (API and browser)
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. 22 rows with a reason, no formula cell; the `=` and `+` names are text (API and browser download)

### TC-07: Duplicate detection (File 4)
- **AC:** DI-8
- **Priority:** Critical
- **Precondition:** File 1 imported (TC-05); note the trainee count
- **Steps:**
  1. Upload `MP44_04_batch74_dressmaking_duplicates.xlsx`
  2. Check rows 9 to 23, 24 to 26, the 3 in-file pairs, row 80 and rows 89 to 90 against the expected CSV
  3. Confirm and check the trainee count
- **Expected:** Rows 9 to 23 are already in the system (15, including 5 that only match after cleaning). Rows 30, 50 and 70 are in-file duplicates. Rows 24 to 26 are warnings: same name, different DOB. Row 80 shares a phone number with row 79 (sibling) but is valid. Rows 89 and 90 were rejected in File 1, so they are imported as new. The count goes up by 82, and no trainee appears twice
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS. 15 in the system, 3 repeated, +82, nobody twice. The preview shows 7 warnings, not 3 (rows 27, 33, 74 same name, 89 age): the expected CSV is out of date (audit F-5)
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. 15 in the system, 3 repeated, +82, nobody twice. 7 warnings (rows 27, 33, 74 same name, 89 age, as noted above); the expected CSV still says 3 (audit F-5)

### TC-08: Enrollment status does not come from the sheet
- **AC:** DI-9
- **Priority:** High
- **Precondition:** TC-07 done
- **Steps:**
  1. Find a File 1 trainee whose REMARKS is DROPPED and check their status
  2. Check the status of the 15 existing trainees from File 4
- **Expected:** Status comes from the trainee's records in the system. REMARKS in the sheet does not set or change it
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS. With a DROPPED enrollment added in the test database, every existing row shows "Dropped in AUDIT BATCH 71 (AUTOCAD)". No enrollment created
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. Before any enrollment: "In the system, no enrollments", no enrollment created. With a DROPPED enrollment added in the test database, all 92 show "Dropped in AUDIT BATCH 71 (AUTOCAD)"

### TC-09: Different column layout (File 5)
- **AC:** DI-2
- **Priority:** High
- **Precondition:** Shared precondition
- **Steps:**
  1. Upload `MP44_05_batch75_eim_layout_variants.xlsx`
  2. Check the column mapping and the preview
- **Expected:** `Surname`, `Given Name`, `Sex`, `Birthdate`, `Mobile No.`, `Brgy.` and the other renamed headers map to the right fields. `Facebook Account` and `Notes` are listed as unmapped and ignored. The 2 blank rows and the `TRANSFERRED FROM BATCH 70` row are skipped, and so is the totals row. The `Notes` sheet is not read. Result: 97 ready, 3 rejected (Feb 30 DOB, missing phone, `Grade 4` education)
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS. 97 ready, 3 rejected, 3 skipped, extra columns listed. All 97 are shown as Cleaned (PWD Y/N), the expected CSV says Valid (audit F-5)
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. 97 ready, 3 rejected, 3 skipped, extra column listed. Rows show as Cleaned (PWD Y/N); the expected CSV says Valid (audit F-5)

### TC-10: Only admin can import
- **AC:** DI-10
- **Priority:** Critical
- **Precondition:** Test accounts for Registrar, Encoder, Trainer and Trainee
- **Steps:**
  1. Open `/admin/import-data` with each account
  2. Call the upload and confirm endpoints directly with each account's token
- **Expected:** The page is blocked and every endpoint returns 403
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS. 4 endpoints: no token 401, Registrar, Encoder, Trainer and Trainee 403. Registrar in the browser goes to /403
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. 4 endpoints: no token 401; Registrar, Encoder, Trainer and Trainee 403. In the browser all four roles land on /403

### TC-11: 1,000+ rows
- **AC:** DI-11
- **Priority:** High
- **Precondition:** A file with 1,000+ rows (not created yet)
- **Steps:**
  1. Upload it and confirm
- **Expected:** No timeout. Preview and insert finish
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS. 1,200 rows: preview 0.1 s, import 1.3 s (local database)
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. 1,200 rows: preview 0.1 s, import 0.8 s (API); 1.5 s and 2.1 s in the browser. Local database

### TC-12: Import history
- **AC:** DI-12
- **Priority:** Medium
- **Precondition:** TC-05 and TC-07 done
- **Steps:**
  1. Open the import history
- **Expected:** Two entries showing the admin, date and time, file name, inserted count and rejected count: File 1 with 92 inserted and 8 rejected, File 4 with 82 inserted and 18 flagged
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS. 92 / 8 and 82 / 18 with admin, time and file. UPDATE, DELETE and TRUNCATE refused
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. One history row per import with admin, time, file, program and counts (92 / 8, 82 / 18). UPDATE, DELETE and TRUNCATE refused; bad paging values give 400

### TC-13: Every field valid (File 6)
- **AC:** DI-1, DI-2, DI-5, DI-6
- **Priority:** Critical
- **Precondition:** Shared precondition; note the trainee count
- **Steps:**
  1. Upload `MP44_06_batch76_cookery_all_valid.xlsx`
  2. Check the preview
  3. Confirm, then open 3 imported trainees and compare every field with the sheet
- **Expected:** 100 ready, 0 flagged, no warnings. The count goes up by exactly 100. Each saved trainee matches the sheet: name, contact, all 5 address parts, gender, place and date of birth, citizenship, mother and father, civil status, PWD, education, employment status and the beneficiary
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS on a fresh database: 100 ready, no warnings, +100, 3 trainees match the sheet field by field. After File 1, 2 rows get a same-name warning (audit F-5)
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. On a database without File 1: 100 ready, no warnings, +100. Excel rows 9, 58 and 108 match the sheet field by field, beneficiary included. After Files 1 and 4, 5 rows get a same-name warning (audit F-5)

### TC-14: Program in the title is not in the system
- **AC:** DI-2, DI-4
- **Priority:** High
- **Precondition:** Shared precondition; a copy of File 6 with the title in cell A5 changed to `BATCH 76 WELDING NC II` (a program that does not exist)
- **Steps:**
  1. Upload the edited copy
- **Expected:** The whole file is refused with a message naming the unknown program. No preview and nothing inserted
- **Result (2026-12-10, `c2fdcab`, audit script on a throwaway database):** PASS. Refused with "WELDING NC II" named; nothing inserted
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. Refused in preview and confirm with "WELDING NC II" named; nothing inserted

### TC-15: Beneficiary name split (File 8)
- **AC:** DI-2, DI-3
- **Priority:** High
- **Precondition:** Shared precondition. `MP44_08_batch78_autocad_beneficiary_names.xlsx` and `expected/MP44_08_beneficiary_name_split.csv` (added 2026-12-10)
- **Steps:**
  1. Upload File 8 and confirm
  2. Compare each saved beneficiary's first, middle and last name with `correct_*` in the split CSV
- **Expected:** 20 imported. Every beneficiary split as `correct_*`: surname prefixes (Dela, Delos, Del, De la, San, Sta., Sto.) and suffixes (Jr., III) stay with the last name, "LN, FN" is read in that order. Rows 22 (full middle name) and 26 (one word) get a warning naming the split. Added by the DoD audit, 2026-12-10
- **Result (2026-12-10, `c2fdcab`, built `parseSheet` and `checkRow`, no database):** FAIL. Rows 13 to 28 (16 of 20) split wrongly, for example "Ana Dela Cruz" as first "Ana Dela", last "Cruz"; no warning on any row (audit F-9)
- **Fix (2026-12-13):** the split now keeps surname prefixes and Jr. / III with the last name, reads "LN, FN", and warns on a one-word name or two given names with no initial. Covered by unit tests built from the examples above (`import-row.spec.ts`). File 8 is not in the shared test folder, so TC-15 is **not re-run yet**
- **Result (2026-12-15, `5ed012b`, final audit, API script and headless Edge on a throwaway database):** PASS. 20 imported. 18 of 20 beneficiaries split exactly as `correct_*`. Row 22 ("Juan Bautista Reyes") is saved as first "Juan Bautista", last "Reyes" with the "check the name" warning, as expected. "Mark De la Peña" keeps "De la" as typed (mixed casing is kept), where the CSV writes "De La". Rows 22 and 26 have the warning
