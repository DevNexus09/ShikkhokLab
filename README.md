# Shikkhok Lab: Check, Practise, Prove

Shikkhok Lab helps Bangladeshi Class 6, 7, 8 maths teachers (fractions, decimals, ratio) close the loop
on student misconceptions:

- **Check**: photograph the answer sheets from a 10-question diagnostic. The app shows which
  misconceptions the class holds and which students hold each one.
- **Practise**: rehearse the reteach with 5 simulated AI students (Bangla voice or text). A coach
  scores the lesson against a rubric, quoting evidence from the transcript.
- **Prove**: a 5-question re-check shows before and after.

Supporting screens: Reteach pack, Mentor review, Shikkhok Sathi assistant, Teacher and Principal
dashboards, and a shared Misconception Bank.

> **The app still runs on sample data.** Every name, class, score and answer sheet is made up. A real
> backend is being built phase by phase (see [docs/PRODUCTION_PLAN.md](docs/PRODUCTION_PLAN.md)). It
> now serves every screen from a database, with real accounts, roles and school setup (run the
> frontend with `VITE_API_MODE=http`). Running the pilot: [docs/pilot](docs/pilot/README.md).

## What is simulated

In the offline demo everything is: reading answer sheets, the AI students' replies, the coach's scores
and Shikkhok Sathi's answers are **scripted mock responses**, and photos stay on the device.

With the backend, answer sheets are printed, photographed and read for real: code straightens the
photo and cuts out the answer boxes, Claude copies what is written in them, and code grades the
answers and finds the misconceptions. With `LLM_MODE=fake` (the default on a developer's machine)
Claude is replaced by made-up answers.

Rehearsals are live too: the teacher speaks Bangla (Google turns it into text) or types, Claude plays
the five students within rules that plain code enforces, and a coach marks the lesson with quotes that
are checked against the transcript. With `LLM_MODE=fake` the scripted class and a sample coach answer;
without `GOOGLE_APPLICATION_CREDENTIALS_JSON` every spoken line is "heard" as the same sentence and the
students are silent.

Reteach packs are written by Claude and checked by code, which also decides the groups. Re-checks are
read like any other test and compared with it. In a real school, Sathi answers from that school's data;
in the sample school it stays scripted, and the sample school's principal figures are made up. Claude
never gets a student's name.

## Tech stack

Vite, React 19, TypeScript (strict), Tailwind CSS v4, React Router, lucide-react icons and
Recharts. All data lives in typed mock files in `src/data/` and is read only through
`src/services/mockApi.ts`, which returns Promises with a 300 to 900 ms delay so loading states
are visible.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check and production build into dist/
npm run preview    # serve the production build
npm run lint
npm test           # unit tests (Vitest)
npm run test:e2e   # end-to-end tests of the demo path (Playwright; run `npx playwright install chromium` once)
npm run golden     # re-export the golden fixtures the backend must match
npm run screenshots  # after a build: responsive screenshots + overflow check into ./screenshots
```

### Backend (in progress)

Python 3.13 + FastAPI in `backend/`, managed with [uv](https://docs.astral.sh/uv/).

```bash
cd backend
cp .env.example .env   # then set DATABASE_URL to a local Postgres
uv sync
uv run pytest          # tests; set TEST_DATABASE_URL to also run the database tests
uv run ruff check . && uv run mypy
uv run alembic upgrade head
uv run python -m app.db.seed --reset   # load the demo school (local and CI only)
uv run python -m app.jobs.schools daily   # erase closed schools and expired codes; refresh dashboard figures
uv run python -m app.jobs.schools add-admin USER_ID   # let a person open /app/admin
uv run uvicorn --factory app.main:create_app --reload   # http://localhost:8000/api/v1/health
```

Then, from the project root, `VITE_API_MODE=http npm run dev` runs the app against this API (the dev
server forwards `/api` to port 8000, or to `API_PORT`). Without `VITE_API_MODE` the app uses the offline mock.
API documentation: http://localhost:8000/docs. After changing a response schema, run
`npm run api:types` to regenerate the frontend's API types.

Or run Postgres and the API together with `docker compose up --build`. AI calls replay recorded
responses by default (`LLM_MODE=fake`), so tests never spend money. To check the live Claude
connection once, set `ANTHROPIC_API_KEY` and run `LLM_MODE=record uv run python -m app.ai.smoke`.
`LLM_MODE=real uv run python -m app.ai.eval_classroom` measures the AI students (about 120 paid calls);
`app.ai.eval_reteach FOLDER` and `app.ai.eval_sathi` do the same for reteach packs and Sathi.

Deploys as a static site. `vercel.json` rewrites every path to `/index.html` so deep links work.

### Demo helpers

- **Demo tour** button in the top bar: the 8-minute demo path as a checklist of links.
- `?demoError=1` on any URL makes every mock API call fail, to show the error states.
- `?autopilot=1` on the classroom simulator starts the scripted lesson straight away.

## Folder structure

```
src/
  components/ui/        Reusable UI (Button, Card, Badge, Modal, EmptyState, ErrorState, ...)
  components/layout/    AppShell, RootLayout, Sidebar, TopBar, MobileNav, DemoTour, ...
  features/             One folder per feature: check, practise, prove, reteach, mentor, sathi,
                        dashboard, principal, bank, home, landing, login, onboarding, styleguide
  pages/                One component per route (lazy-loaded)
  data/                 Typed mock data only
  services/mockApi.ts   The only way components read data
  types/                Shared TypeScript types
  lib/                  cn, i18n, useAsync and other helpers
  context/              Role, Language and Toast providers
public/                 Favicon and Open Graph image
scripts/screenshots.mjs Responsive audit script (Playwright)
scripts/export-golden.ts Writes mockApi outputs to backend/fixtures/golden/
e2e/                    Playwright end-to-end specs
backend/                FastAPI app, Alembic migrations, tests, golden fixtures
.github/workflows/      CI (web, api, docker image, e2e, security) and staging deploy
```

## Routes and screens

| Path                            | Screen                                 |
| ------------------------------- | -------------------------------------- |
| `/`                             | Landing page                           |
| `/login`                        | Mock login with role choice            |
| `/onboarding`                   | School, class and topic setup          |
| `/app`                          | Teacher home                           |
| `/app/check`                    | Class tests list                       |
| `/app/check/new`                | New diagnostic: print sheet and upload |
| `/app/check/:testId`            | Check results                          |
| `/app/practise`                 | Practice hub                           |
| `/app/practise/session/:id`     | Live classroom simulator               |
| `/app/practise/feedback/:id`    | Coach feedback and replay              |
| `/app/reteach/:testId`          | Reteach pack                           |
| `/app/prove`                    | Re-checks list                         |
| `/app/prove/:testId`            | Before and after results               |
| `/app/bank`                     | Misconception bank                     |
| `/app/bank/:id`                 | Bank entry detail                      |
| `/app/dashboard`                | Teacher progress dashboard             |
| `/app/mentor`                   | Mentor inbox                           |
| `/app/mentor/review/:sessionId` | Mentor review of a replay              |
| `/app/principal`                | Principal dashboard                    |
| `/app/settings`                 | Settings                               |
| `*`                             | 404 page                               |

## Libraries and tools used

Runtime dependencies:

| Package            | Purpose                                              |
| ------------------ | ---------------------------------------------------- |
| `react`            | UI library                                           |
| `react-dom`        | Renders React in the browser                         |
| `react-router-dom` | Client-side routing                                  |
| `recharts`         | Charts on the dashboards and re-check results        |
| `lucide-react`     | Icons                                                |
| `clsx`             | Builds conditional class names (used by `cn()`)      |
| `tailwind-merge`   | Merges conflicting Tailwind classes (used by `cn()`) |

Development dependencies:

| Package                       | Purpose                                              |
| ----------------------------- | ---------------------------------------------------- |
| `vite`                        | Dev server and production bundler                    |
| `@vitejs/plugin-react`        | React support (JSX, fast refresh) for Vite           |
| `tailwindcss`                 | Utility-first CSS framework                          |
| `@tailwindcss/vite`           | Tailwind CSS v4 plugin for Vite                      |
| `typescript`                  | Static type checking                                 |
| `@types/react`                | Type definitions for React                           |
| `@types/react-dom`            | Type definitions for React DOM                       |
| `@types/node`                 | Type definitions for Node (Vite config)              |
| `eslint`                      | Linting                                              |
| `@eslint/js`                  | ESLint's recommended JavaScript rules                |
| `typescript-eslint`           | ESLint rules and parser for TypeScript               |
| `eslint-plugin-react-hooks`   | Lint rules for React hooks                           |
| `eslint-plugin-react-refresh` | Lint rule that keeps fast refresh working            |
| `eslint-config-prettier`      | Turns off ESLint rules that clash with Prettier      |
| `globals`                     | Browser global names for ESLint                      |
| `prettier`                    | Code formatting                                      |
| `playwright`                  | Headless browser for the responsive screenshot audit |
| `@playwright/test`            | End-to-end test runner                               |
| `@axe-core/playwright`        | Accessibility checks inside the end-to-end tests     |
| `vitest`                      | Unit test runner                                     |
| `@vitest/coverage-v8`         | Unit test coverage                                   |
| `jsdom`                       | Browser-like environment for unit tests              |
| `@testing-library/react`      | Renders components and hooks in unit tests           |
| `@testing-library/jest-dom`   | DOM matchers for unit tests                          |
| `@testing-library/user-event` | Simulates typing and clicks in unit tests            |
| `tsx`                         | Runs the golden export script                        |

Other resources: fonts (Bricolage Grotesque, Hind Siliguri, Kalam) are loaded from Google Fonts.
The app was built with help from Claude Code (Anthropic) as a coding assistant.

## Note

NCTB chapter references in the mock data are illustrative and should be checked before use.
