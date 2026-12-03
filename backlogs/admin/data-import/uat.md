# UAT: Legacy Data Import

| Field | Value |
|---|---|
| **Tickets** | MP-44 |
| **Written** | 2026-11-27, from the acceptance criteria and test cases. Updated 2026-12-02 with test files |
| **Result** | 11 scenarios, **NOT RUN** |

Run these on a test environment with test accounts. Do not create test data on the shared database. Mark each **PASS**, **FAIL** or **BLOCKED** and sign with name and date.

Test files are in `test_xlsxfiles/` (see its `README.md`). The expected outcome of every row is in `test_xlsxfiles/expected/`. Run the scenarios in order: UAT-MP-44-5 needs File 1 already imported.

| UAT | As | Do this | You should see | Result | Tester and date |
|---|---|---|---|---|---|
| UAT-MP-44-1 | Admin | Upload `MP44_01_batch71_autocad_baseline.xlsx` (the MIS template layout) | Preview with 92 rows ready and 8 rejected, each naming the missing field. The blank row, trainer block, totals and signatories are not listed as trainees | NOT RUN | |
| UAT-MP-44-2 | Admin | Upload `MP44_02_batch72_css_messy_formatting.xlsx` | 94 rows ready with names, dates, phone numbers and dropdown values cleaned up. 6 rejected with the value that could not be read | NOT RUN | |
| UAT-MP-44-3 | Admin | Upload `MP44_03_batch73_bpp_validation_errors.xlsx` | 22 rejected and 11 warnings, each with a clear reason. Mistakes in the trainer block and SESSION cause no errors | NOT RUN | |
| UAT-MP-44-4 | Admin | Confirm the File 1 import | Only the 92 valid rows are added | NOT RUN | |
| UAT-MP-44-5 | Admin | Upload `MP44_04_batch74_dressmaking_duplicates.xlsx`, then confirm | 15 trainees flagged as already in the system and 3 as repeated in the file. None are added twice. 82 are added | NOT RUN | |
| UAT-MP-44-6 | Admin | From the File 3 preview, download the rejected rows and open the file in Excel | 22 rows, each with its reason. The names starting with `=` and `+` show as plain text | NOT RUN | |
| UAT-MP-44-7 | Admin | Upload `MP44_05_batch75_eim_layout_variants.xlsx` (renamed and reordered columns, extra columns, a second sheet) | Columns are matched correctly, extra columns are ignored, and the `Notes` sheet is not read. 97 ready, 3 rejected | NOT RUN | |
| UAT-MP-44-8 | Admin | Import 1,000 rows and open the import history | No timeout. History shows who, when and the counts for every import (File 1: 92 inserted, 8 rejected; File 4: 82 inserted, 18 flagged) | NOT RUN (1,000-row file not made yet) | |
| UAT-MP-44-9 | Registrar | Open the import page | Access is blocked | NOT RUN | |
| UAT-MP-44-10 | Admin | Upload `MP44_06_batch76_cookery_all_valid.xlsx` and confirm | All 100 rows ready with nothing flagged. All 100 are added and match the sheet | NOT RUN | |
| UAT-MP-44-11 | Admin | Change the title of a copy of File 6 to `BATCH 76 WELDING NC II` and upload it | The file is refused because the program does not exist. Nothing is added | NOT RUN | |
