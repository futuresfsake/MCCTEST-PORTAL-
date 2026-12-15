# UAT: Registrar Clearance

| Field | Value |
|---|---|
| **Tickets** | MP-62 |
| **Written** | 2026-11-27, from the acceptance criteria and test cases |
| **Result** | 3 scenarios: **3 PASS in an audit run** on `dev` at `337d775`, 2026-12-02 (headless Edge on a throwaway database, `shared/clearance-request/audit-dev-mp61-mp62.md`). **Not accepted by a person yet** |

Run these on a test environment with test accounts. Do not create test data on the shared database. Mark each **PASS**, **FAIL** or **BLOCKED** and sign with name and date.

| UAT | As | Do this | You should see | Result | Tester and date |
|---|---|---|---|---|---|
| UAT-MP-62-1 | Registrar | Tick all three checks and validate | It moves to the Encoder | PASS | Audit run 2026-12-02 on `dev` `337d775`, not a sign-off. The three checks ticked, "Confirm validation": `REGISTRAR_VALIDATED`, the panel names the Encoder |
| UAT-MP-62-2 | Registrar | Validate with a check missing, or reject without a reason | Not possible | PASS | Audit run 2026-12-02 on `dev` `337d775`, not a sign-off. Validate stays disabled with two checks; "Confirm rejection" stays disabled without a reason; nothing saved |
| UAT-MP-62-3 | Registrar | Look for requests the Trainer has not validated | Cannot be validated | PASS | Audit run 2026-12-02 on `dev` `337d775`, not a sign-off. Not in "Waiting for me"; opened directly it has no Validate button |
