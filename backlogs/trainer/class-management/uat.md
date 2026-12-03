# UAT: Class Management

| Field | Value |
|---|---|
| **Tickets** | MP-66 |
| **Written** | 2026-11-27, from the acceptance criteria and test cases |
| **Result** | 4 scenarios, 4 PASS. Run in a browser on a local test environment and accepted by Chelsea Cllj, 2026-11-30 |

Run these on a test environment with test accounts. Do not create test data on the shared database. Mark each **PASS**, **FAIL** or **BLOCKED** and sign with name and date.

| UAT | As | Do this | You should see | Result | Tester and date |
|---|---|---|---|---|---|
| UAT-MP-66-1 | Trainer | Confirm the real start date of your batch | Saved and trainees are told | PASS | Browser run, local test environment, 2026-11-30. Accepted by Chelsea Cllj, 2026-11-30 |
| UAT-MP-66-2 | Trainer | Mark it started, extend the end date, then close it | Each step shows for all roles | PASS | Browser run, local test environment, 2026-11-30. Accepted by Chelsea Cllj, 2026-11-30 |
| UAT-MP-66-3 | Trainer | Try another trainer's batch | Not found | PASS | Browser run, local test environment, 2026-11-30. Accepted by Chelsea Cllj, 2026-11-30 |
| UAT-MP-66-4 | Trainer | Move the start date after a recorded attendance session | Refused (carried over from MP-67) | PASS | Browser run, local test environment, 2026-11-30. Accepted by Chelsea Cllj, 2026-11-30 |

## Notes From the Run of 2026-11-30

- UAT-MP-66-1: the trainee sees the notice on the Announcements page. The Trainee Dashboard does not show it.
- UAT-MP-66-2: the status and dates showed for the Admin, Registrar and Trainee after each step. The Trainee Dashboard had no Planned or Confirmed by trainer label, although the scope lists it for the trainee view. Added the same day under the start date and checked in the browser before and after a confirmation. After the close the enrollment still shows ENROLLED.
- UAT-MP-66-3: the panel shows "Batch not found." but its title stays on "Loading...".
- UAT-MP-66-4: the session was added straight to the test database, because attendance (MP-67) is not on this branch.
