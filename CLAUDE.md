# Shikkhok Lab: Check, Practise, Prove

Frontend-only clickable mockup for a hackathon preliminary round. Edtech for Bangladeshi teachers
(Class 7 maths: fractions, decimals, ratio).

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

Commands: `npm run dev`, `npm run build`, `npm run lint`, `npm run format`.

## Hard rules

1. Frontend only. NO backend code, NO server files, NO database code, NO API routes, NO environment
   secrets, NO calls to any AI/LLM/speech/vision API, NO fetch/axios to any external URL. Do not
   install SDKs for OpenAI, Anthropic, Google Cloud, Firebase, Supabase or similar.
2. All data comes from typed mock data in `src/data/` and is accessed only through
   `src/services/mockApi.ts`, whose functions return Promises with a small artificial delay (300 to
   900 ms) to simulate loading. Components never import from `src/data/` directly.
3. "AI" behaviour (reading sheets, AI students talking, coach scoring, Sathi answers) is SIMULATED
   with scripted, deterministic mock responses and timers. It must look real in a demo, but nothing
   is actually computed by AI.
4. File uploads and camera capture only create local previews with `URL.createObjectURL`. Nothing
   is uploaded anywhere.
5. The microphone button is visual only (animated waveform); do not request real microphone
   permission.
6. Every screen must be fully responsive at three breakpoints and tested mentally at 375px
   (mobile), 768px (tablet) and 1280px (desktop). No horizontal scrolling of the page body at any
   width. Touch targets at least 44x44px on mobile.
7. TypeScript strict, no `any`. Shared types live in `src/types/`.
8. Accessibility: semantic HTML, labelled form fields, visible focus rings, alt text, aria-labels on
   icon-only buttons, colour contrast at WCAG AA.
9. Keep components small (under about 200 lines). Reusable UI goes in `src/components/ui/`, feature
   components in `src/features/<feature>/`, pages in `src/pages/`.
10. After every task, run `npm run build` and `npm run lint` and fix all errors before saying you
    are done.

## Folder structure

```
src/
  components/ui/        (Button, Card, Badge, ...)
  components/layout/    (AppShell, Sidebar, TopBar, MobileNav, ...)
  features/             (check/, practise/, prove/, reteach/, mentor/, sathi/, dashboard/, bank/, landing/)
  pages/
  data/                 (mock data only)
  services/mockApi.ts
  types/
  lib/                  (cn, formatters, i18n)
  context/              (Role, Language, Toast)
```

## Routes (use exactly these)

| Path                            | Page                                 |
| ------------------------------- | ------------------------------------ |
| `/`                             | Landing page (public)                |
| `/login`                        | Mock login with role choice          |
| `/signup`                       | Mock sign-up (nothing saved)         |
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
| `*`                             | 404 page                             |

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
