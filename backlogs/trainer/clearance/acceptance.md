# Trainer: Clearance and Certificate Request, First Validation

| Field | Value |
|-------|-------|
| **Jira** | MP-61 |
| **Type** | Feature (Trainer page and endpoints, on top of the shared clearance module) |
| **Status** | NOT STARTED |
| **Assignee** | Chelsea Cllj (Jira default, reassign if needed) |
| **Depends on** | MP-60 (the form, the status values, `clearance_status_history` and the shared service). Build MP-60 first. The Trainer step of the withdrawal (MP-48) is the pattern to copy |
| **Related** | The Registrar step (MP-62) and the Encoder step (MP-63). FUNC-006 and FUNC-007 (attendance and competency, for automatic checks later) |
| **Interface** | Trainer: `/trainer/clearance-requests`. "Clearance" sidebar link under Training |
| **Overview** | `shared/clearance-request/acceptance.md` (CL-19 to CL-22 there are the short version of this file) |
| **Added** | 2026-11-23. Test cases TC-11 to TC-16 added 2026-12-01 for the criteria that had none |
| **Schema** | The trainer columns (`trainer_validated_by`, `trainer_validated_at`, `trainer_remarks` and the four checks) and `clearance_status_history` are already in the MP-60 migration `20261127_clearance_request_pipeline`, on `dev`. One small migration is needed for T-44: the database block on changing `clearance_status_history` (triggers reusing `refuse_history_change` from `20261201_competency_setup`), wrapped in `BEGIN` and `COMMIT` |

---

## User Story

**As** a trainer,
**I want** to see the clearance and certificate requests from my own trainees and confirm that each trainee has really finished the training,
**so that** only trainees who completed everything move on to the Registrar.

## Background

- The Trainer is the **first step** of the clearance pipeline: Trainee submits, **Trainer validates**, Registrar validates, Encoder processes, Released.
- The Trainer is also the first office on the paper form ("Trainer" in the clearance table). The interview says the trainers and the registrar check unreturned equipment and unfinished work before a clearance is signed.
- The Trainer acts only on `PENDING_VALIDATION`. Validate sets `TRAINER_VALIDATED` (the Registrar can then act). Reject sets `REJECTED` and the clearance status `NOT_CLEARED`.
- A trainer sees only requests from trainees in their own batches, the same rule as Trainee Information (MP-50) and the withdrawal (MP-48).

## What the Trainer Validates

The Trainer confirms four things. **All four must be confirmed to validate.** If one is not true the Trainer rejects with a reason.

| # | The Trainer confirms | Why the Trainer | Today |
|---|----------------------|-----------------|-------|
| 1 | **Training hours and attendance are complete** | The Trainer keeps the attendance sheet | Paper and Excel. Ticked by hand until attendance is built (FUNC-006) |
| 2 | **The assessments are done:** the written, practical and oral interview parts needed for completion | The Trainer grades all three (interview, Phase 2.3) | Ticked by hand until competency records are built (FUNC-007) |
| 3 | **The portfolio and required outputs are submitted** | The Trainer collects them (trainee project portfolio, paper Figure 21) | Ticked by hand |
| 4 | **Tools and equipment are returned** | The Trainer lends and takes back the tools (interview: borrowing slips) | Paper slips. Ticked by hand |

**Not the Trainer's checks:** fees settled, ID surrendered and documents submitted. Those belong to the Registrar. The interview says a trainer can see the graduation fee monitoring, but the fee check stays with the Registrar (see open question 2).

## Open Questions

| # | Question | Assumption until answered |
|---|----------|---------------------------|
| 1 | Are these four checks right, or should there be fewer or more? | **Assumed:** these four. All required |
| 2 | Should the Trainer also see whether the graduation fee is paid? | **Assumed:** no. The Registrar checks fees. The Trainer sees only the four checks |
| 3 | When attendance and competency records exist, should the checks fill in by themselves? | **Assumed:** later. Out of scope here. The boxes are ticked by hand |
| 4 | Must a reject name which check failed? | **Assumed:** the reason is free text and required. The checks that were ticked are saved with it |
| 5 | If a batch has an assistant trainer, can they act? | **Assumed:** no. Only the trainer assigned to the batch, as in MP-48 |
| 6 | How long can the trainer's remark or reject reason be? (added 2026-12-01) | **Answered 2026-12-01 by the project leader (T-43):** 1,000 characters |
| 7 | Should the database itself refuse changes to `clearance_status_history`, as it now does for the setup history (T-22) and the grading history (T-26)? (added 2026-12-01) | **Answered 2026-12-01 by the project leader (T-44):** yes, the history must never be changed. A small migration in this ticket |

## Scope

### A. The page (`/trainer/clearance-requests`)

- **List.** One row per request: control number, trainee name and system ID, program, batch, certificate requested, date requested and status. Default view "Waiting for me" (`PENDING_VALIDATION`), **oldest first**. A status filter, a batch filter, a name or system ID search, paging. All kept in the URL.
- **Side panel.** The whole form, read-only: control number, trainee information, certificates requested (with the "Other" text), purpose, the student's certification date and the date requested. Then the four checks, the approval progress (Trainer, Registrar, Encoder, Release), the history, and **Validate** and **Reject**, each with a confirm step.
- **Request history table.** Below the list: the requests this trainer already validated or rejected, newest first, with its own search and status filter. Opening one shows the timeline and no buttons.

### B. Validate and reject

- **Validate** needs all four checks ticked. Remarks are optional. It sets `TRAINER_VALIDATED` and saves who, when, the remark and the four checks.
- **Reject** needs a reason. The checks do not have to be ticked. It sets `REJECTED` and the clearance status `NOT_CLEARED`. The trainee sees the reason.

### C. The logs

- Every action writes one `clearance_status_history` row in the same transaction as the change: old status, new status, the trainer, the time and the remark. Append-only.

## Design

### Backend

| Piece | Location | Responsibility |
|-------|----------|----------------|
| Controller | `src/users/trainer/clearance/trainer-clearance.controller.ts` | `@Controller('trainer/clearance-requests')`, `@Roles(Role.TRAINER)` |
| Service | shared `ClearanceService` (MP-60), Trainer methods | List, detail, `trainerDecide`. No copied logic |
| DTOs | `.../dto/` | List query, decision body (`decision`: `VALIDATE` or `REJECT`, the four checks, `remarks`) |

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/trainer/clearance-requests` | List with status, batch, search and paging |
| GET | `/api/trainer/clearance-requests/filter-options` | Statuses and this trainer's batches |
| GET | `/api/trainer/clearance-requests/:id` | Detail with the history |
| PATCH | `/api/trainer/clearance-requests/:id/validate` | Validate or reject |

### Schema (in the MP-60 migration, or one small migration here if MP-60 is already merged)

- On `clearance`: `trainer_validated_by` (FK to users), `trainer_validated_at`, `trainer_remarks`, and the four checks `trainer_hours_complete`, `trainer_assessments_complete`, `trainer_portfolio_submitted`, `trainer_tools_returned` (booleans, default false). This replaces the single `trainer_requirements_checked` in the MP-60 overview.

### Frontend

| Piece | Location |
|-------|----------|
| Page | `src/pages/users/trainer/clearance/TrainerClearancePage.tsx` and panel component |
| API | `src/api/users/trainer-clearance.api.ts` |
| Route | `/trainer/clearance-requests`, guarded for `TRAINER` only. Sidebar link "Clearance" |

## Out of Scope

- The trainee form and the shared module (MP-60). The Registrar and Encoder steps.
- Filling the checks from attendance or competency records (FUNC-006, FUNC-007).
- The fee check.
- Notifications (MP-52).
- Editing a submitted form, or any history row.

---

## Carried Over from MP-67 (decided 2026-11-27)

MP-67 AT-33 moved here. The "hours complete" check must be able to read hours completed from the shared hours function of MP-67 (`backend-nestjs/src/common/attendance/attendance-hours.ts`, arrives with MP-67). The box stays ticked by hand until MCCTEST decides the minimum. **Covered since 2026-12-02 by T-45, CT-25 and TC-18:** the side panel shows the completed hours (and the outcomes graded Competent) as information beside the boxes.

---

## Acceptance Criteria

### Access and Scope

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| CT-1 | A trainer can open `/trainer/clearance-requests`. The Trainer sidebar has a "Clearance" link under Training | PASS (audit 2026-12-02) | |
| CT-2 | Trainee, registrar, encoder and admin get 403 from every Trainer endpoint and cannot open the page. Every endpoint returns 401 without a token | PASS (audit 2026-12-02) | |
| CT-3 | The trainer sees only requests from trainees in their own batches. A request from another batch returns 403 by id and never appears in a list or a search | PASS (audit 2026-12-02) | Same rule as MP-48 TR-1 |
| CT-4 | Responses never include `password_hash`. The trainer sees what the form shows (name, system ID, contact number, address, program, batch, certificate, purpose) and no parents, beneficiary or insurance data | PASS (audit 2026-12-02) | |

### The List

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| CT-5 | The default view is "Waiting for me" (`PENDING_VALIDATION`), oldest request first. A status filter shows All, Waiting, Validated by me and Rejected by me | PASS (audit 2026-12-02) | |
| CT-6 | The list has a batch filter (only this trainer's batches), a name or system ID search where every word must match, and paging. Status, batch, search and page are kept in the URL | PASS (audit 2026-12-02) | |
| CT-7 | Each row shows control number, trainee name and system ID, program, batch, certificate requested, date requested and status | PASS (audit 2026-12-02) | |
| CT-8 | Loading, empty ("No requests are waiting for you") and error states are shown | PARTIAL (audit 2026-12-02) | |

### The Side Panel

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| CT-9 | The panel shows the whole form read-only: control number, trainee information, certificates requested (with the "Other" text), purpose, the student's certification date and the date requested | PARTIAL (audit 2026-12-02) | |
| CT-10 | The panel shows the approval progress (Trainer, Registrar, Encoder, Release) and the history with who, when and any remark | PASS (audit 2026-12-02) | The history row wording is CT-26 |
| CT-11 | The panel shows the four checks (hours and attendance, assessments, portfolio, tools and equipment) as boxes the trainer ticks | PASS (audit 2026-12-02) | |

### Validate and Reject

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| CT-12 | Validate needs all four checks ticked. The Validate button stays disabled until they are. The API returns 400 if any is false or missing, and nothing changes | PASS (audit 2026-12-02) | |
| CT-13 | Remarks are optional on validate, up to 1,000 characters. A reason is **required on reject** (400 without one), also up to 1,000 characters | PASS (audit 2026-12-02) | Same rule as MP-48 TR-3. Limit decided in T-43 |
| CT-14 | Validate sets `TRAINER_VALIDATED` and saves `trainer_validated_by`, `trainer_validated_at`, the remark and the four checks. The client cannot set the status, another trainer as the validator, or the Registrar or Encoder fields | PASS (audit 2026-12-02) | |
| CT-15 | Reject sets `REJECTED` and the clearance status `NOT_CLEARED`, and saves the reason and who and when. The checks do not have to be ticked | PASS (audit 2026-12-02) | |
| CT-16 | The trainer can act only when the status is `PENDING_VALIDATION`. `TRAINER_VALIDATED`, `REGISTRAR_VALIDATED`, `PROCESSED`, `RELEASED`, `REJECTED` and `CANCELLED` return 400 and change nothing | PASS (audit 2026-12-02) | |
| CT-17 | Validate and Reject each have a confirm step. Reject cannot be confirmed without a reason | PASS (audit 2026-12-02) | |
| CT-18 | After a validate, the request leaves "Waiting for me", the Registrar can see it, and the trainee's progress moves to the Registrar stage. After a reject the trainee sees the reason | PASS (final check 2026-12-02, after merging `dev` with MP-62) | API: the validated request is in the Registrar's "Waiting for me" list, the Registrar detail shows who, when, the remark and the four checks. Browser: the Registrar page lists the trainer-validated requests |

### The Logs and the History Table

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| CT-19 | Every validate or reject writes one `clearance_status_history` row (old status, new status, the trainer, the time, the remark) in the same transaction as the change. If any part fails, none is saved | PASS (audit 2026-12-02) | |
| CT-20 | The Request history table lists only the requests this trainer already validated or rejected, newest first, with its own search and status filter kept in the URL. A decided request does not disappear, also after the batch moves to another trainer (T-50). Opening one shows the timeline and no Validate or Reject buttons | PASS (audit 2026-12-02) | Same pattern as MP-48 TR-11 and TR-12. T-50 added 2026-12-02 |
| CT-21 | The trainer can read the history of any request in their own batches. No endpoint edits or deletes a history row, and the database itself refuses UPDATE, DELETE and TRUNCATE on `clearance_status_history` | PASS (audit 2026-12-02) | Changed 2026-12-01 by T-44: was "append-only by convention, not by the database". Needs the migration in Schema |

### Concurrency and Quality

| # | Criteria | Status | Notes |
|---|---------|--------|-------|
| CT-22 | A trainee cancelling and the trainer acting on the same request at the same moment: exactly one wins, the other gets 400, and the history matches the final status. The same trainer acting twice (two tabs) validates once | PASS (audit 2026-12-02) | Conditional update on the current status |
| CT-23 | Backend and frontend lint, type-check and build pass with 0 problems. Unit tests cover validate, reject, a missing check, a missing reason, every wrong status, batch scope and concurrency | PASS (audit 2026-12-02) | |
| CT-24 | The existing Trainer withdrawal page, its endpoints and its tests are not affected | PARTIAL (audit 2026-12-02) | |
| CT-25 | Above the checks, the side panel shows what the system already has for the first two, as information only (T-45), in a "Training hours" and an "Assessments" box laid out like the Registrar's "Enrollment fee" and "Trainee documents" boxes of the withdrawal (each says it is for information only): the completed hours from attendance with the program hours and the percentage (MP-67's shared hours function, so the same number as the Trainee Dashboard), and the learning outcomes graded Competent out of the total, with the competencies (MP-71's shared progress function). With no attendance, no outcomes set up, or outcomes set up and none graded yet ("No assessments recorded yet.", T-51), it says so instead of showing 0. The figures never tick a box or block Validate. Portfolio and tools returned show no figure | PASS (audit 2026-12-02) | Added 2026-12-02 (T-45). Carries MP-67 AT-33 |
| CT-26 | Each history row says what happened, not the next step: Submitted, Validated by the Trainer, Rejected by the Trainer, Validated by the Registrar, Rejected by the Registrar, Processed by the Encoder, Released by the Encoder, Cancelled by the trainee. Who rejected comes from the step the request was waiting at. The status badge and the progress keep "Waiting for …". The trainer panel and the trainee's clearance page use the same labels. The withdrawal history is not changed | PASS (audit 2026-12-02) | Added 2026-12-02 (T-47), from F-2 |

---

## Test Cases

### TC-01: Validate with all four checks
- **Precondition:** A request in `PENDING_VALIDATION` from a trainee in this trainer's batch.
- **Steps:**
  1. Log in as the trainer. Open `/trainer/clearance-requests`. The request is in "Waiting for me".
  2. Open it. Read the form. Tick the four checks. Click Validate and confirm.
- **Expected:** Status `TRAINER_VALIDATED`. The request leaves "Waiting for me" and appears in the Request history table. One history row. The trainee's progress shows "Waiting for the Registrar". The Registrar can now see it.

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PASS (browser). See `audit-dod.md`
### TC-02: Validate blocked when a check is missing
- **Steps:** Open a request. Tick only three of the four. Try to validate (the button, then the API with one check false and with one check missing).
- **Expected:** The button is disabled. The API returns 400 both times. Status unchanged. No history row.
- **Result (API run 2026-12-02, `c9d065d`, throwaway database, made-up accounts):** PARTIAL. API part PASS: one check false and one check missing both 400 ("All four checks must be confirmed to validate…"); status unchanged, no history row. The disabled Validate button was not checked on the screen

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PASS (browser and API). See `audit-dod.md`
### TC-03: Reject with a reason
- **Steps:** Open a request. Click Reject. Try to confirm with no reason, then enter "Tools not returned" and confirm. Then, as the trainee, open the request.
- **Expected:** Confirm is blocked without a reason. The status is `REJECTED` and the clearance status `NOT_CLEARED`. One history row with the reason. The trainee sees "Tools not returned" and can submit a new request.

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PASS (browser, trainer and trainee pages). See `audit-dod.md`
### TC-04: Reject by API without a reason
- **Steps:** Send a reject with no remark, then with an empty remark.
- **Expected:** 400 both times. Nothing changes.
- **Result (API run 2026-12-02, `c9d065d`, throwaway database, made-up accounts):** PASS. No remark, an empty remark and spaces only: 400; a 1,001-character reason: 400 (T-43). Nothing changed. Finding F-1: the 400 listed four messages, of which only "A reason is required to reject a request" applies (fixed the same day, now one message)

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PASS (API). See `audit-dod.md`
### TC-05: Wrong status
- **Precondition:** Requests in each of `TRAINER_VALIDATED`, `REGISTRAR_VALIDATED`, `PROCESSED`, `RELEASED`, `REJECTED`, `CANCELLED`.
- **Steps:** Call validate and reject on each by API as the trainer.
- **Expected:** 400 for every one. Nothing changes. No history row.
- **Result (API run 2026-12-02, `c9d065d`, throwaway database, made-up accounts):** PASS. Validate and reject on `TRAINER_VALIDATED`, `REGISTRAR_VALIDATED`, `PROCESSED`, `RELEASED`, `REJECTED` and `CANCELLED`: 400 each ("Only a request that is waiting for the trainer can be validated or rejected"). Row and history count unchanged for all six

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PASS (API, 6 statuses). See `audit-dod.md`
### TC-06: Batch scope
- **Precondition:** Two trainers, each with a batch, and one request in each.
- **Steps:** As trainer A, list the requests, search for the name of trainer B's trainee, and open trainer B's request by id.
- **Expected:** Only A's request is listed. The search finds nothing of B's. Opening B's request by id returns 403.
- **Result (API run 2026-12-02, `c9d065d`, throwaway database, made-up accounts):** PASS. As trainer A: a search for trainer B's trainee finds 0, the full list (19 rows) has none of B's, B's request returns 403 by id and 403 on validate (unchanged), a filter on B's batch returns 0 rows. Trainer B sees only their 1 request

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PASS (API; batch move T-50 8 checks). See `audit-dod.md`
### TC-07: Role access
- **Steps:** Call every Trainer endpoint as Trainee, Registrar, Encoder and Admin, and with no token.
- **Expected:** 403 for the four roles, 401 without a token. The four roles cannot open the page.
- **Result (API run 2026-12-02, `c9d065d`, throwaway database, made-up accounts):** PARTIAL. API part PASS: 401 without a token on all 4 endpoints; 403 for Admin, Registrar, Encoder and Trainee on all 4 (16 calls); the request unchanged. Opening the page as the other roles was not checked

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PARTIAL (API PASS; other roles not tried in a browser). See `audit-dod.md`
### TC-08: Request history and search
- **Precondition:** A trainer with two requests waiting, one validated and one rejected.
- **Steps:** Look at the main list and the history table. Type part of a trainee's name in the history search. Reload with the search and page in the URL.
- **Expected:** The main list shows the two waiting ones. The history shows the validated and the rejected, newest first. The search keeps only matching rows, and a non-matching name shows "No requests match your search". The same view comes back after the reload. Another trainer's decided requests never appear.

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PARTIAL (browser: history, search, reload; "No requests match your search" not checked). See `audit-dod.md`
### TC-09: Trainee cancels while the trainer validates
- **Precondition:** A request in `PENDING_VALIDATION`.
- **Steps:** Send the trainee's cancel and the trainer's validate for the same request at the same moment.
- **Expected:** Exactly one wins. The loser gets 400. The status is either `CANCELLED` or `TRAINER_VALIDATED`, with exactly one matching history row. The same trainer validating twice from two tabs validates once.
- **Result (API run 2026-12-02, `c9d065d`, throwaway database, made-up accounts):** PASS. Trainee cancel and trainer validate sent at the same moment: cancel 200, validate 400, final `CANCELLED` with exactly one matching history row. The same trainer validating twice at once: 200 and 400, validated once, one history row

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PASS (API). See `audit-dod.md`
### TC-10: Logs
- **Note:** Needs the Registrar and Encoder steps (MP-62, MP-63). Until they are built, run it with the trainer's own validate and reject rows only.
- **Precondition:** A request validated by this trainer, then taken through the Registrar and Encoder steps.
- **Steps:** Open the request from the Request history table.
- **Expected:** The timeline shows every step in order with name, role, time and remark. There are no Validate or Reject buttons. No endpoint can edit or delete a row.

---

The test cases below were added on 2026-12-01 for the criteria that had no test case, or only part of one.

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PARTIAL (browser: timeline, no buttons; a request through Registrar and Encoder not opened). See `audit-dod.md`
- **Final check 2026-12-02 (after merging `dev`, throwaway database):** PARTIAL. Now run: a request validated by the trainer and then validated or rejected by the Registrar stays in the trainer's history with "validated" as the trainer's own decision; the trainer opens it with no buttons and sees the Registrar's reason (API and browser). The Encoder step (MP-63) is not built
### TC-11: No sensitive data in any response
- **AC:** CT-4
- **Precondition:** A request from a trainee who has parents, a beneficiary and insurance on record.
- **Steps:** As the trainer, call the list, the filter options and the detail of the request. Open the side panel.
- **Expected:** No `password_hash` anywhere. The detail shows name, system ID, contact number, address, program, batch, certificate and purpose. No parents, beneficiary or insurance data in any response or on the screen.
- **Result (API run 2026-12-02, `c9d065d`, throwaway database, made-up accounts):** PARTIAL. API part PASS: the detail, the list and the filter options have no password hash, parents, beneficiary (seeded with a recognisable ID number), insurance or birth date. The detail shows contact number, address, batch and purpose. Email is not shown. The seed had no insurance record, and the side panel was not checked on the screen

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PASS (API). See `audit-dod.md`
### TC-12: The list, its filters and the address
- **AC:** CT-5, CT-6, CT-7
- **Precondition:** A trainer with two batches, requests in several statuses, more than one page of requests, and trainees whose names share a word.
- **Steps:**
  1. Open the page. Check the default view and the order.
  2. Open the status filter and look at the options. Choose each one.
  3. Choose a batch in the batch filter. Look at the batch options.
  4. Search with two words of one trainee's name, then with one matching and one non-matching word, then with a system ID.
  5. Go to page 2. Reload the page. Copy the address into a new tab.
- **Expected:** The default view is "Waiting for me" (`PENDING_VALIDATION`), oldest first. The status options are All, Waiting, Validated by me and Rejected by me. The batch filter offers only this trainer's batches and filters by them. A row matches only when every word matches. Each row shows control number, trainee name and system ID, program, batch, certificate requested, date requested and status. Status, batch, search and page come back after the reload and in the new tab. A page holds at most 50 rows.

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PARTIAL (browser: default view, order, columns, paging; filters and new tab by unit tests and API only). See `audit-dod.md`
### TC-13: Loading, empty and error states, and the read-only form
- **AC:** CT-8, CT-9
- **Steps:**
  1. Open the page on a slow connection (browser throttling). Then as a trainer with no waiting request. Then with the server stopped.
  2. With the server running, open a request that has "Other" ticked with its text.
- **Expected:** A loading state, then "No requests are waiting for you", then an error message with a way to try again. The panel shows the control number, trainee information, the certificates with the "Other" text, the purpose, the student's certification date and the date requested, and none of these can be edited.

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** NOT RUN (screen states not driven in a browser). See `audit-dod.md`
### TC-14: The client cannot set what it does not own
- **AC:** CT-13, CT-14
- **Precondition:** A request in `PENDING_VALIDATION`.
- **Steps:**
  1. Validate with a remark of 1,001 characters, then of 1,000 (see open question 6).
  2. Validate with the four checks and also `status: RELEASED`, `trainerValidatedBy` set to another trainer, and Registrar and Encoder fields in the body.
- **Expected:** 1,001 characters: 400, nothing changes. 1,000: saved. With the extra fields: status `TRAINER_VALIDATED`, `trainer_validated_by` is the logged-in trainer, the Registrar and Encoder fields stay empty.
- **Result (API run 2026-12-02, `c9d065d`, throwaway database, made-up accounts):** PASS. 1,001-character remark: 400, nothing changed. 1,000 characters: saved. With `status: RELEASED`, another trainer as validator, and Registrar and Encoder fields in the body: saved as `TRAINER_VALIDATED` by the logged-in trainer; Registrar and Encoder fields stay empty, `finances_cleared` and `documents_submitted` false

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PASS (API). See `audit-dod.md`
### TC-15: All or nothing
- **AC:** CT-19
- **Precondition:** A throwaway database. A request in `PENDING_VALIDATION`.
- **Steps:** Make the history insert fail (for example a temporary trigger on `clearance_status_history`), then validate. Remove the trigger and validate again.
- **Expected:** The first validate fails and the request is still `PENDING_VALIDATION`, with no check saved and no history row. The second validate succeeds with exactly one history row.
- **Result (API run 2026-12-02, `c9d065d`, throwaway database, made-up accounts):** PASS. A temporary trigger made the history insert fail for one request: 500 "Internal server error" (no SQL in the message), the request still `PENDING_VALIDATION`, no check and no history row saved. Trigger removed, validate again: saved with exactly one new history row

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PASS (API, temporary trigger). See `audit-dod.md`
### TC-16: Quality and the withdrawal page
- **AC:** CT-23, CT-24
- **Steps:** Run backend and frontend lint, type check, build and tests. Run the Trainer withdrawal unit tests and open the Trainer withdrawal page: list, side panel, validate and reject.
- **Expected:** 0 problems, every test passes, and the unit tests cover validate, reject, a missing check, a missing reason, every wrong status, batch scope and concurrency. The withdrawal page and its endpoints work as before.

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PARTIAL (checks PASS, 365 tests; withdrawal page not opened in a browser). See `audit-dod.md`
### TC-17: The database keeps the clearance history
- **AC:** CT-21 (T-44)
- **Precondition:** A throwaway database with the MP-61 migration applied, and a request with at least one history row.
- **Steps:** Directly in the database, try to UPDATE a history row, DELETE one and TRUNCATE the table. Then validate a request through the page.
- **Expected:** All three are refused with "keeps its history". The validate still works and adds one history row. The migration applies cleanly to an empty database and to a copy of the Supabase structure, and if it fails part-way nothing is left behind (one transaction).
- **Result (API run 2026-12-02, `c9d065d`, throwaway database, made-up accounts):** PARTIAL. The database refuses UPDATE, DELETE and TRUNCATE on `clearance_status_history` ("keeps its history: … is not allowed"). Validates after that still add one history row (API). All 22 migrations, with `20261205_clearance_history_kept`, apply to an empty database. Not run: a copy of the Supabase structure, a failure part-way, and the validate through the page


- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PASS (throwaway and upgrade test). See `audit-dod.md`
### TC-18: The figures beside the checks
- **AC:** CT-25 (T-45, MP-67 AT-33)
- **Precondition:** A throwaway database. A program with competencies and learning outcomes. A trainee with a request waiting, some attendance (present, late, absent) and some grades; another with attendance and no grades; a third in a program with no attendance and no outcomes.
- **Steps:** Record the attendance and grades as the trainer on the Attendance and Grading pages. Open each request's side panel as the trainer. Open the first trainee's dashboard.
- **Expected:** The hours count present and late only and equal the Trainee Dashboard's; the percentage is over the program hours. The outcomes show Competent out of the total. The third trainee's panel says no attendance is recorded and no outcomes are set up. Every check is still unticked. No sensitive data in the detail.
- **Result (API run 2026-12-02, branch before commit, throwaway database, made-up accounts):** PASS (API). Attendance saved through the MP-67 endpoint for 3 days and grades through the MP-71 endpoint. Maria: 3 sessions, 8 of 316 hours (2.53 %), equal to her Trainee Dashboard (8); 2 of 4 outcomes Competent, 0 of 2 competencies; all checks unticked. Jose: 12 hours, 0 of 4 outcomes. Mark (no attendance, no outcomes set up): 0 sessions, 0 outcomes. No sensitive data. The screen text was not checked in a browser. Unit tests: 6 new (no records, the hours rule, no program hours, the outcome count with a retired outcome, the queries scoped to the enrollment and active rows, no box ticked)

- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PASS (API and browser). See `audit-dod.md`
### TC-19: History rows say what happened
- **AC:** CT-26 (T-47, finding F-2)
- **Precondition:** A throwaway database. Requests in each state: waiting for the trainer, validated by the trainer, rejected by the trainer, registrar validated, processed, released and cancelled.
- **Steps:** As the trainer, validate one request and reject another, then open both in Request history. As the trainee, open the same requests and a released and a cancelled one.
- **Expected:** The rows read Submitted, Validated by the Trainer, Rejected by the Trainer, Validated by the Registrar, Processed by the Encoder, Released by the Encoder and Cancelled by the trainee, each with who and when and any remark. No history row reads "Waiting for …". The status badge still reads "Waiting for the Registrar" after the trainer validates. The trainer panel and the trainee page show the same label for the same row. The withdrawal history is unchanged.
- **Result:** NOT RUN. Built 2026-12-02 (`caf7bfe`, `627fd0a`, `34ac803`); type check, lint and build pass and the throwaway app reloaded both pages. Not yet checked in a browser. The frontend has no unit test setup, so the labels have no automated test
- **Audit 2026-12-02 (`9521014`, throwaway database, made-up accounts):** PARTIAL (browser: Submitted, Validated by the Trainer, Rejected by the Trainer on both pages; later-step rows not opened). See `audit-dod.md`
---

## Test Run 2026-12-02 (API)

| Field | Value |
|-------|-------|
| **Commit** | `c9d065d` on `feature/MP61-trainer-clearance-validation` (after the merge of `dev`) |
| **Where** | A throwaway local PostgreSQL 17 database with all 22 migrations, the branch's backend and frontend, made-up accounts. Supabase not touched |
| **How** | Scripts calling the API, with database reads for the state before and after, and a temporary trigger for TC-15. Kept outside the repo |
| **Result** | 41 checks, all PASS. TC-04, TC-05, TC-06, TC-09, TC-14, TC-15: PASS. TC-02, TC-07, TC-11, TC-17: PARTIAL (their screen or migration parts not run) |
| **Not run** | TC-01, TC-03, TC-08, TC-10, TC-12, TC-13 (screen test cases), TC-16 (quality checks) |

| ID | Finding | Severity | Suggested action |
|----|---------|----------|------------------|
| F-1 | A reject with no reason returns four messages: "remarks must be shorter than or equal to 1000 characters", "Remove the unsupported character", "A reason is required to reject a request", "remarks must be a string". Only the third applies. The validators run on a missing value because `@ValidateIf` lets the reject through | Low | **Fixed 2026-12-02** (decided by the ticket owner: stop at the first error for that field). The four rules are now one rule that checks them in order and reports only the first failure. Checked through the API on the throwaway database: no reason, empty and spaces give only "A reason is required to reject a request"; 1,001 characters, the NUL character and a number each give their own single message; the request unchanged. New unit test on the messages |
| F-2 | Found 2026-12-02 by the ticket owner while testing the screen on the throwaway environment. After the trainer validates, the history row reads "Waiting for the Registrar", as if it were about the Registrar. The rows reused the status badge labels, which say what comes next, instead of what the person did. The data was right; only the label was wrong. The withdrawal history has the same wording | Low | **Fixed 2026-12-02 for the clearance only** (decided by the ticket owner, T-47): a history label for each row from its old and new status, used by the trainer panel and the trainee page. The withdrawal is left as it is. Test case TC-19 added, criterion CT-26 added |

## Code Review 2026-12-02

| Field | Value |
|-------|-------|
| **Reviewed** | `feature/MP61-trainer-clearance-validation` at `b614a65` against `dev` (22 files) |
| **Fixed in** | `13c60f3` to `e2c5de5` (one file per commit) |
| **Checked** | Clearance unit tests 93 of 93 (8 new). Backend and frontend lint, type check and build: 0 problems. On the throwaway database through the API: 14 checks for R-3, R-4 and R-5, all PASS after a script fix (the first run used a trainee from the wrong batch). R-1, R-2, R-6, R-8 and R-9 are screen behaviour, checked by type check and build only, not in a browser |

| ID | Finding | Severity | Outcome |
|----|---------|----------|---------|
| R-1 | Typing in the main search and the Request history search within 300 ms let the later one undo the earlier one, or a filter changed meanwhile | Important | **Fixed.** The address is now updated from its current value when the change lands |
| R-2 | Deciding the last request on a page past page 1 showed "No requests are waiting for you" although earlier pages had requests | Important | **Fixed.** The page moves back to the last page that has rows, for both tables |
| R-3 | The API refused a validate with `remarks: null` and a reject with a check sent as `null` | Important | **Fixed.** `null` counts as not sent. A null reason on reject and a null check on validate are still refused |
| R-4 | A trainer's own decisions disappeared from their Request history after their batch moved to another trainer | Important | **Fixed (T-50).** The trainer reads requests of their current batches and any request they decided. Acting still needs the current trainer |
| R-5 | Outcomes set up and nothing graded showed "0 / N learning outcomes Competent" | Important | **Fixed (T-51).** The API sends the number of recorded outcomes; the box says "No assessments recorded yet." |
| R-6 | After a decision failed because someone acted first, the lists behind the panel still showed the request as waiting | Important | **Fixed.** The lists reload too |
| R-7 | The list's "my decision" read one history row with no fixed order | Low | **Fixed.** It reads this trainer's own newest decision row |
| R-8 | The Request history table showed a "Rows" picker that did nothing | Low | **Fixed.** `Pagination` hides the picker when no handler is given; other pages are unchanged |
| R-9 | After the Back button a search box could show old text while the list was unfiltered | Low | **Fixed.** The box follows the address |
| R-10 | The reviewer read the competency count "(a / b competencies)" as beyond T-45 | Low | **No change.** CT-25 lists the competencies and the project leader accepted them in UAT-MP-61-7 |

