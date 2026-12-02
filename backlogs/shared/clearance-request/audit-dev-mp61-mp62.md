# Dev before staging: Definition of Done Audit (MP-61 and MP-62 together)

| Field | Value |
|-------|-------|
| **Date** | 2026-12-02 |
| **Audited** | `origin/dev` at `337d775` (merge of PR #163, MP-61, 21:45), which sits on `7680884` (merge of PR #162, MP-62, 11:25). Run from a clean checkout of `337d775` in a temporary folder outside the repo, with nothing uncommitted |
| **Compared with** | `origin/main` at `2729b46` and `origin/staging` at `6f6c875`. `dev` is 79 commits ahead of `main` and 34 behind (release merges only). The delta is 47 files. 36 are code (+5075, −105): the Trainer step (MP-61), the Registrar step (MP-62), the shared clearance service, `ApprovalProgress`, and the routes and sidebar links. **1 migration** (`20261205_clearance_history_kept`). `schema.prisma` and every `package.json` and lockfile unchanged |
| **Jira status** | MP-61 **In Progress** (assignee Chelsea Cllj), although it is merged into `dev`. MP-62 **Done** (assignee Vince Jon Gonzalez) |
| **How it was run** | A clean install from the lockfiles, then lint, type check, build and tests in both projects. A throwaway local PostgreSQL 17 cluster on 127.0.0.1:55493 with four databases: `fresh` (all 22 migrations and `prisma migrate diff`), `upgrade` (the 21 earlier migrations with seeded history rows, then the new one), `mpfinal` and `mp62` (made-up accounts and requests). The `dev` backend build ran twice (ports 3993 and 3992), the `dev` frontend on 5193, and headless Edge drove the pages. Supabase: `prisma migrate status` and read-only queries inside `BEGIN READ ONLY … ROLLBACK` |
| **Not audited** | Statement counts with logging (performance) were not re-measured on `dev`. The break-it check was not re-run (the unit tests did not change in the merge; the branch audits found 12 of 12 for MP-61 and 8 of 12 for MP-62). Loading, empty and error states in a browser (code reading only). Printing. The deployed site (none is configured). Supabase timing. The Encoder step (MP-63 is not on `dev`) |
| **Definition of Done used** | Jira MP-61 and MP-62. `trainer/clearance/acceptance.md` (26 criteria, 19 test cases) and `uat.md` (8 scenarios). `registrar/clearance/acceptance.md` (24 criteria, 10 test cases) and `uat.md` (3 scenarios). The two branch audits (`trainer/clearance/audit-dod.md`, `registrar/clearance/audit-dod.md`). `trainer/decisions.md` and `registrar/decisions.md` |

---

## Verdict

**`dev` works and can go to `staging`. It is not ready for `main` until the items in "Release steps" are done.** The two steps work together: a request goes from the trainee to the Trainer to the Registrar and on to the Encoder's queue, each role sees only its own work, and the history is kept.

1. **Engineering checks pass** on `337d775`: lint, type check and build in both projects, `prisma validate`, and 317 of 317 backend tests in 25 suites.
2. **The migration is right.** All 22 migrations apply to an empty database. The only drift from `schema.prisma` is the known TECH-03. On a database that already had 32 history rows, the new migration kept every row unchanged (same checksum before and after). Afterwards UPDATE, DELETE and TRUNCATE are refused and new rows can still be added.
3. **MP-61 works on `dev`.** 36 of 36 API checks, and 8 of 8 UAT scenarios in a browser (24 checks).
4. **The two steps work together.** 18 of 18 checks of the real flow: Trainer validates, the Registrar sees the Trainer's checks and remark, validates or rejects, and the Trainer's history keeps both requests with the right status.
5. **MP-62 works, with its known findings still open.** 56 of 62 API checks, the same result as the MP-62 audit on `d3b43f2`: the findings F-1, F-2, F-5 and F-7 of that audit were merged unfixed. The most serious is F-1 (High): once the Encoder processes a request, it disappears from the Registrar's history and from "Validated by me". It cannot happen on `dev` yet, because the Encoder step (MP-63) is not built, but it will as soon as MP-63 lands. 3 of 3 UAT scenarios pass in a browser (8 checks).
6. **Supabase is consistent but not migrated.** 9 real requests, every one with a clearance row and a history row, no validated request without its validator, and no rejection without a reason. The new migration is **not applied** there yet, so history rows on Supabase can still be changed or deleted.
7. **Tracking is behind.** Jira MP-61 says In Progress and its description is out of date. Jira MP-62 says Done with a High finding open. The MP-62 audit results were never copied into its `acceptance.md` and `uat.md` (this audit records the UAT run).

## 1. Engineering checks (on `337d775`)

| # | Check | Result |
|---|-------|--------|
| 1 | Backend `npm ci`, `prisma generate` | PASS |
| 2 | Backend `eslint "{src,apps,libs,test}/**/*.ts"` (no fix) | PASS, 0 problems |
| 3 | Backend `tsc --noEmit`, `nest build` | PASS |
| 4 | Backend `jest` | PASS, **317 of 317, 25 suites**. The MP-61 branch audit reported 365: the 48 extra tests are in three uniform-distribution spec files that exist only in the local checkout and are ignored by git (M-2 of the `main` audit). No spec file was lost in the merge |
| 5 | `prisma validate` | PASS |
| 6 | Frontend `npm ci`, `eslint .`, `tsc -b`, `vite build` | PASS (existing notice: a chunk over 500 kB) |
| 7 | `npm audit --omit=dev` | Backend 7 (1 critical, 4 high, 2 moderate), frontend 2 (1 high, 1 moderate). The same as the `main` audit: no package changed |
| 8 | Secrets and stray files | No `.env` or key file tracked. No connection string, key or token in the code delta. `text.txt` is not tracked. No `console.log` added |

## 2. Migration and database

| # | Check | Result |
|---|-------|--------|
| 9 | Migrations in the delta | **1**: `20261205_clearance_history_kept` (MP-61, decision T-44). Two triggers on `clearance_status_history` that call the existing `refuse_history_change()` |
| 10 | All 22 migrations on an empty database | PASS. `0_init` with its byte-order mark removed in memory only (TECH-02). 45 tables |
| 11 | `prisma migrate diff` (migrated database against `schema.prisma`) | Only the known TECH-03 drift: 3 enums and 5 trainer columns. Nothing on the clearance tables |
| 12 | Upgrade test | 21 migrations, the project test seed (32 history rows), then the new migration: applied, **the same 32 rows with the same checksum** before and after. Then UPDATE and DELETE of one row, UPDATE of every row and TRUNCATE are refused with "The table clearance_status_history keeps its history". INSERT still works (4 rows added) |
| 13 | Foreign keys and indexes | Both foreign keys of `clearance_status_history` are `NO ACTION`, so deleting a request with history was already refused before this migration. `idx_clearance_history_request_changed`, `idx_request_form_pipeline_status` and `idx_clearance_status` cover the new lists |
| 14 | Supabase: `prisma migrate status` | 22 found, **`20261205_clearance_history_kept` not yet applied** |
| 15 | Supabase (read only): data | Requests: 1 waiting for the Trainer, 5 Trainer-validated, 2 Registrar-validated, 1 rejected. 20 history rows. 0 requests without a clearance row, 0 without a history row, 0 validated without the validator, 0 rejected without a reason. History triggers: 0 (migration not applied). `refuse_history_change` exists. Row level security on for the three clearance tables. Server time zone UTC |

## 3. Evidence from real use

Supabase already holds 9 clearance requests, and 7 of them have passed the Trainer step and 2 the Registrar step, so both pages are in real use. No request is past the Registrar, so the Encoder side and finding F-1 have not been met on real data yet. The audit never writes to Supabase.

## 4. Acceptance criteria, test cases and UAT

The per-criterion tables are in the two ticket audits. This audit re-ran the checks on the merged code, `337d775`. Only what ran here is counted.

### MP-61, Trainer (26 criteria, 19 test cases)

| Run on `337d775` | Covers | Result |
|---|---|---|
| API script, 36 checks | TC-02, TC-04, TC-05, TC-06, TC-07, TC-09, TC-11, TC-14, TC-15, TC-17 (roles, own batches only, the four checks, reject reason, wrong statuses, history rows, the database refusing history changes) | **36 PASS** |
| Cross-ticket flow, 18 checks | CT-18 (the Registrar sees the Trainer's step), the Trainer's history after the Registrar decides, the role walls between the two pages | **18 PASS** |
| Browser, UAT-MP-61-1 to 8 (24 checks) | Validate, the missing check, reject with a reason, history and search, the trainee view, a decided request, the figures boxes (T-45), the history labels (T-47) | **8 of 8 PASS** |

No MP-61 criterion failed on `dev`. The four PARTIAL criteria of the branch audit are unchanged (statement counts, and states not seen in a browser).

### MP-62, Registrar (24 criteria, 10 test cases)

| Run on `337d775` | Covers | Result |
|---|---|---|
| API script, 62 checks | CR-3 to CR-6, CR-8, CR-9, CR-12, CR-14 to CR-16, CR-19 to CR-22, TC-01 to TC-09 | **56 PASS, 6 FAIL** |
| Browser, UAT-MP-62-1 to 3 (8 checks) | Validate with the three checks, a missing check, reject without a reason, a request the Trainer has not validated | **3 of 3 PASS** |

The 6 failing checks:

| Check | Finding |
|---|---|
| CR-21: a decided request stays in the Registrar's history once the Encoder processes it | MP-62 F-1 (High) |
| CR-4: "Validated by me" keeps it after the Encoder processes it | MP-62 F-1 |
| CR-14: a NUL character in the remark gives 500, not 400 | MP-62 F-2, the same as TECH-07 |
| `remarks: null` on validate gives 400 (MP-61 accepts it) | MP-62 F-5 |
| CR-14: a missing reason gives 3 messages instead of one | MP-62 F-7 |
| CR-16: reject with the checks left out | The script's own error, as in the MP-62 audit: the checks must be sent as booleans |

**Totals for this run: MP-61 0 criteria failed. MP-62 3 criteria not met in full (CR-4, CR-14, CR-21), the same as its own audit. UAT 11 of 11 PASS (audit run).**

## 5. Security, concurrency, time zone

| Area | Result |
|------|--------|
| Roles | Trainer and Registrar endpoints answer 401 with no token. The trainee, encoder, admin and the other role get 403 (API scripts). In the browser, the Trainer cannot open the Registrar page and the Registrar cannot open the Trainer page. A trainer cannot open another trainer's request |
| Sensitive fields | No password hash or session text in any response. The Trainer's detail carries no payment, requirement or uniform data |
| Integrity | One history row per decision, in the same transaction (MP-61 TC-15, forced failure). After the migration the database refuses any change to a history row |
| Concurrency | Covered by the branch audits (conditional update on the status). Not re-run here |
| Time zone | When the database session is not in UTC, history rows written by the app are 8 hours off. `@default(now())` is filled in by Prisma and sent without a zone. On this audit's first run the cluster was in Asia/Shanghai, and 2 MP-62 checks failed only because of the time order. After the cluster was switched to UTC (like Supabase) they passed. Logged as **TECH-09** |

## 6. Frontend (browser, on the `dev` build)

- Both pages open from the sidebar, and the other roles are sent away.
- The Trainer's history search is kept in the address and survives a reload.
- The figures boxes read "8.00 hours. Of 316.00 program hours · 2.53 %" and "2 / 4 learning outcomes Competent". With nothing recorded they read "No attendance recorded yet." and "No assessments recorded yet.", and no box is ticked for the trainer.
- The history reads "Validated by the Trainer" and "Rejected by the Trainer" on the trainer and trainee pages.
- No page errors in any of the 32 browser checks.

## 7. Tests run (full inventory)

| Group | What was run | Result |
|-------|--------------|--------|
| Engineering | Backend eslint, `tsc`, `nest build`, `prisma validate`. Frontend eslint, `tsc -b`, `vite build`. `npm audit` in both | All clean. Advisories unchanged |
| Unit tests | `jest`, 25 suites | **317 of 317** |
| Break-it | Not re-run on `dev` (see "Not audited") | Branch audits: MP-61 12 of 12, MP-62 8 of 12 (MP-62 F-3) |
| Migrations | 22 on an empty database, `migrate diff`, upgrade test with 32 rows, refusal of UPDATE, DELETE and TRUNCATE, foreign keys, indexes | Section 2 |
| MP-61 API script | 36 checks | 36 PASS |
| MP-62 API script | 62 checks | 56 PASS, 6 FAIL (section 4). The first run in Asia/Shanghai gave 53 PASS; the 3 extra failures were the time zone (TECH-09) |
| Cross-ticket flow | 18 checks, Trainer to Registrar through the real endpoints | 18 PASS |
| Browser (headless Edge) | UAT-MP-61-1 to 8 and UAT-MP-62-1 to 3, 32 checks | 32 PASS. An earlier attempt of the script failed 5 checks because of the script itself (middle initials in the names, a panel read before it loaded, a request that was not at the Registrar step). It was fixed and re-run on a rebuilt database |
| Supabase (read only) | `migrate status`, 13 queries in a read-only transaction | Section 2 |
| Manual checks by the owner | MP-61 UAT accepted by the project leader on the branch (T-48, T-49). MP-62 UAT: none recorded | — |

### Where the test data lived and what was cleaned up

| What | Where | Cleaned up |
|------|-------|------------|
| Made-up accounts, programs, batches, requests, history, one session of attendance, 4 learning outcomes | The throwaway cluster on 127.0.0.1:55493 (databases `fresh`, `upgrade`, `mpfinal`, `mp62`). Never in the repository, never on Supabase | Cluster stopped and its folder deleted |
| The `dev` checkout, packages and builds | A temporary folder outside the repository | Removed (`git worktree remove`) |
| Scripts, seed SQL, screenshots, browser profiles | The session scratch folder | Scripts kept there, browser profiles deleted. `git grep` for the test password and the made-up control numbers outside spec files finds only one line in the MP-61 audit report (finding F-6) |
| Backends on 3992 and 3993, frontend on 5193, headless Edge | Local processes | Stopped |
| Supabase | Read-only queries only | Nothing to clean |

## 8. Definition of Done

| Item | MP-61 | MP-62 |
|------|-------|-------|
| Code reviewed and merged | PASS: PR #163 merged into `dev` | PASS: PR #162 merged into `dev` |
| Engineering checks | PASS | PASS |
| Unit tests | PASS (break-it 12 of 12 on the branch) | PARTIAL: no tests for the controller and the query DTO, break-it 8 of 12 (MP-62 F-3) |
| Acceptance criteria | PASS on `dev` (4 PARTIAL from the branch audit) | PARTIAL: CR-4, CR-14 and CR-21 not met in full |
| Migration tested on a throwaway database | PASS | No migration |
| Migration applied to Supabase | NOT DONE | — |
| UAT | 8 of 8, accepted by the project leader | 3 of 3 in the audit run. **Not accepted by a person** |
| Released to `staging` and `main` | NOT DONE | NOT DONE |
| Jira up to date | NOT DONE: In Progress, description out of date | Done, with F-1 open |

## 9. Decisions that apply

From `trainer/decisions.md`: T-44 (the database keeps the clearance history, applied by this delta's migration), T-45 (the figures beside the first two checks, information only), T-47 (history labels), T-48 and T-49 (UAT accepted). From `registrar/decisions.md`: the MP-62 entries that were in force at its audit. The code follows each of these on `dev` (section 4 and 6). This audit adds no new decision.

## 10. Findings

| ID | Finding | Severity | Suggested action |
|----|---------|----------|------------------|
| F-1 | MP-62 F-1 is on `dev`: a request leaves the Registrar's history and "Validated by me" once the Encoder processes it | High (latent until MP-63) | Fix before MP-63 is merged: scope the history by `registrar_validated_by` or the registrar's own history row, not the current status. Add a test. **Fix made 2026-12-02** on `fix/MP-62-registrar-history-scope`: CR-21 and CR-4 pass, MP-62 API 58 of 62. Not merged yet |
| F-2 | MP-62 F-2, F-5 and F-7 are on `dev`: NUL in a remark gives 500 (TECH-07), `remarks: null` gives 400, a missing reason gives 3 messages | Medium and Low | Apply the MP-61 remark rules to the Registrar DTO (null as not sent, refuse NUL, first failing rule only). MP-63 already does this |
| F-3 | The history migration is not applied to Supabase, so real history rows can still be changed | Medium | Apply `20261205_clearance_history_kept` after approval, with `migrate deploy`, then re-run the read-only checks |
| F-4 | Jira is behind: MP-61 In Progress, with "24 criteria, 10 test cases" and "automatic checks later" in the description (now 26, 19, and T-45 shows the figures). MP-62 Done with F-1 open | Low | Update MP-61 to the merged state and correct its description. Decide whether MP-62 stays Done |
| F-5 | MP-62 tracking files were not updated after its audit: `acceptance.md` still says IMPLEMENTED for 22 criteria and `uat.md` said NOT RUN | Low | This audit records the UAT run. Update the criteria statuses from the MP-62 audit |
| F-6 | The MP-61 audit report names the made-up test password in its cleanup table | Low | Remove the value from the report. It is not a real password |
| F-7 | TECH-09: app-written times are 8 hours off when the database session is not UTC. Supabase is UTC, so production is not affected | Low, existing | Logged. Keep every database in UTC, or set the time in the database (`DEFAULT now()` without a client value) |
| F-8 | MP-62 leftovers from its audit: `.gitignore` gained `/Registrar_Clearance.md` (a personal notes file), and the remote branch `feature/MP–62` has an en dash | Low | Remove the line from `.gitignore`. Delete the merged branch |

## 11. Gaps to ask the product owner

1. **MP-62 F-1:** fix it in MP-62 now, or as part of MP-63? MP-63 is the change that makes it visible.
2. **Jira MP-62:** keep it Done with F-1 open, or move it back to In Progress until F-1 is fixed?
3. **Supabase:** may `20261205_clearance_history_kept` be applied now? It only adds two triggers.

## 12. Release steps still open

1. Fix MP-62 F-1 (and F-2) before MP-63 is merged.
2. Apply `20261205_clearance_history_kept` to Supabase after approval, then re-run the read-only checks (section 2, row 15) and confirm 2 history triggers.
3. A person accepts UAT-MP-62-1 to 3.
4. Update Jira MP-61 (status and description) and decide on MP-62.
5. Merge `dev` into `staging` and audit `staging`, then `main`.
