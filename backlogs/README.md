# MCCTEST Portal — Backlog Tracking

Ticket index (acceptance criteria and UAT for every MP ticket): `ticket-index.md`.

Structured acceptance criteria extracted from Jira, organized by role and module.
Each `acceptance.md` file contains acceptance criteria with PASS / PARTIAL / FAIL status.

---

## Folder Structure

```
backlogs/
  README.md                                      — This file
  push-log.md                                    — When each feature was pushed to main
  shared/
    authentication/acceptance.md                 — MP-4: Auth & Landing Page
    landing-page/acceptance.md                   — MP-20: Landing Page Chatbot
    notifications/acceptance.md                  — MP-52: Notification Foundation (shared bell, notifications table, live push) (NOT STARTED)
    clearance-request/acceptance.md              — MP-60: Clearance and Certificate Request, student form and pipeline Trainer, Registrar, Encoder (MP-60 part on main, audited 2026-11-30: 17 PASS, 10 PARTIAL, 13 NOT STARTED). 40 criteria, 14 test cases. Audit: shared/clearance-request/audit-dod.md
    clearance-request/audit-dev-mp61-mp62.md     — `dev` before staging, 2026-12-02 on `337d775`: MP-61 and MP-62 together. Ready for staging, not for main: MP-62 F-1 open (High once MP-63 lands), history migration not on Supabase, Jira behind
    release/audit-staging-2026-12-02.md          — `staging` at `6f6c875`, 2026-12-02: same code as `main`, healthy, no new finding (PR #165, #166)
    release/audit-logs-2026-12-02.md             — README and push log against Jira, GitHub, branches and Supabase: 10 PRs missing, 9 README rows stale, MP-62 and MP-58 Done in Jira too early
  to-be-discussed.md                           — Open decisions and gaps, with a summary table (photo storage, restock reminder, MP-58, MP-41, MP-42)
  open-items.md                                — Everything still open across MP-41, MP-42, MP-47, MP-49 and the loose ends, one checklist (2026-11-10)
  admin/
    dashboard/acceptance.md                      — MP-8: Admin Dashboard (placeholder)
    programs/acceptance.md                       — MP-13: Programs Module
    staff-accounts/acceptance.md                 — MP-14: Staff User Accounts
    announcements/acceptance.md                  — MP-21: Announcements Module
    batches/acceptance.md                        — MP-22/23: Batch Management + Trainee Management
    trainee-information/acceptance.md            — MP-24: Trainee Information (shared, view-only)
    enrollment/acceptance.md                     — MP-33: Admin Enrollments Module (IN PROGRESS)
    trainee-edit/acceptance.md                   — MP-42: Admin Edit Trainee, batch and program changes with history (BUILT, not merged)
    trainee-edit/audit-dod.md                    — MP-42 Definition of Done audit (2026-11-09, re-checked 2026-11-10): 21 PASS, 1 PARTIAL, one 500 bug (F-15), unit tests open. Merged into dev
    data-import/acceptance.md                    — MP-44: Legacy Data Import from Excel (BUILT, PR #168 open; final audit 2026-12-15 on `5ed012b`: ready to merge into dev, 11 PASS, 1 PARTIAL (DI-1, `.xls`); test cases 15 of 15 PASS; UAT 10 PASS, 1 PARTIAL, audit run, not accepted). 12 criteria, 15 test cases
    data-import/audit-dod.md                     — MP-44 Definition of Done audit, final (2026-12-15): ready to merge into dev. F-1 to F-4 and F-9 fixed and re-checked; open: A-01 and A-02 (product owner), F-5 test file documents, F-10 two weak unit tests, F-11 and F-12 low. Decisions: admin/decisions.md (A-04 confirmed, A-06 added)
    payments/acceptance.md                       — MP-25: Payments Module (30/30 PASS)
    inventory/acceptance.md                      — MP-35: Uniform Inventory (shared Admin and Registrar, ON DEV AND STAGING, not on main)
    notifications/acceptance.md                  — MP-54: Notification Bell, Admin Events (NOT STARTED)
  registrar/
    dashboard/acceptance.md                      — Registrar Dashboard (placeholder)
    batches/acceptance.md                        — MP-15: Batch Configuration Module
    enrollment/acceptance.md                     — MP-16: Enrollment Form Module
    announcements/acceptance.md                  — MP-31: Registrar Announcements
    trainee-information/acceptance.md            — MP-24: Trainee Information (shared, view-only)
    notifications/acceptance.md                  — MP-55: Notification Bell, Registrar Events (NOT STARTED)
    clearance/acceptance.md                      — MP-62: Clearance and Certificate Request, Registrar validates (second step) (merged into `dev`, PR #162, 2026-12-02; audited on `d3b43f2` before the merge: 19 PASS, 4 PARTIAL, 1 NOT MET; UAT 3 of 3 audit run, not accepted). 24 criteria, 10 test cases. Audit: registrar/clearance/audit-dod.md
    enrollment-uniform-deduction-bug/acceptance.md — MP-58: Bug, enrollment does not deduct uniform stock (NOT STARTED)
    decisions.md                                 — Registrar decisions and the reasons (MP-42 history, MP-53, MP-43)
    requirements/acceptance.md                   — MP-43: Requirements Tracking, Admin and Registrar (IN REVIEW). Audit: registrar/requirements/audit-dod.md
    uniform-distribution/acceptance.md           — MP-53: Uniform Distribution page, Registrar only (MERGED INTO DEV, PR #106, 2026-11-23). Audits: registrar/uniform-distribution/audit-dod.md (before the merge: 22 PASS, 1 PARTIAL, 1 NOT MET, then fixed) and audit-dev.md (on dev: 23 PASS, 1 PARTIAL, no unit tests in the repo)
    uniform-restock-reminder/acceptance.md       — MP-59: Registrar reminds the Admin to order more uniforms (NOT STARTED)
  trainer/
    dashboard/acceptance.md                      — MP-65: Trainer Dashboard (placeholder is built, the real dashboard is NOT STARTED). 40 criteria, 15 test cases
    trainee-information/acceptance.md            - Trainee Information (own batches only, view-only)
    notifications/acceptance.md                  — MP-56: Notification Bell, Trainer Events (NOT STARTED)
    clearance/acceptance.md                      — MP-61: Clearance and Certificate Request, Trainer validates (first step) (audited 2026-12-02 on `9521014`; final check after merging `dev` with MP-62: 23 PASS, 3 PARTIAL; UAT 8 of 8). 26 criteria, 19 test cases. Audit: trainer/clearance/audit-dod.md
    class-management/acceptance.md               — MP-66: Class Management, the trainer confirms the real start date of a batch and marks it started (DONE, on main). 44 criteria, 16 test cases
    attendance/acceptance.md                     — MP-67: Attendance Tracking, sessions, hours and attendance per trainee with a correction history (IN REVIEW, PR #151). 52 criteria, 17 test cases
    attendance/audit-dod.md                      — MP-67: Definition of Done audit, 2026-12-01. 49 PASS, 1 PARTIAL, 2 DEFERRED. UAT accepted 2026-12-02. Waiting for a review
    attendance/audit-staging.md                      — MP-67 only: Definition of Done audit on `staging` at `057541a`, 2026-12-02. Ready for `main`. 49 PASS, 1 PARTIAL (AT-27), 2 DEFERRED; API 82 of 83, screen 25 of 25, UAT 7 of 7 (audit run); break-it 6 of 12 (F-3)
    audit-dev-pre-staging-mp67-mp71.md           — `dev` before staging, 2026-12-02 on `4f3e93f`: MP-67 and MP-71 together. 48 of 48 end-to-end, migrations by `migrate deploy` in Supabase order, code review R-1 to R-13. Ready for staging after the migrations; R-3, R-4, R-11 open
    audit-main-mp67-mp71.md                      — `main` after the release, 2026-12-02 on `ef3627b`: MP-67 and MP-71 together. All well: same files as `dev` and `staging`, 247 tests, 21 migrations, Supabase up to date, 28 of 28 API checks. Open: M-1 (UAT re-acceptance not recorded), M-2, Jira text
    trainee-records/acceptance.md                — MP-68: Trainee Records, programs and batches covered, roster search and PDF export per batch or program (BUILT, NOT READY; PR #167 open; audited 2026-12-06 on `c25c3d2`: 23 PASS, 12 PARTIAL, 2 NOT MET, 1 NOT AUDITED; test cases 5 PASS, 7 PARTIAL, 2 FAIL, 1 NOT RUN; TC-16 to TC-21 not run; UAT not run). 38 criteria, 21 test cases. Audit: trainer/trainee-records/audit-dod.md. Findings: trainer/trainee-records/findings.md
    grades-competencies/acceptance.md            — MP-69: Competency Setup, the trainer defines the competencies and learning outcomes of each program (ON STAGING). 26 criteria, 10 test cases. Audit of staging: trainer/grades-competencies/audit-dod.md. Earlier: trainer/grades-competencies/audit-dod-dev-2026-12-01.md, trainer/grades-competencies/audit-dod-branch-2026-12-01.md and trainer/grades-competencies/audit-dod-combined-2026-11-30.md. Decisions: trainer/decisions.md
    grading/acceptance.md                        — MP-71: Grading, Competent or Not Yet Competent per learning outcome with method, attempt history and progress (BUILT, pull request into `dev`). 36 criteria, 15 test cases
    grading/audit-dod.md                         — MP-71: final Definition of Done audit, 2026-12-01 on `67555dc`. Ready to merge; 35 PASS, 1 PARTIAL; findings F-1 to F-7
    grading/audit-staging.md                         — MP-71 only: Definition of Done audit on `staging` at `057541a`, 2026-12-02. Ready for `main`. 35 PASS, 1 PARTIAL (GR-23); API 76 of 76, browser 13 of 13, UAT 5 of 5 (audit run); break-it 14 of 14. New low finding G-1
    graduating-list/acceptance.md                — MP-70: Graduating List, trainees cleared by the Trainer and the Registrar, per batch, with the clearance stage and PDF (NOT STARTED). 32 criteria, 11 test cases
  trainee/
    dashboard/acceptance.md                      — Trainee Dashboard (placeholder, 7 pages planned)
    profile/acceptance.md                        — MP-41: Trainee Profile Page, view and edit, photo upload (MERGED INTO DEV). Audit: trainee/profile/audit-dod.md
    dashboard-data-gaps/acceptance.md            — MP-30 follow-up: attendance, competencies, sessions not functional (NOT STARTED)
    account-generation/acceptance.md             — MP-26: Trainee Account Generation
  encoder/
    dashboard/acceptance.md                      — Encoder Dashboard (placeholder, 4 pages planned)
    notifications/acceptance.md                  — MP-57: Notification Bell, Encoder Events (NOT STARTED)
    clearance/acceptance.md                      — MP-63: Clearance and Certificate Request, Encoder processes, releases and keeps the release log (last step) (NOT STARTED). 24 criteria, 10 test cases
    certificate-generation/acceptance.md         — MP-64: Certificate Generation, the Encoder generates the certificate from a template, prints or exports it to PDF (NOT STARTED). 34 criteria, 14 test cases
  technical/
    announcements-password-hash-exposure/acceptance.md — SEC-01: password hash exposed by announcements API (FIXED, on dev and staging; main pending)
    multer-dos-advisory/acceptance.md            — SEC-02: multer denial-of-service advisory (LOGGED, not fixed)
    row-level-security/acceptance.md             — SEC-03: row level security on the Supabase tables (APPLIED to Supabase 2026-11-30)
    e2e-test-config/acceptance.md                — TECH-01: Jest ESM config fix for e2e tests
    migration-bom-fresh-database/acceptance.md   — TECH-02: 0_init migration cannot be applied to a new database (byte-order mark) (LOGGED, not fixed)
    enrollment-base-fee-500/acceptance.md        — TECH-04: base fee is 500 without insurance coverage, should always be 450 (LOGGED, not fixed)
    migration-schema-drift/acceptance.md         — TECH-03: migration history disagrees with schema.prisma and Supabase (3 enums, 5 trainer columns) (LOGGED, not fixed)
    id-card-sequence-collision/acceptance.md     — TECH-05: an ID card number clash returns a server error (LOGGED, not fixed)
    search-wildcards/acceptance.md               — TECH-06: a search for % or _ matches every row in the withdrawal lists (LOGGED, not fixed)
    nul-character-server-error/acceptance.md     — TECH-07: a NUL character in a text field gives a server error (LOGGED, not fixed)
    logout-wrong-address/acceptance.md           — TECH-08: logout calls the wrong address and the session stays (LOGGED, not fixed)
    history-time-offset/acceptance.md            — TECH-09: app-written times are 8 hours off when the database is not in UTC (LOGGED, not fixed)
```

---

## Status Legend

| Status | Meaning |
|--------|---------|
| PASS | Acceptance criteria verified and working |
| PARTIAL | Partially implemented, gaps documented |
| FAIL | Not working or missing critical functionality |
| NOT TESTED | Code exists but not yet manually verified |
| NOT STARTED | Feature has not been built yet |

---

## Sprint Summary

| Sprint | Dates | Tickets | Status |
|--------|-------|---------|--------|
| MP Sprint 1 | 2026-08-23 → 2026-08-30 | MP-4, MP-8 | All Done |
| MP Sprint 2 | 2026-09-02 → 2026-10-12 | MP-13, MP-14, MP-15, MP-16, MP-20, MP-21, MP-22, MP-23, MP-26, MP-31 | All Done |
| MP Sprint 3 | 2026-10-12 → 2026-10-18 | MP-24, MP-25, MP-33, MP-35, MP-50, MP-51 | MP-24 Done, MP-25 30/30 PASS, MP-33 In Progress, MP-50/51 merged, browser check pending, MP-35 on dev and staging (browser check pending) |
| MP Sprint 4 | 2026-11-03 → 2026-11-09 | MP-53, MP-58 | MP-53 built on a branch (PR #106 open, audited 2026-11-23, not ready to merge). MP-58 not started |

---

## Acceptance Criteria Scorecard

### By Module (features merged to main)

| Ticket | Module | Role | Assignee | Result |
|--------|--------|------|----------|--------|
| MP-4 | Authentication & Landing Page | Shared | Aubrien Fuentes | 8/8 PASS |
| MP-20 | Landing Page Chatbot | Shared | Chelsea Cllj | 3/3 PASS |
| MP-8 | Dashboard (placeholder) | Admin | Vince Jon Gonzalez | 4/4 PASS |
| MP-13 | Programs | Admin | Rhoddz Gerunda | 6/6 PASS |
| MP-14 | Staff Accounts | Admin | Aubrien Fuentes | 6/6 PASS |
| MP-21 | Announcements | Admin | Chelsea Cllj | 19/19 PASS |
| MP-22 | Batch Management | Admin | Chelsea Cllj | 20/20 PASS |
| MP-23 | Batch Trainee Management | Admin | Chelsea Cllj | 18/18 PASS |
| MP-24 | Trainee Information | Admin | Aubrien Fuentes | 29 PASS, 4 PARTIAL |
| MP-15 | Batch Configuration | Registrar | Aubrien Fuentes | 6/6 PASS |
| MP-16 | Enrollment Form | Registrar | Vince Jon Gonzalez | 7/7 PASS |
| MP-31 | Announcements | Registrar | Chelsea Cllj | 28/28 PASS |
| MP-24 | Trainee Information | Registrar | Aubrien Fuentes | 29 PASS, 4 PARTIAL |
| MP-50 | Trainee Information | Trainer | Chelsea Cllj | 21 PASS, 1 PENDING, 10 IMPLEMENTED (browser check pending) |
| MP-51 | Trainee Information | Encoder | Chelsea Cllj | Built, role access tested, browser check pending |
| MP-26 | Account Generation | Trainee | Chelsea Cllj | 12/12 PASS |

### Placeholders (dashboard only, no feature pages)

| Role | Dashboard | Planned Pages |
|------|-----------|---------------|
| Registrar | 4/4 PASS | — |
| Trainer | 4/4 PASS | 7 NOT STARTED |
| Trainee | 4/4 PASS | 7 NOT STARTED |
| Encoder | 4/4 PASS | 4 NOT STARTED |

### In Progress / Not Started

| Ticket | Module | Assignee | Status | Gaps |
|--------|--------|----------|--------|------|
| MP-33 | Admin Enrollments | Chelsea Cllj | In Progress | 8 FAIL, 2 PARTIAL — 7 critical gaps |
| MP-30 follow-up | Trainee dashboard: Attendance Summary, Competency Outcomes, Upcoming Sessions | Unassigned | Not Started | Tables are empty and nothing can write them (0 sessions, 0 attendance, 0 competencies, 0 outcomes). See `trainee/dashboard-data-gaps` |
| MP-41 | Trainee Profile Page (view, edit, photo upload) | Vince Jon Gonzalez | In Review | Audited and checked by Chelsea Cllj 2026-11-06: 13 of 19 criteria pass, 6 partial, 0 not met. The missing `sharp` entry is fixed. Two medium bugs open. Brought up to date with `dev` and re-checked 2026-11-10: builds, 102 tests and 69 of 70 API checks pass, ready to merge into `dev`, not yet merged. See `trainee/profile/audit-dod.md` |
| MP-42 | Admin Edit Trainee: info, batch and program changes, change history | Aubrien Fuentes | Merged into `dev` (PR #96, 2026-11-10), migration applied on Supabase | 21 PASS, 1 PARTIAL (Jira AC), re-checked 2026-11-10. Open: missing beneficiary gives 500 (F-15), no unit tests for the new code (F-1), browser check before `main`. See `admin/trainee-edit/audit-dod.md` |
| MP-43 | Requirements Tracking (Admin and Registrar) | Chelsea Cllj | In Review | Audited 2026-11-06 (re-checked on `staging`): 15 of 23 criteria pass, 4 partial, 4 changed by decision. On `dev` (PR #88), `staging` (PR #89) and `main` (PR #90, 2026-11-06 11:34). Jira description needs updating. See `registrar/requirements/audit-dod.md` |
| MP-59 | Uniform Restock Reminder, Registrar to Admin (split from MP-53) | Chelsea Cllj | Not Started | Depends on MP-52, MP-54 and MP-53. See `registrar/uniform-restock-reminder` |
| MP-53 | Uniform Distribution page (Registrar only) | Rhoddz Gerunda | On `dev` (PR #106, 2026-11-23), `staging` (PR #111) | Audited before the merge (`audit-dod.md`, fixed: migration restored, waiting count, lint) and on `dev` (`audit-dev.md`). Open: no unit tests in the repo, browser check not done, Jira still In Progress |
| MP-58 | Bug: enrollment does not deduct uniform stock | Rhoddz Gerunda | Not Started | In Sprint 4. See `registrar/enrollment-uniform-deduction-bug` |
| MP-60 | Clearance and Certificate Request: student form, Trainer, Registrar and Encoder pipeline | Chelsea Cllj (Jira default, reassign if needed) | In Progress | Trainee form, progress, claim stub, module and migration on `main` (PR #131, 2026-11-30). Audit: `shared/clearance-request/audit-dod.md`. Migration applied to Supabase 2026-11-30. UAT not run. The Trainer, Registrar and Encoder steps are MP-61 to MP-63. See `shared/clearance-request` |
| MP-61 | Clearance and Certificate Request, Trainer: validate the trainee's clearance (first step) | Chelsea Cllj (Jira default, reassign if needed) | In Progress | Created 2026-11-23. Depends on MP-60. The Trainer confirms four checks. Audited 2026-12-02 on `9521014`; `dev` (with MP-62) merged in and checked again: 23 PASS, 3 PARTIAL, 0 NOT MET; UAT 8 of 8 (accepted, T-48, T-49). **Merged into `dev`** (PR #163, `337d775`, 2026-12-02). `dev` audit (`shared/clearance-request/audit-dev-mp61-mp62.md`): 36 of 36 API checks, UAT 8 of 8 again. Open: Jira status and text, migration on Supabase after approval. See `trainer/clearance` |
| MP-62 | Clearance and Certificate Request, Registrar: validate the trainee's clearance (second step) | Vince Jon Gonzalez (PR author) | In Progress | Created 2026-11-23. Depends on MP-60 and MP-61. The Registrar confirms ID surrendered, fees settled and documents submitted. **Merged into `dev`** (PR #162, 2026-12-02 11:25). Audit before the merge on `d3b43f2` (`registrar/clearance/audit-dod.md`): not ready, 19 PASS, 4 PARTIAL, 1 NOT MET (CR-21: the history loses a request after the Encoder step, F-1), NUL in a remark gives 500 (F-2), break-it 8 of 12 (F-3). F-4 (conflict with MP-61) resolved on the MP-61 branch. Open: F-1 to F-3, review, UAT by a user, Jira. `dev` audit 2026-12-02 (`shared/clearance-request/audit-dev-mp61-mp62.md`): 56 of 62 API checks, F-1, F-2, F-5 and F-7 still open; UAT 3 of 3 in an audit run. F-1 fixed on `fix/MP-62-registrar-history-scope` (58 of 62), not merged yet. See `registrar/clearance` |
| MP-63 | Clearance and Certificate Request, Encoder: process the request, set the release schedule, release and keep the release log (last step) | Chelsea Cllj (Jira default, reassign if needed) | Not Started | Created 2026-11-23. Depends on MP-60 and MP-62. The Encoder does not reject. See `encoder/clearance` |
| MP-64 | Certificate Generation, Encoder: generate the certificate from a template with the student's name filled in, then print or export to PDF | Chelsea Cllj (Jira default, reassign if needed) | Not Started | Created 2026-11-23. Depends on MP-60, MP-62, MP-63 and the real template from MCCTEST. The button turns on after the Trainer and the Registrar validate. See `encoder/certificate-generation` |
| MP-65 | Trainer Dashboard: batches, trainees, today's classes, attendance, progress and items that need the trainer's action | Chelsea Cllj (Jira default, reassign if needed) | Not Started | Created 2026-11-23. Read-only, own batches only. Attendance and progress fill in when FUNC-006 and FUNC-007 are built. See `trainer/dashboard` |
| MP-66 | Trainer Class Management: confirm the real start date of a batch, mark it started and close it, reflected for trainees, Registrar and Admin | Aubrien Fuentes | Done, on `main` (PR #124) | 44 PASS. All 16 test cases passed on a local database (2026-11-30). Migration applied to Supabase 2026-11-30. Closing leaves enrollments `ENROLLED` (D-12). UAT accepted 2026-11-30. Open: unit tests, the capacity limit of 25. Created 2026-11-23. One migration (history table, two batch columns). Depends on MP-22 and the enrollment overlap rule. See `trainer/class-management` |
| MP-67 | Trainer Attendance Tracking: record class sessions, hours and attendance per trainee, with a correction history | Vince Jon Gonzalez | Done (Jira), **on `main`** (PR #158, `ef3627b`, 2026-12-02), also on `dev` and `staging` | Main audit 2026-12-02 (`trainer/audit-main-mp67-mp71.md`): all well, 28 of 28 API checks on the `main` build. Staging audit 2026-12-02 (`trainer/attendance/audit-staging.md`): ready for `main`. 49 PASS, 1 PARTIAL (AT-27), 2 DEFERRED; test cases 15 PASS, 2 PARTIAL; UAT 7 of 7 in an audit run, accepted by the project leader 2026-12-02 on `0e0ee40`. R-3 and R-4 fixed (PR #155). Both migrations applied to Supabase 2026-12-02. Open: unit tests catch 6 of 12 faults (F-3), Jira text (F-12, F-15). See `trainer/attendance` |
| MP-68 | Trainer Trainee Records: programs and batches covered, trainee search and info, and PDF roster export per batch or program | Chelsea Cllj (Jira default, reassign if needed) | Not Started | Created 2026-11-23. New PDF library (PDFKit) and a small export log table. Depends on MP-50, MP-66, MP-67. See `trainer/trainee-records` |
| MP-69 | Trainer Competency Setup: define the competencies and learning outcomes of each program, with retire rules and setup history | Chelsea Cllj | Done (Jira) | On `dev` and `staging` (PR #138, #143, 2026-12-01), not on `main`. 24 PASS, 2 PARTIAL (CS-12, CS-13). Test cases: 10 PASS of 10. UAT: 10 PASS, signed off by the project leader 2026-12-01. Review fixes on `dev` (PR #144). Migration applied to Supabase 2026-12-01. No review recorded. Blocks MP-71. See `trainer/grades-competencies` |
| MP-70 | Trainer Graduating List: trainees cleared by the Trainer and the Registrar, per batch, with the clearance stage of each trainee, print and PDF | Chelsea Cllj (Jira default, reassign if needed) | Not Started | Created 2026-11-23. Read-only, no migration. Depends on MP-60 to MP-63 and the PDF builder of MP-68. See `trainer/graduating-list` |
| MP-71 | Trainer Grading: grade trainees per learning outcome (Competent or Not Yet Competent) with assessment method, attempt history and progress | Chelsea Cllj | Done (Jira), **on `main`** (PR #158, `ef3627b`, 2026-12-02), also on `dev` and `staging` | Main audit 2026-12-02 (`trainer/audit-main-mp67-mp71.md`): all well. Staging audit 2026-12-02 (`trainer/grading/audit-staging.md`): ready for `main`. 35 PASS, 1 PARTIAL (GR-23, waits for MP-65 and MP-61); test cases 15 of 15; UAT 5 of 5 in an audit run, accepted by the project leader 2026-12-01 on `3fe8138`. Migration `20261202_grading` applied to Supabase 2026-12-02. Open: R-6, R-7, G-1, F-2, F-4, Jira text (F-3). See `trainer/grading` |

### Technical Debt

| ID      | Issue                              | Priority | Status      | Notes                                                  |
|---------|------------------------------------|----------|-------------|--------------------------------------------------------|
| TECH-01 | E2E Test Jest ESM Compatibility    | Medium   | Not Started | `@nestjs/config` ESM breaks `jest-e2e.json` transform  |
| TECH-02 | `0_init` migration cannot be applied to a new database | Medium | Logged, not fixed | Byte-order mark is deliberate (commit `b13fe19`, matches the applied checksum). Deleting it would break Supabase. See `technical/migration-bom-fresh-database` |
| TECH-04 | Enrollment base fee is 500 without insurance coverage, should always be 450 | Medium | Logged, not fixed | 7 of 9 receipts on Supabase carry 500. The chatbot already says 450. See `technical/enrollment-base-fee-500` |
| TECH-03 | Migration history disagrees with `schema.prisma` and Supabase | Medium | Logged, not fixed | 3 enums and 5 trainer columns. Supabase already matches the schema. See `technical/migration-schema-drift` |
| TECH-05 | An ID card number clash returns a server error | Low | Logged, not fixed | `generateIdCardNumber` never checks the number is free, so a clash on `id_card_number` is a 500. Found in the MP-42 audit. See `technical/id-card-sequence-collision` |
| TECH-06 | A search for `%` or `_` matches every row in the withdrawal lists | Low | Logged, not fixed | Prisma `contains` does not escape the wildcards. Found in the audit of `dev` before staging (`shared/withdrawal/audit-dev-pre-staging-mp49.md`). See `technical/search-wildcards/acceptance.md`. Also found in the MP-53 Uniform Distribution list search (audit 2026-11-23) |
| TECH-08 | Logout does not reach the server | Medium | Logged, not fixed | Wrong address, 404. See `technical/logout-wrong-address` |
| TECH-07 | A NUL character in a text field gives a server error | Low | Logged, not fixed | Seen on the clearance and withdrawal submits (MP-60 audit, 2026-11-27). See `technical/nul-character-server-error/acceptance.md` |
| TECH-09 | App-written times are 8 hours off when the database is not in UTC | Low | Logged, not fixed | `@default(now())` is filled by Prisma without a zone. Supabase is UTC, so production is not affected. Found in the `dev` audit of MP-61 and MP-62. See `technical/history-time-offset/acceptance.md` |
| SEC-01  | Announcements API exposed the poster's password hash | High | Fixed, on dev and staging. Main pending | `include: { users: true }` returned the whole user row to every role. See `technical/announcements-password-hash-exposure` |
| SEC-02  | `multer` denial-of-service advisory (GHSA-q7qp-rjg7-q26m) in `backend-nestjs` | High | Logged, not fixed | Deferred by choice. `npm audit fix` is available. See `technical/multer-dos-advisory` |
| SEC-03  | Row level security was off on every Supabase table | Medium | Applied to Supabase 2026-11-30, anon key check open | Migration `20261130_enable_row_level_security`. See `technical/row-level-security` |

---

## File Format

Every `acceptance.md` follows this structure:

```
# [Ticket]: [Role] — [Module Name]

| Field | Value |
|-------|-------|
| Jira  | ...   |
| ...   | ...   |

---

## Acceptance Criteria

### [Section]

| # | Criteria | Status | Notes |
|---|---------|--------|-------|

---

## Summary: X PASS, Y PARTIAL, Z FAIL
```

---

## Migration safety (Sprint 5, strict)

Any ticket that adds or changes a migration (MP-60 to MP-64, MP-66, MP-67, MP-68, MP-69) is developed and tested **only on a Docker or throwaway PostgreSQL database**, never on the shared Supabase database.

- Never run `prisma migrate deploy`, `prisma migrate reset`, `prisma db push` or any write against Supabase. Only read-only checks are allowed there.
- Start a throwaway container, point `DATABASE_URL` at it only (check the URL before every command), apply all migrations (strip the byte-order mark of `0_init` in memory, TECH-02), run `prisma migrate diff` (TECH-03 drift on old objects is known), seed test data there only, then `docker rm -f -v` the container.
- Applying a migration to the shared database is not part of developing the ticket. Ask the project leader first.
- The same note is posted as a comment on each of these Jira tickets. Tickets MP-60 to MP-70 are in MP Sprint 5.

