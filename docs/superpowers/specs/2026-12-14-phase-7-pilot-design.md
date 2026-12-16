# Phase 7: pilot with 5–10 schools

Approved 14 December 2026. Implements Phase 7 of `docs/PRODUCTION_PLAN.md`.

**Why:** enough evidence to decide on general release. The gate is: at least 70% of pilot teachers
finish one full loop, E1–E5 hold on pilot data, no data exposure, AI cost within budget, teachers at
least 4/5 satisfied.

**Not part of it:** billing, our own status page, outside analytics. Accounts, DNS, the on-call rota,
school visits, a lawyer's check of the forms and a teacher's check of the Bangla need people.

## Approaches considered

| Question            | Picked                                                             | Not picked, and why                                                             |
| ------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Real data for evals | A separate, optional consent; off by default; can be withdrawn     | No real photos: safe, but the thresholds could not be checked on pilot data     |
| What is kept        | The picture of one answer box and the answer its teacher confirmed | Whole photos: the student's name is printed on them                             |
| Product figures     | Queries on our own database, in the admin console                  | An analytics service: another place that holds data, and the numbers are here   |
| Per-school switches | `schools.settings`, next to the AI budget                          | A `flags` table (plan §10): the same two values with a migration and a join     |
| Screenshots         | A picture the teacher picks and sees before sending                | Capturing the page: needs a library, fails on phones, and can send names unseen |

## What is built

1. **Feedback.** `POST /feedback` saves the note and returns an address to PUT the picture to.
   `feedback_reports`: new → in-progress → done, changed in the admin console. Pictures are under
   `feedback/<school>/` and deleted after 30 days, because they can show a student's name.
2. **Pilot figures.** `GET /admin/pilot`, one row per school, without the sample school. A teacher's
   full loop: a test was read, they rehearsed its topic since, its reteach pack is ready, and its
   re-check has results (as `useLoop.ts` shows it).
3. **Quality data.** Consent kind `quality-checks`. While it stands, confirming an unclear answer keeps
   a copy of that box in `labelled_answers`, with no student, class or roll number. Withdrawing deletes
   all copies; otherwise they go after a year.
   `app.jobs.quality export` writes them for `eval_sheets`; `eval_coach` compares the coach with the
   mentors of schools with the same consent. A workflow started by hand runs both.
4. **Switches.** Voice practice and AI Sathi, per school, in the admin console. Voice off: lessons go on
   in text, with a notice. Sathi off: a message, as when the budget is used up.
5. **Launch.** `fly.production.toml`, `deploy-prod.yml` (tag `v*`, approval, smoke test, automatic
   rollback), severity levels and contacts in `docs/RUNBOOK.md`.
6. **School pack.** `docs/pilot/`: consent forms, Bangla teacher guide, training plan, class-list
   template, weekly review, and review sheets for chapters and personas.

## Limits

- Only answers the app found unclear are confirmed by teachers, so the kept boxes are the hard ones.
  They cannot show how often a _sure_ read is right; whole sheets labelled by people still do that (E1).
- E3 asks for two mentors a lesson; the app has one mentor per review.

## Most likely to go wrong, each with a test

- Consent withdrawn while a teacher confirms an answer: nothing stays behind.
- A picture that never arrives: the report still shows its note.
- One answer confirmed twice: the last one is the label.
- A school with no teachers, or no spend: figures without an error.
- A voice lesson already open when voice is switched off: it goes on in text when it reconnects.
