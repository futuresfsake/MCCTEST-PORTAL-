# MP-44: Legacy Data Import from Excel

Route `/admin/import-data`, `ADMIN` only. Criteria copied from Jira on 2026-11-27. Test with `uat.md`. Test files and per-row expected results are in [test_xlsxfiles/](../../../test_xlsxfiles/README.md) (added 2026-12-02).

**Status key:** NOT VERIFIED means the criterion has not been checked for this file. It does not mean it fails.

---

## Acceptance Criteria

## MP-44: Legacy Data Import — Excel Student Records Ingestion

Jira status on 2026-12-02: **In Progress** (Sprint 5). 12 criteria.

### Acceptance Criteria

| # | Criteria | Status | Notes |
|---|---|---|---|
| DI-1 | Admin can upload an Excel file (`.xlsx` / `.xls`) from the import page. | NOT VERIFIED | TC-01, TC-02, TC-13. Files 1 and 6 |
| DI-2 | The system parses the file and maps columns to the expected database fields. | NOT VERIFIED | TC-01, TC-09, TC-13, TC-14. Files 1, 5 and 6 |
| DI-3 | Data is cleaned: whitespace trimmed, dates standardized, casing normalized. | NOT VERIFIED | TC-03. File 2 |
| DI-4 | Each row is validated against database constraints before insertion. | NOT VERIFIED | TC-04. File 3 |
| DI-5 | A preview screen shows valid rows (ready to import) and flagged rows (errors/warnings) with clear reasons. | NOT VERIFIED | TC-01, TC-03, TC-04. Files 1 to 3 |
| DI-6 | On confirmation, valid rows are inserted in a single transaction — if the transaction fails, nothing is inserted. | NOT VERIFIED | TC-05, TC-13. Files 1 and 6 |
| DI-7 | Rejected/flagged rows can be downloaded as an annotated Excel file showing why each was rejected. | NOT VERIFIED | TC-06. File 3 |
| DI-8 | Duplicate detection: students already in the system are flagged, not duplicated. | NOT VERIFIED | TC-07. File 4, after File 1 is imported |
| DI-9 | Enrollment status is inferred from existing system records, not from a column in the Excel file. | NOT VERIFIED | TC-08. Files 1 and 4 |
| DI-10 | Only Admin role can access the import page and endpoints; other roles get 403. | NOT VERIFIED | TC-10. No file needed |
| DI-11 | Large files (1,000+ rows) are handled without timeout — use streaming or chunked processing if needed. | NOT VERIFIED | TC-11. **No test file yet**: the five files have 100 rows each |
| DI-12 | Import history is logged: who imported, when, how many records inserted, how many rejected. | NOT VERIFIED | TC-12. Files 1 and 4 |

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

---

## Test Cases

### TC-01: Upload the template as is (File 1)
- **AC:** DI-1, DI-2, DI-5
- **Priority:** Critical
- **Precondition:** Shared precondition
- **Steps:**
  1. Go to `/admin/import-data` and upload `MP44_01_batch71_autocad_baseline.xlsx`
  2. Check the preview counts and the 8 flagged rows against `expected/MP44_01_..._expected.csv`
  3. Open a valid row and check its training dates, schedule and hours
- **Expected:** 92 rows ready (3 cleaned: phone number restored to `09...`, blank Age computed from DOB, District trimmed and recased), 8 rejected, each naming the missing field. The blank row at Excel row 59 is skipped. Every row gets the batch dates, schedule and hours from the merged cells. The trainer block, totals, signatories and legend are not read as trainees

### TC-02: Reject a file that is not Excel
- **AC:** DI-1
- **Priority:** High
- **Precondition:** Shared precondition
- **Steps:**
  1. Save File 1 as `.csv` and upload it
  2. Upload any `.pdf`
  3. Upload an empty `.xlsx`
- **Expected:** Each upload is refused with a clear message. Nothing reaches the preview

### TC-03: Cleaning (File 2)
- **AC:** DI-3, DI-5
- **Priority:** Critical
- **Precondition:** Shared precondition
- **Steps:**
  1. Upload `MP44_02_batch72_css_messy_formatting.xlsx`
  2. Check rows 9 to 82 in the preview against the expected CSV
  3. Check the 6 rejected rows (Excel rows 89, 92, 95, 99, 103, 106)
- **Expected:** 94 rows ready. Names are trimmed with consistent casing, dates use one format, gender, civil status, education and employment map to their allowed values, phones are `09XXXXXXXXX`, a blank PWD means No. The 6 rejected rows say which value could not be read

### TC-04: Database constraint checks (File 3)
- **AC:** DI-4, DI-5
- **Priority:** Critical
- **Precondition:** Shared precondition
- **Steps:**
  1. Upload `MP44_03_batch73_bpp_validation_errors.xlsx`
  2. Compare each flagged row with the expected CSV
- **Expected:** 22 rejected (invalid allowed values, text too long, future DOB, `#VALUE!` cell, finish before start, bad hours, missing required fields including District, name with digits or starting with `=` / `+`). 11 warnings that can still be imported (age mismatch, `#REF!` age, under 15, hours over the program total, unknown REMARKS, blank middle name, and 5 rows with bad beneficiary data, which are imported without a beneficiary). Blank Citizenship becomes FILIPINO. Row 108 has junk Client Type and Religion and is still valid. The bad trainer date, the `N/A` trainer contact and SESSION `NIGTH` cause no errors

### TC-05: Insert in one transaction (File 1)
- **AC:** DI-6
- **Priority:** Critical
- **Precondition:** Shared precondition; note the trainee count
- **Steps:**
  1. Upload File 1 and confirm
  2. Check the trainee count
  3. On a fresh test database, upload File 1, make the insert fail partway (for example stop the database or add a conflicting row from a test script after the preview) and confirm
- **Expected:** Step 2: count goes up by exactly 92. Step 3: an error is shown and the count does not change at all

### TC-06: Download rejected rows (File 3)
- **AC:** DI-7
- **Priority:** High
- **Precondition:** File 3 preview is open
- **Steps:**
  1. Download the rejected rows
  2. Open the file in Excel
  3. Look at Excel rows 47 and 50 from the upload
- **Expected:** 22 rows, the original columns plus a reason for each. The `=HYPERLINK(...)` and `+1+2` names show as plain text. Excel does not run them as formulas

### TC-07: Duplicate detection (File 4)
- **AC:** DI-8
- **Priority:** Critical
- **Precondition:** File 1 imported (TC-05); note the trainee count
- **Steps:**
  1. Upload `MP44_04_batch74_dressmaking_duplicates.xlsx`
  2. Check rows 9 to 23, 24 to 26, the 3 in-file pairs, row 80 and rows 89 to 90 against the expected CSV
  3. Confirm and check the trainee count
- **Expected:** Rows 9 to 23 are already in the system (15, including 5 that only match after cleaning). Rows 30, 50 and 70 are in-file duplicates. Rows 24 to 26 are warnings: same name, different DOB. Row 80 shares a phone number with row 79 (sibling) but is valid. Rows 89 and 90 were rejected in File 1, so they are imported as new. The count goes up by 82, and no trainee appears twice

### TC-08: Enrollment status does not come from the sheet
- **AC:** DI-9
- **Priority:** High
- **Precondition:** TC-07 done
- **Steps:**
  1. Find a File 1 trainee whose REMARKS is DROPPED and check their status
  2. Check the status of the 15 existing trainees from File 4
- **Expected:** Status comes from the trainee's records in the system. REMARKS in the sheet does not set or change it

### TC-09: Different column layout (File 5)
- **AC:** DI-2
- **Priority:** High
- **Precondition:** Shared precondition
- **Steps:**
  1. Upload `MP44_05_batch75_eim_layout_variants.xlsx`
  2. Check the column mapping and the preview
- **Expected:** `Surname`, `Given Name`, `Sex`, `Birthdate`, `Mobile No.`, `Brgy.` and the other renamed headers map to the right fields. `Facebook Account` and `Notes` are listed as unmapped and ignored. The 2 blank rows and the `TRANSFERRED FROM BATCH 70` row are skipped, and so is the totals row. The `Notes` sheet is not read. Result: 97 ready, 3 rejected (Feb 30 DOB, missing phone, `Grade 4` education)

### TC-10: Only admin can import
- **AC:** DI-10
- **Priority:** Critical
- **Precondition:** Test accounts for Registrar, Encoder, Trainer and Trainee
- **Steps:**
  1. Open `/admin/import-data` with each account
  2. Call the upload and confirm endpoints directly with each account's token
- **Expected:** The page is blocked and every endpoint returns 403

### TC-11: 1,000+ rows
- **AC:** DI-11
- **Priority:** High
- **Precondition:** A file with 1,000+ rows (not created yet)
- **Steps:**
  1. Upload it and confirm
- **Expected:** No timeout. Preview and insert finish

### TC-12: Import history
- **AC:** DI-12
- **Priority:** Medium
- **Precondition:** TC-05 and TC-07 done
- **Steps:**
  1. Open the import history
- **Expected:** Two entries showing the admin, date and time, file name, inserted count and rejected count: File 1 with 92 inserted and 8 rejected, File 4 with 82 inserted and 18 flagged

### TC-13: Every field valid (File 6)
- **AC:** DI-1, DI-2, DI-5, DI-6
- **Priority:** Critical
- **Precondition:** Shared precondition; note the trainee count
- **Steps:**
  1. Upload `MP44_06_batch76_cookery_all_valid.xlsx`
  2. Check the preview
  3. Confirm, then open 3 imported trainees and compare every field with the sheet
- **Expected:** 100 ready, 0 flagged, no warnings. The count goes up by exactly 100. Each saved trainee matches the sheet: name, contact, all 5 address parts, gender, place and date of birth, citizenship, mother and father, civil status, PWD, education, employment status and the beneficiary

### TC-14: Program in the title is not in the system
- **AC:** DI-2, DI-4
- **Priority:** High
- **Precondition:** Shared precondition; a copy of File 6 with the title in cell A5 changed to `BATCH 76 WELDING NC II` (a program that does not exist)
- **Steps:**
  1. Upload the edited copy
- **Expected:** The whole file is refused with a message naming the unknown program. No preview and nothing inserted
