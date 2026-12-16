# PR review: MP-68 Trainer Trainee Records (PR #167)

| Field    | Value                                                         |
|----------|---------------------------------------------------------------|
| Date     | 2026-12-06                                                    |
| Branch   | `MP-68-trainee-records` into `dev`                            |
| Feature  | Trainer Trainee Records (`/trainer/records`, roster PDF export) |
| Author   | erunzd                                                        |
| Size     | 15 files, +2089 / -109                                        |
| Scope    | Static review of the diff. The app was not run. `TrainerRecordsPage.tsx` was not read. |
| Verdict  | **Request changes** (items 1 to 4)                            |

## What is sound

- Trainer ownership is enforced in every query (`trainer.user_id`). Another trainer's batch or program returns 404.
- Guards are `JwtAuthGuard`, `RolesGuard`, `@Roles(TRAINER)`. UUID params are validated. Search length and page number are capped.
- PDF exports are throttled to 10 per minute. Program export is capped at 50 batches.
- Reuses the shared MP-67 attendance-hours helper.
- The export log is append-only (triggers on UPDATE, DELETE, TRUNCATE).

## Must fix before merge

1. **Edit to an applied migration.** `prisma/migrations/0_init/migration.sql` has the BOM stripped. This matches the TECH-02 fix (`backlogs/technical/migration-bom-fresh-database`), but it changes the file checksum. `prisma migrate deploy` or `migrate dev` reports drift on any database that already applied `0_init`. Either move the hunk out of this PR and handle it as TECH-02 (with `prisma migrate resolve` where needed), or agree the plan with the team first.
2. **Unrelated `schema.prisma` churn.** About 230 lines changed, with fields reordered, probably from `prisma db pull`. Reduce the file to the `roster_export_log` model, the `roster_export_scope_enum` enum and the three back-relations (`batch`, `programs`, `users`). Checked later in the DoD audit: the `trainee_users_id_key` name did not change, so that part is not a problem.
3. **Export is logged before the PDF exists.** In `records.controller.ts`, `logExport` runs before `streamBatch` or `streamProgram`. If PDF generation fails, the append-only log records an export that never happened and cannot be corrected. Log after generation succeeds, or once streaming has started.
4. **No error handling on PDF streaming.** `@Res()` bypasses Nest exception filters, and `doc.pipe(response)` has no error handler. A mid-stream failure leaves a hung or truncated download.

## Should fix soon

5. The explicit `BEGIN/COMMIT` in the migration is redundant because Prisma wraps migrations in a transaction. The folder name `20261206_add_roster_export_log` matches the repo convention (`YYYYMMDD_name`).
6. PDF filename prefix `mcctest-` looks like a test leftover. The header still has a placeholder logo box.
7. `getBatchExportData` and `getProgramExportData` repeat the same select and mapping. Extract one shared helper.
8. Program export loads up to 50 batches with all enrollments and attendance into memory. Acceptable with the cap.
9. No tests added (no `records.service.spec.ts`). Ownership checks, status filter and the 50-batch cap are uncovered. The PR itself lists PDF export, PDF content and export-log rows as unverified.

## Minor

- Inconsistent formatting: `logExport` indentation, leading blank line in `records.controller.ts`, missing trailing newlines. Run Prettier.
- `hoursCompleted` is `null` when there is no attendance. Confirm against the product rule whether `0` is expected.
- Frontend: confirm the page revokes the object URL after the PDF download.

## Status

| Item | State |
|------|-------|
| Review posted on the PR | No (kept local) |
| Items 1 to 4 fixed by author | Open |
