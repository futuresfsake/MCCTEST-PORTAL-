# Backlog logs: audit against Jira, GitHub, git and Supabase (2026-12-02)

| Field | Value |
|-------|-------|
| **Date** | 2026-12-02 |
| **Audited** | `backlogs/README.md` and `backlogs/push-log.md` as they stand on `docs/dev-audit-mp61-mp62` (PR #164, the newest copy, ahead of `dev` `337d775`) |
| **Compared with** | Jira project MP (MP-30, MP-33, MP-40 to MP-71), every pull request on GitHub, the history of `origin/dev`, `origin/staging` and `origin/main`, and Supabase (read-only) |
| **How it was run** | Every `PR #n` in the push log checked against GitHub. Every status in the README's ticket table checked against Jira and against which branch holds the code. Supabase checked with read-only queries |
| **Not audited** | The `acceptance.md` and `uat.md` files of each module (only the two logs). Jira descriptions and comments (only the status) |

## Verdict

**The push log is accurate but incomplete. The README ticket table is behind Jira and behind the branches for 9 tickets.** Nothing in the logs claims something that did not happen; the gaps are missing or stale entries.

1. All 114 PR numbers in the push log exist on GitHub, all merged. None is recorded as open or not merged when it was merged.
2. 10 merged PRs are not in the push log (L-1). One of them, PR #150, is a feature merge (MP-71).
3. 9 README rows do not match Jira or the branches (L-2 to L-8).
4. The claims about Supabase are right: 21 migrations, `20261205_clearance_history_kept` not applied.
5. The MP-62 F-1 fix is recorded as "not pushed yet", which is right: it is only in a local working copy.

## Push log against GitHub

| Check | Result |
|---|---|
| PR numbers in the push log | 114, all exist, all merged |
| Recorded as open but merged | None |
| Merged PRs (from #100) missing from the push log | #139, #140, #141 (withdrawal retest records to `dev`, `staging`, `main`, 2026-11-30), #145 (MP-69 UAT sign-off, 2026-12-01), #150 (MP-71 feature into `dev`, 2026-12-01), #153 (Supabase migrations of MP-67 and MP-71, records), #157, #159, #160, #161 (staging and main audit records of MP-67 and MP-71, 2026-12-02) |

## README ticket table against Jira and the branches

| Ticket | README says | Jira | Branches | Match |
|---|---|---|---|---|
| MP-30 follow-up | Not Started | MP-30 Done | n/a (follow-up has no Jira ticket) | OK |
| MP-33 | In Progress, 8 FAIL | **Done** | | **No** (L-2) |
| MP-41 | In Review | **Done** | On `main` (PR #100, push log) | **No** (L-2) |
| MP-42 | Merged into `dev` | Done | On `main` (PR #100, push log) | Partly: the status column stops at `dev` (L-3) |
| MP-43 | In Review | **Done** | On `staging` and `main` | **No** (L-2) |
| MP-44 | No row | In Progress | 2 commits on `dev` (`19f0c8d`, `3265f7e`, test files and UAT) | **No** (L-4) |
| MP-53 | On `dev`, `staging`; "Jira still In Progress" | **Done** | Also on `main` | **No** (L-3) |
| MP-58 | Not Started | **Done** | No MP-58 code commit found on any branch | **No** (L-5) |
| MP-60 | In Progress | **Done** | Form and module on `main` (PR #131) | **No** (L-2) |
| MP-61 | In Progress, merged into `dev` | In Progress | On `dev` only | OK |
| MP-62 | In Progress, merged into `dev` | **Done** | On `dev` only, F-1, F-2, F-5, F-7 open | **No** (L-6): Jira is ahead of the work |
| MP-63 | Not Started | To Do | Work in a local stash only | OK |
| MP-66 | Done, on `main` | Done | On `main` | OK |
| MP-67 | Done, on `main` | Done | On `main` | OK |
| MP-69 | Done; "not on `main`" | Done | **On `main`** (PR #149, 2026-12-01) | **No** (L-7) |
| MP-71 | Done, on `main` | Done | On `main` | OK |

## Supabase against the logs (read-only)

| Claim in the logs | Found | Match |
|---|---|---|
| 21 migrations applied, last `20261204_attendance_history_kept` | 21 finished, the same last one | OK |
| `20261205_clearance_history_kept` not applied yet | Not in `_prisma_migrations`; no trigger on `clearance_status_history` | OK |
| History tables locked | 6 triggers on the three history tables of MP-67, MP-69 and MP-71 | OK |
| Row level security on all tables | 0 tables without it | OK |

## Findings

| ID | Finding | Severity | Suggested action |
|---|---|---|---|
| L-1 | 10 merged PRs are missing from the push log, among them PR #150 (MP-71 into `dev`) | Low | Add one row per PR with its date |
| L-2 | MP-33, MP-41, MP-43 and MP-60 are Done in Jira but In Progress or In Review in the README | Low | Set the README status from Jira, keep the audit notes |
| L-3 | MP-42 and MP-53 rows stop at `dev` or `staging` although both are on `main`; MP-53 still says "Jira still In Progress" | Low | Add the `main` release and drop the stale Jira note |
| L-4 | MP-44 has commits on `dev` (test files, test cases, UAT) but no row in the README | Low | Add an MP-44 row (In Progress in Jira) |
| L-5 | MP-58 is Done in Jira, Not Started in the README, and no MP-58 code commit was found | Medium | Ask the assignee where the fix is; if it is in another commit, link it; if not, reopen in Jira |
| L-6 | MP-62 is Done in Jira while it is on `dev` only and F-1, F-2, F-5 and F-7 are open | Medium | Move MP-62 back to In Progress or In Review in Jira until the fixes are merged and it reaches `main` |
| L-7 | MP-69 row says "not on `main`" but PR #149 released it on 2026-12-01 | Low | Update the row |
| L-8 | MP-61 is In Progress in Jira while merged into `dev` | None | Correct as it is: not done until it reaches `main` |

## What was changed

Nothing in the two logs was corrected by this audit. The findings are for the owners to apply.
