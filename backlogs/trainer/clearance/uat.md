# UAT: Trainer Clearance

| Field | Value |
|---|---|
| **Tickets** | MP-61 |
| **Written** | 2026-11-27, from the acceptance criteria and test cases |
| **Result** | 8 scenarios. Scenarios 1 to 6: **6 PASS**. **Accepted by Chelsea (project leader) on 2026-12-02**, on `e4f7e2d`, run locally on a throwaway database with made-up accounts. Scenarios 5 and 6 added 2026-12-01. Scenarios 7 and 8 added 2026-12-02 (T-45, T-47): **2 PASS**, accepted by Chelsea (project leader) on 2026-12-02, on `d631e80`, after a fresh throwaway database run. **8 of 8 PASS** |

Run these on a test environment with test accounts. Do not create test data on the shared database. Mark each **PASS**, **FAIL** or **BLOCKED** and sign with name and date.

| UAT | As | Do this | You should see | Result | Tester and date |
|---|---|---|---|---|---|
| UAT-MP-61-1 | Trainer | Tick all four checks and validate | It moves to the Registrar | PASS | Chelsea (project leader), 2026-12-02 |
| UAT-MP-61-2 | Trainer | Validate with a check missing | Not possible | PASS | Chelsea (project leader), 2026-12-02 |
| UAT-MP-61-3 | Trainer | Reject without and then with a reason | Reason required | PASS | Chelsea (project leader), 2026-12-02 |
| UAT-MP-61-4 | Trainer | Open history and search | Your batches only | PASS | Chelsea (project leader), 2026-12-02 |
| UAT-MP-61-5 | Trainee, then Trainer | As the trainer reject a request with a reason. Log in as the trainee and open it | The trainee sees the reason and can submit a new request | PASS | Chelsea (project leader), 2026-12-02 |
| UAT-MP-61-6 | Trainer | Open a request you already decided from the Request history table | The form and its timeline, with no Validate or Reject buttons | PASS | Chelsea (project leader), 2026-12-02 |
| UAT-MP-61-7 | Trainer | Open a waiting request with attendance and grades, and one with none | A "Training hours" and an "Assessments" box above the checks with the figures, marked for information only. With nothing recorded they say so. No check is ticked for you | PASS | Chelsea (project leader), 2026-12-02 |
| UAT-MP-61-8 | Trainer, then Trainee | Validate one request and reject another. Open both in Request history, then as the trainee | History rows read "Validated by the Trainer" and "Rejected by the Trainer", never "Waiting for …". The status badge still reads "Waiting for the Registrar" | PASS | Chelsea (project leader), 2026-12-02 |

## Audit run: 2026-12-02

| Field | Value |
|---|---|
| **Commit** | `9521014` (after the code review fixes) |
| **How** | Edge, headless, on the throwaway environment with made-up accounts: log in, open, tick, type, confirm, reload. Screenshots kept outside the repo |
| **Result** | **8 of 8 PASS** (24 checks). Audit run only; the acceptance above is the project leader's (T-48, T-49) |

| UAT | Audit run | Notes |
|---|---|---|
| UAT-MP-61-1 | PASS | Pedro Ramos validated; left "Waiting for me" |
| UAT-MP-61-2 | PASS | Validate disabled with three checks |
| UAT-MP-61-3 | PASS | "Yes, reject" disabled until a reason is typed |
| UAT-MP-61-4 | PASS | History lists own decisions only; search "Ramos"; survives a reload |
| UAT-MP-61-5 | PASS | The trainee page shows "Tools not returned" |
| UAT-MP-61-6 | PASS | No Validate or Reject on a decided request |
| UAT-MP-61-7 | PASS | 8.00 hours of 316.00 · 2.53 %, 2 / 4 Competent; Mark: nothing recorded, no outcomes; Maria Clara: "No assessments recorded yet." (T-51); no box ticked |
| UAT-MP-61-8 | PASS | "Validated by the Trainer" and "Rejected by the Trainer" on trainer and trainee pages; badge "Waiting for the Registrar" |

### Audit run on `dev` after the merge (2026-12-02, `337d775`)

The 8 scenarios again on the merged code (MP-61 and MP-62 together), headless Edge on a throwaway database. See `shared/clearance-request/audit-dev-mp61-mp62.md`.

| UAT | Audit run on `dev` | Notes |
|---|---|---|
| UAT-MP-61-1 | PASS | Maria Santos validated; left "Waiting for me" |
| UAT-MP-61-2 | PASS | Validate disabled with three checks |
| UAT-MP-61-3 | PASS | "Yes, reject" disabled until a reason is typed; saved with the reason |
| UAT-MP-61-4 | PASS | History search "Santos" survives a reload; no trainee of another trainer; another trainer's request cannot be opened |
| UAT-MP-61-5 | PASS | The trainee sees "Tools not returned" and "New request" |
| UAT-MP-61-6 | PASS | No Validate or Reject on a decided request |
| UAT-MP-61-7 | PASS | "8.00 hours. Of 316.00 program hours · 2.53 %", "2 / 4 learning outcomes Competent"; with nothing recorded "No attendance recorded yet." and "No assessments recorded yet."; no box ticked |
| UAT-MP-61-8 | PASS | "Validated by the Trainer" and "Rejected by the Trainer" on trainer and trainee pages; badge "Waiting for the Registrar" |
