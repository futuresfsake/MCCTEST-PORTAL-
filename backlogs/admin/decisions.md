# Admin Decision Log

A record of decisions that affect Admin pages, with the reason for each, so the team can check later why something was built the way it was. Same format as `backlogs/registrar/decisions.md`.

**How to add an entry:** give it the next ID, add a row to the index, and never delete an old entry. If a decision changes, set the old one to `SUPERSEDED` and name the new ID.

**Status values:** `DECIDED` (final), `OPEN` (recorded, choice still to be made or confirmed), `SUPERSEDED` (replaced by a later entry).

---

## Index

| ID | Date | Ticket | Decision | Status |
|----|------|--------|----------|--------|
| A-01 | 2026-12-06 | MP-44 | `.xls` files are refused with a message to save as `.xlsx` | OPEN |
| A-02 | 2026-12-02 | MP-44 | Import rules 1 to 11 in `admin/data-import/acceptance.md` are applied as written | OPEN |
| A-03 | 2026-12-06 | MP-44 | Imported trainees are stored as inactive user rows with the default password | DECIDED |
| A-04 | 2026-12-06 | MP-44 | No batch or enrollment is created from the sheet; only the trainee's information is imported | DECIDED (confirmed 2026-12-15) |
| A-05 | 2026-12-06 | MP-44 | A re-enrolled imported trainee cannot log in yet | SUPERSEDED by A-06 |
| A-06 | 2026-12-15 | MP-44 | An imported trainee who is old and not currently enrolled is a historical record with no login account | DECIDED |

---

## A-01. MP-44 refuses `.xls`

- **Date:** 2026-12-06
- **Who decided:** Developer, pending the team's OK
- **Decision:** An `.xls` file is refused with a message to save it as `.xlsx`.
- **Reason:** The project's Excel library (ExcelJS) cannot read `.xls`; adding one needs the team's OK.
- **Recorded in:** `admin/data-import/acceptance.md` (DI-1), PR #168
- **Status:** OPEN. Jira DI-1 asks for `.xls`, so DI-1 stays PARTIAL until the product owner accepts this or asks for `.xls` support.

## A-02. MP-44 import rules 1 to 11

- **Date:** 2026-12-02
- **Who decided:** Not confirmed. Written as proposals with the test files
- **Decision:** Dates are month first; phones are stored as `09XXXXXXXXX`; under 15 is a warning; a blank middle name is a warning; a partly filled beneficiary is dropped with a warning; a duplicate is the same last name, first name and birth date; REMARKS is not used for the status; Religion and Client Type are ignored; employment type defaults to `NA`; the trainer block and SESSION are not imported; an unknown program in the title refuses the file.
- **Reason:** No answer from the product owner yet.
- **Recorded in:** `admin/data-import/acceptance.md` ("Rules to confirm with product owner")
- **Status:** OPEN. The code follows all 11 (audit 2026-12-10).

## A-03. MP-44 imported trainees are inactive accounts

- **Date:** 2026-12-06
- **Who decided:** Team lead
- **Decision:** Each imported trainee gets a user row (`first3.lastname_mcctest`, default password) with `is_active = false`, so they cannot log in. The Registrar finds them with the existing trainee search when enrolling.
- **Reason:** The trainee's name is stored on the user row, so the row is needed.
- **Recorded in:** `admin/data-import/acceptance.md` (Decisions Made While Building, 2)
- **Status:** DECIDED. The code follows it; the Registrar search finds imported trainees (audit 2026-12-10).

## A-04. MP-44 creates no batch or enrollment

- **Date:** 2026-12-06
- **Who decided:** Developer
- **Decision:** The training dates, schedule and hours are checked and shown, not saved. No batch or enrollment is created.
- **Reason:** DI-9: the status comes from the system's records.
- **Recorded in:** `admin/data-import/acceptance.md` (Decisions Made While Building, 3)
- **Status:** DECIDED. Confirmed on 2026-12-15 by the ticket owner (reporter of MP-44) in the PR #168 review: the import keeps only the trainee's information for now. The old batches do not need to exist in the system. The code follows it: no batch or enrollment is created (DoD audit 2026-12-15, DI-9 and TC-08).

## A-05. MP-44 re-enrolled imported trainees cannot log in

- **Date:** 2026-12-06
- **Who decided:** Open for the PM
- **Decision:** None yet. Enrolling an existing trainee does not switch the account on or show a password, so a re-enrolled imported trainee cannot log in.
- **Reason:** The fix belongs to enrollment, outside MP-44.
- **Recorded in:** `admin/data-import/acceptance.md`, PR #168
- **Status:** SUPERSEDED by A-06 (2026-12-15).

## A-06. MP-44 imported trainees are historical records with no login

- **Date:** 2026-12-15
- **Who decided:** Ticket owner (reporter of MP-44), in the PR #168 review
- **Decision:** A trainee imported from an old sheet who is not currently enrolled is a historical record. They get no login account: the user row stays switched off (`is_active = false`) and nobody is given a password. This is intended, not a gap.
- **Reason:** The trainee is old and not enrolled, so there is nothing for them to log in to.
- **Not decided here:** what happens to the account when such a trainee is enrolled again. That is enrollment's job, outside MP-44, and is still open there (audit finding F-7).
- **Recorded in:** `admin/data-import/acceptance.md` (Decisions Made While Building, 2), `admin/data-import/audit-dod.md` (2026-12-15), PR #168
- **Status:** DECIDED. The code follows it: imported accounts are saved switched off and their login is refused with 401 (DoD audit 2026-12-15).
