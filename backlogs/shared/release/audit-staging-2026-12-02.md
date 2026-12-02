# Staging: Definition of Done Audit (2026-12-02)

| Field | Value |
|-------|-------|
| **Date** | 2026-12-02 |
| **Audited** | `origin/staging` at `6f6c875` (merge of PR #160, 2026-12-02 13:20). Run from a clean checkout in a temporary folder outside the repo |
| **Compared with** | `origin/main` at `2729b46` and `origin/dev` at `337d775`. `staging` and `main` hold the same code: the `backend-nestjs` and `frontend` trees are identical (`f1c795e`, `0f5baf9`) and `git diff` shows no file change. `main` is 14 commits ahead of `staging` (merge commits of the release PRs only). `dev` is 79 commits ahead of `staging` (MP-61, MP-62, MP-44 records and the `dev` audit) |
| **On staging** | Everything on `main`: last release MP-67 Trainer Attendance and MP-71 Trainer Grading (PR #154, #158), MP-69 Trainer Competency Setup (PR #146, #149), MP-60 trainee clearance form (PR #131). **Not on staging:** MP-61 and MP-62 (the Trainer and Registrar clearance steps), only on `dev` |
| **How it was run** | Clean install from the lockfiles, lint, type check, build and tests in both projects. A throwaway local PostgreSQL 17 cluster (127.0.0.1:55496, time zone UTC) with two databases: `fresh` for the migrations and `smoke` for a running backend with made-up seed data. The shared Supabase database: read-only queries only, inside `BEGIN READ ONLY ... ROLLBACK` |
| **Not audited** | The test cases and UAT were not re-run one by one: the code is the same as on `main`, audited on `ef3627b` the same day (`trainer/audit-main-mp67-mp71.md`). No browser run on a deployed staging site (none is set up). No timing on Supabase |
| **Definition of Done used** | The release checks of the earlier staging and main audits: engineering checks, migrations on an empty database, Supabase in step with the migrations, a smoke test of every role's pages, branch hygiene |

## Verdict

**`staging` is healthy and in step with `main`.** Nothing is waiting on `staging` to go to `main`.

1. Engineering checks pass in both projects: 247 of 247 unit tests in 21 suites, lint 0 problems, type check and build clean.
2. All 21 migrations apply to an empty database. The schema matches `schema.prisma` except the known TECH-03 drift. The three history tables refuse changes (6 triggers).
3. Supabase is in step: 21 of 21 migrations, "Database schema is up to date", the same 6 history triggers, row level security on every table.
4. Smoke test 29 of 29: every role reaches its own pages, no page answers without a token or for another role, no password hash or token in an answer.
5. MP-61 and MP-62 are not on `staging` (their pages answer 404). They should not come to `staging` before MP-62 F-1 is fixed and merged into `dev`, and `20261205_clearance_history_kept` is applied to Supabase (see `shared/clearance-request/audit-dev-mp61-mp62.md`).

## Engineering checks

| Area | Command | Result |
|---|---|---|
| Backend install | `npm ci` | PASS |
| Backend lint (no fix) | `npx eslint "{src,apps,libs,test}/**/*.ts"` | PASS, 0 problems |
| Backend types | `npx tsc --noEmit` | PASS |
| Backend build | `npx nest build` | PASS |
| Prisma | `npx prisma validate` | PASS |
| Backend tests | `npx jest` | PASS, 21 suites, 247 of 247 |
| Frontend install | `npm ci` | PASS |
| Frontend lint | `npx eslint .` | PASS, 0 problems |
| Frontend types | `npx tsc -b` | PASS |
| Frontend build | `npx vite build` | PASS |
| Dependencies | `npm audit --omit=dev` | Backend 7 (2 moderate, 4 high, 1 critical), frontend 2 (1 moderate, 1 high). Existing advisories, the same as on `main`; no code differs from `main` |

## Migration and database

| Check | Result |
|---|---|
| Migrations in `staging` | 21, the last `20261204_attendance_history_kept` |
| Applied to an empty database | 21 of 21, no error (byte-order mark of `0_init` stripped in memory only, TECH-02) |
| Tables | 45 |
| Schema compared with `schema.prisma` | Only the known TECH-03 drift (three enum types and five nullable columns in `trainee` and `trainer`) |
| History tables locked | 6 triggers: `competency_setup_history`, `outcome_assessment_history` and `attendance_history`, each with a no-change and a no-truncate trigger |
| Supabase, `prisma migrate status` against `staging`'s folder (read-only) | 21 migrations found, "Database schema is up to date" |
| Supabase, migrations finished | 21, the last `20261204_attendance_history_kept` |
| Supabase, history triggers | 6 |
| Supabase, tables without row level security | 0 |
| Supabase, attendance and grading data | 0 sessions, 0 attendance, 0 outcome results, 0 competencies; 0 orphan rows |

## Smoke test (throwaway database, backend built from `6f6c875`)

| Group | Checks | Result |
|---|---|---|
| Trainer: attendance, grades, competencies, classes, withdrawals | 200 on its own pages, no password hash or token, 401 without a token, 403 for the 4 other roles | 7 of 7 |
| Trainee: clearance requests, form options, dashboard, withdrawals | as above | 7 of 7 |
| Registrar: withdrawals, filter options, uniform distribution | as above | 7 of 7 |
| Admin: withdrawals, programs | as above | 7 of 7 |
| MP-61 and MP-62 pages not on `staging` | `/trainer/clearance-requests`, `/registrar/clearance-requests` answer 404 | 1 of 1 |
| **Total** | | **29 of 29** |

## Branch hygiene and release state

| Check | Result |
|---|---|
| `staging` against `main` | Same code; `main` 14 merge commits ahead |
| `staging` against `dev` | 79 behind, 20 ahead (merge commits of the `dev` → `staging` PRs only) |
| Open PRs into `staging` | None |
| Secrets or `.env` files tracked | None |
| Next release | MP-61 and MP-62 from `dev`, after MP-62 F-1 is merged and the clearance history migration is on Supabase |

## Findings

| ID | Finding | Severity | Suggested action |
|---|---|---|---|
| S-1 | The dependency advisories (backend 1 critical, 4 high) are still open | Existing | Already tracked on `main`; update the packages in their own ticket |
| S-2 | TECH-03 schema drift still on `staging` | Existing | Already tracked as TECH-03 |

No new finding on `staging`.

## Where the test data lived and what was cleaned up

| Item | Where | Cleaned up |
|---|---|---|
| Clean checkout of `staging` | Temporary folder outside the repo | Removed (`git worktree remove`) |
| Throwaway PostgreSQL cluster, databases `fresh` and `smoke` | 127.0.0.1:55496, temporary folder | Stopped and folder removed |
| Backend for the smoke test | 127.0.0.1:3996 | Stopped, port free |
| Seed data and scripts | Temporary folder outside the repo | Not in the repo |
| Supabase | Read-only queries only | Nothing written |
