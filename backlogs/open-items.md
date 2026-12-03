# Open Items

Everything still open on 2026-11-10, in one place. Questions that need an answer are numbered in `to-be-discussed.md`. Audits are in `trainee/profile/audit-dod.md` (MP-41), `admin/trainee-edit/audit-dod.md` (MP-42), `shared/withdrawal/audit-mp47-registrar.md` (MP-47) and `shared/withdrawal/audit-mp49-admin.md` (MP-49). Update this list as items close.

Type: **Decide** = needs an answer from the team or product owner. **Do** = a task. **Check** = something to test or confirm. **Tidy** = housekeeping.

**Release state on 2026-11-10:** MP-41, MP-42 and MP-47 are on `dev`, `staging` and `main` (promotion PR #100). MP-49 is still on its own branch.

---

## MP-41, Trainee Profile Page (on `main`)

| ID | Type | Item | Detail |
|----|------|------|--------|
| O-1 | Do | A file that says it is a PNG but is not an image gives a 500, not a 400 | `sharp` throws on the bad bytes and nothing catches it. Audit finding F-2, criterion 8 |
| O-2 | Do | A failed clean-up of the old photo reports an error after the new photo was saved | The user sees a failure, the header does not update, the old file stays. Audit F-3, criterion 17 |
| O-3 | Tidy | Unrelated edits came in with the branch | `@prisma/adapter-pg` is no longer an exact pin, `pg` is `^8.23.1`, `@types/helmet` is not needed, a personal file name in `.gitignore`, comments removed from `AuthContext`. Decide whether to revert them |
| O-4 | Decide | Public or private photo bucket | `to-be-discussed.md` item 1. The bucket is public today, so anyone with the link can see a photo (criterion 18) |
| O-5 | Decide | Should the photo appear on the ID card or the registrar's enrollment view | `to-be-discussed.md` item 1, row 8 |
| O-6 | Check | Photo upload from the page, cancel, replace a photo, and the phone and tablet layout | Criteria 7, 13, 14 and 17 are PARTIAL until seen. Photo upload to real storage has never been run from the page |
| O-7 | Decide | Should a trainee be asked to change `traineedefault` at first login | Audit F-11. Every new account has the same fixed password |
| O-8 | Do | Write unit tests for the profile code | The branch added none |

## MP-42, Admin Edit Trainee (on `main`)

| ID | Type | Item | Detail |
|----|------|------|--------|
| O-9 | Do | Fix the missing-beneficiary 500: `PATCH /admin/trainees/:id` with no `beneficiary` field returns 500, not 400 | Add `@IsDefined()` on `beneficiary` in `TraineeDetailsDto`. Makes AC 2 pass. Audit F-15. No screen can trigger it today |
| O-10 | Check | Does the enrollment form have the same weakness? It shares `TraineeDetailsDto` | Not tested. Audit F-15 |
| O-11 | Decide | Should unit tests be written for the MP-42 code | The branch has none. The 215 that were written were deleted at the owner's request. Audit F-1 |
| O-12 | Decide | Known gap: the withdrawal page shows the enrollment fee as unpaid for a trainee who changed program | Decision D-7 (2026-11-10): the payment is one-time, kept as a known gap. Later options: follow the transfer chain in MP-47, or write a zero-amount carried receipt. Audit F-4 |
| O-13 | Decide | Known gap: the old uniform is not returned to stock when a trainee changes program | Decision D-6 (2026-11-10): the trainee keeps it. Audit F-16 |
| O-14 | Decide | Is "record a new payment instead" still needed on a program change | Gap G-42-2 |
| O-15 | Decide | MP-42 program change while a withdrawal request is open | Item 17. Tested on 2026-11-10 (audit F-6): the old enrollment becomes `WITHDRAWN`, the open request stays at its stage pointing at it, the registrar and admin can still approve it and nothing changes, and the trainee stays enrolled in the new program. A batch change is fine: the request follows the enrollment. Decide: cancel or move the request, or block the program change |
| O-16 | Check | Re-check one real batch change and one program change on `main` | Checked in a browser by the owner on 2026-11-10. Re-read the Supabase history rows after the first real change |

Closed since 2026-11-09: the migration `20261106_trainee_enrollment_transfers` was applied on Supabase on 2026-11-10 (`migrate status`: up to date). The pull request was merged into `dev` (PR #96) and promoted to `staging` and `main`. The audit docs were merged (PR #97). Jira says Done and the code is on `main`.

## MP-47, Registrar Withdrawal (on `main`)

| ID | Type | Item | Detail |
|----|------|------|--------|
| O-17 | Check | Browser cases TC-R12 to TC-R17 | Not seen in a browser by me. See `shared/withdrawal/acceptance.md` |
| O-18 | Decide | Should the trainee see the approval notes (finding F-13) | `audit-mp47-registrar.md` |
| O-19 | Do | Update the Jira status for MP-47 | Jira still said To Do on 2026-11-10 |

## MP-49, Admin Final Sign-off (branch `feature/MP-49-admin-withdrawal-signoff`, not merged)

| ID | Type | Item | Detail |
|----|------|------|--------|
| O-20 | Do | Open the pull request for this branch into `dev` and merge | Brought up to date with `dev` on 2026-11-10 (0 behind, `push-log.md` conflict resolved, no code conflict). No migration. Re-checked the same day, see `audit-mp49-admin.md`. This branch also carries the refreshed `open-items.md` |
| O-21 | Check | Browser cases TC-A11 to TC-A15, including one real sign-off, on `dev` after the merge. Then re-run the read-only Supabase checks | The pages were checked by code reading and through the API only. Audit F-1, F-8 |
| O-37 | Check | After `staging`: run the admin withdrawal page in a browser (TC-A11 to TC-A15) and one real sign-off, then re-run the read-only Supabase checks | Audit `audit-dev-pre-staging-mp49.md`, finding F-3 |
| O-22 | Decide | Must the admin give a reason to reject | Item 15. Audit F-3 |
| O-23 | Decide | Copy the trainee's reason into `exit_reason` on approval | Item 16. Audit F-4 |
| O-24 | Decide | What happens to the trainee's account after approval (A, B or C) | Item 9. Built as option A with a TODO in `signOffByAdmin` |
| O-25 | Decide | Keep or retire the old `request_status` | Item 14. MP-49 leaves it at `PENDING` on every finished request. Audit F-11 |
| O-26 | Do | Update the Jira status and add the release to `push-log.md` once merged | |

## MP-60, Clearance and Certificate Request, trainee side (on `main`, added 2026-11-30)

| ID | Type | Item | Detail |
|----|------|------|--------|
| O-38 | Check | Check the deployed site: open Clearance as a test trainee, submit a request and cancel it | Saving a request on Supabase has not been tried. It leaves a real cancelled record and uses a control number |
| O-39 | Check | Run the UAT scenarios of MP-60 | `shared/clearance-request/uat.md`. Not run |
| O-40 | Do | Update MP-60 in Jira | It was In Progress on 2026-11-30. The Trainer, Registrar and Encoder steps are MP-61 to MP-63 |

Open questions for MP-60 are items 18, 19 and 20 of `to-be-discussed.md`.

## MP-69 and MP-71, Competency Setup and Grading (MP-69 on `main`, MP-71 in a pull request into `dev`, added 2026-11-30)

On 2026-12-01 the code was separated: MP-69 on `feature/MP-69` (PR #138), MP-71 on `feature/MP-71`, which builds on MP-69.

| ID | Type | Item | Detail |
|----|------|------|--------|
| O-41 | Done | Review findings R-1 to R-8 fixed (PR #144, merged into `dev` 2026-12-01). Next: review and merge MP-71 | Review of PR #138, not independent |
| O-42 | Do | Apply `20261202_grading` to Supabase with the MP-71 merge | `20261201_competency_setup` applied 2026-12-01. Needs the project leader. Checked 2026-12-01: no duplicate results on Supabase (the table is empty), and the migration applied cleanly on a Docker copy of the Supabase structure (`trainer/grading/acceptance.md`, Migration Rehearsal). The final audit (2026-12-01) found the migration is not wrapped in a transaction (O-50, audit F-1): check `trainee_outcome_status` has no duplicate just before applying |
| O-43 | Done | Get user sign-off on the UAT scenarios (MP-69: 10, MP-71: 5) | MP-69: **signed off by Chelsea Colaljo (project leader), 2026-12-01, 10 of 10 PASS**. MP-71: **signed off by Chelsea Colaljo (project leader), 2026-12-01, 5 of 5 PASS** |
| O-44 | Check | After release, check grading on the deployed site | Supabase had no ongoing batch on 2026-11-30, so a trainer must start one first |
| O-45 | Do | Use the shared progress function in the Trainee Dashboard, the Trainer Dashboard (MP-65) and the Trainer clearance (MP-61) | Audit F-8, criterion 38 |
| O-53 | Do | New ticket: the database refuses to delete enrollments (T-27). A trigger refusing DELETE and TRUNCATE on `enrollments`, in its own branch and migration off `dev` | Decided 2026-12-01. No app code deletes enrollments, batches, trainees or users, so no feature changes. Test on a Docker copy of the Supabase structure first. Needs a Jira ticket |
| O-54 | Tidy | The Docker test database `mp69_uat` lost the enrollment of UAT-S06 (Grace Torres) in Cookery 2026 Batch A | Removed by a test delete on 2026-12-01 that led to T-27. Dummy data, the UAT is already signed off. Re-enroll her if the database is used again |
| O-46 | Do | Add unit tests for the rest of the setup service, its routes and the dashboard change | Audit of 2026-12-01, F-3 |
| O-48 | Done | `20261201_competency_setup` runs in one transaction | Fixed 2026-12-01, F-1 |
| O-50 | Done | On `feature/MP-71`: merge the fixes of MP-69, make `20261202_grading` all or nothing and answer T-20 | MP-71. Merge of MP-69 done, T-20 answered (T-26). **Done 2026-12-02 (O-57): wrapped in `BEGIN`/`COMMIT`.** Was still open: the migration is not wrapped in a transaction.** Confirmed by the final audit 2026-12-01 as finding F-1 (`trainer/grading/audit-dod.md`): a failure part-way (shown with a duplicate result) leaves the history table and the new column, and Prisma marks the migration as failed, which needs `prisma migrate resolve` and a manual clean-up. Supabase has no result row today, so it cannot fail that way now. Logged, not fixed, by decision of the ticket owner on 2026-12-01. If fixed later: `BEGIN;` and `COMMIT;` as in `20261201_competency_setup` (O-48), before O-42, then re-run the migration checks on a throwaway database |
| O-49 | Done | PR #138 pushed, retitled and merged into `dev` on 2026-12-01 | `6397f54` |
| O-51 | Done | Project leader's approval of the applied migration recorded | chlseacllj, 2026-12-01 (T-24) |
| O-52 | Do | Release `staging` to `main`, then check the deployed Competencies page and Trainee Dashboard | Cleared by the final audit of `staging` (`2a45c31`), 2026-12-01 |
| O-47 | Do | Move MP-69 and MP-71 in Jira when PR #138 is merged and accepted | Split in Jira on 2026-11-30: MP-69 In Progress, MP-71 To Do |

Open questions for MP-69 and MP-71 are item 21 of `to-be-discussed.md`.

## MP-67, Trainer Attendance (PR #151 into `dev`, added 2026-12-02)

| ID | Type | Item | Detail |
|----|------|------|--------|
| O-55 | Done | The database did not protect `attendance_history` | Decided 2026-12-02 by the project leader (T-42): the database must block changes. Built in MP-67 as migration `20261204_attendance_history_kept` and checked on a throwaway database (`trainer/attendance/audit-dod.md` section 12). Not applied to Supabase |
| O-56 | Tidy | Decision IDs T-28 and T-29 are used twice | On `feature/MP-67` they are attendance decisions. On `feature/MP61-trainer-clearance-validation` they are the clearance remark limit and the protected clearance history. Renumber the MP-61 ones when the second branch merges |

## `dev` before staging, MP-67 and MP-71 (added 2026-12-02, `trainer/audit-dev-pre-staging-mp67-mp71.md`)

| ID | Type | Item | Detail |
|----|------|------|--------|
| O-57 | Done | Wrap `20261123_trainer_attendance` and `20261202_grading` in `BEGIN`/`COMMIT` before they reach Supabase | **Done 2026-12-02, decided by the project leader: wrapped before Supabase (`fix/migration-transactions`). Retested: a failure at the last index of either file now leaves nothing behind, the rerun works, and `migrate deploy` from the Supabase state applies all three.** R-11. Shown on `dev`: `20261202` failing at its unique index leaves a type, a column and a table behind. Same gap in `20261123` (new). Neither is applied anywhere shared yet. Supersedes the open part of O-50 |
| O-58 | Done | Round the suggested session hours to the 0.25 step | **Done 2026-12-02.** R-3, MP-67 AT-12 back to PASS. 08:00 to 11:50 suggests 3.83 and the save is refused. No Supabase schedule is affected today |
| O-59 | Done | The attendance page keeps "today" from when it was opened | **Done 2026-12-02.** R-4, MP-67 AT-21 back to PASS. Past midnight the reason box is hidden while the server requires it. Compute Manila today when needed |
| O-60 | Do | Low findings of the `dev` code review | R-2 (save after end date, missing days), R-5 (dashboard loads all attendance), R-6 (grading locks before ownership), R-7 (no attempt row for older results), R-8 (withdrawn remark compare), R-9 (migration name order), R-10 (0 program hours) |
| O-61 | Done | Apply the three migrations to Supabase before `dev` goes to `staging` | **Done 2026-12-02, approved by the project leader: `prisma migrate deploy` from `dev` at `b7bf40a`. All three recorded as finished, row level security on every table, six history triggers, TRUNCATE refused on both new history tables.** Needs the project leader. Right before: `training_session`, `attendance`, `trainee_outcome_status` empty or without duplicates (all 0 on 2026-12-02). Then check row level security and the three history triggers |

## Tracked elsewhere (existing)

| ID | Type | Item | Detail |
|----|------|------|--------|
| O-27 | Do | TECH-01 to TECH-05 and SEC-02 | See `README.md` (Technical Debt). TECH-05 is the ID card number clash that returns a 500 |
| O-36 | Do | Escape `%` and `_` in the search of the withdrawal lists (and check the other searches that use `contains`) | TECH-06, found in the audit of `dev` before staging |
| O-28 | Do | Supabase row level security: turned on 2026-11-30 (SEC-03). Still to do: call the REST API with the anon key and confirm it returns nothing | Item 10, `technical/row-level-security` |
| O-29 | Do | Make sure the build and CI run `prisma generate` before `tsc` | The generated client is git-ignored, so `tsc` fails on a fresh checkout until it runs |
| O-30 | Do | Update the dev tools that `npm audit` now flags | Audit F-17 (MP-42): backend 28 and frontend 10 advisories, none high or critical, all in test and lint tools. `npm audit --omit=dev` is 0. Most fixes are major upgrades, so test them first. Do not run `npm audit fix --force` |
| O-31 | Check | If a separate staging or production database is ever used, run `npx prisma migrate deploy` there | Today there is one Supabase project and all 14 migrations are applied |

## Housekeeping

| ID | Type | Item | Detail |
|----|------|------|--------|
| O-32 | Tidy | The MP-47 audit of `dev` (`audit-dev-registrar.md`) and its push log rows were an unpushed local commit | Closed 2026-11-10: they are in the push log pull request of that day |
| O-33 | Tidy | The stray file `text.txt` at the repository root is untracked | Delete it, or keep it out of commits |
| O-34 | Tidy | The MP-49 unit test files are untracked in the working tree | `withdrawal.admin.service.spec.ts` and `admin-withdrawal.controller.spec.ts`. Kept local on purpose (D-11). Do not commit |
| O-35 | Tidy | Old branches that are now merged | `docs/mp42-dod-audit`, `docs/mp42-dod-audit-uniform`, `docs/fix-mp41-acceptance-header`, `feature/MP-41`, `feature/MP42-admin-edit-trainee`, `feature/MP-47-registrar-withdrawal` |
