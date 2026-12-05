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

> **This is a frontend-only clickable mockup with sample data.** There is no backend, no database
> and no network calls. Every name, class, score and answer sheet is made up.

## AI behaviour is simulated

Reading answer sheets, the AI students' replies, the coach's scores and Shikkhok Sathi's answers
are all **scripted, deterministic mock responses** played back on timers. Nothing is computed by
an AI model, no AI, speech or vision API is called, and no SDK for one is installed. Uploads and
camera captures stay on the device as local previews (`URL.createObjectURL`). The microphone
button is an animation only and never asks for microphone permission.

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
npm run screenshots  # after a build: responsive screenshots + overflow check into ./screenshots
```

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

Other resources: fonts (Bricolage Grotesque, Hind Siliguri, Kalam) are loaded from Google Fonts.
The app was built with help from Claude Code (Anthropic) as a coding assistant.

## Note

NCTB chapter references in the mock data are illustrative and should be checked before use.
