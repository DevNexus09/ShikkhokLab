# Threat model

14 December 2026. Look at it again when a new kind of data, user or outside service is added.

## What we protect

1. **Children's data:** names, roll numbers, handwriting, what each one misunderstands.
2. **Teachers' data:** phone, email, transcripts and marks of practice lessons.
3. **Money:** Claude, Google and SMS are paid per use.
4. **Trust in the results:** a teacher acts on them.

## Where data crosses a border

Browser → Vercel (web) → Fly (API, worker) → Neon (database), R2 (photos), Anthropic (answer boxes, lesson
text), Google (the teacher's voice, students' lines), the SMS and email services, Sentry and the trace service.

## Threats and what stops them

| #   | Threat                                                  | What stops it                                                                                                                                                                          | What is left                                                                   |
| --- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 1   | Someone opens another school's data by changing an id   | Every query takes `school_id`; 404 for anything outside; `access.yaml` lists every route and role, and a missing one fails CI                                                          | A mistake in a new query: code review                                          |
| 2   | A principal finds out which student did badly           | School-level lookups only; a test calls every route as principal and looks for names; Sathi's lookups return no names                                                                  | Very small classes can be guessed from counts                                  |
| 3   | Stolen password or session                              | argon2id, limits on tries, SMS codes, httpOnly Secure cookies, 14-day sessions, server-side sign-out                                                                                   | No second factor for school accounts. Our own staff need an authenticator code |
| 4   | Another site acts for a signed-in user                  | SameSite=Lax, a CSRF token on every write, CORS for our addresses only, `frame-ancestors 'none'`                                                                                       |                                                                                |
| 5   | Script injected through a name, an answer or an AI line | React shows text as text; the CSP allows scripts from our own site only; Semgrep forbids raw HTML                                                                                      | `style-src 'unsafe-inline'`, which charts need                                 |
| 6   | Text that gives Claude orders (on a sheet, in a lesson) | It is marked as data; answers must fit a schema; code checks every one; Claude has no tool that writes                                                                                 | Odd wording in a draft that a teacher reads                                    |
| 7   | Photos leak                                             | Private bucket; signed addresses for one file, type and size, for 15 minutes; only cut-out boxes go to Claude; deleted after 30 days at most, with a rule in the bucket behind our job | A photo can show more than the sheet                                           |
| 8   | Student data in logs, Sentry or traces                  | No request data, variables, SQL values or query strings are sent; a test sends a name through and looks for it                                                                         | An error text that quotes its input in a new way                               |
| 9   | Running up our AI or SMS bill                           | Limits per phone, address, user and school; daily limits; a monthly budget per school                                                                                                  | Many new schools at once, each with its own budget: watch the spend            |
| 10  | One of us misuses the admin console                     | Admins are added by command only; it shows no student, phone or email; opening a user list, changing a budget and running a job again are in the audit log                             | Whoever has the database address sees everything: keep that list short         |
| 11  | A stolen key                                            | Secrets only in Fly, Vercel and GitHub; gitleaks in CI; separate keys for files and backups                                                                                            | Change all of them before launch                                               |
| 12  | A bad dependency                                        | Lock files, Dependabot, npm audit, pip-audit, Semgrep                                                                                                                                  | GitHub actions are pinned by tag, not by commit                                |
| 13  | Losing the data                                         | 7 days of history at Neon; a nightly copy elsewhere that is restored every time it is made                                                                                             | Up to a day of work if Neon is lost completely                                 |

## Decisions

- **The microphone is allowed on the whole web app, not only on the classroom route.** Browsers read
  `Permissions-Policy` when a page is loaded, and ours is loaded once: a teacher who opens the app on another
  page and then goes to a lesson would have no microphone. `MicrophoneGate` still asks first, and Semgrep stops
  any other code from opening it.
- **The web app sends errors through our API, not to Sentry itself.** It talks to no other service, so the CSP
  can stay strict.

## Before the pilot (needs people)

- [ ] Penetration test by an outside firm; no critical or high finding left open.
- [ ] ZAP baseline on staging is clean (`.github/workflows/zap.yml`).
- [ ] New keys everywhere.
- [ ] Data terms of Anthropic, Google, Neon, Cloudflare, Fly, Vercel and Sentry read for student data.
