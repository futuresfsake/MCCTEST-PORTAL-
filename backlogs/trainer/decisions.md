# Trainer Decision Log

A structured record of decisions that affect the Trainer, with the reason for each, so the team can check later why something was built the way it was.

**How to add an entry:** add a row with the next ID, never delete an old one. If a decision changes, set the old one to `SUPERSEDED` and name the new ID.

**Status values:** `DECIDED` (final), `OPEN` (assumed or asked, not confirmed), `SUPERSEDED`.

## Decided

| ID | Date | Ticket | Decided by | Decision and reason | Recorded in |
|----|------|--------|------------|---------------------|-------------|
| T-01 | 2026-11-23 | MP-69 | Project leader | The trainer defines the competencies and outcomes, not the Admin, and types them by hand. Reason: each program has its own units | `trainer/grades-competencies/acceptance.md` questions 1 and 10, Jira MP-69 |
| T-02 | 2026-11-23 | MP-69 | Project leader | One shared list per program, with protections: no delete after results, retire instead, setup history, impact warning, stale-edit check. Not a list per batch, not locked after grading | Question 8, Jira MP-69 |
| T-03 | 2026-11-23 | MP-69 | Project leader | Everything typed is kept in the setup history for a later suggestion or import feature. No PDF reading or retrieval with AI for now | Question 10, Jira MP-69 |
| T-04 | 2026-11-23 | MP-71 | Project leader | Results are Competent or Not Yet Competent per learning outcome, no numbers. The method (written, practical, oral) is recorded per result | `trainer/grading/acceptance.md` questions 2 and 3 |
| T-05 | 2026-11-23 | MP-71 | Project leader | A Not Yet Competent result can be reassessed at any time and every attempt is kept | Question 4 |
| T-06 | 2026-11-23 | MP-71 | Project leader | The words on screen are Competent and NYC (Not Yet Competent) | Question 5 |
| T-07 | 2026-11-23 | MP-69, MP-71 | Ticket owner | Migrations are run and tested only on a Docker or throwaway database. Applying one to the shared database needs the project leader | Jira MP-69 comment |
| T-08 | 2026-11-30 | MP-69, MP-71 | Ticket owner | Grading is split into MP-71. Each has its own sidebar item and page | Jira MP-69, `acceptance.md` |
| T-09 | 2026-12-01 | MP-69 | Ticket owner | History is not deleted. Replaces the behaviour where deleting a program removed its setup history | `acceptance.md` CS-19 |
| T-10 | 2026-12-01 | MP-69 | Ticket owner | Unit codes may be 10 to 20 characters, built as a limit of 20. Reason: for safety | Question 7 |
| T-11 | 2026-12-01 | MP-69, MP-71 | Ticket owner | MP-69 holds only its own task. The grading code goes on another feature branch | `feature/MP-71` |
| T-12 | 2026-12-01 | All | Ticket owner | An audit also runs and logs the test cases and the UAT, tests every migration on a throwaway database, and logs every product owner decision | Audit procedure |
| T-21 | 2026-12-01 | MP-69 | Ticket owner | A reorder made from an old list is accepted, the last save wins | `trainer/grades-competencies/acceptance.md` CS-11 |
| T-22 | 2026-12-01 | MP-69 | Ticket owner | The database itself, on Supabase, blocks deleting history. Reason: it is crucial for auditing. Built as a block on delete, update and truncate | CS-17, migration `20261201_competency_setup` |
| T-23 | 2026-12-01 | MP-69 | Engineering decision, delegated by the ticket owner | Unit codes that differ only in capital letters are the same code. The code is stored as typed. Reason: a unit code identifies one unit, and a second spelling would split its results | CS-7 |
| T-24 | 2026-12-01 | MP-69 | Project leader (chlseacllj) | Apply `20261201_competency_setup` to Supabase after it passed on a throwaway database. Done the same day. This is the approval T-07 asks for. chlseacllj confirmed the same day that they are the project leader | `trainer/grades-competencies/audit-dod.md` section 8 |
| T-25 | 2026-12-01 | MP-71 | Project leader | The grade sheet can be exported as a CSV file (GR-31 to GR-36). Printing is not part of it | `trainer/grading/acceptance.md` question 11. Replaces open item T-17 |
| T-26 | 2026-12-01 | MP-71 | Project leader (chlseacllj) | Keep grading as built. The trainer edits the current grade by grading again. Each save adds an attempt to the history. A past attempt cannot be edited or deleted, and no one can delete an enrollment that has attempts. Not chosen: editing a past attempt in place. Reason: the history is the record of how and when a trainee was assessed, so a correction is a new attempt and the old ones stay | `trainer/grading/acceptance.md` GR-15 to GR-19. Settles open item T-20. Built the same day as a block in the database, as for the setup history (T-22): `outcome_assessment_history` refuses UPDATE, DELETE and TRUNCATE (migration `20261202_grading`) |
| T-27 | 2026-12-01 | All | Project leader (chlseacllj) | An enrollment must never be hard deleted. The database should refuse DELETE and TRUNCATE on `enrollments`, so a deleted batch or trainee cannot remove them by cascade either. Leaving a program is done with the status (`WITHDRAWN`, `DROPPED`, `COMPLETED`). Reason: a delete cascades silently into grades, attendance, clearance, checklists and request forms. Found on 2026-12-01 when a test delete on the Docker database removed a trainee's enrollment that had no grading history. No app code deletes enrollments, batches, trainees or users today. Built as a separate ticket, not in MP-71 | `open-items.md` O-53 |
| T-28 | 2026-11-23 | MP-67 | Project leader | One attendance session per class day for a batch. The hours default to the program class time and the trainer can change them | Jira MP-67 description, `trainer/attendance/acceptance.md` questions 4 and 5 |
| T-29 | 2026-11-23 | MP-67 | Project leader | Attendance can be recorded for any date from the batch start date up to today (Asia/Manila), never a future date | Jira MP-67, question 6 |
| T-30 | 2026-11-23 | MP-67 | Project leader | The trainer can correct attendance at any time while the batch is `ONGOING`. Every change is logged. It is locked after the batch is closed | Jira MP-67, question 7 |
| T-31 | 2026-11-23 | MP-67 | Project leader | Per trainee: a status (present, absent, late, excused) and an optional remark. No time in or out | Jira MP-67, question 8 |
| T-32 | 2026-11-23 | MP-67 | Project leader | The attendance sheet can be printed and exported | Jira MP-67, question 3 |
| T-33 | 2026-11-27 | MP-67 | Project leader | AT-32 moves to MP-65, AT-33 to MP-61, and the Class Management check of AT-34 to MP-66. AT-31 (Trainee Dashboard) stays in MP-67 | `trainer/attendance/audit-dod.md` (D-5 of the 2026-11-27 run) |
| T-41 | 2026-12-02 | MP-67 | Project leader (chlseacllj) | UAT accepted. The project leader checked the screens on `0e0ee40`, run locally on a throwaway database with made-up accounts, and gave the final sign-off: "final signoff by me its okay now" | `trainer/attendance/uat.md` |
| T-42 | 2026-12-02 | MP-67 | Project leader (chlseacllj) | The database must block changes to `attendance_history`: UPDATE, DELETE and TRUNCATE are refused, as for the setup history (T-22), the grading history (T-26) and the clearance history (MP-61). The one change the database still makes itself is setting `session_id` to null when an empty session is deleted (AT-25); batch and date stay on the row. Built in MP-67 as migration `20261204_attendance_history_kept`. Asked 2026-12-02 after the UAT; first logged as open, decided the same day | `trainer/attendance/acceptance.md` AT-24, `open-items.md` O-55 |
| T-43 | 2026-12-01 | MP-61 | Project leader (chlseacllj) | The trainer's remark on validate and the reason on reject can be up to 1,000 characters, the same as the Registrar and Admin remarks of the withdrawal | `trainer/clearance/acceptance.md` question 6, CT-13 |
| T-44 | 2026-12-01 | MP-61, all clearance steps | Project leader (chlseacllj) | The clearance history must never be changed. The database itself refuses UPDATE, DELETE and TRUNCATE on `clearance_status_history`, as for the setup history (T-22) and the grading history (T-26). Built as a small migration in MP-61 that reuses `refuse_history_change`, wrapped in one transaction. No app code changes or deletes a history row today (checked 2026-12-01) | `trainer/clearance/acceptance.md` question 7, CT-21 |
| T-45 | 2026-12-02 | MP-61 (carries MP-67 AT-33) | Project leader (chlseacllj) | The four trainer checks stay ticked by hand, as in the withdrawal, where every checklist item is ticked by a person and nothing is decided by the system. Under the first two checks the side panel shows the trainer the figures the system already has, as information only: completed hours from attendance (with the program hours and the percentage, from MP-67's shared hours function) and the learning outcomes graded Competent out of the total (from MP-71's shared progress function). With no record yet it says so instead of showing 0. Portfolio and tools returned have no data and stay plain ticks. No minimum is set and nothing is ticked or blocked by the figures: a minimum stays MCCTEST's call (T-33, open question 3). Reason: the data is on `main`, AT-33 needs the hours read, and the trainer sees what they confirm | Conversation 2026-12-02; `trainer/clearance/acceptance.md` CT-25, TC-18 |
| T-46 | 2026-12-02 | MP-61 | Project leader (chlseacllj) | The reason on a trainer's decision reports only the first rule that fails (missing, not text, the NUL character, over 1,000 characters), so a missing reason gives one message, not four. Only this field changes; validation elsewhere stays as it is | Conversation 2026-12-02; `trainer/clearance/acceptance.md` finding F-1 |
| T-47 | 2026-12-02 | MP-61 | Project leader (chlseacllj) | A clearance history row says what happened ("Validated by the Trainer", "Rejected by the Trainer", "Cancelled by the trainee"), not the next step ("Waiting for the Registrar"). The status badge and progress keep "Waiting for …". Clearance only; the withdrawal history stays as it is | Conversation 2026-12-02 |
| T-48 | 2026-12-02 | MP-61 | Project leader (chlseacllj) | UAT accepted. Chelsea ran the six scenarios on `e4f7e2d`, locally on a throwaway database with made-up accounts, and reported: "the UAT passed, logged by chelsea" | `trainer/clearance/uat.md` |
| T-49 | 2026-12-02 | MP-61 | Project leader (chlseacllj) | UAT 7 (the hours and assessments boxes) and UAT 8 (the history labels) accepted on `d631e80`, run on a fresh throwaway database with made-up accounts: "okay it passed, i think this is done". All 8 scenarios pass | `trainer/clearance/uat.md` |
| T-50 | 2026-12-02 | MP-61 | Project leader (chlseacllj) | A trainer keeps seeing the requests they validated or rejected, in Request history and by opening them, after their batch moves to another trainer. Acting on a request still needs the current trainer, and an undecided request of the moved batch goes to the new trainer | Conversation 2026-12-02, code review finding R-4 |
| T-51 | 2026-12-02 | MP-61 | Project leader (chlseacllj) | When the program has learning outcomes and none is graded yet, the Assessments box says "No assessments recorded yet." instead of "0 / N learning outcomes Competent". Extends T-45 | Conversation 2026-12-02, code review finding R-5 |

## Open

| ID | Ticket | Assumption or question | Built as |
|----|--------|------------------------|----------|
| T-13 | MP-69 | Must the Admin approve a trainer's list? (question 9) | No |
| T-14 | MP-69, MP-71 | Do the Admin or Registrar see the list or the grades? (question 12) | No |
| T-15 | MP-69 | An optional source note on a competency (proposed, not confirmed) | Built |
| T-16 | MP-71 | Can grades be corrected after a batch is closed? | No, read-only |
| T-18 | MP-71 | `PENDING` means an assessment in progress, with a date and an optional method | Built |
| T-19 | MP-71 | A reason is needed when Competent changes to In progress | Yes |
| T-20 | MP-71 | The attempt history of an enrollment is also protected from deletion (follows from T-09). Answered on MP-71: the history has no delete or edit endpoint, and its foreign key to `enrollments` is `ON DELETE NO ACTION`, so an enrollment with history cannot be deleted (GR-19). Decided in T-26 | Protected |
| T-34 | MP-67 | How LATE and EXCUSED count toward hours, and whether EXCUSED hours must be made up (same question as MP-65) | LATE in full, EXCUSED and ABSENT 0, in one shared function |
| T-35 | MP-67 | Do hours carry over when a trainee is transferred to another batch? | No. The new enrollment starts at zero |
| T-36 | MP-67 | The export format and column layout MCCTEST wants | `.xlsx` grid: header, session hours row, one row per trainee, status letters, totals |
| T-37 | MP-67 | The Trainee Dashboard percentage: hours over program hours, or present over sessions (the earlier meaning) | Hours over program hours, capped at 100 |
| T-38 | MP-67 | Who is on the roster of a past date (question 9) | Trainees now `ENROLLED` whose enrollment is on or before that day (Manila). Withdrawn trainees keep earlier rows, read-only |
| T-39 | MP-67 | A reason is needed to change a session dated before today (question 10) | Yes, 5 to 500 characters. Not for today |
| T-40 | MP-67 | Only an empty session can be deleted (question 12) | Yes |
