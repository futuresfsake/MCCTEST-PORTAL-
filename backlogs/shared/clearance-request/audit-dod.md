# Clearance and Certificate Request (MP-60): Definition of Done Audit

| Field | Value |
|-------|-------|
| **Date** | 2026-11-30 (first audit 2026-11-27) |
| **Audited** | Branch `feature/MP-60` at `a0ede71`: `origin/dev` (`4c3b3fe`) merged in (`6fb9e3d`), then row level security added to the MP-60 migration (`a0ede71`). Not pushed at the time of the audit. After the run, the one line fix of F-14 was made in `ClearancePage.tsx` and `TrainerClassesPage.tsx`, with lint and build passing. Otherwise the working tree was clean apart from an untracked `text.txt` that is not part of the work |
| **Compared with** | `origin/dev` at `4c3b3fe`: 36 commits ahead, 0 behind, 31 files changed, 1 migration added |
| **Jira status** | In Progress (checked 2026-11-30). MP Sprint 5 |
| **How it was run** | A throwaway local PostgreSQL 17 with the `anon` and `authenticated` roles created. All 17 migrations applied from nothing, seeded with test accounts, and the built backend run against it. 68 API checks, 18 checks in headless Edge, statement logging for the query counts, and a break-it check. Supabase was read in read-only transactions. Docker was not used |
| **Not audited** | The deployed site. Any browser other than Edge. A real printer (print was checked as a one-page PDF). Screen readers. The pages against the shared database (the migration is not there). Timing on Supabase. The Trainer, Registrar and Encoder steps (not built). The UAT scenarios (not run) |
| **Definition of Done used** | The Jira ticket has **no Acceptance Criteria and no Definition of Done section**. Used: the 40 criteria and 14 test cases in `acceptance.md`, the Sprint 5 migration safety comment on the ticket, and the project's usual checks |
| **Third pass** | 2026-11-30: Jira read again, engineering checks rerun on the working tree with the F-14 fix (not committed), the migration rehearsed on a structure copy of Supabase, and the stored data checked (sections 2a, 2b and 4b). The migration was applied to Supabase later the same day (section 2c). The API and browser scripts of section 7 were not rerun, because the only code change since is the one line layout fix on two pages |

## Verdict

**The MP-60 part (trainee form, progress, cancel, claim stub, shared module and migration) is ready for review into `dev`. It is not ready for `main`, and the ticket is not finished until it is merged and the open items below are closed.**

1. **It still works after the merge with `dev`.** 17 criteria pass, 10 are partial and 13 belong to MP-61 to MP-63. No criterion assigned to the trainee side failed outright.
2. **Engineering checks are clean.** Lint, type-check and build pass in both projects, 204 of 204 tests pass, `prisma validate` is clean and a trial merge into `dev` has no conflicts.
3. **A security gap from the merge was fixed (F-15).** On a database that already has row level security (Supabase), the new history table would have been created without it.
4. **The migration is on Supabase** (applied 2026-11-30, section 2c). Saving a request there has not been tried.
5. **Three rules should be decided before MP-61 starts (F-2, F-3, F-16):** a request stays open after its enrollment is withdrawn, a submitted form changes when the trainee's record changes, and "Date completed" stays empty after the trainer closes a batch.
6. **Released.** On `main` since 2026-11-30 (PR #128 to #131) with no review recorded. The deployed application was not checked.

## 1. Engineering checks

| # | Check | Result |
|---|-------|--------|
| 1 | Backend `eslint` (whole project, no fix) | PASS, 0 problems |
| 2 | Backend `tsc --noEmit` and `nest build` | PASS |
| 3 | Backend `jest` | PASS, 202 of 202 (17 suites). 38 cover the new code |
| 4 | `prisma validate` | PASS |
| 5 | Frontend `eslint .` | PASS, 0 problems |
| 6 | Frontend `tsc -b` and `vite build` | PASS. Main bundle 710 kB, over the 500 kB warning (existing) |
| 7 | `npm audit`, backend | 3 high (`effect`) in production dependencies, 28 in total with development ones (25 moderate, 3 high). No `package.json` changed on this branch, so they are existing |
| 8 | `npm audit`, frontend | 0 in production dependencies, 9 moderate in development ones. Existing |
| 9 | New dependencies | None |
| 10 | Frontend tests | The frontend has no test script |
| 11 | Trial merge into `dev` | PASS, no conflicts |
| 12 | Merge of `dev` into the branch | One conflict, `backlogs/push-log.md`, resolved by keeping both sets of rows in date order. No code conflict |

## 2. Migration and database

| # | Check | Result |
|---|-------|--------|
| 13 | Migrations added compared with `origin/dev` | PASS. Exactly 1, `20261127_clearance_request_pipeline` |
| 14 | All 17 migrations applied to an empty database, in name order | PASS (byte-order mark of `0_init` stripped for the test, TECH-02) |
| 15 | Shared-database order: the 16 `dev` migrations first, then this one with `prisma migrate deploy` | PASS. `migrate status` up to date afterwards |
| 16 | Database from migrations compared with `schema.prisma` | PASS for the new objects. The only differences are the known TECH-03 enum and trainer-column ones |
| 17 | Row level security, both orders | PASS after the fix: 42 of 42 tables on, including `clearance_status_history`. No table grants for `anon` or `authenticated` |
| 18 | Applied to a database that already has a request row | PASS. The row kept its values, its new status and control number are empty. An existing certificate type kept its description |
| 19 | Run a second time | Fails on the first statement ("type already exists"). Normal for a Prisma migration, which runs once |
| 20 | Foreign keys | PASS. 5 new keys, all "no action". An enrollment with clearance history cannot be deleted |
| 21 | Indexes | PASS. History by request and time, pipeline status, unique control number |
| 22 | Supabase: migrations | **The MP-60 migration is the only one pending** |
| 23 | Supabase: new objects | None present: no new column, history table, sequence or enum |
| 24 | Supabase: clearance data | `request_form`, `clearance`, `clearance_certificate`, `clearance_approval`: 0 rows each. 14 enrollments ENROLLED, 1 WITHDRAWN. All have a trainee login |
| 25 | Supabase: certificate types | 4 present (COC, COT, NC, OTHER). The migration will add none |
| 26 | Supabase: row level security and default rights | On for the existing clearance tables. New tables and sequences created by `postgres` give no rights to `anon` or `authenticated` |
| 27 | Supabase: test accounts | 0. Nothing was written |

## 2a. Rehearsal on a structure copy of Supabase

The structure of the `public` schema and the `_prisma_migrations` table were read from Supabase (PostgreSQL 17.6) into a throwaway local database. No application data was copied. The copy was deleted afterwards.

| # | Check | Result |
|---|-------|--------|
| R-1 | `prisma migrate status` before | Only `20261127_clearance_request_pipeline` pending |
| R-2 | `prisma migrate deploy` | PASS, applied |
| R-3 | Status afterwards, and a second deploy | Up to date. No pending migrations |
| R-4 | Compared with `schema.prisma` | PASS, no difference |
| R-5 | Columns, constraints and indexes before and after | 0 removed or changed. Added: 25 columns (14 on `clearance`, 7 in the new history table, 4 on `request_form`), 6 constraints, 4 indexes |
| R-6 | Row level security and API roles | 43 of 43 tables on, 0 table grants for `anon` or `authenticated`, no sequence right for `anon` |
| R-7 | Not covered | Existing rows (the shared clearance tables are empty), lock time under traffic, the rights Supabase sets outside the `public` schema |

## 2b. How the data is stored

Rows were created through the API on the rehearsed database: submit with three certificates, cancel, submit again. 12 of 12 checks passed.

| Table | What one request writes | Result |
|-------|-------------------------|--------|
| `request_form` | Enrollment, unique control number, `pipeline_status`, legacy `request_status`, certification and time, purpose, first printed certificate | PASS |
| `clearance` | Exactly one row, same enrollment, `PENDING`, nothing validated | PASS |
| `clearance_certificate` | One row per chosen certificate, the text only on `OTHER` | PASS |
| `clearance_status_history` | One row per action with old and new status and who | PASS |
| Cross-table | No request without exactly one clearance row, no enrollment mismatch, no clearance without a certificate, latest history equals the current status, no missing or repeated control number, no enrollment with two open requests | PASS, all 0 |

| Rule | Enforced by the database | Enforced by the application |
|------|--------------------------|-----------------------------|
| One clearance row per request | Yes (unique) | Yes |
| Control number not repeated | Yes (unique) | Yes |
| Same certificate only once | Yes (primary key) | Yes |
| Only known statuses | Yes (enum) | Yes |
| A request with history cannot be deleted | Yes (foreign key) | No delete endpoint |
| One open request per enrollment | **No** | Yes (row lock) (F-17) |
| A pipeline request has a control number | **No** | Yes (F-17) |
| History is not edited or deleted | **No** | No endpoint (F-7) |

## 2c. Applied to Supabase

Applied with `prisma migrate deploy` on 2026-11-30 at 20:46 (Philippine time), before the pull request was reviewed.

| # | Check | Result |
|---|-------|--------|
| S-1 | Before | The only pending migration. None of its new objects present, clearance tables empty, no unfinished migration |
| S-2 | Status and difference from `schema.prisma` | Up to date, no difference |
| S-3 | Row counts of users, enrollments, batches, certificate types | The same before and after (31, 15, 7, 4). New tables empty |
| S-4 | Row level security and API roles | 43 of 43 tables on, no table grants for `anon` or `authenticated`, no right on the new sequence |
| S-5 | Application queries, read only | Clearance list and form options, batch list and trainee dashboard ran without errors |
| S-6 | Not checked | Submitting or cancelling a request on Supabase |

## 3. Evidence from real use

None. The shared database had no clearance request when the migration was applied (section 2c).

## 4. Acceptance Criteria

Numbered as in `acceptance.md` (CL-1 to CL-40). "NOT MET (D-1)" means the criterion belongs to a later ticket.

| # | Criterion (short) | Status | Evidence |
|---|---|---|---|
| 1 | Each role opens its own page, with a sidebar link | PARTIAL | Trainee page and link work in the browser. Other roles have no page yet |
| 2 | 403 for other roles, 401 without a token | PARTIAL | All 5 trainee endpoints: 401 with no token, a forged token or no session header; 403 for Admin, Registrar, Trainer, Encoder. Those roles are sent to `/403`. Their own endpoints do not exist yet |
| 3 | A trainee sees only their own requests, same 403 for unknown ids | PASS | API: another trainee's request, an unknown id and a cancel by another trainee all 403 |
| 4 | Trainer sees own batches only | NOT MET (D-1) | MP-61 |
| 5 | Form filled in by the system, read-only | PASS | Browser and API. Date completed is the batch end date once COMPLETED (D-3, see F-16) |
| 6 | One or more certificates, "Other" needs text | PASS | API, unit tests |
| 7 | Purpose required with a length limit | PASS | Blank and 501 characters refused |
| 8 | Certification box required, time recorded | PASS | Unticked and the text "true" refused; `certified_at` set by the server |
| 9 | Control number, PENDING_VALIDATION, clearance PENDING, first history row, one transaction | PASS | A forced failure of the clearance, certificate or history insert saved nothing |
| 10 | Only own ENROLLED or COMPLETED enrollment | PASS | DROPPED, WITHDRAWN, PENDING 400; another trainee's and unknown 403; COMPLETED accepted |
| 11 | Second open request 409 | PASS | Also ten submits at the same moment: one 201, nine 409. PROCESSED counts as open |
| 12 | Bad input 400 with a clear message, protected fields ignored | PASS | Every case named gives 400 and protected fields are ignored. A NUL character in the purpose or the "Other" text now gives 400 too (F-9, fixed after the audit run) |
| 13 | List with filter and paging in the URL | PASS | Browser: survives a refresh, bad URL values fall back to defaults |
| 14 | Progress stages, current stage, who it waits for | PASS | At PROCESSED the page says "Waiting for the Encoder to release" (F-4, fixed after the audit run). Staff statuses set in the test database |
| 15 | History with who, when, remark; rejection reason | PASS | Browser, with a rejection written straight into the test database |
| 16 | Cancel only while PENDING_VALIDATION; race with the Trainer | PARTIAL | Wrong status 400, two cancels at once give one winner, a cancel that lost shows the message and refreshes. A real Trainer action needs MP-61 |
| 17 | New request after a rejection or cancel | PASS | API |
| 18 | Claim stub when PROCESSED or RELEASED, printable | PASS | Browser, print view holds only the stub, one PDF page. Office hours to be confirmed (F-5) |
| 19 to 22 | Trainer step | NOT MET (D-1) | MP-61 |
| 23 to 26 | Registrar step | NOT MET (D-1) | MP-62 |
| 27 to 30 | Encoder step | NOT MET (D-1) | MP-63 |
| 31 | The order of steps is enforced | PARTIAL | Trainee actions only |
| 32 | Every action writes one history row in the same transaction | PARTIAL | Submit and cancel, including rollback when the history insert fails |
| 33 | History is append-only | PASS | PUT and DELETE give 404. Convention only (F-7) |
| 34 | Each role reads the history with name and role | PARTIAL | Trainee only |
| 35 | Two actors at once: one wins | PARTIAL | Two trainee cancels. Needs a second role |
| 36 | One additive migration, fresh and existing data | PASS | Section 2. Applied to Supabase 2026-11-30 (section 2c) |
| 37 | Control numbers unique under load | PASS | 40 trainees at once: 40 saved, 40 different numbers |
| 38 | No `password_hash`, only needed fields | PARTIAL | Trainee responses contain no password, parent, beneficiary, insurance, birth date or email data |
| 39 | Loading, empty, error states; URL state | PARTIAL | All seen for the trainee pages. The phone width scroll of the list page was fixed after the audit run (F-14) |
| 40 | Lint, types, build clean; tests for every step | PARTIAL | Checks clean, whole suite passes. Tests cover submit, cancel, duplicates and validation; the other steps do not exist |

Totals: **17 PASS, 10 PARTIAL (1, 2, 16, 31, 32, 34, 35, 38, 39, 40), 13 NOT MET by decision (4, 19 to 30)**. That is 40.

### 4a. Test cases

| TC | Status | Evidence |
|----|--------|----------|
| TC-01 Submit | PASS | API and browser |
| TC-02 Form validation | PASS | API and browser |
| TC-03 Duplicate open request | PASS | 409, one request |
| TC-04 Follow the request | PARTIAL | Statuses set in the test database |
| TC-05 to TC-10 Trainer, Registrar, Encoder | NOT MET (D-1) | MP-61 to MP-63 |
| TC-11 Wrong status and order | NOT MET (D-1) | Needs the other roles' endpoints |
| TC-12 Cancel rules and race | PARTIAL | No Trainer endpoint to race against |
| TC-13 Roles and scope | PARTIAL | Trainee endpoints only |
| TC-14 Logs and two registrars | NOT MET (D-1) | MP-62 and MP-63 |

Totals: 3 PASS, 3 PARTIAL, 8 NOT MET by decision. That is 14.

## 4b. Jira description against the criteria

MP-60 has no Acceptance Criteria or Definition of Done section in Jira. Its description names the requirements below. It points to the 40 criteria in `acceptance.md`.

| Requirement in the Jira description | Criteria | State |
|-------------------------------------|----------|-------|
| Trainee information filled in by the system, read-only | CL-5 | PASS |
| Certificate of Completion, Training or Other, and the purpose | CL-6, CL-7 | PASS |
| The student's certification | CL-8 | PASS |
| Control number made by the system | CL-9, CL-37 | PASS |
| Claim stub once processed | CL-18 | PASS, hours to confirm (F-5) |
| Trainee sees the pending request and progress | CL-13 to CL-15 | PASS |
| Trainee cancels before anyone has validated | CL-16, CL-17 | CL-16 partial, CL-17 PASS |
| Pipeline order, each step acts only on the status before it | CL-31, CL-35 | Partial |
| Trainer validates or rejects, reason required | CL-4, CL-19 to CL-22 | MP-61 |
| Registrar checks ID, fees, documents | CL-23 to CL-26 | MP-62 |
| Encoder processes, releases, keeps the release log | CL-27 to CL-30. The release log is only in the MP-63 file (F-18) | MP-63 |
| Certificate generation | Not in the 40. MP-64 file | MP-64 |
| Append-only history for every step | CL-32 to CL-34 | CL-33 PASS, others partial |
| Out of scope: Accounting/Cashier and Property Custodian as steps | Matches the backlog | n/a |

## 5. Security, integrity and performance

| # | Check | Result |
|---|-------|--------|
| 1 | Sign-in and role checks on every endpoint | PASS (criterion 2) |
| 2 | Oversized and malformed input: 300 kB body, 10,000 certificates, broken JSON, wrong types, page and limit out of range | PASS (refused), nothing saved |
| 3 | `.env` or secrets committed | PASS, none tracked |
| 4 | Password hashes, tokens or contact numbers in the server log | PASS, no match |
| 5 | All or nothing | PASS (criterion 9) |
| 6 | Row lock on submit | PASS. Ten at once for one enrollment: one wins |
| 7 | Query counts | PASS. List: 14 statements for 1 row and for 50. Detail: 21. Form options: 12. Each includes the sign-in check |
| 8 | Load | 40 submits at once took 498 ms on a local database. This is not Supabase timing |
| 9 | Values defined in both backend and frontend | Purpose limit 500, "Other" limit 100, page size 10, status list, open statuses, certificate list (F-8) |

## 6. Browser checks (headless Edge)

Seen: sidebar link and empty state, filled-in form, validation messages that clear on a change, a double click sending one request, a cancel that lost the race, claim stub and print view, rejection reason, filter and page kept after a refresh, bad URL values, page past the end, loading, error and "Try again", not found, other roles and signed-out visitors kept out, a phone-width view, no page errors.

## 7. Tests run (full inventory)

| Group | Count | What it checks |
|-------|-------|----------------|
| `clearance.service.spec.ts` | 24 | Submit, list, detail, cancel, form options, with their refusals |
| `create-clearance-request.dto.spec.ts` | 14 | One valid form and 13 refused ones |
| Whole backend suite | 202 of 202 | 17 suites |
| Coverage of the new code | | Service 100% of lines, form DTO 100%. **Controller, module files and the query DTO: 0%** (F-6) |
| Break-it check | 14 of 14 caught | Duplicate 409, row lock, submit, open and cancel for another trainee, enrollment status rule, cancel status, default page size, list scope, PROCESSED as open, history on cancel, certification box, purpose limit, "Other" text. The source files were restored after each |
| API script | 68 of 68 | Roles (7), form (1), validation (17), scope (9), integrity (4), submit (5), privacy (1), duplicates (2), history (2), cancel (6), concurrency (2), list (11), query count (1) |
| Browser script | 16 of 18 on the first run | One failure was a wrong button name in the script and passed when rerun. The other was real (F-14), fixed afterwards and measured again |
| Extra checks | | NUL character: 500 on both text fields. Phone width: only the list page scrolls sideways. After a batch change the submitted form shows the new batch. A withdrawn enrollment leaves its request open. After a trainer closes the batch the enrollment stays ENROLLED and "Date completed" is empty |
| Migration and database checks | | Section 2 |
| Security checks | | Section 5 |
| Manual checks by the owner | None yet | UAT-MP-60-1 to 4 are NOT RUN |

### Where the test data lived and what was cleaned up

| Item | State |
|------|-------|
| Database | Throwaway local PostgreSQL cluster outside the repository (databases `mp60_fresh`, `mp60_order`, `mp60_old`), dropped, and the server stopped |
| Servers | Backend and frontend servers used for the audit, stopped |
| Scripts, test accounts and passwords | In a temporary folder outside the repository. A search of the repository finds none |
| Shared database | Read only. 0 test accounts, 0 clearance rows |
| Containers and volumes | None used |

### Fixes after the audit run (2026-11-30)

- CL-12: the form refuses a NUL character in the purpose and the "Other" text with a 400. Two unit tests added, and both fail when the check is removed. Backend 204 of 204, lint, type-check and builds pass.
- CL-14: the PROCESSED label names the Encoder.
- Both checked in the running application on a local database: 400 with nothing saved, and the new label in the list, the filter and the detail page. The counts of section 7 are from the run before these fixes.

## 8. Definition of Done items

The ticket has no list of its own. The usual items:

| Item | Status |
|------|--------|
| Acceptance criteria met | PARTIAL (section 4) |
| Unit tests pass and cover the new code | PARTIAL (F-6) |
| Lint, type-check and build clean | DONE |
| Migration tested only on a throwaway database (Sprint 5 rule) | DONE |
| Migration applied to the shared database | DONE 2026-11-30 |
| Browser check | DONE for the trainee pages in headless Edge. Owner check not done |
| Code reviewed and merged | Merged to `main` (PR #131, 2026-11-30). No review recorded |
| UAT | NOT DONE |
| Backlog updated | DONE with this audit |
| Push log updated | Needed when the branch is pushed again |
| Jira updated | NOT DONE. Not changed by this audit |

## 9. Decisions that change the ticket

| ID | Decision |
|----|----------|
| D-1 | The Trainer, Registrar and Encoder steps are built in MP-61 to MP-63. MP-60 delivers the trainee side, the shared module and the schema. Criteria 4 and 19 to 30 belong to those tickets |
| D-2 | Control numbers come from one database sequence, not `ctrl_num_seq`. A failed submit leaves a gap |
| D-3 | "Date completed" is the batch end date once the enrollment is COMPLETED. The database has no completion date |
| D-4 | Cancelling leaves the clearance status as PENDING |

D-2 to D-4 were made while building and need the product owner's agreement.

## 10. Findings

| ID | Finding | Severity | Suggested action |
|----|---------|----------|------------------|
| F-1 | The migration was not on Supabase | Closed 2026-11-30 (section 2c) | Check a submit on the deployed system |
| F-2 | A request stays open when its enrollment is withdrawn or dropped, and no rule stops the later steps | Medium | Decide before MP-61 (`to-be-discussed.md` item 18) |
| F-3 | The form is read from the current records. A profile edit or a batch change changes what a submitted request shows (checked in the running application). A program change does not, because the request stays on the old enrollment | Medium | Decide whether to keep a copy at submit (item 19) |
| F-4 | At PROCESSED the page said "Waiting for release" and did not say the Encoder would release it | Low, fixed 2026-11-30 | None |
| F-5 | The claim stub hours "Monday - Friday 8:00 AM - 8:30 PM" were read from a blurry scan | Low | Confirm against the paper |
| F-6 | No unit tests for the controller or the list query DTO. No frontend tests | Low | Add controller and query tests |
| F-7 | History is append-only by convention only | Low | Same as the withdrawal history |
| F-8 | Limits, page size, status and certificate lists are written in both the backend and the frontend | Low | Keep in step when one changes |
| F-9 | A NUL character in free text gave a 500 | Low, fixed 2026-11-30 for the clearance form | The withdrawal submit still has it (TECH-07) |
| F-10 | The ticket has no Acceptance Criteria or Definition of Done section. The backlog still describes `ctrl_num_seq` (the build notes and CL-37 differ) | Low | Add the criteria to Jira, tidy the backlog text |
| F-11 | The Registrar and Encoder "Clearance" sidebar links point to pages that do not exist | Low, existing | MP-62 and MP-63 should point them to the new pages |
| F-12 | On a phone the floating sidebar button covers page content | Low, existing | Shared layout fix |
| F-13 | Four weak unit tests found by the first break-it check | Fixed 2026-11-27 | None |
| F-14 | At 390 px the request list scrolled sideways by about 130 px, and the Class Management list (MP-66) by 233 px. The hidden "Open" column heading sat outside the table's scroll box | Low, fixed 2026-11-30 | Both scroll boxes are now positioned. Page overflow 0 px on both, the tables still scroll. Four other pages use a similar pattern and were not measured |
| F-15 | The MP-60 migration is dated before the row level security migration, which Supabase already ran, so `clearance_status_history` would have had no row level security there | Medium, fixed in `a0ede71` | The migration now enables it. Anyone who applied the earlier file to a local database must recreate it |
| F-16 | Since MP-66 the trainer closes a batch and the enrollment stays ENROLLED (decision D-12 of the registrar log). Nothing in MP-66 sets COMPLETED, so "Date completed" stays empty on the clearance form | Medium | Decide what sets an enrollment to COMPLETED, or take the date from the closed batch (`to-be-discussed.md` item 20) |
| F-17 | The database does not stop a second open request for one enrollment, or a pipeline request without a control number. Only the application does | Low | Before MP-61 consider a partial unique index on the open statuses, and a check constraint |
| F-18 | Several values are stored twice: the enrollment on `request_form` and `clearance`, the certificate and "Other" text on `request_form` and `clearance_certificate`, `request_status` beside `pipeline_status`, and the old `release_date` beside `date_released`. They agreed in the checks, but nothing forces it. The release log of the Jira description is not among the 40 criteria | Low | MP-61 to MP-63 must keep them in step, or state which one counts |

## 11. Questions for the product owner

1. **An open request whose enrollment is withdrawn or dropped (F-2).** Cancel it automatically; block the withdrawal while a request is open; or let it continue with a warning?
2. **The form after submit (F-3).** Keep a copy at submit, or keep reading it live?
3. **Date completed (F-16).** Use the end date of a closed batch, or wait for a step that completes the enrollment?
4. **Claim stub hours (F-5).** 8:30 PM or 5:30 PM?
5. **D-2 to D-4.** Are they acceptable?

## 12. Release steps still open

1. ~~Release to `dev`, `staging` and `main`~~ Done 2026-11-30 (PR #128 to #131). Check the deployed application.
2. ~~Apply the migration to Supabase~~ Done 2026-11-30.
3. Run the UAT scenarios.
4. Update the Jira ticket.
