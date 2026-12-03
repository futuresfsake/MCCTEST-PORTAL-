# Main after release: Definition of Done Audit (MP-67 and MP-71 together)

| Field | Value |
|-------|-------|
| **Date** | 2026-12-02 |
| **Audited** | `origin/main` at `ef3627b` (merge of PR #158, `staging` → `main`, 2026-12-02 13:03). Run from a clean checkout of `ef3627b` in a temporary folder outside the repo. The local `dev` checkout has nothing uncommitted except `text.txt`, a personal notes file that is not tracked |
| **Compared with** | `origin/dev` at `54a2498` and `origin/staging` at `49c6f3b`. The three branches hold the same files (`git diff` empty for both). `dev` is 0 commits ahead of `main`, `main` is 32 ahead of `dev` (release merges only). The code folders are byte for byte those of the staging audits: tree `backend-nestjs` `f1c795e` and `frontend` `0f5baf9` on both `7172db6` (staging audits) and `ef3627b`. Since the staging audits, only seven files under `backlogs/` changed (PR #156) |
| **In the release** | MP-67 Trainer Attendance (PR #151, #155) and MP-71 Trainer Grading (PR #150), with their three migrations (`20261123_trainer_attendance`, `20261202_grading`, `20261204_attendance_history_kept`) |
| **Jira status** | MP-67 **Done** (assignee Vince Jon Gonzalez), MP-71 **Done** (assignee Chelsea Cllj) |
| **How it was run** | Clean install from the lockfiles, lint, type check, build and tests in both projects on `ef3627b`. A throwaway local PostgreSQL 17 cluster (127.0.0.1:55480) with one database, `fresh`: all 21 migrations from nothing, `prisma migrate diff` against `schema.prisma`, then made-up accounts and rows. The `main` backend build on port 3980 against `fresh`, and a script of 28 API checks. Supabase: read-only queries inside `BEGIN READ ONLY ... ROLLBACK` |
| **Not audited** | **The test cases and UAT were not re-run one by one on `ef3627b`.** They were run on `7172db6` / `057541a` two hours earlier (`attendance/audit-staging.md`, `grading/audit-staging.md`). The code is byte for byte the same, and the 28 API checks below repeat the core of both on `ef3627b`, but the screens were not opened in a browser in this audit. Also not audited: the deployed site (none is configured), Supabase timing, and a break-it check (the unit tests did not change) |
| **Definition of Done used** | Jira MP-67 and MP-71, `attendance/acceptance.md` (52 criteria, 17 test cases), `grading/acceptance.md` (36 criteria, 15 test cases), the two `uat.md` files, `trainer/decisions.md`, and the two staging audits |

---

## Verdict

**`main` is in a good state. MP-67 and MP-71 are released and work on `main`.** Nothing blocks. What is open is small and already known.

1. **`main` holds exactly what was audited.** Same files as `dev` and `staging`; the code folders have the same git tree as the commit the staging audits tested.
2. **Engineering checks pass on `main`.** Lint, type check and build in both projects, `prisma validate`, 247 of 247 backend tests in 21 suites.
3. **The migrations are right.** All 21 apply to an empty database; the only drift from `schema.prisma` is the known TECH-03. On Supabase (read only) all 21 are recorded as finished, the constraints, history triggers and row level security are in place, and the new tables are still empty.
4. **The features work on the `main` build.** 28 of 28 API checks: the 401 and 403 matrix (70 calls), ownership, attendance save and correction rules, the R-3 hours fix, stale saves, exports, grading saves, and no sensitive fields. The three history tables refuse UPDATE, DELETE and TRUNCATE.
5. **Open, not blocking:** UAT re-acceptance on the released code was asked of the project leader and is not recorded (M-1). The Jira texts are out of date (F-12, F-15). Weak MP-67 unit tests (F-3). The low findings in the staging audits (O-60).

## 1. Engineering checks (on `ef3627b`)

| # | Check | Result |
|---|-------|--------|
| 1 | Backend `npm ci`, `prisma generate` | PASS (with a placeholder `DATABASE_URL`, as `prisma.config.ts` needs one) |
| 2 | Backend `eslint "{src,apps,libs,test}/**/*.ts"` (no fix) | PASS, 0 problems |
| 3 | Backend `tsc --noEmit`, `nest build` | PASS |
| 4 | Backend `jest` | PASS, **247 of 247, 21 suites**. The staging audits reported 309 in 24: the difference is three uniform-distribution spec files that exist only in the local checkout and are ignored by git (M-2). MP-67 and MP-71 specs are all on `main` |
| 5 | `prisma validate` | PASS |
| 6 | Frontend `npm ci`, `eslint .`, `tsc -b`, `vite build` | PASS (existing warning: a chunk over 500 kB) |
| 7 | `npm audit --omit=dev` | Backend 7 (1 critical, 4 high, 2 moderate), frontend 2 (1 high, 1 moderate). Same as the staging audits. From this release: only `exceljs` → `uuid` (moderate, F-14) |

## 2. Migrations and database

| # | Check | Result |
|---|-------|--------|
| 1 | All 21 migrations on an empty database (`0_init` byte-order mark stripped in memory, TECH-02) | PASS, 21 of 21 |
| 2 | `prisma migrate diff` from the database to `schema.prisma` | Only TECH-03 (3 enums, 5 `trainer` columns). Nothing for attendance or grading |
| 3 | History tables after real saves | `attendance_history` (6 rows) and `outcome_assessment_history` (1 row) refuse UPDATE, DELETE and TRUNCATE; `competency_setup_history` refuses TRUNCATE (empty, so UPDATE and DELETE have no row to hit) |
| 4 | **Supabase, read only** | All 21 migrations finished and not rolled back, including the three of this release. One extra row: an attempt of `20260914_add_program_schedule` on 2026-09-14 that was rolled back and applied again, harmless. Constraints `training_session_hours_check`, `training_session_batch_id_session_date_key`, `attendance_session_id_enrollment_id_key` present. The six history triggers (attendance, grading, setup) present. Every public table has row level security. 0 sessions, 0 attendance, 0 attendance history, 0 outcome results |

## 3. Evidence from real use

None yet. Supabase has no attendance and no grading rows.

## 4. Acceptance criteria

Not re-checked one by one. The code did not change since the staging audits (section header), so their results stand for the code, and the checks in section 7 repeat the core on `ef3627b`:

| Ticket | Criteria | Staging audit result (`057541a`) | Re-checked on `ef3627b` |
|---|---|---|---|
| MP-67 | 52 | 49 PASS, 1 PARTIAL (AT-27), 2 DEFERRED (AT-32, AT-33) | AT-2, AT-3, AT-4, AT-5, AT-6, AT-7, AT-12, AT-13, AT-14, AT-20, AT-21, AT-23, AT-24, AT-25, AT-31, AT-35, AT-48: PASS |
| MP-71 | 36 | 35 PASS, 1 PARTIAL (GR-23) | Role and ownership checks, method required for Competent, save, stale save 409, history in the trainee detail, summary, CSV export, no sensitive fields: PASS |

Test cases: MP-67 15 PASS, 2 PARTIAL of 17; MP-71 15 of 15 (staging audits, not re-run). UAT: MP-67 7 of 7, MP-71 5 of 5 (audit runs on `057541a`, not re-run; accepted by the project leader on earlier commits, see M-1).

## 5. Tests run (full inventory)

| What | Count and result |
|---|---|
| Backend unit tests, whole suite | 247 of 247, 21 suites |
| Engineering checks | 7, all PASS (section 1) |
| Migration checks | Fresh 21 of 21, drift (TECH-03 only), history blocks, Supabase read only (section 2) |
| API script on the `main` build | **28 of 28.** Security 3 (401 for 14 routes, 403 for 4 roles on 14 routes = 56, no password hash, birth date, contact or email). Attendance 16 (own batches, other trainer 404, today's roster, suggested 3.75 hours for 08:00 to 11:50, future date 400, 3.3 hours 400, save today, past date without reason 400 and with reason 200, stale save 409, unknown status 400, summary, `.xlsx` export, history, session with rows not deletable 409, Trainee Dashboard 7.75 hours). Grading 9 (own batches, other trainer 404, matrix, Competent without method 400, save, stale save 409, trainee detail, summary, CSV export) |
| Browser, UAT, break-it | Not run in this audit (see "Not audited") |

| Where the test data lived | Cleaned up |
|---|---|
| Throwaway PostgreSQL 17 cluster on 127.0.0.1:55480 in the session's temporary folder, outside the repo | Stopped, folder deleted |
| `main` backend on port 3980 | Stopped; nothing listens on 3980 or 55480 |
| Clean checkout of `ef3627b`, seed SQL, API script, password hash | Same temporary folder; the checkout removed with `git worktree remove`, the files deleted. `git grep` finds none of the made-up accounts or passwords in the repo |
| Supabase | Read only, nothing written |

## 6. Definition of Done

| Item | Status |
|---|---|
| Acceptance criteria met | MP-67 49 PASS, 1 PARTIAL, 2 DEFERRED by decision; MP-71 35 PASS, 1 PARTIAL |
| Test cases run | Staging audits; not re-run on `ef3627b` |
| UAT | Audit runs pass; acceptance by the project leader on earlier commits (T-41 and the MP-71 sign-off). Re-acceptance on the released code not recorded (M-1) |
| Lint, types, build, unit tests | PASS on `main` |
| Migrations tested on a throwaway database | PASS, and applied on Supabase (O-61) |
| Code reviewed and merged | Reviewed in the `dev` audit. **Merged into `main`** (PR #158, 2026-12-02 13:03) |
| Documentation and tracking | Backlog updated with this audit. Jira texts out of date (F-12, F-15) |

## 7. Decisions

T-21 to T-42 in `trainer/decisions.md` apply. The code on `main` is the code checked against them in the staging audits; no decision changed. No new decision in this audit. The staging audit's question 1 (re-accept UAT on the released code) is still open: nothing records an answer, although the release went ahead (M-1).

## 8. Findings

| ID | Finding | Severity | Suggested action |
|---|---|---|---|
| M-1 (new) | The staging audit asked the project leader whether the earlier UAT acceptance covers the R-3 and R-4 changes. No answer is recorded, and `staging` was promoted to `main` | Low | Record the answer as a decision in `trainer/decisions.md` (accepted as is, or a short look at the attendance page on `main`) |
| M-2 (new) | The earlier audits counted 309 tests, but `main` has 247. The other 62 are in three uniform-distribution spec files that are only in the local checkout and ignored by git | Low | Count only tracked tests in audits, or decide whether those specs belong in the repo |
| F-12, F-15 | MP-67 Jira comment out of date; description says one migration | Low | Update the Jira text |
| F-3 | MP-67 unit tests catch 6 of 12 faults | Medium | Add the six service tests |
| O-60 items | AT-27 / R-2, F-7, F-11, R-5, R-8, R-10 (MP-67); R-6, R-7, G-1, F-2, F-4 (MP-71) | Low | As in the staging audits |

## 9. Release steps still open

1. Record the answer to M-1.
2. Update the MP-67 Jira comment and description (F-12, F-15).
3. Later: F-3 tests and the low findings (O-60).
