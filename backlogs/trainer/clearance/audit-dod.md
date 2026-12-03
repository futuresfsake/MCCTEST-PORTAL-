# MP-61 Clearance and Certificate Request, Trainer (first step): Definition of Done audit

| Field | Value |
|-------|-------|
| **Date** | 2026-12-02, after the code review fixes (R-1 to R-10) |
| **Audited** | `feature/MP61-trainer-clearance-validation` at `9521014`, pushed. No uncommitted change in tracked files. One untracked personal note `text.txt` (not part of the branch) |
| **Compared with** | `origin/dev`: 0 behind, 59 commits ahead, trial merge clean. 23 files changed, one migration (`20261205_clearance_history_kept`) |
| **Jira status** | In Progress. No pull request yet |
| **How it was run** | Throwaway local PostgreSQL 17 cluster on port 55490: all 22 migrations from nothing, an upgrade test with existing history rows, drift check. Backend built from the audited commit with made-up accounts (`node dist/src/main.js`), API scripts, a break-it run on the unit tests, and a real browser (Edge, headless) for the eight UAT scenarios. Supabase read only, inside `BEGIN READ ONLY` |
| **Not audited** | Deployed site, Supabase timing, statement counts measured with logging (query counts checked by code reading only), the loading, empty and error states in a browser, other roles typing the page address in a browser, the Trainer withdrawal page in a browser, a Registrar view of the validated request (MP-62 is not built) |
| **Definition of Done used** | The Jira ticket has no Acceptance Criteria list or Definition of Done section. It points to `acceptance.md` (now 26 criteria, 19 test cases), used here, plus the Jira migration safety comment and `uat.md` (8 scenarios) |

---

## Verdict

> **Final check, same day:** `dev` (with MP-62) was merged into the branch and everything below was run again on the merged code. CT-18 is now PASS (23 PASS, 3 PARTIAL). See section 11.

**The code is ready for a pull request into `dev`. Not done until it is reviewed in a pull request and merged.**

1. 26 criteria: **22 PASS, 4 PARTIAL, 0 NOT MET.** The partial ones are screen states not driven in a browser (CT-8, CT-9), the Registrar side that belongs to MP-62 (CT-18), and the withdrawal page not opened in a browser (CT-24). None is a code fault.
2. 19 test cases: **12 PASS, 6 PARTIAL, 1 NOT RUN** (TC-13, screen states).
3. UAT: **8 of 8 PASS** in the audit's browser run. The project leader accepted 1 to 6 on `e4f7e2d` (T-48) and 7 and 8 on `d631e80` (T-49), both before the code review fixes.
4. The migration applies cleanly on an empty database and over existing rows (32 history rows unchanged), is all or nothing, and adds no drift. It is not applied to Supabase.
5. The code review found 6 important and 4 small issues; 9 are fixed, 1 needed no change (R-10). Unit tests 365 of 365, break-it 12 of 12 caught.
6. Open release steps: pull request and review, update the Jira description (A-1), apply the migration to Supabase after approval.

## 1. Engineering checks

| Check | Result |
|---|---|
| Backend lint (no fix) | 0 problems |
| Backend `tsc --noEmit`, `nest build` | Pass |
| Backend tests | 27 suites, **365 of 365** pass |
| `prisma validate` | Valid |
| Frontend lint | 0 problems |
| Frontend `tsc -b`, `vite build` | Pass |
| Coverage of the new code | `clearance.service.ts` 100 % lines, 90.5 % branches; `trainer-clearance-decision.dto.ts` 100 % lines, 86.4 % branches; trainer clearance controller folder 82.6 % lines |
| Break-it (12 deliberate breaks) | **12 of 12 caught** (see section 6) |
| `npm audit` | Backend 7 (1 critical, 4 high, 2 moderate), frontend 2 (1 high, 1 moderate). Existing: the branch changes no `package.json` (A-8) |
| Frontend unit tests | None: the frontend has no test setup. The history labels and the list fixes are checked by type check, build and the browser run only (A-7) |

## 2. Migration and database

One migration: `20261205_clearance_history_kept` (T-44): two triggers on `clearance_status_history` that reuse `refuse_history_change`, inside `BEGIN` and `COMMIT`.

| Check | Result |
|---|---|
| 22 migrations on an empty database | PASS (`0_init` byte-order mark stripped in memory, TECH-02) |
| Drift against `schema.prisma` | 31 lines, all TECH-03 (old enum types and nullable trainee and trainer columns). **None for clearance.** Triggers are not part of the Prisma schema |
| Upgrade: 21 migrations, seed (32 history rows), then this migration | Applies. Row count and a checksum of every history row are the same before and after |
| After the migration | UPDATE, DELETE and TRUNCATE refused with "keeps its history". INSERT still works |
| Applied twice | Fails on the first trigger; the transaction leaves the two triggers as they were (no half state) |
| Row level security on `clearance_status_history` | On (unchanged from MP-60) |
| Foreign keys, indexes | No new table or column. The new list query filters on `status_history.changed_by`, `old_status`, `new_status`, the same columns MP-60 already queries |

## 3. Shared database (read only)

Inside `BEGIN READ ONLY` (the pooler ignored a read-only connection option, so every query was repeated inside the transaction; all were reads, A-9):

- `20261205_clearance_history_kept` is **not applied** (the branch is not merged). `20261127_clearance_request_pipeline` and `20261201_competency_setup` are; `refuse_history_change` exists.
- `clearance_status_history`: row level security on, 0 rows. `request_form` with a clearance pipeline status: 0 rows. **There is no real clearance data to check.**
- 0 test accounts (`TRAINEE-…`, `TRAINER-A`, `TRAINER-B`, `REGISTRAR-01`, `ENCODER-01`, `ADMIN-01`).

## 4. Acceptance Criteria

| AC | Criterion (short) | Status | Evidence |
|---|---|---|---|
| CT-1 | Page and "Clearance" link under Training | PASS | Browser: page opens for `TRAINER-A`, sidebar shows Clearance under Training (`shots/01-list.png`) |
| CT-2 | Other roles 403, no token 401, page blocked | PASS | API: TC-07 checks (4 roles 403, no token 401). Page route is role-gated (`AppRouter.tsx:432`); not typed in a browser by other roles |
| CT-3 | Own batches only; another batch 403, never listed or found | PASS | API TC-06 (6 checks). Extended by T-50: own decisions stay readable after a batch moves; the moved batch's waiting requests go to the new trainer (8 checks) |
| CT-4 | No `password_hash`, no parents, beneficiary or insurance | PASS | API TC-11 on a trainee with a beneficiary; field-by-field select in unit tests |
| CT-5 | Default "Waiting for me", oldest first; status options | PASS | Browser: default view, oldest first (Nov 12 to Nov 21). Unit tests for all four views and the order |
| CT-6 | Batch filter, every word must match, paging, all in the URL | PASS | Unit tests (search words, batch, paging); API TC-06 search; browser: history search survives a reload |
| CT-7 | Row columns | PASS | Browser screenshot: control number, name and system ID, program and batch, certificate (with "Other" text), date, status |
| CT-8 | Loading, empty and error states | PARTIAL | Present in the code (`TrainerClearancePage.tsx`); not driven in a browser |
| CT-9 | Whole form read-only in the panel | PARTIAL | Panel opened in the browser; the only inputs are the four checks and the remark box (code). Not checked field by field |
| CT-10 | Progress and history with who, when, remark | PASS | Browser: history rows with name, role, time and remark |
| CT-11 | Four checks as boxes | PASS | Browser: 4 boxes, none ticked |
| CT-12 | Validate needs all four; API 400 otherwise | PASS | Browser: Validate disabled with three; API TC-02; break-it caught |
| CT-13 | Remark optional on validate, reason required on reject, 1,000 max | PASS | API: TC-04, TC-14 (1,001 refused, 1,000 saved), F-1 run (one message each), R-3 (null) |
| CT-14 | Saves who and when, checks, remark; client cannot set others | PASS | API TC-14; unit tests |
| CT-15 | Reject: `REJECTED`, `NOT_CLEARED`, reason, who and when | PASS | Browser reject; unit test; break-it "reject leaves the clearance status unchanged" caught |
| CT-16 | Only `PENDING_VALIDATION`; others 400 | PASS | API TC-05 (6 statuses); break-it "no conditional update" caught |
| CT-17 | Confirm steps; reject needs a reason | PASS | Browser: "Yes, reject" disabled without a reason; "Yes, validate" step |
| CT-18 | After validate: leaves the list, trainee moves to Registrar stage, Registrar can see it | PARTIAL | Browser: leaves "Waiting for me"; trainee page reads "Waiting for the Registrar"; after reject the trainee sees the reason. **No Registrar page yet (MP-62)** |
| CT-19 | One history row per decision, all or nothing | PASS | API TC-15 (forced failure); unit tests; break-it "no history row" caught |
| CT-20 | Request history table; decided request stays (also after a batch moves, T-50); no buttons | PASS | Browser: history lists the decisions, search, no buttons on a decided request; API 8 checks for T-50 |
| CT-21 | History read-only, database refuses changes | PASS | TC-17; upgrade test |
| CT-22 | Cancel and decide at once: one wins | PASS | API TC-09 |
| CT-23 | Lint, types, build, unit tests | PASS | Section 1; break-it 12 of 12 |
| CT-24 | Trainer withdrawal not affected | PARTIAL | Withdrawal unit tests pass in the full suite (365); withdrawal endpoints used in the simulation earlier today; page not opened in a browser in this run |
| CT-25 | Training hours and Assessments boxes, information only (T-45, T-51) | PASS | API: Maria 8 of 316 hours (2.53 %), same as her dashboard, 2 / 4 Competent, 3 recorded; nothing graded gives 0 recorded. Browser: figures, "No attendance recorded yet", "No learning outcomes are set up", "No assessments recorded yet.", no box ticked |
| CT-26 | History rows say what happened (T-47) | PASS | Browser, trainer and trainee pages: "Validated by the Trainer", "Rejected by the Trainer", no "Waiting for …" row, badge "Waiting for the Registrar" |

**Totals: 22 PASS, 4 PARTIAL, 0 NOT MET (26).**

### Test cases

Run on `9521014`. Earlier results are not carried over.

| TC | Result | How |
|---|---|---|
| TC-01 Validate with all four | PASS | Browser (Pedro Ramos) |
| TC-02 Validate blocked with a check missing | PASS | Browser and API |
| TC-03 Reject with a reason | PASS | Browser trainer and trainee pages |
| TC-04 Reject by API without a reason | PASS | API |
| TC-05 Wrong status | PASS | API, 6 statuses |
| TC-06 Batch scope | PASS | API |
| TC-07 Role access | PARTIAL | API PASS; other roles not tried in a browser |
| TC-08 Request history and search | PARTIAL | Browser: history, search, reload. The "No requests match your search" text not checked |
| TC-09 Cancel and validate at once | PASS | API |
| TC-10 Logs | PARTIAL | Browser: timeline and no buttons on a decided request. A request through the Registrar and Encoder steps not opened by the trainer |
| TC-11 No sensitive data | PASS | API |
| TC-12 List, filters, address | PARTIAL | Browser: default view, order, columns, 10 a page with 2 pages. Filters and the new tab: unit tests and API only |
| TC-13 Loading, empty, error, read-only form | NOT RUN | Not driven in a browser |
| TC-14 Client cannot set what it does not own | PASS | API |
| TC-15 All or nothing | PASS | API with a temporary trigger |
| TC-16 Quality and the withdrawal page | PARTIAL | Checks PASS; withdrawal page not opened in a browser |
| TC-17 Database keeps the history | PASS | Throwaway database and upgrade test |
| TC-18 The figures | PASS | API and browser |
| TC-19 History labels | PARTIAL | Browser: Submitted, Validated by the Trainer, Rejected by the Trainer on both pages. Registrar, Encoder, released and cancelled rows not opened |

**Totals: 12 PASS, 6 PARTIAL, 1 NOT RUN (19).**

### UAT

| UAT | Audit run (2026-12-02, `9521014`, Edge headless) | Accepted by the project leader |
|---|---|---|
| 1 Validate | PASS | Yes, on `e4f7e2d` (T-48) |
| 2 A check missing | PASS | Yes, on `e4f7e2d` |
| 3 Reject without, then with a reason | PASS | Yes, on `e4f7e2d` |
| 4 History and search | PASS | Yes, on `e4f7e2d` |
| 5 Trainee sees the reason | PASS | Yes, on `e4f7e2d` |
| 6 Decided request, no buttons | PASS | Yes, on `e4f7e2d` |
| 7 Hours and assessments boxes | PASS | Yes, on `d631e80` (T-49) |
| 8 History labels | PASS | Yes, on `d631e80` |

**8 of 8 PASS.** The acceptance came before the code review fixes; the one visible change since is the "No assessments recorded yet." text (T-51), decided by the project leader (A-4).

## 5. Code review

Reviewed on `b614a65` against `dev`; findings R-1 to R-10 are in `acceptance.md` ("Code Review 2026-12-02"). Fixed in `13c60f3` to `e2c5de5`: R-1 to R-9. R-10 (the competency count) needed no change: CT-25 lists it and UAT 7 accepted it. A second review of the fixes has not been done (A-2).

## 6. Tests run (full inventory)

| Group | What | Result |
|---|---|---|
| Unit: `clearance.trainer.service.spec.ts` | 32 tests: list views, order, batch, search, paging, read scope (T-50), own newest decision row, sensitive fields, filter options, the figures (hours rule, no program hours, outcomes, recorded outcomes, scoped queries, nothing ticked), detail, 404, 403, decided-by-them read, validate, reject, wrong status, 403 on a moved batch, all or nothing | Pass |
| Unit: `trainer-clearance.dto.spec.ts` | 14 tests (some with several cases): four checks, non-boolean, reject with or without checks, missing or blank reason, 1,000 limit and NUL, one message per remark (F-1), null as not sent (R-3), trim, unknown decision, fields dropped, query views, bad values, trimmed search | Pass |
| Unit: `trainer-clearance.controller.spec.ts` | 3 tests: routes, trainer role, logged-in user passed on | Pass |
| Whole backend suite | 27 suites, 365 tests | Pass |
| Break-it | 12 breaks in the service and DTO: conditional update, batch check, missing check, history row, `NOT_CLEARED`, read scope (R-4), acting on a moved batch (R-4), recorded outcomes (R-5), hours rule, waiting order, remark limit, null remarks (R-3) | **12 of 12 caught.** Two breaks first hit the trainee's cancel code (same text earlier in the file); the script was pointed at the trainer's code and re-run |
| API regression (`api61`, `api61b`) | 41 checks for TC-02, 04, 05, 06, 07, 09, 11, 14, 15, 17 | 41 of 41 |
| API: one message for the reason (F-1) | 6 inputs | Each gives one message |
| API: the figures (T-45) | 11 checks | 11 of 11 (one comparison updated for the new `outcomesRecorded` field; a re-run's second saves rightly got 409) |
| API: review fixes | R-3 and R-5: 6 checks; R-4 (batch moved to another trainer and back): 8 checks | 14 of 14 (a first run used a trainee from the wrong batch; corrected) |
| Browser UAT run | 24 checks over the 8 scenarios, trainer and trainee pages, plus R-5 and R-8 on screen | 24 of 24 (two script fixes: names with the middle initial, the trainee page address) |
| Migration | Fresh, upgrade with 32 rows, applied twice, drift | Pass |
| Shared database | Read only | Section 3 |
| Security | 401 and 403 per role; no `password_hash`; no `.env` or secrets in the diff; backend log has no token or password (only route names); remark validated | Pass |
| Manual checks by the owner | UAT 1 to 8 accepted (T-48, T-49) | Accepted |

### Where the test data lives and what was cleaned up

| Item | Where | After the audit |
|---|---|---|
| Throwaway database `mp61` and the upgrade copy `mp61up` | Local PostgreSQL 17 cluster on 127.0.0.1:55490, in the session scratchpad | `mp61up` dropped during the run; the cluster is stopped and its folder removed at the end |
| Backend (port 3990) and frontend (port 5190) | Throwaway checkout of the branch in the scratchpad | Stopped; the checkout removed with `git worktree remove` |
| Seed, scripts, screenshots, accounts (`Test@1234`) | Session scratchpad only | Not in the repo: `git grep` finds none outside spec files and backlogs |
| Supabase | Read only | Nothing written; 0 test accounts there |

## 7. Definition of Done items

| Item | Status |
|---|---|
| Acceptance criteria met | 22 PASS, 4 PARTIAL (none a code fault) |
| Unit tests for the new code | Done: 49 tests, coverage above, break-it 12 of 12 |
| Lint, type check, build | Done, 0 problems |
| Migration tested only on a throwaway database, drift checked | Done |
| Not applied to Supabase without approval | Done (not applied) |
| UAT | 8 of 8 in the audit run; accepted by the project leader before the review fixes |
| Code reviewed | Reviewed and fixed on the branch; a pull request review is still needed |
| Merged into `dev` | **Not done**: no pull request yet |
| Backlog and decisions updated | Done (T-43 to T-51, R-1 to R-10) |
| Jira updated | **Not done**: description still says 24 criteria and 10 test cases (A-1) |

## 8. Product owner decisions

All in `backlogs/trainer/decisions.md`, by the project leader:

| ID | Decision | Code follows it |
|---|---|---|
| T-43 | Remark and reason up to 1,000 characters | Yes |
| T-44 | The database keeps the clearance history | Yes (migration) |
| T-45 | Hours and outcomes shown as information; four manual ticks | Yes |
| T-46 | One message for the reason (F-1) | Yes |
| T-47 | History rows say what happened | Yes |
| T-48, T-49 | UAT accepted (1 to 6, then 7 and 8) | Recorded |
| T-50 | Own decisions stay visible after a batch moves; acting needs the current trainer | Yes |
| T-51 | "No assessments recorded yet." when nothing is graded | Yes |

**Decisions that change the ticket:** D-1 (T-45, T-51) adds information boxes the Jira text does not mention; Jira's "automatic checks … later" still holds, as nothing is ticked automatically. D-2 (T-50) widens what a trainer can read to their own past decisions. D-3 (T-44) adds a migration.

## 9. Findings

| ID | Finding | Severity | Suggested action |
|---|---|---|---|
| A-1 | The Jira description says "acceptance criteria (24) and test cases (10)"; there are now 26 and 19, and it does not mention the figure boxes (T-45, T-51), the history labels (T-47) or T-50 | Low | Update the description |
| A-2 | No pull request; the review fixes have not had a second review | Medium (release) | Open a pull request into `dev` and review it |
| A-3 | Screen states not driven in a browser: loading, empty, error, read-only fields, other roles typing the address, the withdrawal page | Low | Check by hand, or accept as covered by the code and API checks |
| A-4 | The UAT acceptance predates the review fixes; the "No assessments recorded yet." text is new on screen | Low | Optional quick look by the project leader |
| A-5 | The 1,000-character limit is defined in the backend (`TRAINER_REMARKS_MAX`) and again in the frontend (`MAX_REMARKS`) | Low | Keep in step; same pattern as other modules |
| A-6 | The migration is not on Supabase | Info | Apply with approval when released |
| A-7 | The frontend has no unit test setup, so R-1, R-2, R-6 and R-9 have no automated test | Low (existing) | A frontend test setup is a separate task |
| A-8 | `npm audit`: backend 1 critical, 4 high; frontend 1 high. Not tied to this change | existing | Track separately |
| A-9 | The Supabase pooler ignored the read-only connection option; queries were plain reads and were repeated inside `BEGIN READ ONLY` | Low (process) | Always use `BEGIN READ ONLY` for shared-database checks |
| A-10 | Untracked `text.txt` (a personal note) in the working folder | Low | Keep it out of commits |

## 10. Questions for the product owner

1. **Is a trainer rejection final for that request?** The code, TC-03 and UAT 5 behave so (the trainee submits a new request), but no decision or criterion says it for MP-61, unlike the withdrawal (MP-47, item 5). Options: log it as a decision and add it to CT-15 (recommended), or leave it implied.

## 11. Final check and merge of `dev` (2026-12-02)

After the audit, `dev` moved 4 commits ahead (MP-62 Registrar clearance, PR #162, and two Clearance Progress commits), and a trial merge conflicted. `dev` was merged into the branch.

**Merge.** One file had conflicts: `backend-nestjs/src/clearance/clearance.service.ts`, in 7 places. Both tickets had added their own section in the same spots. Resolved by keeping both: the trainer code as audited, the registrar code exactly as on `dev`, both sets of imports. `Sidebar.tsx`, `AppRouter.tsx` and `registrar.module.ts` merged on their own; the three clearance pages keep separate addresses.

**Tailored.** MP-62 widened the shared list select to carry the trainee's name and system ID, so the trainer list select now reuses it instead of keeping its own copy. The shared detail select now also loads payments, requirements and uniform data for the Registrar. The trainer serializer picks its fields one by one, so none of it reaches the trainer (checked by API).

**Not changed (question Q-2).** `dev` added a redesigned progress view (`ApprovalProgress`), used by the Registrar panel and the withdrawal page. The trainer panel and the trainee detail page still use `ClearanceProgress`. Switching the trainer panel would change a screen accepted in UAT (T-48, T-49).

| Check on the merged code | Result |
|---|---|
| Backend lint, `tsc --noEmit`, `nest build`, `prisma validate` | 0 problems, pass, pass, valid |
| Backend tests | 28 suites, **379 of 379** (365 before, 14 from MP-62) |
| Frontend lint, `tsc -b`, `vite build` | 0 problems, pass, pass |
| Migrations on an empty database | 22 of 22 apply (`dev` added none) |
| MP-61 API regression (`api61`) | 36 of 36 |
| Trainer to Registrar flow (new) | 18 of 18: Registrar sees only requests the trainer validated, detail shows the trainer step and four checks, trainer detail carries no payment or requirement data, Registrar validate and reject, trainer history keeps its own "validated" decision after a Registrar rejection, trainer cannot act again, Registrar cannot skip the trainer, 403 both ways, history rows in order |
| Browser (headless Edge) | 9 of 9: trainer page and history, trainer panel on a Registrar-rejected request (reason shown, no buttons), Registrar page lists trainer-validated requests, each role sent to 403 on the other's page address, trainee list, no page errors |

**Changes from the audit.** CT-18 moves from PARTIAL to **PASS**: totals **23 PASS, 3 PARTIAL, 0 NOT MET (26)**. TC-10 stays PARTIAL (the Encoder step, MP-63, is not built). A-11 (merge conflict) is fixed.

**Test data.** Throwaway PostgreSQL 17 cluster on 127.0.0.1:55493, backend on port 3993, frontend on port 5193, made-up accounts from the audit seed. All stopped; the cluster folder and the browser profile removed. Scripts and screenshots stay in the session scratchpad, not in the repo. Supabase not touched.

**Final verdict: ready for a pull request into `dev`.** Not done until it is reviewed and merged.

| ID | Finding | Severity | Suggested action |
|---|---|---|---|
| A-11 | Merge conflict with `dev` after MP-62 | Fixed | Merged and resolved on the branch |
| A-12 | Since MP-62, the shared detail select loads payments, requirements and uniform data for every detail view (trainee and trainer too). Not sent to them, but read from the database | Low | Give the Registrar its own detail select (MP-62 follow-up) |

### Questions for the product owner

2. **Q-2: Should the trainer panel use the new progress design?** Options: keep `ClearanceProgress` on the trainer and trainee pages for now (current), or move both to `ApprovalProgress` in one follow-up so all three roles match (recommended).

## 12. Release steps still open

1. Open a pull request from `feature/MP61-trainer-clearance-validation` into `dev`, and review it.
2. Update the Jira description (A-1).
3. After merge, apply `20261205_clearance_history_kept` to Supabase only with the project leader's approval.
4. Promote to `staging` and `main` as for MP-67.
