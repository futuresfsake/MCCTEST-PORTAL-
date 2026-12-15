# UAT: Legacy Data Import

| Field | Value |
|---|---|
| **Tickets** | MP-44 |
| **Written** | 2026-11-27, from the acceptance criteria and test cases. Updated 2026-12-02 with test files |
| **Result** | 11 scenarios. Final audit run 2026-12-15 on `5ed012b`, headless Edge, throwaway database: 10 PASS, 1 PARTIAL (UAT-MP-44-10, test file issue). Earlier audit run 2026-12-10 on `c2fdcab`: the same. **Not accepted by a user** |

Run these on a test environment with test accounts. Do not create test data on the shared database. Mark each **PASS**, **FAIL** or **BLOCKED** and sign with name and date.

Test files are in `test_xlsxfiles/` (see its `README.md`). The expected outcome of every row is in `test_xlsxfiles/expected/`. Run the scenarios in order: UAT-MP-44-5 needs File 1 already imported.

| UAT | As | Do this | You should see | Result | Tester and date |
|---|---|---|---|---|---|
| UAT-MP-44-1 | Admin | Upload `MP44_01_batch71_autocad_baseline.xlsx` (the MIS template layout) | Preview with 92 rows ready and 8 rejected, each naming the missing field. The blank row, trainer block, totals and signatories are not listed as trainees | PASS: 92 ready, 8 rejected, row 59 skipped | Audit run 2026-12-15 (not a sign-off) |
| UAT-MP-44-2 | Admin | Upload `MP44_02_batch72_css_messy_formatting.xlsx` | 94 rows ready with names, dates, phone numbers and dropdown values cleaned up. 6 rejected with the value that could not be read | PASS: 94 ready, 74 cleaned, 6 rejected | Audit run 2026-12-15 (not a sign-off) |
| UAT-MP-44-3 | Admin | Upload `MP44_03_batch73_bpp_validation_errors.xlsx` | 22 rejected and 11 warnings, each with a clear reason. Mistakes in the trainer block and SESSION cause no errors | PASS: 78 ready, 11 to check, 22 rejected | Audit run 2026-12-15 (not a sign-off) |
| UAT-MP-44-4 | Admin | Confirm the File 1 import | Only the 92 valid rows are added | PASS: "92 trainees imported into AUTOCAD"; history row there after reload | Audit run 2026-12-15 (not a sign-off) |
| UAT-MP-44-5 | Admin | Upload `MP44_04_batch74_dressmaking_duplicates.xlsx`, then confirm | 15 trainees flagged as already in the system and 3 as repeated in the file. None are added twice. 82 are added | PASS: 15 in the system, 3 repeated, 82 imported | Audit run 2026-12-15 (not a sign-off) |
| UAT-MP-44-6 | Admin | From the File 3 preview, download the rejected rows and open the file in Excel | 22 rows, each with its reason. The names starting with `=` and `+` show as plain text | PASS: 22 rows with a reason, no formula, `=`/`+` names as text | Audit run 2026-12-15 (not a sign-off) |
| UAT-MP-44-7 | Admin | Upload `MP44_05_batch75_eim_layout_variants.xlsx` (renamed and reordered columns, extra columns, a second sheet) | Columns are matched correctly, extra columns are ignored, and the `Notes` sheet is not read. 97 ready, 3 rejected | PASS: 97 ready, 3 rejected, 3 skipped, extra column listed | Audit run 2026-12-15 (not a sign-off) |
| UAT-MP-44-8 | Admin | Import 1,000 rows and open the import history | No timeout. History shows who, when and the counts for every import (File 1: 92 inserted, 8 rejected; File 4: 82 inserted, 18 flagged) | PASS: 1,200 rows imported (preview 1.5 s, import 2.1 s); history lists every import with counts | Audit run 2026-12-15 (not a sign-off) |
| UAT-MP-44-9 | Registrar | Open the import page | Access is blocked | PASS: Registrar sent to /403 (Encoder, Trainer and Trainee too) | Audit run 2026-12-15 (not a sign-off) |
| UAT-MP-44-10 | Admin | Upload `MP44_06_batch76_cookery_all_valid.xlsx` and confirm | All 100 rows ready with nothing flagged. All 100 are added and match the sheet | PARTIAL: 100 imported and match the sheet, but 5 rows show Check: same name as a File 1 or 4 trainee with another birth date. Code right, test file wrong (audit F-5) | Audit run 2026-12-15 (not a sign-off) |
| UAT-MP-44-11 | Admin | Change the title of a copy of File 6 to `BATCH 76 WELDING NC II` and upload it | The file is refused because the program does not exist. Nothing is added | PASS: Refused, program named, nothing added | Audit run 2026-12-15 (not a sign-off) |
