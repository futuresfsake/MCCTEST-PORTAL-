# MP-62 Registrar Clearance Validation: Definition of Done audit

## F-2 fix and R-3 correction (2026-12-10)

| | |
|---|---|
| Commit | `07c5a63` on `fix/MP-62-registrar-history-scope`, after the re-check below |
| F-2 | **Fixed.** `RegistrarClearanceDecisionDto.remarks` refuses a NUL character (`@NotContains`) with 400 "Remove the unsupported character", the same message as the trainer decision. Before, PostgreSQL refused the text and the API answered 500 |
| Tests | 2 new unit tests (NUL on validate and on reject); both fail when the check is removed. Backend 387 of 387 (28 suites), lint and `tsc --noEmit` clean |
| Run on a throwaway database | The branch's backend before the fix: NUL in a reject remark → 500. After: NUL on reject → 400, NUL on validate → 400, then a normal reject of the same request → 200, so the refused requests saved nothing |
| R-3 | **Corrected.** The notes now say the F-1 fix was written 2026-12-02 and committed 2026-12-10 as `a37e0b8` |
| Still open | F-3 (controller and query DTO tests), F-5 to F-7, R-1, R-2, R-4 (no PR yet) |

---

## Re-check of the F-1 fix (2026-12-10)

| | |
|---|---|
| Date | 2026-12-10 |
| Audited | Branch `fix/MP-62-registrar-history-scope`, commit `a37e0b8` (1 commit, pushed, no PR yet). Working copy clean apart from an untracked `text.txt` |
| Compared with | `origin/dev`: 1 ahead, 35 behind. Trial merge has no conflicts. `dev` changed only `backlogs/registrar/clearance/uat.md` meanwhile, so this branch leaves that file alone |
| How it was run | Engineering checks on the branch. A break-it check on the fix. A throwaway PostgreSQL 17 cluster (local install, port 55462, its own data folder) with the 22 migrations, the TECH-03 enum and trainer-column fix, and made-up rows: 2 registrars, 8 requests. The branch's backend and frontend on their own ports. 36 API checks and 9 browser checks (headless Edge). The Encoder step is not built, so it was simulated with an SQL update to `PROCESSED` and `RELEASED` |
| Not audited | The real Encoder step (MP-63 not built). F-2 and F-3 (out of scope of this fix). Timing on Supabase |

### Verdict

**The fix is correct and ready to merge into `dev`. It closes F-1: CR-4, CR-21 and TC-09 now pass. F-2 (NUL character gives 500) and the remaining F-3 tests are still open.**

1. The lists now take the registrar's decision from the clearance row (`registrar_validated_by` and `clearance_status`), not from the current status. The clearance row is one per request (`request_form_id` is unique), and only the Trainer reject (with `registrar_validated_by` empty) and the Registrar decision write `clearance_status`, on this branch and on `dev`. So a decided request stays in the history whatever the Encoder does later.
2. After the Encoder step was simulated, the history still showed all 3 of the registrar's decisions in the API and in the browser. Before the fix it showed 2.
3. The 6 new unit tests catch the bug: the old code fails 5 of them, and 9 of 9 deliberate breaks of the fix were caught.

### Checks

| Check | Result |
|---|---|
| Backend lint, `tsc --noEmit`, `nest build`, `prisma validate` | Pass, 0 problems |
| Backend tests | 385 of 385 (28 suites); clearance 113 of 113 |
| Frontend | Not re-run: no frontend file changed |
| Migrations | None added. The 22 migrations plus the known TECH-03 fix give 0 differences from `schema.prisma` |
| Break-it (9 breaks, one at a time, file restored and checked with `git status`) | **9 of 9 caught**: the old code from `dev` (5 tests fail), VALIDATED or REJECTED ignoring `clearance_status`, CLEARED and NOT_CLEARED swapped, not scoped to the registrar, history REJECTED mapped to VALIDATED, history limited to the current status again, "Validated by me" limited to `REGISTRAR_VALIDATED` again, "Waiting for me" scoped to the registrar |
| API, 36 checks | 36 PASS. Registrar 1 validates requests 1 and 2 and rejects 3; registrar 2 validates 4. Before and after moving 1 to `PROCESSED` and 2 to `RELEASED`: history All = 1, 2, 3; Validated = 1, 2; Rejected = 3; registrar 2 sees only 4; "Validated by me" = 1, 2; "Rejected by me" = 3; "Waiting for me" = 5; All = 1 to 5. Newest decision first (3, 2, 1). Search by control number and paging (`meta.total` 3, page 2 has 1 row) work. A Trainer-rejected request is in neither "Rejected by me" nor the history. Detail of a processed request opens. 401 without a token and 403 for Admin, Encoder and Trainer on the list and the history. `status=PROCESSED` gives 400. No password field in the response |
| Browser, 9 checks | 9 PASS. History "All decisions" lists 1 ("Processed by encoder"), 2 ("Released") and 3 ("Rejected"), not registrar 2's request. "Validated by me", "Rejected by me" and the history search work and survive a reload (in the URL). TC-09: the processed request opens from the history with its timeline and no Validate or Reject buttons |
| UAT (audit run, not a sign-off) | UAT-MP-62-1 PASS (request validated, `REGISTRAR_VALIDATED` / `CLEARED`, moves to the history). UAT-MP-62-2 PASS (Validate disabled with 2 of 3 checks; "Confirm rejection" disabled with "Enter a reason before confirming." when the reason is empty). UAT-MP-62-3 PASS (a request the Trainer has not validated is not waiting and has no decision section). Not written into `uat.md` on this branch, to avoid a conflict with `dev`'s copy, which already records the 2026-12-02 audit run |

### Criteria affected by the fix

| # | Before (2026-12-02) | Now (`a37e0b8`) |
|---|---|---|
| CR-4 | "Validated by me" lost a request after the Encoder step | PASS |
| CR-21 | NOT MET | PASS |
| TC-07 | PASS before the Encoder step only | PASS after it too |
| TC-09 | PARTIAL | PASS |

### New findings

| ID | Finding | Severity | Suggested action |
|---|---|---|---|
| R-1 | The history now relies on `clearance_status` never changing after the Registrar decision. True today, but the Encoder step (MP-63) is not built yet. If it ever writes `clearance_status`, decided requests move between "Validated by me" and "Rejected by me" or drop out | Low | When MP-63 is built, keep `clearance_status` as the Registrar left it, and add a test there. The code comment on `registrarDecisionWhere` already states this rule |
| R-2 | The history column "Decision status" shows the request's current status ("Processed by encoder", "Released"), not what this registrar decided. Under "All decisions" a request the registrar validated reads only "Released" | Low | Optional: show "Validated by me" or "Rejected by me" next to the current status |
| R-3 | The notes added to `acceptance.md` and this report say "Fixed 2026-12-02"; the commit is dated 2026-12-10 | Low | Use the commit date, or say when the fix was written and when it was committed. **Corrected 2026-12-10** (see the top) |
| R-4 | No PR is open for this branch | — | Open a PR into `dev` |

### Still open from the first audit

F-2 was open at this re-check and is now fixed (`07c5a63`, see the top). F-3 (controller and query DTO tests; the history scoping gap in F-3 is now covered), F-5 to F-7 as listed below. Jira MP-62 status not re-checked in this re-check.

### Test data and clean-up

| What | Where | Cleaned up |
|---|---|---|
| 7 audit users, 1 program, 1 batch, 5 trainees, 8 requests | Throwaway PostgreSQL cluster in the session scratchpad (port 55462) | Servers stopped, cluster stopped and its data folder deleted |
| Scripts and screenshots | Session scratchpad, outside the repo | Not in the repo |
| Shared database | Not touched | — |

---

## First audit (2026-12-02, PR #162)

| | |
|---|---|
| Date | 2026-12-02 |
| Audited | PR #162, branch `feature/MP–62` (en dash in the name), commit `d3b43f2`, 1 commit, no uncommitted changes |
| Compared with | `origin/dev` (0 commits behind) |
| How it was run | A clean checkout of `d3b43f2`. Engineering checks. A break-it check on the registrar code. A throwaway PostgreSQL 17 cluster (127.0.0.1:55492) with every migration on `dev`, the project test seed and extra made-up rows. The backend and frontend of the PR on their own ports. 62 API checks, 25 browser checks in Edge (headless). Read-only checks on the shared database |
| Not audited | The Encoder side (MP-63 is not built). Loading and error states in a browser (code reading only). The "Other" certificate text in the panel. Timing on Supabase |
| Definition of Done used | Jira MP-62 and `backlogs/registrar/clearance/acceptance.md` on the PR branch |

## Verdict

**Not ready to merge.**

1. **CR-21 not met.** The Request history table, and the "Validated by me" filter, drop a request once the Encoder processes it. Both filter on the current status (`REGISTRAR_VALIDATED` or `REJECTED`) as well as on the registrar. When MP-63 ships, every validated request will leave the registrar's history.
2. **A NUL character in the remark returns 500.** PostgreSQL refuses the byte and the server answers "Internal server error" instead of 400. Nothing is saved.
3. **The tests miss 4 of 12 deliberate breaks.** No test covers: the 404, the "Waiting for me" status, scoping the history to the logged-in registrar, and the payment history in the detail. The controller and the query DTO have 0 % coverage.
4. **The PR conflicts with MP-61** in `backend-nestjs/src/clearance/clearance.service.ts`. Whichever is merged second must resolve it.
5. Not reviewed, not merged, and Jira is still To Do.

Everything else works. Validate, reject, the three checks, wrong statuses, roles, concurrency, payments, requirements and uniform all passed on a real database and in the browser.

## Engineering checks

| Check | Result |
|---|---|
| Backend lint (`eslint`, no fix) | 0 problems |
| Backend type check (`tsc --noEmit`) | Pass |
| Backend build (`nest build`) | Pass |
| Prisma validate | Valid |
| Backend tests (`jest`) | 22 of 22 suites, 261 of 261 tests |
| Frontend lint | 0 problems |
| Frontend type check (`tsc -b`) | Pass |
| Frontend build (`vite build`) | Pass |
| Dependencies | No `package.json` or lock file change |

## Migration and database

- No migration in the PR. It uses columns added by `20261104_withdrawal_pipeline_schema` and `20261127_clearance_request_pipeline`.
- All 21 migrations on `dev` applied to an empty database without error.
- **Shared database (read-only, inside `BEGIN READ ONLY`):**
  - `20261127_clearance_request_pipeline` is recorded as applied.
  - `clearance` has `surrendered_id`, `finances_cleared`, `documents_submitted`, `registrar_validated_by`, `registrar_validated_at` and `registrar_remarks`.
  - There are no clearance requests yet and 6 registrar accounts.
- History rows are append-only by convention only, as CR-22 says. A database `UPDATE` on `clearance_status_history` succeeds (tried and rolled back on the throwaway database). MP-61 adds triggers for this.

## Acceptance criteria

| CR | Criterion (short) | Status | Evidence |
|---|---|---|---|
| CR-1 | Page and sidebar link | PASS | Browser: the Clearance link is in the sidebar and the page opens |
| CR-2 | 403 for the other roles, 401 without a token | PASS | API: 4 roles × 5 endpoints = 403; 5 × 401 without a token. Browser: the 4 roles are sent to `/403` |
| CR-3 | No batch scope, no password hash, no parents, beneficiary or insurance | PASS | API: the detail text has none of them. All programs are listed |
| CR-4 | "Waiting for me" by default, oldest first, status filter | PARTIAL | Waiting: 9 rows, all `TRAINER_VALIDATED`, oldest first. "Validated by me" loses a request once the Encoder processes it (same cause as CR-21) |
| CR-5 | Program and batch filters, search on every word, paging, URL | PASS | API: control number, system ID and "Maria Clara" (1 row). Program filter. Each batch has its program. Page 2 of 5. A limit over 50 gives 400 |
| CR-6 | Row fields | PASS | API row has every field |
| CR-7 | Loading, empty and error states | PASS | Browser: "No requests match your search." Loading and error states read in the code |
| CR-8 | The form, read-only | PASS | API and browser. "Other" text not tried |
| CR-9 | Trainer validation: who, when, remark, four checks | PASS | API and browser |
| CR-10 | Payment history | PASS | Browser: the dialog lists OR-AUD-0001 (PHP 1,500.00, Cash) and OR-AUD-0002 (PHP 450.00, GCash) with dates and reasons |
| CR-11 | Requirements and uniform, read-only | PASS | API: 5 / 6 with `diploma_tor` missing. Browser: "Uniform: Not given" |
| CR-12 | Progress and history | PASS | API: 4 stages, history with name and role. The old status shows as a raw code (F-6) |
| CR-13 | All three checks before validating | PASS | API: one check false → 400, one missing → 400, nothing changed. Browser: Validate disabled with 2 of 3 |
| CR-14 | Remark optional on validate, limit, reason required on reject | PARTIAL | 1,001 characters → 400. No reason or only spaces → 400. **A NUL character → 500** (F-2). `remarks: null` on validate → 400 (F-5) |
| CR-15 | Validate saves the status, CLEARED, the three checks, who and when | PASS | Database: `REGISTRAR_VALIDATED/CLEARED/true/true/true/<registrar>`. Extra fields sent by the client were ignored |
| CR-16 | Reject saves REJECTED, NOT_CLEARED and the reason. The trainee sees it | PASS | API and the trainee's own endpoint show "ID not surrendered" |
| CR-17 | Only `TRAINER_VALIDATED` can be decided | PASS | API: validate and reject on all 6 other statuses → 400, nothing changed. Browser: no Validate button on a request waiting for the Trainer |
| CR-18 | Confirm steps, no reject without a reason | PASS | Browser: "Confirm rejection" disabled with no reason |
| CR-19 | Leaves "Waiting for me", the Encoder sees it, the trainee sees the Encoder stage | PARTIAL | Leaves the list. The trainee sees "Waiting for the Encoder". The Encoder side is MP-63 |
| CR-20 | One history row in the same transaction | PASS | Database: one row `TRAINER_VALIDATED > REGISTRAR_VALIDATED`, the registrar, the remark. Break-it: removing it fails 3 tests |
| CR-21 | Request history: own decisions, newest first, search and filter in the URL, does not disappear | **NOT MET** | Search, status filter, newest first, reload and the other registrar's view all pass. After the Encoder processes Maria, she is gone from the table (API: 3 rows → 2; browser) (F-1) |
| CR-22 | History readable, no endpoint edits it | PASS | No PATCH, PUT or DELETE on history. Append-only by convention |
| CR-23 | Two at once: one wins | PASS | Two validates: 200 and 400, one history row. Validate and reject: 200 and 400, the history matches the final status |
| CR-24 | Quality checks, unit tests, withdrawal and payments unaffected | PARTIAL | All checks pass, and 261 of 261 tests including the withdrawal and payment suites. Break-it caught 8 of 12. The controller and query DTO are not tested (F-3) |

**Totals:** 19 PASS, 4 PARTIAL, 1 NOT MET. Total 24.

Jira comment by the ticket owner: "22/24 Done, 2/24 Partial". The audit disagrees on CR-4, CR-14 and CR-21.

### Test cases

| TC | Result | Evidence |
|---|---|---|
| TC-01 Validate with all three | PARTIAL | Everything passes except "The Encoder can now see it" (MP-63) |
| TC-02 A check missing | PASS | Button disabled. API 400 twice. Unchanged, no history row |
| TC-03 Reject with a reason | PASS | Confirm blocked without a reason. REJECTED, NOT_CLEARED, one row with the reason. The trainee sees it and submitted a new request (201) |
| TC-04 Wrong statuses | PASS | 6 statuses × 2 actions = 400. Nothing changed |
| TC-05 Payments and context | PASS | Both receipts, 5 / 6 with the missing document, uniform not given. Validation still went through |
| TC-06 Roles | PASS | API 403 and 401. Page blocked for 4 roles |
| TC-07 Request history and search | PASS | Search, "No requests match your search.", the search kept after a reload, newest first |
| TC-08 Two registrars at once | PASS | Both pairs: one 200, one 400, one history row |
| TC-09 Logs | PARTIAL | The timeline is in order when opened by link. It cannot be opened from the history table after the Encoder step (F-1) |
| TC-10 What the Encoder sees | BLOCKED | MP-63 is not built |

**Totals:** 7 PASS, 2 PARTIAL, 1 BLOCKED.

### UAT (audit run, not a user sign-off)

| Scenario | Result |
|---|---|
| UAT-1 Validate | PASS (audit run). Carlo: REGISTRAR_VALIDATED, no buttons after, left the list, in the history table, the trainee sees "Waiting for the Encoder" |
| UAT-2 Blocked | PASS (audit run). Validate disabled with 2 of 3. Reject blocked without a reason. Rina unchanged |
| UAT-3 The Trainer cannot be skipped | PASS (audit run). Mark (waiting for the Trainer) is not in the list, and has no Validate button when opened by link |

**Totals:** 3 of 3 in the audit run. Accepted by: nobody yet.

## Tests run (full inventory)

| Area | What | Result |
|---|---|---|
| Unit tests in the PR | `clearance.service.spec.ts`: 5 new registrar tests (all three checks, search on every word, validate with one history row, reject with NOT_CLEARED, two decisions at once) | Pass |
| | `registrar-clearance-decision.dto.spec.ts`: 3 tests (reason on reject, booleans, remark limit) | Pass |
| Whole suite | 22 suites, 261 tests | Pass |
| Coverage of the new code | `clearance.service.ts` 82 % of lines. Not covered: the history list, filter options, the detail and the serializers. `registrar-clearance.controller.ts` 0 %, `registrar-clearance-query.dto.ts` 0 % | |
| Break-it | 12 breaks, one at a time, file restored after each | **8 of 12 caught.** Missed: the 404, "Waiting for me" listing `PENDING_VALIDATION`, history not scoped to the registrar, payments dropped from the detail |
| End-to-end API | 62 checks: roles, list, filters, detail, the three checks, remarks, wrong statuses, validate, reject, the history table, the Encoder step, concurrency | 56 PASS, 6 FAIL. 2 FAIL were the audit's own errors (CR-16 with the checks left out; a duplicate message count). The 4 real ones are F-1 (2 checks), F-2 and F-5 |
| Browser (Edge, headless) | 25 checks across UAT-1 to 3, TC-05, TC-06, TC-07 and TC-09 | 24 PASS, 1 FAIL (F-1) |
| Shared database | Read-only: columns, migration recorded, no test rows | Pass |
| Security | 401 and 403 on every endpoint, no password hash, no secrets or `.env` in the diff, extra body fields ignored | Pass |

| Where the test data lived | Cleaned up |
|---|---|
| Throwaway PostgreSQL cluster on 127.0.0.1:55492, database `mp62` | Stopped and removed after the audit |
| Backend on port 3992, frontend on 5192 | Stopped |
| Scripts, seed and screenshots in the session scratchpad, outside the repo | Kept there, not in the repo |
| Shared database | Never written to. 0 audit rows found |

## Definition of Done

| Item | State |
|---|---|
| Criteria met | 19 of 24, CR-21 not met |
| Unit tests | Present, gaps (F-3) |
| Lint, types, build | Clean |
| Code reviewed | No review on PR #162 |
| Merged into `dev` | No. Conflicts with MP-61 (F-4) |
| UAT accepted by a user | No (audit run only) |
| Jira updated | To Do. The comment's 22/24 does not match this audit |

## Product owner decisions

No MP-62 decision is logged in `backlogs/registrar/decisions.md`. Open questions 1 to 5 in `acceptance.md` are assumptions that nobody has confirmed, so they stay OPEN.

## Findings

| ID | Finding | Severity | Suggested action |
|---|---|---|---|
| F-1 | `listRegistrarHistory` and the "Validated by me" and "Rejected by me" filters also filter on the current `pipeline_status`. Once the Encoder processes a request it leaves the registrar's history (CR-21, CR-4, TC-09) | High | Scope by `clearance.registrar_validated_by = userId` alone, or by the registrar's own history row. Take the decision from `clearance_status` or that row. Add a test. **Written 2026-12-02, committed 2026-12-10 as `a37e0b8` on `fix/MP-62-registrar-history-scope` (from `dev` `337d775`): the lists read the registrar's own decision from the clearance row (`registrar_validated_by` with `clearance_status` CLEARED or NOT_CLEARED), not the current status. 6 new unit tests (5 fail on the old code); API on a throwaway database: CR-21 and CR-4 pass after the request is set to PROCESSED (58 of 62, was 56). Not merged yet. Re-checked 2026-12-10 on `a37e0b8`: confirmed fixed (see the re-check at the top)** |
| F-2 | A NUL character in `remarks` reaches PostgreSQL and returns 500 | Medium | Refuse control characters in the DTO (400). Add a test. **Fixed 2026-12-10 as `07c5a63`: 400 "Remove the unsupported character" on validate and reject, 2 new unit tests (see the top)** |
| F-3 | 4 of 12 breaks missed. The controller and the query DTO have no tests | Medium | Add tests for the 404, the "Waiting for me" status, history scoping, the detail payments, the controller (route, role, user passed on) and the query DTO |
| F-4 | Conflicts with MP-61 in `clearance.service.ts` | Medium | Agree the merge order. The second PR rebases and resolves |
| F-5 | `remarks: null` on validate returns 400. MP-61 accepts it (R-3) | Low | Treat null as not sent, as MP-61 does |
| F-6 | The timeline shows the old status as a raw code ("PENDING_VALIDATION → Waiting for registrar") | Low | Use the history labels from MP-61 (T-47) |
| F-7 | A missing reason gives 3 messages (length, required, string) instead of one | Low | Report only the first failing rule |
| F-8 | `.gitignore` adds `/Registrar_Clearance.md`, a personal notes file | Low | Remove it from the shared `.gitignore` |
| F-9 | The branch name uses an en dash (`MP–62`), not a hyphen | Low | Rename it to `feature/MP-62-...` before merging |
| F-10 | When the database session time zone is not UTC, history rows written by the app were 8 hours off in the throwaway database. Supabase runs in UTC | Low, existing | Not part of MP-62. Log as a TECH item if it is confirmed |

## Questions for the product owner

1. Should a request the registrar validated stay in their history after the Encoder and the release? The criterion says yes. The code says no.
2. Open questions 1 to 5 in `acceptance.md` need answers before they can be logged as decisions.

## Release steps still open

1. Fix F-1 and F-2, and add the tests for F-3.
2. Agree the merge order with MP-61 and resolve the conflict.
3. Review and merge PR #162 into `dev`.
4. A user runs UAT 1 to 3 and signs off.
5. Update Jira MP-62 and the acceptance statuses.
