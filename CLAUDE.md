# Shikkhok Lab: Check, Practise, Prove

Edtech for Bangladeshi teachers (Class 7 maths: fractions, decimals, ratio). Started as a
frontend-only hackathon mockup; now being built into a real product phase by phase, following
`docs/PRODUCTION_PLAN.md` (Phases 0 to 7 built: tests and CI; database, seed data and the read API;
sign-in, roles, school setup and privacy; printing, photographing and reading answer sheets; live
rehearsals with AI students and the coach; reteach packs, re-checks, mentor reviews, Sathi and school
figures; AI budgets, monitoring, recovery, backups and the admin console; feedback, pilot
figures, per-school switches and quality checks. The gates of Phases 6 and 7 need staging, schools and
people: see "As built"). The frontend uses the API when `VITE_API_MODE=http`).

- **Check**: teacher photographs answer sheets from a 10-question diagnostic; app shows which
  misconceptions the class holds and which students hold each one.
- **Practise**: teacher rehearses reteaching with 5 simulated AI students (Bangla voice or text);
  a coach scores the lesson against a rubric with quoted evidence.
- **Prove**: a 5-question re-check shows before/after.
- Supporting: Reteach pack, Mentor review, Shikkhok Sathi assistant, Teacher and Principal
  dashboards, shared Misconception Bank.

Stack: Vite + React 19 + TypeScript (strict), Tailwind v4 (`@tailwindcss/vite`, config in
`src/index.css` via `@theme`), react-router-dom, lucide-react, recharts, `cn()` in `src/lib/cn.ts`.
Path alias `@/` -> `src/`. Router lives in `src/router.tsx`.

Commands (frontend): `npm run dev`, `npm run build`, `npm run lint`, `npm run format`, `npm test`
(Vitest), `npm run test:e2e` (Playwright; `E2E_API_MODE=http` runs it on the real API), `npm run
golden` (re-export golden + seed fixtures), `npm run check:bundle` (no mock code in the real app, and at
most 250 KB of JavaScript on first load), `npm run api:types` (regenerate `src/types/api.gen.ts`).

Backend: Python 3.13 + FastAPI in `backend/` (managed with `uv`). From `backend/`: `uv run pytest`,
`uv run ruff check .`, `uv run ruff format .`, `uv run mypy`, `uv run alembic upgrade head`,
`uv run uvicorn --factory app.main:create_app --reload`. Random input: `tests/fuzz.py`. Local stack: `docker compose up --build`.

## Hard rules

1. Secrets only in environment variables (`backend/.env`, never committed; see
   `backend/.env.example`). The frontend holds no secrets and calls no external service except our
   own API. Anthropic is called only from `backend/app/ai/claude.py`, Google speech only from
   `backend/app/ai/speech.py`. Do not add SDKs for other AI or backend-as-a-service vendors.
2. Components import data functions only from `@/services/api`. Vite points that at `mockApi.ts`
   (default, offline) or `httpApi.ts` (`VITE_API_MODE=http`); `src/services/contract.ts` makes the
   build fail if their exports differ, so change both together. Components never import from
   `src/data/` directly. Mock mode must keep working offline for demos (300 to 900 ms delay).
3. In mock mode, "AI" behaviour (reading sheets, AI students, coach scoring, Sathi answers) stays
   SIMULATED with scripted, deterministic responses. Real AI calls happen only in the backend, return
   structured output checked by code, and are tested with recorded responses (`LLM_MODE=fake`).
4. Answer-sheet photos go from the browser straight to private storage by a signed address
   (`backend/app/storage.py`), only after the school's consent is recorded, and are deleted after the
   days the school chose. Only cropped answer boxes are sent to Claude: never a whole photo, a name or
   a roll number. In mock mode no photo leaves the device.
5. The real microphone is used only when `REAL_LESSONS` is true (http mode), only after
   `MicrophoneGate` has said what it is for, and only between two taps. The teacher's sound goes to
   Google through our server and is never stored. In mock mode the button stays an animation.
6. Every screen must be fully responsive at three breakpoints and tested mentally at 375px
   (mobile), 768px (tablet) and 1280px (desktop). No horizontal scrolling of the page body at any
   width. Touch targets at least 44x44px on mobile.
7. TypeScript strict, no `any`. Shared types live in `src/types/`.
8. Accessibility: semantic HTML, labelled form fields, visible focus rings, alt text, aria-labels on
   icon-only buttons, colour contrast at WCAG AA.
9. Keep components small (under about 200 lines). Reusable UI goes in `src/components/ui/`, feature
   components in `src/features/<feature>/`, pages in `src/pages/`.
10. After every task, run `npm run build`, `npm run lint` and `npm test`, plus (if `backend/`
    changed) `uv run ruff check . && uv run mypy && uv run pytest` in `backend/`, and fix all errors
    before saying you are done.
11. Backend responses must equal the golden fixtures in `backend/fixtures/golden/` (exported from
    `mockApi.ts` by `npm run golden`) for the seed data. If a mock function's output changes on
    purpose, re-run `npm run golden` and commit the new fixtures with the change. After changing a
    backend response schema, run `npm run api:types`; `src/types/api.contract.ts` fails the build if
    the API's types and `src/types/` disagree.

12. Every API route needs a line in `backend/tests/integration/access.yaml` (status per role, for own /
    same school / other school); a missing one fails the tests. Every service method serving a school
    member calls `require(user, "<action>")` from `app/authz.py`, filters by the caller's scope, raises
    `not_found` (never 403) for objects outside it, and calls `audit.record` before returning
    student-level data. Principals never receive a student name.
13. Who is signed in comes only from `useRole()` (`account`, `role`); it is loaded by `getAccount()`.
    Demo-only UI (role switcher, tour, banner) checks `account.isDemo`.

## Folder structure

```
src/
  components/ui/        (Button, Card, Badge, ...)
  components/layout/    (AppShell, Sidebar, TopBar, MobileNav, ...)
  features/             (check/, practise/, prove/, reteach/, mentor/, sathi/, dashboard/, bank/, landing/)
  pages/
  data/                 (mock data only)
  services/             (mockApi.ts + *Mock.ts offline; httpApi.ts + *Http.ts real API)
  types/
  lib/                  (cn, formatters, i18n)
  context/              (Role = the signed-in account, Language, Toast)
  test/setup.ts         (Vitest setup; unit tests sit next to code as *.test.ts)
e2e/                    (Playwright specs)
backend/
  app/                  (main.py app factory, config.py, errors.py, api/, db/, ai/)
  migrations/           (Alembic)
  tests/                (unit/, integration/ needs TEST_DATABASE_URL)
  app/domain/           (pure logic ported from mockApi.ts; no I/O)
  app/repositories/     (SQL only; every function takes school_id)
  app/services/, app/api/ (services compose repos + domain; routers stay one-liners)
  app/deps.py, app/authz.py (session + CSRF -> who is calling; the one table of who may do what)
  app/jobs/             (queue.py + worker.py: procrastinate, jobs kept in Postgres; schools.py: close a
                        school, nightly clean-up)
  app/pipeline/         (align.py: photo -> straightened answer boxes, no AI; process.py: the reading job)
  app/ai/               (claude.py; sheets.py: reading boxes; classroom.py, coach.py, speech.py: lessons;
                        reteach.py: packs; sathi.py: the assistant;
                        eval_*.py: quality checks that cost money; fake.py: stand-in when LLM_MODE=fake)
  fixtures/seed/        (mock data the backend loads: `uv run python -m app.db.seed --reset`)
  fixtures/golden/      (generated by npm run golden; do not edit by hand)
  fixtures/llm_recordings/ (recorded Claude responses replayed in tests)
```

## Routes (use exactly these)

| Path                            | Page                                 |
| ------------------------------- | ------------------------------------ |
| `/`                             | Landing page (public)                |
| `/login`                        | Log in, SMS code, password reset     |
| `/signup`                       | Sign up, with an SMS code            |
| `/privacy`                      | Privacy notice, Bangla and English   |
| `/onboarding`                   | School, class and topic setup        |
| `/app`                          | Teacher home                         |
| `/app/check`                    | Class tests list                     |
| `/app/check/new`                | New diagnostic: print sheet + upload |
| `/app/check/:testId`            | Check results                        |
| `/app/practise`                 | Practice hub (start, past sessions)  |
| `/app/practise/session/:id`     | Live classroom simulator             |
| `/app/practise/feedback/:id`    | Coach feedback + replay              |
| `/app/reteach/:testId`          | Reteach pack                         |
| `/app/prove`                    | Re-checks list                       |
| `/app/prove/:testId`            | Before/after results                 |
| `/app/bank`                     | Misconception bank                   |
| `/app/bank/:id`                 | Bank entry detail                    |
| `/app/dashboard`                | Teacher progress dashboard           |
| `/app/mentor`                   | Mentor inbox (shared sessions)       |
| `/app/mentor/review/:sessionId` | Mentor review of a replay            |
| `/app/principal`                | Principal dashboard                  |
| `/app/settings`                 | Settings                             |
| `/app/admin`                    | Admin console (platform admins)      |
| `*`                             | 404 page                             |

## Answer sheets

- The printed sheet and the photo reader share one layout: edit `src/lib/sheetLayout.ts`, raise its
  `version`, run `npm run golden` (writes `backend/app/pipeline/sheet_layout.json`) and commit both.
- Flow: `POST /tests` -> print (QR per student) -> `POST /tests/{id}/photos` + signed PUT -> `process`
  -> worker (`process_test`) -> `GET /tests/{id}/events` (SSE) -> results. Every step can be repeated.
- Grading and matching are plain code (`domain/equivalence.py`, `grading.py`, `matching.py`); Claude
  only copies what is written. Two reads that differ go to the teacher.
- With `LLM_MODE=fake`, roll N "wrote" what roll N of the demo class wrote, whatever the photo shows.
- Prompts are `app/ai/prompts/<name>.v<N>.md`: never edit a released one, add the next version.

## Live lessons

- Flow: `POST /practise/sessions` -> `POST .../connect` (a signed WebSocket address, 60 s) -> `WS .../live`
  -> `POST .../end` -> worker (`score_session`) -> `GET .../lesson` until `coachStatus` is `ready`.
  Messages are in `backend/app/schemas/live.py` and `src/services/liveHttp.ts`: change both together.
- Every turn is saved before it is shown, so a teacher can reconnect or reload and go on. One window per
  lesson: the newest wins. Lessons left alone for 10 minutes are ended by the worker.
- Claude proposes (`ai/classroom.py`), plain code decides (`domain/classroom_engine.py` `apply`): one
  step at a time, with a cause, Bangla only, Mitu only when asked. When Claude fails, and with
  `LLM_MODE=fake`, the scripted class answers (`respond`), a copy of `features/practise/simulation.ts`:
  change both, then `npm run golden` (it writes `backend/fixtures/classroom_cases.json`).
- The coach's marks are checked in `domain/rubric.py`: every quote must be in the transcript line at its
  time; the average is worked out there. `GET /practise/sessions*` shows marked lessons only.
- `useClassroom` is the same for both modes; `openClassroom` (liveMock / liveHttp) is the difference.

## Reteach, Prove, Sathi and school figures

- Reteach: `POST /reteach/{id}:generate` -> worker (`generate_reteach`) -> `GET .../status` until `ready`.
  Code decides the groups (`domain/groups.py`) and checks every move, time and answer
  (`domain/reteach.py`); Claude only writes the words. Claude gets counts, never who is in a group.
- A re-check is a `diagnostics` row with `kind = 'recheck'`, linked by `rechecks.sheets_id`; it uses the
  check pages and pipeline. Lists of tests leave it out (`repositories/check.py`); opening it by id works.
  `save_recheck` in `pipeline/process.py` works out before and after.
- Sathi: the sample school is scripted (`domain/sathi.py`); real schools use Claude (`ai/sathi.py`) with the
  lookups in `services/sathi_tools.py`, chosen by role. A lookup returns no student name: names go into
  `Found.students`. An action is only proposed; the browser does it after the teacher confirms.
- Dashboard views are in `app/db/views.py` (Alembic does not track them: change one with a new migration
  that drops and creates it) and are refreshed by the nightly `daily` job. The sample school uses stored
  snapshots instead.
- Tell a user something with `services/notifications.py` `tell()`, after the work itself is saved.

## Running it (Phase 6)

- `docs/RUNBOOK.md`: promises, alerts, what to do, backups. `CONTRIBUTING.md`: migrations expand first, contract
  later. `docs/security/threat-model.md`: decisions such as why the microphone is allowed on the whole site.
- `services/budget.py`: anything new that calls Claude or Google starts with `budget.ensure_left` and records
  its cost with `repositories/ai_calls.py`.
- Jobs: every task body in `jobs/worker.py` runs in `_giving_up`, which tries again after trouble that passes
  (Claude busy, database restart) and otherwise marks the work as failed. A new kind of job also needs an entry
  in `services/admin.py` `_AGAIN`. The queue is opened once per process, never per request.
- `app/idempotency.py` runs a POST once per `Idempotency-Key`; `src/services/http.ts` sends one when signed in.
- `app/telemetry.py`: nothing typed, named or written by a person may reach Sentry or the traces.
- Platform admins (`deps.Admin`) are our own staff, outside `authz.py`; added by `app.jobs.schools add-admin`.
  Their routes are under `platform:` in `access.yaml`.
- The web app's security headers are in `vercel.json`, and the mock e2e tests run with them. A new outside
  address must be added to `connect-src` there. A new route must be added to `e2e/routes.spec.ts`.
- Answer-sheet pictures are kept under `photo_folder()`, which the bucket empties after 37 days; nothing that
  must stay may go there.

## The pilot (Phase 7)

- `docs/pilot/`: consent forms, the Bangla teacher guide, training, weekly review, go or no-go.
- Feedback: the button in `TopBar` -> `POST /feedback` -> `/app/admin`. Screenshots can show student names:
  the sender picks and sees them, opening one is audited, and the nightly job deletes them after 30 days.
- Quality checks: only with the separate, optional consent (`consents.kind = 'quality-checks'`).
  `services/quality.py` `keep()` copies one answer box when a teacher settles it. Never add a student, class
  or roll to `labelled_answers`. Withdrawing deletes everything; a new kind of copy must be deleted there too.
- `services/switches.py`: voice and Sathi can be turned off for one school. Check the switch on the server.
- Leaving a school: `team.remove_member` signs them out and hands their classes to a colleague.
- Names reach a teacher's screen only through `people.visible_sections`, which shows "Roll 7" when they asked for
  that. `real_names=True` is for what never reaches a screen. The demo does the same in `mockHelpers.ts`.
- A switch in Settings must do something: test it in `tests/integration/test_preferences.py`.
- Reminders: `services/reminders.py`, every morning, each sent once (`tell(..., once=...)`).
- Staff open the admin console with an authenticator code (`services/staff.py`, `deps.Admin`). `deps.Staff` is
  only for the route that takes the code.
- The audit log cannot be updated or deleted: a database trigger (`AUDIT_LOG_LOCK`) refuses it.
- What we keep changed? Change `src/features/privacy/notice.ts` (both languages) and `docs/pilot/consent-*.md`.
- `services/pilot.py` counts a full loop the way `useLoop.ts` shows it: change both together.

## Notes

- TypeScript is pinned to `~6.0` because `typescript-eslint` does not yet support TS 7.

## Design system

- Tokens live in `src/index.css` `@theme`: `primary` (flag green), `accent` (marigold), `danger`,
  `success`, `warning`, `info`, `surface` (paper), `ink`, `muted-*`, `line`/`line-strong`, and `chalk`
  (classroom simulator only; wrap dark areas in `.on-dark` for an amber focus ring).
- Fonts: `font-display` (Bricolage Grotesque, headings) and `font-body` (Hind Siliguri, body + Bangla).
- Reuse `src/components/ui/*` before writing new UI.
- Language: `useLanguage()` gives `t(key)` from `src/lib/i18n.ts` for UI chrome. Student dialogue is
  always Bangla, whatever the toggle says. Toasts: `useToast().toast({...})`.

## Mock data

- Diagnostics are generated by `src/data/buildTest.ts` from "which roll numbers hold which
  misconception" lists in `diagnostics.ts`, with a seeded PRNG; matches are re-derived from the
  answers. To change a headline count, edit the holder list, not the answers.
- Counts in re-checks, reteach groups, principal rates and Sathi answers are computed from the
  diagnostics, so they stay consistent. Key story numbers: 7A Fractions FR-01 = 14/40, re-check
  14→4, 9→3, 6→2; coach scores 2.0 → 2.8 → 3.6 → 4.4; Sabbir clears FR-01 at 01:42 in session 4.
- Load data in components with `useAsync(() => api.getX(id), \`x:${id}\`)`from`src/lib/useAsync.ts`.
- NCTB chapter references are illustrative; verify before the final round.
