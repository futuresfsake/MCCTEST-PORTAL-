# DoD Audit: MP-68 Trainer Trainee Records

| Field | Value |
|---|---|
| **Date** | 2026-12-06 |
| **Audited** | Branch `MP-68-trainee-records`, commit `c25c3d2` (PR #167 into `dev`). Read from a separate worktree. No uncommitted changes on the branch |
| **Compared with** | `origin/dev` (0 commits behind, trial merge clean, no conflicts) |
| **How it was run** | Throwaway PostgreSQL 17 cluster on port 5444 (Docker was not running). 22 migrations applied on an empty database, seeded with fake users, 4 programs, 68 batches and 372 enrollments. Backend started from `dist` against it and exercised with a script (66 checks). Frontend by code reading |
| **Not audited** | The page in a real browser (UAT, RC-37, the phone width and keyboard checks). The shared Supabase database (read-only checks were not made). Unit tests, because none exist. The break-it check, for the same reason. Memory use of a PDF export. Logo and header layout (TBA) |
| **Definition of Done used** | Jira MP-68 has no numbered ACs and no DoD section. Criteria are RC-1 to RC-38 in `acceptance.md`, which agree with the Jira description. Ticket comment: test the migration only on a throwaway database (done) |

---

## Verdict: NOT READY

The backend is solid on access, ownership, privacy, rate limit, the append-only log and the migration. Several promised pieces are missing or wrong, and nothing is tested.

1. **No unit tests.** The PR adds 0 spec files. The scope lists tests for the service, DTOs, controller, PDF builder and export log.
2. **Empty export is allowed (RC-23).** An empty batch returns 200 with an empty PDF and writes an export log row. It should return 409 and write nothing.
3. **Programs overview has no counts (RC-8, RC-9).** The API returns no batch count, trainee count or capacity. The batch list has no trainees out of capacity.
4. **No link from the roster to the trainee profile (RC-10).** The roster response has no trainee id.
5. **No page x of y footer in the PDF (RC-19).** The header row repeats on new pages, but there is no footer.
6. **The export is logged before the PDF is built (RC-28).** A failed build leaves a permanent, uncorrectable log row. There is also no error handling on the PDF stream.
7. **Row level security is off on `roster_export_log`** while the other tables have it on (migration `20261130_enable_row_level_security`).
8. **Lint fails:** 32 Prettier errors and 1 warning in the new backend files.
9. **Release steps are open:** PR not reviewed or merged, migration not applied to the shared database, the author's own "Pending verification" list (PDF content, export log) is still open.

---

## Engineering checks

| Check | Result |
|---|---|
| Backend `tsc --noEmit` | PASS, 0 errors |
| Backend `nest build` | PASS |
| Backend ESLint | **FAIL: 32 errors, 1 warning**, all in the 6 new files under `src/users/trainer/records/` (Prettier line breaks and indentation, unused `pageWidth`) |
| Backend Jest | PASS: 25 suites, 317 tests. **0 are for the new code** |
| `prisma validate` | PASS |
| Frontend ESLint | 0 errors, 2 warnings (`react-hooks/exhaustive-deps` at `TrainerRecordsPage.tsx:169` and `:182`) |
| Frontend `tsc -b` | PASS |
| Frontend `vite build` | PASS (chunk size warning, existing) |
| `npm audit` | Backend 37 (1 critical, 4 high). Frontend 12 (1 critical, 1 high). Not compared with `dev`. The only new dependencies are `pdfkit` and `@types/pdfkit`. Not checked whether any finding is in them |

## Migration and database

| Migration | Result |
|---|---|
| `20261206_add_roster_export_log` (the only new one) | Applied on an empty database after the 21 earlier ones. All 22 applied. `0_init` applies because the PR strips its byte-order mark (see F-3) |
| `prisma migrate diff` | No drift for `roster_export_log`, its enum, indexes or foreign keys. The 38 lines of drift are old objects (TECH-03: enums, `trainer` nullable columns, extension) |
| Upgrade test | Not needed. The migration only creates a new table, enum, function and triggers. Nothing on existing tables changes |
| Append-only | **PASS in the database.** With rows present, `UPDATE`, `DELETE` and `TRUNCATE` were all rejected by the triggers. Stronger than the "by convention" the AC allowed |
| Foreign keys | `ON DELETE NO ACTION` to `users`, `batch`, `programs`. Deleting a user, batch or program that has an export row is blocked, which is acceptable for an audit log |
| Indexes | `(exported_by, exported_at DESC)`, `batch_id`, `program_id` |
| Row level security | **Off** on `roster_export_log`. On for `attendance` and `clearance` |
| Shared database | Not touched, not checked. Migration not applied there (the PR says so) |

## Evidence from real use

None. Throwaway database only.

---

## Acceptance Criteria

| # | Criterion | Status | Evidence |
|---|---|---|---|
| RC-1 | Only TRAINER opens `/trainer/records` | PASS | `AppRouter.tsx`: `ProtectedRoute allowedRoles={['TRAINER']}`. Code only, not in a browser |
| RC-2 | 401 with no token, 403 for other roles | PASS | Script: 4 endpoints x (no token, Admin, Registrar, Encoder, Trainee) = 20 of 20 |
| RC-3 | Another trainer's batch returns 404 | PASS | Roster and PDF of the other trainer's batch both 404 |
| RC-4 | Program export has only the trainer's batches | PASS | Trainer A's PDF has `WLD-2026-A`, not `WLD-2026-B-OTHER`. Trainer B's has the reverse. Trainer C gets 404 |
| RC-5 | Trainer comes from the login | PASS | Controller uses `req.user.id`. `?trainer_id=<other>` is ignored (200, own data) |
| RC-6 | Only the agreed fields | PASS | Roster JSON keys: `contactNumber, enrollmentId, enrollmentStatus, hoursCompleted, name, rowNumber, systemId`. Seeded address and parent values (`SECRET-...`) are absent from the PDF text |
| RC-7 | Input validated | PASS | Bad status, page 0, 101-character search, bad UUID, bad `includeInactive`: all 400. Extra query keys dropped (whitelist) |
| RC-8 | Programs with batch count, trainee count, statuses | **NOT MET** | `/programs` returns `programId, programName, programCode, batches[]`. No counts |
| RC-9 | Batches with name, dates, status, trainees out of capacity, roster link | PARTIAL | Name, dates, status present. No capacity or trainee count. Roster opens by selecting the batch |
| RC-10 | Roster fields and a profile link per trainee | PARTIAL | Fields present. No trainee id in the response, so no link to `/trainer/trainees/:id` is possible |
| RC-11 | Search, status filter, URL state | PARTIAL | API: name search, system ID search, status filter all PASS. URL state uses `useSearchParams` (code only, not refreshed in a browser) |
| RC-12 | Sorted by last name, paged, correct total | PASS | `orderBy` last name, first name, id. Total 12 for the 12-trainee batch. Code and total checked, the order itself was not asserted in the script |
| RC-13 | Hours from the shared function, dash when none | PASS | Uses `completedAttendanceHours`. Hours were 4 for present, 4 for present-then-absent, `null` (dash) for withdrawn, dropped and pending with no attendance |
| RC-14 | Empty state, API 200 | PARTIAL | API returns 200 `[]` for a trainer with no batches. Empty text exists in the page (code), not seen in a browser |
| RC-15 | No second copy of the search logic | PARTIAL | The roster search is written again inside `records.service.ts` instead of reusing MP-50. It is within one batch, so the AC is only partly clear |
| RC-16 | Batch PDF is a real PDF attachment | PASS | `application/pdf`, starts with `%PDF`, `Content-Disposition: attachment` |
| RC-17 | Program PDF, one section per batch | PASS | 200, sections for the trainer's batches only |
| RC-18 | Header fields | PASS | Extracted text has MCCTEST, trainee records, generated time (Asia/Manila), program, batch. The rest (dates, status, trainer, count) by code reading |
| RC-19 | Table, header repeats, page x of y | PARTIAL | Header row repeats on new pages (code). **No footer, no page numbers.** 300-trainee program PDF generated (48,766 bytes) |
| RC-20 | ENROLLED and COMPLETED by default, tick box adds inactive, PENDING never | PASS | Default PDF has no WITHDRAWN, DROPPED or PENDING. With `includeInactive=true` it has WITHDRAWN and DROPPED and still no PENDING |
| RC-21 | Accents and n with tilde, long names wrap | PARTIAL | The accented seed names were not found in the extracted text, so accents are **not verified**. The font is standard Helvetica, not embedded. Long names are cut with `...` in a fixed-height cell, not wrapped |
| RC-22 | Safe file name | PASS | Batch `Batch "X/Y" ..\q` gave `mcctest-cookery-batch-x-y-q-2026-12-06.pdf`. Built by the server |
| RC-23 | Nothing to list: 409 and button disabled | **NOT MET** | Empty batch returns **200** with an empty PDF and **writes a log row** |
| RC-24 | More than 50 batches returns 400 | PASS | 51 batches: 400, "This program has more than 50 batches assigned to you. Please export individual batches." |
| RC-25 | PDF not stored | PASS | Code: piped to the response, no file write |
| RC-26 | Paper size and orientation from one setting | PASS | `ROSTER_PDF_LAYOUT` (A4 landscape) |
| RC-27 | Export endpoints rate limited | PASS | Limit 10 per minute. 14 rapid calls gave 429, and normal reads still returned 200. 401 and 403 attempts count toward the limit |
| RC-28 | One log row per successful export, none for refused | PARTIAL | Row has who, scope, batch or program, count, inactive flag, time. 404 writes none. **An empty export writes a row**, and the row is written before the PDF is built |
| RC-29 | Log is append-only | PASS | Database triggers reject UPDATE, DELETE, TRUNCATE (tested with rows present). The application has no update or delete code |
| RC-30 | Exports change no data | PASS | Trainee, enrollment and batch counts equal before and after 3 exports |
| RC-31 | Fixed number of queries | PASS | Statement log: programs overview 4, roster 9, program export of 2 batches / 5 trainees = 12, program export of 10 batches / 300 trainees = 12 (includes the same login-check statements each time) |
| RC-32 | Time and memory within a stated limit | PARTIAL | 10 batches x 30 trainees: 171 ms, 48,766 bytes, local database. No limit was stated in the ticket and memory was not measured. All data is loaded before the PDF streams |
| RC-33 | Fresh-database migration, no drift | PASS | See Migration and database |
| RC-34 | Sidebar link opens the page, Trainees unchanged | PASS | Link exists (`Sidebar.tsx:236`). The diff does not touch any MP-50 file. Code only |
| RC-35 | Busy state, error with Retry, no blank tab | PARTIAL | Busy text "Preparing PDF...", error message shown, download by blob. **No Retry button** |
| RC-36 | Empty, loading, error states | PARTIAL | Loading and empty text for programs and roster exist. Not seen in a browser |
| RC-37 | Phone width, keyboard, color not the only signal | NOT AUDITED | No browser run |
| RC-38 | Constants in one place | PARTIAL | Page size and max page are named constants. The 50 batch limit is the literals `take: 51` and `> 50` in the service. Frontend reads `roster.limit` from the API (good) |

**Totals: 23 PASS, 12 PARTIAL, 2 NOT MET, 1 NOT AUDITED (38).**

## Test cases (run on commit `c25c3d2`, API level only)

| TC | Result | Notes |
|---|---|---|
| TC-01 Access | PARTIAL | API: PASS. The `/403` redirect for other roles was not seen in a browser |
| TC-02 Ownership | PASS | Two trainers with batches of the same program: each sees only their own, other's batch 404 |
| TC-03 Overview | PARTIAL | Cancelled hidden, closed shown, empty trainer 200. Counts missing (RC-8) |
| TC-04 Roster | PARTIAL | Search, status, page, hours PASS. No profile link, URL state not seen |
| TC-05 Batch PDF | PARTIAL | Real PDF, filters PASS. No footer page numbers. Tested with 12 and 300 trainees, not the 40 in the case |
| TC-06 Program PDF | PASS | Own batches only |
| TC-07 Fields and privacy | PARTIAL | Roster JSON and PDF text clean. Storage bucket not checked |
| TC-08 Names and long text | PARTIAL | File name PASS. Accents not verified, long names are cut, not wrapped |
| TC-09 Empty and over the limit | **FAIL** | 51 batches returns 400 (PASS). Empty batch returns 200, not 409 |
| TC-10 Export log | **FAIL** | Rows correct for real exports. A refused empty export wrote a row. No update or delete route exists |
| TC-11 No data changes | PASS | Counts unchanged |
| TC-12 Rate limit | PASS | 429 after 10 |
| TC-13 Query count and size | PARTIAL | 12 and 12 statements. 171 ms and 48,766 bytes (local). Memory not measured |
| TC-14 Screen behaviour | NOT RUN | No browser |
| TC-15 Migration | PASS | Fresh database, no drift on the new table |

**Totals: 5 PASS, 7 PARTIAL, 2 FAIL, 1 NOT RUN (15).**

## UAT

3 scenarios (UAT-MP-68-1 to 3): **NOT RUN.** No browser was driven. No sign-off is recorded.

---

## Tests run (full inventory)

| Group | What | Result |
|---|---|---|
| Unit tests for the new code | None exist | 0 |
| Whole backend suite | `npx jest` | 25 suites, 317 tests, all pass (none cover MP-68) |
| Break-it check | Not possible without tests | Not run |
| Engineering | tsc, nest build, eslint, prisma validate, frontend eslint, tsc -b, vite build, npm audit | See above |
| End-to-end script (66 checks, final run) | Logins; 401/403 on 4 endpoints x 5 cases (20); programs overview (6); roster fields, search, status, paging, validation (14); ownership 404 (2); PDF headers, content, filters, file name (12); empty and 51-batch cases (4); program PDF scope (3); no data change; append-only triggers (3); rate limit (2) | 61 PASS, 5 FAIL. The 5 are the findings F-1 to F-5 (counts, profile link, footer, empty 409, empty log row) |
| Query count | Statement logging, 4 calls | 4, 9, 12, 12 |
| Migration | Fresh apply of 22 migrations, `migrate diff`, row level security check | See above |
| Security | No `.env`, test file or secret in the diff. `git grep` of test names and passwords finds none in the repo outside older audit reports. GitGuardian check on the PR: SUCCESS | PASS |
| Manual checks by the owner | None | |

The first script runs hit the 10 per minute PDF limit (401 and 403 attempts count), so those results were discarded and the script was rerun with pacing.

| Where the test data lived | What was cleaned up |
|---|---|
| Local PostgreSQL 17 cluster, port 5444, database `mp68_audit`: 329 `AUD-*` users, 4 programs, 68 batches, 372 enrollments | Cluster stopped and its data folder deleted. API process stopped. Worktree removed. Password hash and password files deleted. Seed, script and log files remain in the scratchpad temp folder only, not in the repo. Shared database never connected. Docker not used |

---

## Definition of Done items

| Item | Status |
|---|---|
| Acceptance criteria met | NOT DONE: 2 not met, 12 partial |
| Unit tests | NOT DONE: none |
| Lint, types, build | PARTIAL: types and build pass, backend lint fails (32 errors) |
| Migration tested on a throwaway database | DONE |
| Test cases run | DONE for the API. UAT not run |
| Code reviewed and merged | NOT DONE: PR #167 open, no review (a review is in `2026-12-06-MP-68-trainee-records-pr-167-review.md`) |
| Docs and tracking | This audit. `acceptance.md` still says NOT STARTED, updated below in Step 9 |

## Product owner decisions that apply

| Ref | Decision | Code follows? |
|---|---|---|
| Decided 2026-11-23 (project leader) | Separate page at `/trainer/records`, Trainees unchanged | Yes |
| Decided 2026-11-23 | PDF fields: name, system ID, batch, enrollment status, contact number, hours | Yes (batch is in the header) |
| Decided 2026-11-23 | Export one batch or one program, one section per batch | Yes |
| Assumed (Q5, Q6, Q7, Q9) | Inactive by tick box, export log, 50 batch limit, dash for no hours | Yes for all four. Still assumptions, not confirmed |
| TBA (Q4, Q8) | Paper size, logo, signature columns | Placeholder used, as the ticket allows |

No new decision was made during this audit. The decisions file for the trainer role already lists the 2026-11-23 decisions.

## Findings

| ID | Finding | Severity | Suggested action |
|---|---|---|---|
| F-1 | Empty batch or program exports as an empty PDF (200) and writes a log row. RC-23, TC-09, TC-10 | High | Return 409 before logging when there is nothing to list. Disable the button |
| F-2 | Export logged before the PDF is built. A failed build leaves a permanent false row. `@Res()` skips exception filters and the PDF stream has no error handler | High | Log after the build succeeds. Handle stream errors |
| F-3 | PR edits `0_init/migration.sql` (removes the byte-order mark). That fixes TECH-02 for fresh databases but changes the file checksum, so `prisma migrate deploy` reports drift on databases that already applied it | High | Take this change out of PR #167. Handle it as TECH-02 with `prisma migrate resolve` agreed with the team |
| F-4 | Programs overview has no counts and batches have no capacity or trainee count. RC-8, RC-9 | Medium | Add them to the response and the page |
| F-5 | Roster has no trainee id, so no profile link. RC-10 | Medium | Add the id (the profile route is `/trainer/trainees/:id`) and the link |
| F-6 | No page x of y footer in the PDF. RC-19 | Medium | Add with `bufferPages` |
| F-7 | No unit tests (service, DTOs, controller, PDF builder, export log) | High | Write them, then run the break-it check |
| F-8 | Backend lint fails: 32 Prettier errors and 1 unused variable | Low | Run Prettier on the new files only |
| F-9 | `roster_export_log` has no row level security, unlike the other tables | Medium | Add it in the same migration after checking how the other tables do it |
| F-10 | `schema.prisma` has about 230 lines of reordering from what looks like `db pull`. The earlier concern about the `trainee_users_id_key` name was checked and is **not** a problem: the database index has that same name and `migrate diff` shows no change | Low | Reduce the file to the new model, enum and three relations |
| F-11 | Font not embedded, long names cut instead of wrapped, accents not verified. RC-21 | Medium | Embed a font, wrap, add a test name with accents |
| F-12 | No Retry on a failed export. RC-35 | Low | Add Retry |
| F-13 | 50 batch limit is a literal in two places. RC-38 | Low | Named constant |
| F-14 | Roster search duplicates the where clause instead of reusing MP-50. RC-15 | Low | Share the filter |
| F-15 | PDF file name starts with `mcctest-` and the header has a placeholder logo box | Low | Confirm with the product owner |
| F-16 | 401 and 403 requests count toward the PDF rate limit | Low | Acceptable, noted |
| F-17 | PDF and roster are loaded fully into memory before streaming. Memory not measured | Low | Measure before large programs |

## Gaps to ask the product owner

1. Should an empty batch be a 409 with a disabled button, as the ticket says, even when the batch has only withdrawn trainees and the tick box is off? Option A: 409 only when no trainee of any status exists. Option B: 409 whenever the current selection lists nobody.
2. Is there a stated time and memory limit for RC-32?

## Release steps still open

1. Fix F-1, F-2, F-3, F-7 at least, then re-audit.
2. Review and merge PR #167 into `dev`.
3. Ask the project leader before applying `20261206_add_roster_export_log` to the shared database.
4. Run the 3 UAT scenarios in a browser.
5. Update `push-log.md` when merged.
