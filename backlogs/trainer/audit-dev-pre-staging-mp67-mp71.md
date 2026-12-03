# Dev before staging: Definition of Done Audit (MP-67 and MP-71 together)

| Field | Value |
|-------|-------|
| **Date** | 2026-12-02 |
| **Audited** | `origin/dev` at `4f3e93f` (merge of PR #151, MP-67), clean checkout, nothing uncommitted except `text.txt` (a personal notes file, not tracked). Local `dev` had one old copy of an MP-47 docs commit (`537432f`) whose content is already on `dev` as `4631132`; it was moved to the branch `backup/dev-local-537432f` and local `dev` reset to `origin/dev` |
| **Compared with** | `origin/staging` at `1badc39`, `origin/main` at `4e26cc7`. `dev` is 67 commits ahead of `staging`. `staging` has 17 commits `dev` lacks, all release merges with no file changes. Trial merge of `dev` into `staging`: clean. 74 files changed, 54 outside `backlogs/` |
| **In the delta** | MP-71 Trainer Grading (PR #150), MP-67 Trainer Attendance (PR #151, including the T-42 history block), and the `dev` merges into both branches |
| **Jira status** | MP-67 **Done** (2026-12-02 10:23), MP-71 **Done** (2026-12-01 16:27). Neither is on `staging` or `main` yet (finding R-12) |
| **How it was run** | Clean install from the lockfiles, lint, type check, build and tests in both projects. A throwaway local PostgreSQL 17 cluster (port 55470) with four databases: `fresh` (all 21 migrations from nothing), `upgrade` (built as Supabase is today, then `prisma migrate deploy`), `failsession` and `faildup` (failure tests). The backend built from `4f3e93f` ran against `upgrade` with made-up accounts, and an end-to-end script exercised it. Supabase was read inside a read-only transaction only. An independent code review of the whole delta (`origin/staging...origin/dev`) was run and every finding was checked against the code |
| **Not audited** | The pages in a browser by the audit itself. The project leader used the MP-67 screens on 2026-12-02 (UAT sign-off T-41) and the MP-71 screens on 2026-12-01 (UAT sign-off). The deployed site, Supabase timing, and a real `prisma migrate deploy` on Supabase (not allowed without the project leader) |
| **Definition of Done used** | The two tickets' acceptance criteria and test cases (`trainer/attendance/acceptance.md`, `trainer/grading/acceptance.md`), their audits (`trainer/attendance/audit-dod.md`, `trainer/grading/audit-dod.md`), the Jira migration safety comment, and the earlier `dev` audit format (`shared/withdrawal/audit-dev-pre-staging-mp49.md`) |

---

## Verdict

**`dev` can go to `staging` once the three migrations are applied to Supabase with the project leader's approval and the pre-checks in section 9. It is not ready for `main` until R-3 and R-4 are fixed or accepted.**

1. **The two features work together on `dev`.** 48 of 48 end-to-end checks pass on the upgraded database: a sweep of 66 GET routes for 6 callers (396 calls, no 5xx), MP-67 attendance 22 of 22, MP-71 grading 17 of 17, no sensitive data 8 of 8.
2. **Engineering checks are clean.** Lint, type check and build in both projects, `prisma validate`, and 308 of 308 backend tests.
3. **The migrations apply the way the release will run them.** On a database built as Supabase is today, `prisma migrate deploy` applies `20261123_trainer_attendance`, `20261202_grading` and `20261204_attendance_history_kept`; no existing row changes; row level security is on the new tables; all three history tables refuse UPDATE, DELETE and TRUNCATE.
4. **Supabase is ready for them today** (read only, 2026-12-02): `training_session`, `attendance` and `trainee_outcome_status` are empty, no duplicates, all 7 batches `OPEN`, the three migrations are the only pending ones.
5. **Two migrations were not all or nothing (R-11), fixed the same day (section 10).** `20261202_grading` (known, O-50) and `20261123_trainer_attendance` (new) have no `BEGIN`/`COMMIT`. A failure part way leaves objects behind and needs a manual clean-up. Shown on `faildup`.
6. **Code review: 10 findings, all confirmed.** Two Medium, shown in practice: suggested session hours are not rounded and can be refused (R-3, dormant: no Supabase schedule is affected), and the attendance page keeps "today" from when it was opened (R-4). The rest are Low (section 8).

---

## 1. Engineering checks

| # | Check | Result |
|---|-------|--------|
| 1 | Backend `npm ci`, `prisma generate` | PASS |
| 2 | Backend `eslint "{src,apps,libs,test}/**/*.ts"` (no fix) | PASS, 0 problems |
| 3 | Backend `tsc --noEmit`, `nest build` | PASS |
| 4 | Backend `jest` | PASS, 308 of 308, 24 suites |
| 5 | `prisma validate` | PASS |
| 6 | Frontend `npm ci`, `eslint .`, `tsc -b`, `vite build` | PASS (existing chunk-size warning) |
| 7 | `npm audit --omit=dev` backend | 7 (1 critical, 4 high, 2 moderate). From the delta: only `exceljs` → `uuid` 8.3.2 (moderate), known as MP-67 F-14. `ws` comes from `@google/genai`, `cross-spawn` and `prisma` → `effect` were there before |
| 8 | `npm audit --omit=dev` frontend | 2 (1 high, 1 moderate). No frontend package changed in the delta |
| 9 | Package changes in the delta | One: `exceljs ^4.4.0` (backend, MP-67) |

## 2. Migrations and database

Three migrations in the delta, none applied to Supabase.

| # | Check | Result |
|---|-------|--------|
| 1 | All 21 migrations on an empty database (`0_init` byte-order mark stripped in memory, TECH-02) | PASS |
| 2 | `prisma migrate diff` against `schema.prisma` | TECH-03 only (3 enums, 5 trainer columns). Nothing for the new objects |
| 3 | Row level security, fresh database | On for every table |
| 4 | History blocks, fresh database | `attendance_history`, `competency_setup_history`, `outcome_assessment_history`: each has a row trigger (UPDATE, DELETE) and a TRUNCATE trigger |
| 5 | Upgrade the way the release runs: 18 migrations applied and recorded (`migrate resolve --applied`), TECH-03 lines matched to Supabase, made-up rows in 43 tables, then `prisma migrate deploy` | PASS. "All migrations have been successfully applied." Rows compared per table by hash: unchanged, except `trainee_outcome_status`, whose two rows keep every value and gain the two new columns (`assessment_method` null, `updated_at` default) |
| 6 | Row level security after the upgrade | On for `attendance_history` and `outcome_assessment_history`. Only `_prisma_migrations` is without it, because in this test Prisma created it after the security migration; on Supabase it existed before |
| 7 | Failure: a `training_session` row exists | `20261123` fails on its first statement (`hours` contains null values). Nothing left behind. Prisma marks the migration failed (P3018) |
| 8 | Failure: a duplicate result pair | `20261202` fails at its unique index **and leaves `assessment_method_enum`, the new column and `outcome_assessment_history` behind** (R-11). Prisma marks it failed |
| 9 | Supabase, read only (2026-12-02) | Pending: exactly these three migrations. `training_session` 0, `attendance` 0, `trainee_outcome_status` 0 rows, no duplicate pairs, `refuse_history_change` present, 7 batches all `OPEN` |
| 10 | T-42 block in practice (from MP-67 section 12, rerun here) | Direct UPDATE refused; deleting an empty session still works and keeps its history |

## 3. Evidence from real use

None. Supabase has no attendance or grading data yet. 10 program schedules exist; all are whole quarter hours, so R-3 cannot happen with today's data.

## 4. End-to-end checks

Backend built from `4f3e93f`, against `upgrade` after the deploy. Made-up accounts in the throwaway database only.

| Group | Result | What it covers |
|---|---|---|
| GET sweep | 1 of 1 | Every GET route without a path parameter (66) as no token, Admin, Registrar, Encoder, Trainer and Trainee: 396 calls, no 5xx |
| MP-67 attendance | 22 of 22 | Own ONGOING batches only (a trainer whose `trainer.id` differs from the user id), other trainer's batch refused, 403 for the four other roles, roster without the withdrawn trainee, first save, 409 without and with an old version, change with the version, past date needs a reason, CLOSED batch 409, future date 400, summary never over 100%, `.xlsx` export, history rows, delete with rows 409, database refuses a history update, Trainee Dashboard after attendance |
| MP-71 grading | 17 of 17 | Own batches, matrix, other trainer and Admin refused, new result, grading a result that existed before the migration, 409 without the version, a Competent result changed only with a reason, outcome of another program refused, two attempts kept, database refuses deleting history, CSV export without formula starts, summary, one trainee with attempts, Trainee Dashboard after grading |
| Sensitive data | 8 of 8 | Attendance batches, sheet, summary, history, grade batches, matrix, trainee detail, Trainee Dashboard: no password, hash, session token, mother or father name |
| **Total** | **48 of 48** | |

The first run gave 43 of 48; the 5 misses were field names in the script (`entries`, `outcomeId`, `updatedAt`), not the app. Rerun from a rebuilt database: 48 of 48.

## 5. Acceptance criteria (changes only)

Both tickets were audited on their branches (MP-67: 49 PASS, 1 PARTIAL, 2 DEFERRED of 52; MP-71: 35 PASS, 1 PARTIAL of 36). This audit changes two MP-67 statuses because of the code review:

| # | Criterion (short) | Was | Now | Why |
|---|---|---|---|---|
| AT-12 | Default hours from the schedule, trainer can change them | PASS | **PARTIAL** | R-3: a schedule not on a quarter hour suggests hours the save refuses (shown: 08:00 to 11:50 gives 3.83, save 400) |
| AT-21 | A past session needs a reason | PASS | **PARTIAL** | R-4: past midnight on an open page the reason box is hidden while the server asks for it. The API rule itself works |

MP-67 is now **47 PASS, 3 PARTIAL (AT-12, AT-21, AT-27), 2 DEFERRED** = 52. MP-71 unchanged.

## 6. Test cases and UAT

Not rerun one by one in this audit; the end-to-end script covers their API paths on the merged code (section 4). UAT: MP-67 7 of 7 accepted by the project leader 2026-12-02 (T-41); MP-71 5 of 5 accepted 2026-12-01. Neither UAT covered R-3 or R-4.

## 7. Tests run (full inventory)

| What | Count and result |
|---|---|
| Backend unit tests | 308 of 308, 24 suites |
| Engineering checks | 9, all PASS (section 1) |
| Migration checks | fresh 21 of 21, drift, RLS, triggers, upgrade by `migrate deploy`, 2 failure cases, Supabase read-only state (section 2) |
| End-to-end script | 48 of 48 (section 4) |
| Code review | 10 findings, each checked in the code; R-3 shown on the running API |
| Supabase | Read-only queries only, in `BEGIN READ ONLY ... ROLLBACK`, plus `prisma migrate status` |

| Where the test data lived | Cleaned up |
|---|---|
| Throwaway PostgreSQL 17 cluster on 127.0.0.1:55470 (`fresh`, `upgrade`, `failsession`, `faildup`) in a temporary folder outside the repo | Stopped and the folder deleted after the audit |
| Backend on port 3970 against that cluster | Stopped |
| Seed and script files with the made-up accounts and password | In the same temporary folder, deleted. `git grep` finds none of them in the repo |
| Supabase | No write. No test account there |

## 8. Findings

| ID | Finding | Severity | Suggested action |
|---|---|---|---|
| R-1 | `20261123` adds `training_session.hours NOT NULL` without a default and two unique keys; `20261202` adds a unique index. Any existing row or duplicate would stop the deploy | Medium (release), known F-4 | Release gate in section 9: check right before applying. Supabase is empty today |
| R-2 | Missing days keep counting after a batch's end date (known F-6, AT-27). New: a save is accepted after the end date while the batch is still `ONGOING` (`attendance.service.ts:894`) | Low | Stop both at the earlier of end date and today |
| R-3 | Suggested hours are the raw schedule length (`attendance.service.ts:949`) and the page uses them as is (`TrainerAttendancePage.tsx:119`). Not on a 0.25 step, the save is refused with a raw message | Medium (dormant) | Round to the 0.25 step on the server. No Supabase schedule is affected today |
| R-4 | `today` is a module constant (`TrainerAttendancePage.tsx:24`). Past midnight the default date, the picker limit and the reason box are a day behind; editing yesterday then fails with no way to give a reason | Medium | Compute Manila today when needed |
| R-5 | Trainee Dashboard loads every attendance row of each enrollment to add up hours (`dashboard.service.ts:215`) | Low | Sum in the database, keep the recent list limited |
| R-6 | Grading save locks the batch row before checking the trainer owns it (`trainer-grades.service.ts:383`) | Low | Check ownership in the locking query |
| R-7 | A result saved before the grading release has no attempt-history row, so its first change shows as attempt 1 and the earlier value is not in the history (`trainer-grades.service.ts:477`) | Low | None now (Supabase has no results). Backfill if results are ever imported |
| R-8 | A withdrawn trainee's stored remark with spaces or `''` makes the whole session unsaveable (`attendance.service.ts:343`) | Low | Normalize the stored remark before comparing |
| R-9 | `20261123_trainer_attendance` is named before migrations already on Supabase | Low | None needed for `deploy` (checked in section 2). Note for `migrate dev` on old local databases |
| R-10 | Program hours of 0 show "0.00 of 0 program hours" next to "—" (`dashboard.service.ts:243`) | Low | Test the number, not the Decimal object |
| R-11 | `20261202_grading` (known O-50) and `20261123_trainer_attendance` (new) have no `BEGIN`/`COMMIT`; a failure part way leaves objects behind | Medium | **Fixed 2026-12-02** (section 10) |
| R-12 | Jira says Done for MP-67 and MP-71; neither is on `staging` or `main` | Low | Accept, or move back to In Review until released |
| R-13 | Existing: TECH-02, TECH-03, `npm audit` items outside the delta, chunk over 500 kB, enrollments can be hard deleted (T-27) | existing | Already logged |

## 9. Release steps still open

1. ~~Decide R-11~~: wrapped 2026-12-02 (section 10).
2. ~~Decide R-3 and R-4~~: fixed 2026-12-02 (section 12).
3. ~~Apply the three migrations to Supabase~~: done 2026-12-02 (section 11).
4. Promote `dev` to `staging` (trial merge clean).
5. Jira: MP-67 comment still says 49 PASS (MP-67 F-12).

## 10. Follow-up: the two migrations made all or nothing (R-11), 2026-12-02

The project leader decided to wrap both migrations before they reach Supabase. `20261123_trainer_attendance` and `20261202_grading` now start with `BEGIN;` and end with `COMMIT;`, the same wrapper as `20261201_competency_setup`. No statement inside changed. Neither migration had been applied to any shared database, so changing the files breaks no recorded checksum.

Retested on a new throwaway PostgreSQL 17 cluster (port 55472), removed afterwards:

| # | Check | Result |
|---|-------|--------|
| 1 | All 21 migrations on an empty database | PASS. Six history triggers, every table with row level security |
| 2 | `20261123` made to fail at its last index (a planted index with the same name) | Nothing left behind: 0 types, 0 new columns, 0 new tables. After removing the cause, the rerun applies it |
| 3 | `20261202` made to fail at its unique index (the place a duplicate result would stop it) | Nothing from it left behind. After removing the cause, the rerun applies it |
| 4 | Supabase state (18 migrations recorded), then `prisma migrate deploy` | PASS. All three applied and recorded as finished, `migrate status` up to date |

R-11 is closed. O-50 and O-57 are Done.

## 11. Supabase: the three migrations applied, 2026-12-02

Approved by the project leader ("okay go apply the migration", 2026-12-02). Run from `dev` at `b7bf40a` (after PR #152, so the files carry the transaction wrapper).

| # | Step | Result |
|---|------|--------|
| 1 | Pre-check, read only | Pending: exactly the three. `training_session` 0, `attendance` 0, `trainee_outcome_status` 0 rows, no duplicates, none of the new objects present, `refuse_history_change` present, no failed migration recorded |
| 2 | `prisma migrate deploy` | Applied `20261123_trainer_attendance`, `20261202_grading`, `20261204_attendance_history_kept`. "All migrations have been successfully applied" |
| 3 | `prisma migrate status` | "Database schema is up to date!" All three recorded as finished |
| 4 | Row level security | On for every public table |
| 5 | History triggers | Six: `attendance_history`, `competency_setup_history`, `outcome_assessment_history`, each with a row and a TRUNCATE trigger |
| 6 | Block in practice (each in a transaction rolled back) | TRUNCATE refused on `attendance_history` and `outcome_assessment_history` |

O-61 is Done. Next: promote `dev` to `staging`.

## 12. Follow-up: R-3 and R-4 fixed, 2026-12-02

The project leader decided to fix both before `staging`. Branch `fix/attendance-hours-and-today`.

| Finding | Fix | Checked |
|---|---|---|
| R-3 suggested hours refused | `suggestedSessionHours` in `attendance.constants.ts`: the schedule length rounded to the nearest 0.25 hour, at least 0.25 when the class has any time, at most 24. No scheduled time stays 0, so the trainer enters the hours (AT-12) | New unit test: 08:00 to 11:50 gives 3.75; every length from 1 minute to 24 hours gives an hour count the save accepts |
| R-4 page keeps today | `TrainerAttendancePage.tsx` reads Manila today when it is needed: a state refreshed every 30 seconds and when the trainer comes back to the tab, used by the date picker limit and the reason box. Save reads the date again and, for a session that has just become a past one, asks for the reason before sending | Type check, lint and build. Not run in a browser over midnight |

Engineering checks after the fix: backend lint 0 problems, type check, 309 of 309 tests (24 suites); frontend lint, type check, build. No migration, no package change.

MP-67 is now **49 PASS, 1 PARTIAL (AT-27), 2 DEFERRED**. O-58 and O-59 are Done.
