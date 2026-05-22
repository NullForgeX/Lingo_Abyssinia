# UAT Scenarios

Execute these scenarios on **staging** after `pnpm seed` (or equivalent) and frontend integration is available. Record pass/fail and defects in your issue tracker.

## Learner

| ID | Scenario | Expected result |
| --- | --- | --- |
| L-01 | Register or log in as `learner@lingoabyssinia.com` | Session established; dashboard/bootstrap resolves learner route |
| L-02 | List active languages | Amharic, Oromo, Tigrinya visible |
| L-03 | Select a language and open unit/lesson roadmap | Published units and lessons appear in order |
| L-04 | Complete a lesson (all exercises) | Attempts score; lesson progress updates |
| L-05 | View progress dashboard | XP/streak/completion metrics update |
| L-06 | View notifications after lesson completion | At least one learner notification when applicable |
| L-07 | Open community thread on a lesson | Can view/post when feature enabled |

## Content Manager

| ID | Scenario | Expected result |
| --- | --- | --- |
| C-01 | Log in as `manager@lingoabyssinia.com` | Access to content routes; learner-only routes forbidden |
| C-02 | List and open a launch language | Language detail matches seeded metadata |
| C-03 | Edit a lesson summary and publish state | Change persists; audit log entry created |
| C-04 | Reorder units or exercises | Order persists; learner list reflects new order |

## System Admin

| ID | Scenario | Expected result |
| --- | --- | --- |
| A-01 | Log in as `admin@lingoabyssinia.com` | Admin user management routes available |
| A-02 | List users and filter by role | Learner/manager/admin accounts visible |
| A-03 | Suspend and reactivate a test user | Suspended user cannot continue active session |

## Cross-Cutting

| ID | Scenario | Expected result |
| --- | --- | --- |
| X-01 | Wrong password login | Safe error; no session issued |
| X-02 | Expired/invalid refresh | Refresh fails; user must log in again |
| X-03 | Mobile-width learner lesson player | Layout usable; exercises completable |

## Sign-Off

| Role | Name | Date | Result |
| --- | --- | --- | --- |
| Learner representative | | | |
| Content manager | | | |
| System admin | | | |
| Engineering lead | | | |
