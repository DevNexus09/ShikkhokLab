# Shikkhok Lab: detailed plan from mockup to production

## 0. Context

Shikkhok Lab is a finished clickable mockup: a React 19 + TypeScript frontend, 22 routes, no
backend. All data comes from `src/data/*` through ~45 functions in `src/services/mockApi.ts`. All
"AI" is scripted: sheet reading is a timer (`simulateSheetProcessing`), the AI students are a regex
and state machine (`src/features/practise/simulation.ts`), coach scores are pre-written, and Sathi
matches keywords. Six screens show a success toast but save nothing (fixing a low-confidence read,
moving a student between reteach groups, naming a new pattern, profile and preferences, data
export, the principal's report export).

**Goal:** a real product for a **5–10 school pilot in about 26 weeks**, then general release.

**Decisions made**

| Area    | Decision                                                                                                                                                |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend | Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2 (async), Alembic                                                                                        |
| Hosting | Web on Vercel (already set up); API + worker on Fly.io `sin`; Postgres on Neon `ap-southeast-1`; files on Cloudflare R2 (APAC location hint)            |
| AI      | Claude `claude-opus-5-5` through one adapter; Google Cloud Speech-to-Text and Text-to-Speech for Bangla                                                 |
| Jobs    | `procrastinate` (job queue stored in Postgres: no Redis to run)                                                                                         |
| Team    | 2–3 developers. **A** = backend/data, **B** = AI/pipeline, **C** = frontend/QA (if there are only 2, A takes C's backend work and B takes the frontend) |

**Core principle: the mockup is the spec.** Each `mockApi.ts` function becomes an endpoint, and
`src/types/*` is its response contract. The mock's outputs are exported once as **golden JSON**, and
the backend, run on the same seed data, must return exactly the same JSON. Key numbers that must
stay true: 7A Fractions FR-01 = 14/40; re-check 14→4, 9→3, 6→2; coach scores 2.0→2.8→3.6→4.4;
Sabbir clears FR-01 at 01:42 in session 4.

---

## 1. Target architecture

```
Browser (React, Vercel)
  │  HTTPS JSON /api/v1     SSE (sheet progress, Sathi stream)     WebSocket (live classroom)
  ▼
FastAPI "api" app (Fly.io sin, 2+ machines)
  ├─ routers → services → repositories (school_id required) → Postgres (Neon)
  ├─ domain/ (pure logic: matching, equivalence, summaries, classroom engine)
  ├─ ai/claude.py ──► Anthropic API          ai/speech.py ──► Google STT/TTS
  └─ storage.py ──► R2 (presigned PUT/GET; the browser uploads directly)
FastAPI "worker" process (same image, `procrastinate worker`)
  └─ jobs: process_sheets, score_session, generate_reteach, refresh_rollups, purge_photos, nightly_evals
```

Request flows:

- **Check:** create test → get presigned URLs → browser PUTs photos to R2 → `POST /tests/{id}/process`
  → worker job → progress events written to `job_events` → SSE streams them → results stored → UI loads results.
- **Practise:** `POST /practise/sessions` → WebSocket. For each teacher turn (text, or STT text from
  audio): engine + Claude → student turns streamed back (+ TTS audio) → `end` → `score_session` job →
  feedback page polls `GET /practise/sessions/{id}` until `coach_status = ready`.
- **Sathi:** `POST /sathi/messages` (SSE) → Claude with role-scoped read tools → streamed answer + citations.

---

## 2. Repo layout

The frontend stays where it is (no churn). Add:

```
backend/
  pyproject.toml  uv.lock  Dockerfile  fly.toml  alembic.ini
  app/
    main.py                 app factory, middleware (request id, CORS, CSRF, rate limit), routers under /api/v1
    config.py               pydantic-settings; fails at startup if a required secret is missing
    deps.py                 get_db, current_user, require_role(...)
    errors.py               AppError → {"error": {"code","message","details"}}
    api/                    auth.py me.py sections.py bank.py check.py practise.py live.py reteach.py
                            prove.py mentor.py principal.py dashboard.py sathi.py notifications.py admin.py
    schemas/                Pydantic response/request models (mirror src/types/*, camelCase aliases)
    services/               one per feature; owns transactions and authorization calls
    repositories/           SQL only; every function's first argument is school_id
    domain/                 matching.py equivalence.py summaries.py recheck.py groups.py
                            classroom_engine.py rubric.py (pure, no I/O, ~100% test coverage)
    ai/                     claude.py speech.py prompts/*.md schemas.py fake.py (recorded responses for tests)
    pipeline/               align.py (OpenCV + QR) crop.py read.py cluster.py
    jobs/                   tasks.py (procrastinate app + task functions)
    authz.py                authorize(user, action, resource): one rules table
    storage.py              R2 presign/delete
    db/                     base.py models/*.py session.py seed.py
  migrations/versions/
  tests/  unit/ integration/ contract/ e2e_api/ evals/ conftest.py
  fixtures/golden/*.json  fixtures/sheets/  fixtures/llm_recordings/
scripts/export-golden.ts    runs mockApi functions and writes backend/fixtures/golden/
src/services/index.ts       picks mockApi or httpApi using VITE_API_MODE
src/services/httpApi.ts     same exports as mockApi.ts, backed by fetch
src/services/http.ts        fetch wrapper: credentials, CSRF header, envelope unwrap, typed errors
src/types/api.gen.ts        generated by openapi-typescript (committed)
e2e/                        Playwright specs (demo path, auth, check, practise, prove, a11y)
docker-compose.yml          postgres:17, minio (R2 stand-in), api, worker, web
.github/workflows/          ci.yml, deploy-staging.yml, deploy-prod.yml, nightly-evals.yml
```

---

## 3. Conventions (decide once, apply everywhere)

- **IDs:** `text` primary keys. New rows get UUIDv7; seed rows keep the mock ids (`t-7a-fractions`,
  …) so golden tests can compare exactly.
- **Response envelope:** success `{"data": …, "meta": {"total","page","limit"}?}`; error
  `{"error": {"code": "not_found", "message": "Test \"x\" was not found.", "details": …}}`.
  `http.ts` unwraps `data` and throws `ApiError(code, message, status)`, so `useAsync` and the
  `ErrorState` screens keep working unchanged.
- **JSON casing:** camelCase on the wire (Pydantic `alias_generator=to_camel`), snake_case in Python and SQL.
- **Dates:** `date` columns for calendar dates (the mock uses `YYYY-MM-DD`), `timestamptz` for events, UTC on the wire.
- **Bilingual text:** JSONB `{"en": …, "bn": …}`, the same shape as the `Bilingual` type. Bangla
  text is stored NFC-normalized (a check constraint plus a helper in `domain/text.py`).
- **Pagination:** `?page=&limit=` (default 20, max 100) on every list endpoint.
- **Versioning:** `/api/v1`. Breaking changes need a new path. The OpenAPI drift check guards this.
- **Idempotency:** POST endpoints that start jobs accept an `Idempotency-Key` header (stored for 24 h).
- **Errors:** never swallowed. Every unexpected error is logged with the request id and sent to
  Sentry; users see a plain message.

---

## 4. Environments and configuration

| Env     | Web                        | API / worker                        | DB                    | Files                | AI                                     |
| ------- | -------------------------- | ----------------------------------- | --------------------- | -------------------- | -------------------------------------- |
| local   | `npm run dev`              | docker-compose                      | postgres container    | minio                | FakeLLM by default; real keys optional |
| CI      | build only                 | testcontainers                      | ephemeral postgres    | moto/minio           | FakeLLM (recorded)                     |
| staging | Vercel preview + `staging` | Fly `shikkhok-api-staging`          | Neon branch `staging` | R2 bucket `-staging` | real, low budget                       |
| prod    | Vercel prod                | Fly `shikkhok-api` (min 2 machines) | Neon main + PITR      | R2 bucket `-prod`    | real                                   |

Environment variables (`backend/.env.example`, all required in prod; `config.py` checks them at
startup): `DATABASE_URL`, `SESSION_SECRET`, `CSRF_SECRET`, `ALLOWED_ORIGINS`, `R2_ACCOUNT_ID`,
`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `ANTHROPIC_API_KEY`,
`GOOGLE_APPLICATION_CREDENTIALS_JSON`, `SMS_GATEWAY_URL`, `SMS_GATEWAY_KEY`, `EMAIL_API_KEY`,
`SENTRY_DSN`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `LLM_MODE=real|fake`.
Frontend: `VITE_API_MODE=mock|http`, `VITE_API_BASE`, `VITE_SENTRY_DSN`.
Secrets are stored in Fly secrets and Vercel env settings, never in the repo; gitleaks runs in CI.

---

## 5. Data model (Alembic migrations, phase by phase)

Every tenant table has `school_id text not null references schools`, `created_at`, `updated_at`,
and an index that starts with `school_id`. Foreign keys use `on delete cascade` only where a school
deletion must remove the data (§12).

**0001 People and tenancy (Phase 1)**

- `schools(id, name, name_bn, district, upazila, eiin, settings jsonb)`: `settings` holds
  `deletePhotosAfterDays` and `shareWithMentorDefault`.
- `users(id, name, name_bn, email unique null, phone unique null, password_hash null, years_teaching, subject, designation, preferences jsonb, last_login_at)`
- `memberships(user_id, school_id, role, mentor_id null, pk(user_id, school_id))`, where role ∈
  teacher | newTeacher | mentor | principal | school_admin
- `platform_admins(user_id)`
- `sections(id, school_id, class_level smallint check 6..8, section, name, teacher_id)`
- `students(id, school_id, section_id, roll smallint, name, name_bn, active bool, unique(section_id, roll))`

**0002 Bank and personas (Phase 1)**

- `misconceptions(id, school_id null [null = shared bank], topic, title jsonb, description, detection_rule, example_item, example_wrong, example_correct, ai_behaviour jsonb, clearing_moves jsonb, nctb jsonb, prevalence numeric, status draft|published, created_by)`
- `personas(id, name jsonb, archetype, color, avatar_description, voice_note, traits text[], speaks_when, default_misconceptions text[], sample_lines jsonb, tts_voice)`

**0003 Check (Phase 1 schema, filled in Phase 3)**

- `diagnostics(id, school_id, section_id, topic, title, date, status draft|processing|completed|failed, sheets_uploaded, recheck_of null)`
- `questions(id, diagnostic_id, number, prompt, prompt_bn, correct_answer, predicted jsonb)`: predicted = `[{misconceptionId, answer}]`
- `sheet_templates(topic, version, questions jsonb, layout jsonb)`: the printed layout and box coordinates
- `answer_sheets(id, school_id, diagnostic_id, student_id null, object_key, status uploaded|aligned|read|failed, qr_payload, failure_reason, purge_after)`
- `student_answers(diagnostic_id, student_id, question_number, answer, raw_reads text[], correct bool, confidence high|low, confirmed_by null, pk(diagnostic_id, student_id, question_number))`
- `misconception_matches(diagnostic_id, student_id, misconception_id, strength, evidence jsonb, pk(...))`
- `low_confidence_reads(diagnostic_id, student_id, question_number, read_as, alternatives text[], reason, resolved bool)`
- `unmatched_clusters(id, diagnostic_id, question_number, answer, student_ids text[], note, suggested_name, promoted_misconception_id null)`
- `job_events(id bigserial, job_id, school_id, kind, percent, stage, processed, total, created_at)`: drives SSE

**0004 Practise (Phase 1 schema, filled in Phase 4)**

- `practice_sessions(id, school_id, teacher_id, based_on_test_id, title, topic, misconception_ids text[], persona_ids text[], seats jsonb, mode voice|text, started_at, ended_at, duration_sec, status live|ended|scored|failed, coach_status pending|ready|failed, mentor_status not-shared|pending|reviewed, share_note)`
- `transcript_turns(session_id, seq, id, t, speaker, bn, en, misconception_id, audio_key null, pk(session_id, seq))`
- `knowledge_events(session_id, t, persona_id, misconception_id, change, cause)`
- `coach_scores(session_id pk, overall numeric(2,1), strength, next_step, model, prompt_version, usage jsonb)`
- `rubric_items(session_id, key, label, score smallint check 1..5, comment, evidence jsonb, pk(session_id,key))`
- `key_moments(id, session_id, t, type, title, description, turn_id)`
- `mentor_comments(id, session_id, key_moment_id null, t null, mentor_id, text)`
- `mentor_scores(session_id pk, mentor_id, agrees_with_coach, adjustments jsonb, overall_note)`

**0005 Reteach, Prove, Sathi, misc (Phase 1 schema)**

- `reteach_packs(id, school_id, test_id unique, title, groups jsonb, lesson_plan jsonb, worksheets jsonb, bn_text jsonb null, version, model, prompt_version)`
- `rechecks(id, school_id, test_id, diagnostic_id [the re-check sheet run as a diagnostic], date, status not-printed|printed|results-in, questions jsonb)`
- `recheck_results(recheck_id, misconception_id, before, after, cleared text[], still text[], new text[])`
- `notifications(id, school_id, user_id, kind, title, body, link, read_at)`
- `sathi_threads(id, school_id, user_id)` / `sathi_messages(id, thread_id, role, payload jsonb, usage jsonb)`
- `ai_calls(id, school_id, user_id, feature, model, input_tokens, output_tokens, cache_read_tokens, cost_usd, latency_ms, stop_reason, created_at)`: cost tracking and budgets
- `audit_log(id, school_id, actor_id, action, resource_type, resource_id, ip, created_at)`

**0006 Auth (Phase 2):** `sessions(id, user_id, school_id, created_at, expires_at, ip, ua)`,
`otp_codes(phone, code_hash, expires_at, attempts)`, `consents(school_id, kind, signed_by, signed_at, document_key)`, `idempotency_keys`.

**0007 Rollups (Phase 5):** materialized views `mv_school_monthly(school_id, month,
misconception_rate, rechecks_run, practice_hours)` and `mv_teacher_practice(teacher_id, month,
sessions, minutes, avg_score)`, refreshed every night by `refresh_rollups`.

---

## 6. API catalogue (every mock function mapped)

`R` = roles allowed (T teacher, N newTeacher, M mentor, P principal, A school_admin). "Own" = the
caller's own sections or sessions; school = anyone in the same school.

| Mock function                              | Method + path                                                                                                           | R                         | Phase        |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- | ------------------------- | ------------ |
| getCurrentTeacher                          | `GET /me`                                                                                                               | all                       | 1 (stub) → 2 |
| getMentor                                  | `GET /me/mentor`                                                                                                        | T N                       | 1            |
| getTeachers                                | `GET /teachers`                                                                                                         | M P A                     | 1            |
| getNotifications                           | `GET /notifications`, `POST /notifications/{id}/read`                                                                   | all                       | 1 / 5        |
| getClasses / getClass                      | `GET /sections`, `GET /sections/{id}`                                                                                   | T N (own), P A            | 1            |
| (new)                                      | `POST /sections`, `POST /sections/{id}/students:import` (CSV)                                                           | T A                       | 2            |
| getPersonas                                | `GET /personas`                                                                                                         | all                       | 1            |
| getBank / getBankEntry                     | `GET /bank?topic=`, `GET /bank/{id}` (case-insensitive)                                                                 | all                       | 1            |
| getBankSightings                           | `GET /bank/{id}/sightings`                                                                                              | T N                       | 1            |
| (new: name a pattern)                      | `POST /bank/drafts` from an unmatched cluster                                                                           | T                         | 3            |
| getTests / getTest                         | `GET /tests`, `GET /tests/{id}`                                                                                         | T N own; P aggregate only | 1            |
| getCheckResults                            | `GET /tests/{id}/results`                                                                                               | T N own                   | 1            |
| getSheetQuestions                          | `GET /sheets/{topic}/questions`                                                                                         | T N                       | 1            |
| (new)                                      | `POST /tests` {sectionId, topic}                                                                                        | T N                       | 3            |
| (new)                                      | `POST /tests/{id}/uploads` → presigned PUT URLs (max 60)                                                                | T N                       | 3            |
| simulateSheetProcessing                    | `POST /tests/{id}/process` + `GET /tests/{id}/events` (SSE)                                                             | T N                       | 3            |
| (new: confirm read)                        | `PATCH /tests/{id}/answers/{studentId}/{q}` {answer}                                                                    | T N                       | 3            |
| getReadiness                               | `GET /practise/readiness`                                                                                               | N                         | 1            |
| getSessions / getPracticeProgress          | `GET /practise/sessions`, `GET /practise/progress`                                                                      | T N                       | 1            |
| getSession                                 | `GET /practise/sessions/{id}` (includes `coachStatus`)                                                                  | owner, their mentor       | 1 / 4        |
| getSimScript, saveLiveRun, LIVE_SESSION_ID | removed; replaced by `POST /practise/sessions` + `WS /practise/sessions/{id}/live` + `POST /practise/sessions/{id}/end` | T N                       | 4            |
| shareSessionWithMentor                     | `POST /practise/sessions/{id}/share` {note}                                                                             | owner                     | 5            |
| getReteachPack                             | `GET /reteach/{testId}` (404 → UI offers generate) and `POST /reteach/{testId}:generate`                                | T N own                   | 5            |
| (new: move student)                        | `PATCH /reteach/{testId}/groups` {studentId, toGroupId}                                                                 | T N                       | 5            |
| rewriteReteachInBangla                     | `POST /reteach/{testId}/rewrite-bn`                                                                                     | T N                       | 5            |
| getReChecks / getReCheck                   | `GET /rechecks`, `GET /rechecks/{testId}`                                                                               | T N                       | 1            |
| getReCheckDraft                            | `GET /rechecks/{testId}/draft`, then `POST /rechecks` {testId}                                                          | T N                       | 1 / 5        |
| getProveResults                            | `GET /prove/{testId}`                                                                                                   | T N own                   | 1            |
| getMentorInbox / getMentorAgreement        | `GET /mentor/inbox`, `GET /mentor/agreement`                                                                            | M                         | 1 / 5        |
| submitMentorReview                         | `POST /mentor/reviews/{sessionId}` {scores, pins}                                                                       | M (assigned)              | 5            |
| getPrincipalStats / getPrincipalSummary    | `GET /principal/stats`, `GET /principal/summary`                                                                        | P A                       | 1 / 5        |
| (new: export)                              | `POST /principal/reports` → CSV/PDF link                                                                                | P A                       | 5            |
| getTeacherDashboard                        | `GET /dashboard/teacher`                                                                                                | T N                       | 1            |
| askSathi                                   | `POST /sathi/messages` (SSE stream)                                                                                     | all (scoped)              | 5            |
| getSathiSuggestions / getHelpSnippets      | `GET /sathi/suggestions`, `GET /help/snippets`                                                                          | all                       | 1            |
| getStudentName (synchronous!)              | removed: the API includes `studentName` wherever a student id is returned (pack groups, movements)                      | —                         | 1            |
| Settings (toast-only today)                | `PATCH /me`, `PATCH /me/preferences`, `POST /me/export`, `PATCH /school/settings`                                       | own / A                   | 2            |
| Auth (mock today)                          | `POST /auth/signup`, `/auth/login`, `/auth/otp/request`, `/auth/otp/verify`, `/auth/logout`, `POST /onboarding`         | public / new user         | 2            |
| Ops                                        | `GET /health` (liveness), `GET /ready` (DB + queue)                                                                     | public                    | 0            |

`PROCESSING_STAGES` and `RECHECK_STAGES` stay as frontend constants. The SSE `stage` field sends
their index, not the text, so the labels can be translated.

---

## 7. AI contracts

Shared rules for every call (`backend/app/ai/claude.py`, the only file that imports `anthropic`):

- Model `claude-opus-5-5`. `effort` is set explicitly on every call (the model default is
  `medium`). Thinking cannot be turned off on this model, so effort is the only depth control.
- JSON output uses structured outputs: `client.messages.parse()` with a Pydantic model
  (`output_config.format`). There is no forced `tool_choice`: this model rejects it.
- Refusals: beta `server-side-fallback-2026-07-01` with `fallbacks: "default"`. Check
  `stop_reason` before reading content. `refusal` and `max_tokens` become typed errors with a
  user-safe message.
- Prompt caching: a stable system prompt (rules, rubric, persona and bank text) comes first with
  `cache_control`. Changing parts (the transcript, the image) come after it. No timestamps or ids in
  the cached prefix. A test asserts `cache_read_input_tokens > 0` on the second recorded call.
- Streaming for persona turns and Sathi; `.get_final_message()` everywhere else.
- No `temperature`/`top_p` (removed on current models).
- Each call writes one `ai_calls` row (tokens, cost, latency, stop reason, `prompt_version`).
- Prompts live in `ai/prompts/<feature>.v<N>.md`. Changing one means bumping N, which re-runs that eval.
- Errors are handled most-specific first: `RateLimitError` → back off and retry through the job;
  `APIStatusError` 5xx → retry; `APIConnectionError` → retry; anything else fails the job with a reason.
- `LLM_MODE=fake` uses `ai/fake.py`, which replays `fixtures/llm_recordings/<feature>/<hash>.json`
  (unit/integration tests are deterministic and free).

| #   | Feature                  | Input                                                                                                                 | Output schema (Pydantic)                                                                                                                                                                   | Effort | Checked in code after the call                                                                                                                                              | Target cost*            | Eval (§8) |
| --- | ------------------------ | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | --------- |
| A1  | Read answer box          | cropped box image (2 versions), question prompt, expected format                                                      | `BoxRead{answer: str, legible: bool, alternatives: list[str]}`                                                                                                                             | low    | normalised by `equivalence.py`; the two reads are compared → confidence                                                                                                     | ≤ $0.04 / sheet         | E1        |
| A2  | Name unmatched pattern   | cluster answer, question, nearby bank entries                                                                         | `ClusterName{suggestedName, note}`                                                                                                                                                         | low    | length limit; never auto-published                                                                                                                                          | small                   | E1 (spot) |
| A3  | Classroom turn           | cached: personas, misconceptions' `aiBehaviour`, state rules; then: current engine state, last 12 turns, teacher line | `TurnResult{move: ClassMove\|null, isQuestion, addressed: PersonaId\|null, proposals: [{persona, misconceptionId, to: KnowledgeState, cause}], replies: [{persona, cue: SimCue, bn, en}]}` | low    | the engine accepts only allowed transitions; `bn` must be Bangla script (≥80% Bengali code points); at most 2 replies per turn                                              | ≈ $1 per 15-min session | E2        |
| A4  | Coach score              | full transcript with `t`, knowledge events, rubric                                                                    | `CoachResult{items: 5×{key, score 1–5, comment, evidence:[{t, quote}]}, strength, nextStep, keyMoments:[…]}`                                                                               | high   | every quote must be an exact substring of the turn at `t` (retry once, then drop it); `overall` = mean computed in Python, rounded to 1 decimal place; `turnId`s must exist | ≤ $0.15 / session       | E3        |
| A5  | Reteach pack             | groups (computed), bank entries + `clearingMoves`, class level                                                        | `PackDraft{lessonPlan[], worksheets[]}`, matching `ReteachPack`                                                                                                                            | medium | each step's `move` must cite a `clearingMove` from the bank; worksheet answers checked by `equivalence.py`; minutes add up to 40                                            | ≤ $0.20 / pack          | E4        |
| A6  | Rewrite in simple Bangla | the pack's text fields                                                                                                | `ReteachText`                                                                                                                                                                              | low    | same keys as the input; Bangla-script check                                                                                                                                 | small                   | E4        |
| A7  | Sathi                    | question, role, thread                                                                                                | streamed text + tool calls; final `SathiMessage` (students, table, citations, actions, confirm)                                                                                            | medium | tools filtered by role before the call; citations must point at tool results; `confirm` actions are never run on the server                                                 | ≤ $0.05 / answer        | E5        |

\* Estimates from Opus 5.5 list prices ($4 / $20 per million tokens, cached reads $0.20). Measure
the real figures with the recorded evals in each phase and update this table.
Decision point at the end of Phase 4 (you decide): if A1 or A3 latency or cost misses its target,
measure `claude-sonnet-5-5` or `claude-haiku-5-5` on the same eval before switching.

Speech (`ai/speech.py`): Google STT streaming, `bn-BD`, phrase hints (persona names, fraction
words). TTS: one voice per persona (`personas.tts_voice`), audio cached in R2 by a hash of the text
and voice. First task in Phase 4: confirm which Bangla voices are available and pick five
distinct ones.

---

## 8. Testing strategy

**Layers and tools**

| Layer              | Tool                                                               | What                                                                                                    | Where it runs                                                |
| ------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Domain unit        | pytest + hypothesis                                                | `domain/*`, `pipeline/*` pure functions; golden equality                                                | every push                                                   |
| API integration    | pytest + httpx AsyncClient + testcontainers Postgres               | every endpoint, auth, authz matrix, golden JSON                                                         | every push                                                   |
| Contract           | schemathesis; `openapi-typescript` diff; TS assignability test     | the spec is valid, nothing changes by accident, types agree                                             | every push                                                   |
| Frontend unit      | Vitest + Testing Library                                           | `http.ts`, `useAsync`, services switch, important components (UploadStep queue, live-classroom reducer) | every push                                                   |
| E2E                | Playwright (docker-compose stack)                                  | demo path in mock **and** http modes; per-feature flows; axe a11y; 375/768/1280                         | every PR                                                     |
| AI eval (recorded) | pytest `tests/evals` with FakeLLM                                  | parsing and validation on recorded outputs                                                              | every push                                                   |
| AI eval (live)     | `nightly-evals.yml`, Message Batches API where possible (50% cost) | quality vs thresholds E1–E5, cost per item                                                              | nightly + when a prompt version changes, with a budget limit |
| Load               | k6                                                                 | API, uploads, WebSocket sessions                                                                        | Phase 6, before the pilot                                    |
| Security           | ZAP baseline, pip-audit, npm audit, gitleaks, Semgrep              | OWASP checks                                                                                            | weekly + every PR (fast ones)                                |

**Eval sets** (stored in `backend/tests/evals/`, with consent records; real student data stays in a
private bucket, and only ids go in the repo)

- **E1 sheet reading:** ≥300 real sheets (pilot) + 200 synthetic (handwritten fonts, blur,
  rotation, shadows, Bangla and Latin digits). Two people label each sheet. Targets:
  answer accuracy ≥98% on reads marked high-confidence; ≥90% of wrong reads flagged low-confidence;
  misconception match precision ≥0.90 / recall ≥0.85 compared with teacher labels.
- **E2 classroom:** 60 teacher scripts (strong, weak, off-topic, rude, unsafe). A rule check plus a
  Claude judge with a rubric: Bangla only; the persona keeps the misconception until a move it is
  `convincedBy`; no persona clears without a cause; safe and in character. ≥95% pass, 0 safety failures.
- **E3 coach:** 50 sessions scored by 2+ pilot mentors. The coach is within ±1 of the mentor median
  on ≥85% of items; 100% of quotes valid; mean absolute error per rubric key reported.
- **E4 reteach:** 20 tests. Schema valid 100%; worksheet answers correct 100%; a teacher reviewer
  rates ≥4/5 "usable tomorrow" on ≥80%.
- **E5 Sathi:** 50 questions with known answers from seed data (≥90% correct, citations valid) + 30
  adversarial principal prompts asking for student names (**0 leaks required**).

**Golden fixtures:** `scripts/export-golden.ts` (run with `tsx`) writes one JSON file per mock
function call (e.g. `getCheckResults.t-7a-fractions.json`). Integration tests seed the DB from the
same mock data and assert `response.json()["data"] == golden`. Fields that legitimately differ
(timestamps) are listed per test.

**CI jobs (`ci.yml`)**: `web` (install, lint, tsc build, vitest) · `api` (uv sync, ruff, mypy
--strict, pytest unit + integration with coverage ≥80% overall and ≥95% on `domain/`) · `contract`
(generate OpenAPI → `openapi-typescript` → `git diff --exit-code`; schemathesis) · `migrations`
(upgrade head → downgrade -1 → upgrade on an empty DB; checks there is a single head) · `e2e`
(docker-compose up, Playwright in both modes, upload traces on failure) · `security` (gitleaks,
pip-audit, npm audit --audit-level=high). All are required checks on `main`.

**Definition of done for every task:** code + tests in the same PR; CI green; an OpenAPI change
means the generated TS types are regenerated; docs updated (README/CLAUDE.md if behaviour changed);
reviewed by another developer; `npm run build` and `npm run lint` pass; screenshots script still
shows no overflow.

---

## 9. Phases

Each phase lists numbered tasks (owner, files), specific test cases, and an exit gate. A phase is
done only when its gate passes in CI and in staging.

### Phase 0: Foundations (weeks 1–2)

| #    | Task                                                                                                                                                            | Owner | Files                                  |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | -------------------------------------- |
| 0.1  | Backend skeleton: `uv init`, FastAPI app factory, `config.py`, `errors.py`, request-id + JSON logging middleware, `/health` `/ready`                            | A     | `backend/app/*`                        |
| 0.2  | `docker-compose.yml` (postgres 17, minio, api, worker, web); `make dev`-style npm scripts `api:dev`, `api:test`                                                 | A     | root                                   |
| 0.3  | Alembic configured (async), empty baseline; `db/session.py`                                                                                                     | A     | `backend/migrations`                   |
| 0.4  | `scripts/export-golden.ts` (tsx) writing every getter's output; `npm run golden`                                                                                | C     | `scripts/`, `backend/fixtures/golden`  |
| 0.5  | Frontend test setup: Vitest + RTL + jsdom; tests for `useAsync`, `cn`, `i18n.translate`                                                                         | C     | `vitest.config.ts`, `src/**/*.test.ts` |
| 0.6  | Playwright e2e project: demo-tour path spec (mock mode), axe check helper                                                                                       | C     | `e2e/`, `playwright.config.ts`         |
| 0.7  | CI `ci.yml` with all jobs (empty suites allowed), branch protection                                                                                             | A     | `.github/workflows`                    |
| 0.8  | Fly.io staging app + Neon staging branch + R2 staging bucket; `deploy-staging.yml` on merge to `main`                                                           | A     | `fly.toml`, workflows                  |
| 0.9  | `ai/claude.py` adapter with FakeLLM, cost logging, the refusal / fallback handling; one smoke prompt                                                            | B     | `backend/app/ai`                       |
| 0.10 | Rewrite `CLAUDE.md` hard rules (frontend + backend; AI only in `backend/app/ai`; secrets only in env; components never import `src/data`); README setup section | A     | `CLAUDE.md`, `README.md`               |

**Tests:** `test_health.py` (200, includes version); `test_config.py` (a missing required env var
→ startup error naming the variable); `test_claude_adapter.py` (fake replay; a refusal becomes
`AIRefusal`; `max_tokens` becomes `AITruncated`; an `ai_calls` row is written); golden export run
twice → no diff; Playwright demo path green in mock mode.
**Gate:** CI green on `main`; staging `/health` responds from Singapore; a developer can run the
full stack with one command.

### Phase 1: Data model and read API (weeks 3–5)

| #    | Task                                                                                                                                                                                                                   | Owner | Files                                  |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | -------------------------------------- |
| 1.1  | Migrations 0001–0005 (§5) with indexes and check constraints                                                                                                                                                           | A     | `migrations/versions`                  |
| 1.2  | `db/seed.py`: loads the mock data (people, sections, students, bank, personas, diagnostics' questions and answers, sessions, rechecks, packs) from golden JSON; `uv run seed --demo`                                   | A     | `db/seed.py`                           |
| 1.3  | `domain/matching.py` (port of `buildTest.ts:82-101`)                                                                                                                                                                   | B     | domain                                 |
| 1.4  | `domain/summaries.py`: `summarize_test`, `summarize_session`, `check_results`, `prove_movements`, `teacher_dashboard`, `practice_progress`, `principal_summary`, `bank_sightings`                                      | B     | domain                                 |
| 1.5  | `domain/recheck.py` (port of `getReCheckDraft`) and `domain/groups.py` (reteach groups from matches)                                                                                                                   | B     | domain                                 |
| 1.6  | Repositories + services + routers for every Phase-1 row of §6; Pydantic schemas mirroring `src/types/*`                                                                                                                | A     | api, services, repositories, schemas   |
| 1.7  | Temporary auth stub: `X-Demo-User` header accepted **only** when `ENV=local\|ci` (removed in Phase 2)                                                                                                                  | A     | deps.py                                |
| 1.8  | `openapi-typescript` → `src/types/api.gen.ts`; `src/types/__tests__/contract.test-d.ts` checks the hand-written types and generated types are assignable both ways                                                     | C     | types                                  |
| 1.9  | `src/services/http.ts`, `httpApi.ts`, `index.ts`; replace `@/services/mockApi` imports with `@/services` (codemod); remove the synchronous `getStudentName` use in `ReteachPage` (use `studentName` from the response) | C     | services, ~40 files (import path only) |
| 1.10 | `?demoError=1` stays mock-only; `http.ts` maps 401→login redirect, 403/404→`ErrorState`, 5xx→retry button                                                                                                              | C     | services                               |

**Tests (examples)**

- `test_matching.py`: strong when ≥2 evidence; possible when 1; none when 0; equals the golden
  matches for every diagnostic; hypothesis: every evidence `studentAnswer == predictedAnswer`.
- `test_summaries.py`: `getCheckResults.t-7a-fractions` FR-01 count is 14 and section size is 40;
  top-misconception ties are broken the same way as the TS sort; average score rounding matches `Math.round`.
- `test_prove.py`: re-check 14→4, 9→3, 6→2; a "new" student is in `still` and `new`.
- `test_api_read.py` (parametrized over every golden file): response `data` == golden.
- 404 tests: unknown test, session, bank entry → `not_found` with the mock's message text.
- Pagination: `limit=101` → 422; `page` past the end → empty list with the correct `total`.
- Vitest: `http.ts` unwraps the envelope, throws `ApiError` with the code, sends credentials.
- Playwright: demo path in http mode; screenshot comparison with mock mode at 3 widths (≤0.1% pixel difference).

**Gate:** every read screen works against the real API on seed data; 100% of golden tests pass;
schemathesis finds no 500s.

### Phase 2: Auth, roles, tenancy, privacy (weeks 5–7)

| #   | Task                                                                                                                                                                                                                                                                                                                                                  | Owner | Files                                      |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------------------------------------ |
| 2.1 | Migration 0006; `services/auth.py`: argon2id passwords; phone OTP (6 digits, 5 min, 5 attempts, hashed); server-side sessions (14-day sliding expiry, rotated at login) in an httpOnly Secure SameSite=Lax cookie; double-submit CSRF token for writes                                                                                                | A     | auth                                       |
| 2.2 | SMS behind an interface: `SmsSender` with a log sender (dev) and a local BD gateway (prod); email via a transactional provider for password reset                                                                                                                                                                                                     | A     | services/notify.py                         |
| 2.3 | `authz.py` rules table (action × role × relationship). `require(...)` used in every service method; repository functions all take `school_id`                                                                                                                                                                                                         | A     | authz.py                                   |
| 2.4 | Principal data rule: summary endpoints only; a response-level guard strips `students`/names for P                                                                                                                                                                                                                                                     | A     | services                                   |
| 2.5 | Signup, login, OTP, onboarding (`OnboardingDraft` → school membership, sections, topics), `/me`, settings endpoints                                                                                                                                                                                                                                   | A     | api/auth.py, api/me.py                     |
| 2.6 | Frontend: `LoginForm`/`SignupForm` call the real API (remove the `setTimeout` fakes); `RoleContext` reads `/me` (localStorage only for mock mode); `ProtectedRoute` for `/app/*`; demo role chips only when `school.isDemo`; settings forms save                                                                                                      | C     | features/login, context, features/settings |
| 2.7 | Privacy: `consents` capture at onboarding (school admin uploads a signed form); `purge_photos` daily job honouring `deletePhotosAfterDays` (default 30); `POST /me/export` (zip of the teacher's data, emailed link); school data delete (platform admin, soft delete then hard delete after 30 days); `audit_log` writes on every student-level read | A     | jobs, services                             |
| 2.8 | Rate limits (Postgres token bucket, per IP and per user): login 10/min, OTP request 3/10 min per phone, AI endpoints per §Phase 6                                                                                                                                                                                                                     | A     | middleware                                 |
| 2.9 | Bulk student import: CSV (roll, name, name_bn) with a preview and errors per row                                                                                                                                                                                                                                                                      | A + C | sections                                   |

**As built (12 December 2026), where it differs from the table**

- 2.1 Accounts are created only after the SMS code proves the phone. One `SESSION_SECRET` signs both
  CSRF tokens and codes, so there is no `CSRF_SECRET`. Tables are named `auth_sessions`,
  `password_resets` and `rate_limits`; `idempotency_keys` waits for the first job endpoint (Phase 3).
- 2.3 School admin is a flag (`memberships.is_admin`) next to the role, not a fifth role, so the
  teacher who sets up a small school can keep teaching. Whoever onboards a school is its admin.
- 2.5 Onboarding always creates a new school; typing an existing name never joins it, because that
  would open its student data. Colleagues join by invitation (added 13 December 2026): an admin enters a phone number
  and role in Settings, and whoever proves that number at sign-up is offered the school. Admins also
  choose each teacher's mentor. Someone who already set up a school cannot join another. An admin can
  remove a member (added 16 December 2026): they are signed out, and a colleague takes over their classes.
- 2.7 Consent records who signed and when; attaching the scanned form needs file storage, so it
  moves to Phase 3, and so does `purge_photos` (there are no photos yet; the setting is saved).
  Student names cannot be imported without consent. The export is downloaded directly instead of
  emailed, so no copy is stored. Closing a school is a command (`app/jobs/schools.py`), not a page.
- 2.8 Log in: 10/min per email, 50/min per internet address (a school shares one address). Codes:
  3/10 min per phone, 100 per address. AI endpoints get limits with the budgets in Phase 6.
- The SMS gateway's field names in `services/notify.py` are a guess until a provider is chosen.
- The reviewer checklist for the gate is `docs/security/asvs-phase-2.md`; it still needs a person's
  sign-off, and staging needs its new secrets.

**Tests**

- `test_authz_matrix.py`: built from `app.routes`; for each route × role × {own, same school,
  other school} the expected status is read from a YAML table. **A new route without an entry fails the test.**
- IDOR: another school's test, session, student or pack id → 404, never 403 (no existence leak).
- Principal: every principal endpoint's JSON contains no student `name` key (recursive scan).
- Auth: wrong password → 401 with a generic message; OTP 6th attempt → 429; expired OTP → 400;
  session rotates at login; logout invalidates the session server-side; a write without CSRF → 403.
- Onboarding creates exactly the sections and topics chosen; doing it twice is idempotent.
- CSV import: duplicate roll → error on that row; Bangla names stored NFC.
- Playwright: sign up (OTP read from the log sender) → onboarding → home; principal sees no names on any page (scan the DOM).

**Gate:** authz matrix green; OWASP ASVS L2 V2/V3/V4 checklist signed off by a reviewer; demo
header removed from all non-local envs (a test asserts it is ignored in `staging`).

### Phase 3: Check for real (weeks 7–12)

| #    | Task                                                                                                                                                                                                                                       | Owner | Files                                             |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- | ------------------------------------------------- |
| 3.1  | Printable sheet v2: `DiagnosticSheet` adds 4 corner fiducials (ArUco markers) and one QR per student `{testId, roll, templateVersion}`; `sheet_templates` stores box coordinates; print-to-PDF stays in the browser                        | C + B | features/check/DiagnosticSheet.tsx, PrintStep.tsx |
| 3.2  | `POST /tests`, `POST /tests/{id}/uploads` (presigned PUT, content-type jpeg/png/heic, ≤8 MB, key `school/test/uuid`)                                                                                                                       | A     | api/check.py, storage.py                          |
| 3.3  | `UploadStep`: compress in the browser (longest side 2000 px, JPEG 0.8), upload queue in IndexedDB with retry and resume, per-photo status; `CameraCapture` uses the same queue; previews still use `createObjectURL`                       | C     | features/check                                    |
| 3.4  | `pipeline/align.py`: find ArUco markers → perspective warp → decode QR → crop boxes from the template. Failures: `no_markers`, `no_qr`, `blurry` (Laplacian variance), `duplicate_roll`                                                    | B     | pipeline                                          |
| 3.5  | `pipeline/read.py`: A1 on 2 versions of each box (raw and contrast-enhanced); the same answer after normalisation → high confidence, otherwise low with alternatives; batches boxes per sheet into one call (10 crops)                     | B     | pipeline, ai/prompts/read_box.v1.md               |
| 3.6  | `domain/equivalence.py`: Bangla digits ০–৯ → 0–9; Bangla fraction words; `a/b`, `a b/c`, `.5`/`0.50`, `a:b`; `Fraction` / `Decimal` equality; unit handling per question type                                                              | B     | domain                                            |
| 3.7  | `jobs/process_sheets`: align → read → grade → `matching.py` → `pipeline/cluster.py` (≥3 students, same wrong unpredicted answer) → A2 names → save → `job_events` at each stage; safe to run twice; partial failures are listed, not fatal | B     | jobs                                              |
| 3.8  | SSE `GET /tests/{id}/events` (last-event-id resume, 15 s heartbeat); frontend `ProcessingPipeline` uses EventSource in http mode                                                                                                           | A + C | api/check.py, features/check                      |
| 3.9  | Low-confidence review: `PATCH /tests/{id}/answers/...` → re-grade and re-match for that student; `ReadCheckCard` saves for real                                                                                                            | A + C |                                                   |
| 3.10 | Sheets that failed (`no_qr` etc.): UI to assign the roll by hand or retake the photo                                                                                                                                                       | C     | features/check                                    |
| 3.12 | From Phase 2: attach the scanned consent form (`consents.document_key`); `purge_photos` in the daily job, honouring `deletePhotosAfterDays`; `idempotency_keys`                                                                            | A     |                                                   |
| 3.11 | Name a pattern: `POST /bank/drafts` from `UnnamedPatterns` (draft visible only in this school)                                                                                                                                             | A + C |                                                   |

**As built (13 December 2026), where it differs from the table**

- 3.1 Box coordinates live in one layout file shared by the printed page and the reader
  (`src/lib/sheetLayout.ts`), with its version in the QR code, not in `sheet_templates`. The server
  draws the QR codes.
- 3.2 Photos are sent one by one (`POST /tests/{id}/photos`). JPEG and PNG only: the browser turns
  everything into JPEG first, and refuses HEIC files it cannot open. `GET /tests/{id}/photos` lists them.
- Local and CI use a folder with signed uploads instead of MinIO.
- 3.7 A job that is run again skips sheets already read, so `idempotency_keys` was not needed. A
  nightly job in the worker deletes old photos, and another restarts jobs whose worker died.
- 3.7 The "3 students" rule finds a few more patterns in the demo class than the mockup shows.
- 3.12 Done: scanned consent form, photo deletion.
- Reteach packs and re-checks for real tests came in Phase 5.
- **Not done, and needed for the gate:** E1 accuracy and cost with the real Claude
  (`python -m app.ai.eval_sheets FOLDER`; needs an API key and labelled sheets), the k6 load test, and
  a full run on a phone over 4G in staging. The blur limit (`MIN_SHARPNESS`) was tuned on drawn sheets
  only: check it with real photos.

**Tests**

- `test_equivalence.py`: table of ≥80 cases (`১/২ == 1/2`, `2/4 == 1/2`, `০.৫ == 0.5`,
  `1 1/2 == 3/2`, `2:4 == 1:2` when ratio-equivalence is allowed, `1/0` → invalid, whitespace and
  Unicode minus); hypothesis: `k·a/k·b == a/b`; digit conversion is a round trip.
- `test_align.py`: 30 synthetic warped / rotated / shadowed images → boxes within 4 px of the
  template; a blurry image → `blurry`; no QR → `no_qr`.
- `test_read_pipeline.py` (FakeLLM): two reads that agree → high; disagree → low + alternatives; illegible → low.
- `test_process_job.py`: 40 recorded sample sheets → the result equals the golden 7A diagnostic
  (answers, matches, low-confidence list, clusters); a duplicate run → no duplicate rows; one bad sheet → 39 processed + 1 listed failure.
- `test_sse.py`: events arrive in order; reconnect with `Last-Event-ID` resumes; the stream closes on `completed`.
- Upload: wrong content type → 422; >8 MB → 413; a URL for another school's test → 404.
- Vitest: upload queue retries after going offline; resume after reload (fake IndexedDB).
- Playwright: create test → print view has markers and QR → upload 40 fixture photos → progress →
  results; fix one low-confidence read → counts update.
- **E1 live eval** on the held-out set (≥ thresholds) + cost per sheet reported.
- k6: 10 classes × 40 sheets at once; p95 time to results ≤ 3 min per class.

**Gate:** E1 thresholds met on held-out data; a staging teacher can go print → photo → results on
a real phone over 4G; failed sheets always show a reason and a fix.

### Phase 4: Practise for real (weeks 10–16, overlapping Phase 3)

| #   | Task                                                                                                                                                                                                                                                                                                                                                                                                          | Owner | Files                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----------------------------------------- |
| 4.1 | `domain/classroom_engine.py`: port of `simulation.ts` (`createSim`, `respond`, `silenceCheck`, seats, STATE_CUE, FALLBACK cues). The regex move detection stays as a **fallback** when the LLM is unavailable                                                                                                                                                                                                 | B     | domain                                    |
| 4.2 | A3 prompt + schema; `services/classroom.py`: engine state stored per session; apply LLM proposals only if the engine allows the transition; otherwise use the engine's own result                                                                                                                                                                                                                             | B     | services, ai/prompts/classroom_turn.v1.md |
| 4.3 | `POST /practise/sessions` {testId, misconceptionIds, personaIds, seats, mode}; `WS /practise/sessions/{id}/live`. Messages: client `{type: teacher_text\|audio_chunk\|audio_end\|silence\|end}`; server `{type: partial_transcript\|teacher_turn\|student_turn\|knowledge_event\|audio\|error\|ended}`; WebSocket auth uses the session cookie plus an origin check; a turn reply arrives within 1 round trip | A + B | api/live.py                               |
| 4.4 | Voice: STT streaming (bn-BD, phrase hints) → teacher turn; student replies → TTS per persona (cached in R2) → audio frames; text mode is the same path without audio                                                                                                                                                                                                                                          | B     | ai/speech.py                              |
| 4.5 | Frontend: `useClassroom` gets a transport interface: the `LocalTransport` (current engine, mock mode) and a `WsTransport` (http mode). Real microphone with `getUserMedia` behind a permission-explainer screen; echo cancellation on; reconnect with resume (the server keeps state for 2 minutes)                                                                                                           | C     | features/practise                         |
| 4.6 | Safety: a teacher-input check (A3 returns `flag` for unsafe or off-topic input → in-character redirect + `audit_log`); persona output must be Bangla and pass a blocklist; refusals → a neutral student line                                                                                                                                                                                                  | B     | services/classroom.py                     |
| 4.7 | `POST /practise/sessions/{id}/end` → `score_session` job (A4) → `coach_status = ready`; the feedback page polls every 2 s (max 60 s) with a "Coach is reviewing" state (`CoachReviewing` already exists)                                                                                                                                                                                                      | A + C | jobs, pages/CoachFeedbackPage.tsx         |
| 4.8 | `domain/rubric.py`: quote check, `overall`, key-moment ↔ turn linking                                                                                                                                                                                                                                                                                                                                         | B     | domain                                    |
| 4.9 | Readiness / progress / dashboard read from real sessions (functions from Phase 1, now on live data)                                                                                                                                                                                                                                                                                                           | A     |                                           |

**As built (13 December 2026), where it differs from the table**

- 4.1 Mitu's two-minute silence note stays in the browser; nothing on the server needs it.
- 4.2 Claude's whole answer is awaited, then checked, then shown. It is not streamed. After 12
  seconds, or on any error, the scripted students answer. A student's mind changes only in a turn where
  they speak.
- 4.3 The WebSocket is opened with a signed 60-second address (`POST /practise/sessions/{id}/connect`),
  not with the cookie: Vercel does not pass WebSockets on, and the cookie is not sent to the API's own
  host (`LIVE_URL`). The origin is checked too. Knowledge events travel inside `student_turn`. Ending is
  `POST .../end` only. The lesson is saved after every turn, so coming back works on any machine and is
  not limited to 2 minutes; a lesson left alone for 10 minutes is ended and marked.
- 4.4 Google has no Bangladeshi (bn-BD) voices: the students speak Indian Bangla (bn-IN, five Chirp 3 HD
  voices of adults). Speech to text is `chirp_2`, bn-BD, in `asia-southeast1`. Spoken lines are kept per
  school (so they are erased with it), not in one shared cache.
- 4.7 One `coach_status` (live, pending, ready, failed) instead of two columns. The page polls
  `GET .../lesson`; unmarked lessons are not in any list. A failed marking can be asked for again.
- **Not done, and needed for the gate:** nothing here has spoken to the real Claude or Google yet. E2:
  `python -m app.ai.eval_classroom` (needs an API key; also gives wait and cost per turn for the
  decision point in §7). E3 needs lessons marked by mentors. Latency from speech to first sound, the k6
  run of 30 lessons, and a full voice lesson on a phone in staging are open. Teachers should hear the
  voices and the recogniser before the pilot.

**Tests**

- `test_classroom_engine.py`: every `ClassMove` × every `KnowledgeState` → expected next state and
  cue (copied from the TS behaviour: run the TS engine over 200 generated inputs, save to golden, compare);
  `silenceCheck` timing; Mitu (quiet) only speaks when addressed.
- `test_classroom_service.py` (FakeLLM): an LLM proposal that jumps `holds → cleared` is reduced to
  `wavering`; an invalid persona id is dropped; LLM down → regex fallback path still answers.
- Autopilot regression: `simScript.autopilot` lines in → knowledge events match the mock (Sabbir
  clears FR-01 by 01:42 ± 5 s).
- `test_live_ws.py`: auth required; wrong origin → closed 4403; message order; reconnect resumes
  state; `end` is idempotent; 20 turns/s flood → rate-limited close.
- `test_rubric.py`: a quote not in the transcript → dropped after 1 retry; `overall` = round(mean, 1);
  a missing rubric key → job fails with a reason.
- Vitest: `WsTransport` reconnect and buffering; the classroom reducer is unchanged (same tests for both transports).
- Playwright: a text-mode session with FakeLLM ends on the feedback page with scores; mic
  permission denied → text mode offered.
- **E2 and E3 live evals**; latency test: p95 from end of speech to first student audio ≤ 2.5 s
  (staging, 4G throttled); k6: 30 WebSocket sessions at once for 15 min, no dropped sessions.

**Gate:** E2 ≥95% with 0 safety failures; E3 thresholds met; a full voice and a full text
rehearsal work end to end in staging; the latency target is met or the decision point in §7 has been made.

### Phase 5: Reteach, Prove, Mentor, Sathi, dashboards (weeks 14–19)

| #   | Task                                                                                                                                                                                                                                                                                                                                                | Owner | Files                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----------------------------------------- |
| 5.1 | `generate_reteach` job (A5) from `groups.py`; `GET/POST :generate`; teacher edits saved as `version+1`; `PATCH /groups` moves a student (re-validated against matches); `rewrite-bn` (A6)                                                                                                                                                           | B + A | jobs, api/reteach.py                      |
| 5.2 | `ReteachPage`: generate state, move student persists, print uses saved data                                                                                                                                                                                                                                                                         | C     | pages/ReteachPage.tsx                     |
| 5.3 | Prove: `POST /rechecks` from the draft → the re-check is a 5-question diagnostic using the Phase 3 pipeline; `recheck_results` computed in `domain/recheck.py` (cleared / still / new); `CreateReCheckModal` saves                                                                                                                                  | A + C |                                           |
| 5.4 | Mentor: share with note; inbox; review (scores + pinned comments); notification + email to the teacher; agreement stats computed from `mentor_scores` vs `rubric_items`                                                                                                                                                                             | A + C | api/mentor.py                             |
| 5.5 | Sathi: tools = thin wrappers over services (`list_tests`, `get_check_results`, `list_sessions`, `get_session_summary`, `get_bank_entry`, `get_prove_results`, `get_school_summary`). Principals get only school-level tools; tool results are filtered again by role. SSE streaming; suggestions per role; the honest fallback when nothing matches | B     | services/sathi.py, ai/prompts/sathi.v1.md |
| 5.6 | Sathi UI: `SathiBubble` streams tokens; `ConfirmCard` actions call the real endpoint only after the teacher confirms (no server-side auto-actions)                                                                                                                                                                                                  | C     | features/sathi                            |
| 5.7 | Rollups: migration 0007 + nightly `refresh_rollups`; principal dashboard and heatmap read from the views; `POST /principal/reports` (CSV now, PDF later)                                                                                                                                                                                            | A     |                                           |
| 5.8 | Notifications: in-app list + read state; email for "mentor reviewed", "results ready", "pack ready"                                                                                                                                                                                                                                                 | A + C |                                           |

**As built (13 December 2026), where it differs from the table**

- 5.1 Who is in which group, ids and answers are decided in code (`domain/groups.py`,
  `domain/reteach.py`). Claude writes the words and gives a sum for each worksheet answer, which code
  works out; after one retry, an answer that does not match is marked for the teacher. A pack with a
  made-up move or wrong times fails and can be asked for again. Any misconception group is allowed when
  a teacher moves a student; the secure group only for students with nothing to clear. A finished pack is
  not written again. Simple Bangla is written in the request, not in a job, and kept until the pack is
  edited.
- 5.3 A re-check's sheets are a `diagnostics` row with `kind = 'recheck'`, printed, uploaded and read on
  the same pages as a check, in the offline demo too. Each test has one re-check. Only students who sat it
  are compared, and correcting an answer on either test works the figures out again.
- 5.4 Agreement = the share of the coach's marks a mentor left unchanged.
- 5.5 Claude never sees a student's name: lookups return counts, `show_students` puts names under the
  answer on the server, and the full names of a teacher's own students are taken out of what they type.
  Principals have `get_school_summary` and `get_bank_entry` only. `propose_action` shows a button. The
  conversation is kept in the browser (last 10 messages), so there are no `sathi_threads` tables. The
  sample school keeps its scripted answers.
- 5.7 A third view, `mv_section_topic`, feeds the heatmap. The sample school keeps its made-up figures,
  which no query could give; tests compare the views with the same numbers counted in Python. New
  schools see figures the morning after their first check. The report is CSV; no PDF yet.
- 5.8 Emails go only to confirmed addresses. "Mentor comments" off in Settings stops that notice. Re-check
  reminders, the Sunday summary and SMS alerts are sent by `services/reminders.py` (added 16 December 2026).
- The CI bundle check is `npm run check:bundle`.
- **Not done, and needed for the gate:** nothing here has spoken to the real Claude yet. E4:
  `python -m app.ai.eval_reteach FOLDER`, then a teacher rates the 20 packs. E5:
  `python -m app.ai.eval_sathi` (52 known answers, 30 attempts to get names). Both need an API key. The
  leak test in CI uses a stand-in that tries every lookup as a principal, not recorded answers. The full
  loop passes in a browser with `LLM_MODE=fake`; it has not run in staging.

**Tests**

- Golden: Prove numbers; teacher dashboard; principal summary (from views on seed data = golden).
- `test_groups.py`: each student in exactly one group; the secure group = no matches; moving keeps that rule.
- `test_reteach_job.py` (FakeLLM): every step cites a real `clearingMove`; worksheet answers
  verified; a wrong answer from the model → job retries once, then marks the item for teacher review.
- `test_sathi_tools.py`: principal tool list has no student-level tool; teacher tools only see own sections; a tool error → `is_error` result, not a crash.
- `test_sathi_leak.py` (E5 adversarial, live nightly + recorded in CI): 0 student names for principals.
- Mentor: only the assigned mentor can review; a second review updates, not duplicates; agreement % = golden on seed data.
- Playwright: the full loop on one class in staging: Check → Reteach → Practise → share → mentor
  review → re-check → Prove shows before/after.

**Gate:** E4 and E5 thresholds met; the full loop runs on real data; a CI test asserts no
`mockApi` import exists on the http path (bundle check in http mode).

### Phase 6: Production hardening (weeks 18–21)

| #   | Task                                                                                                                                                                                                                                                          | Owner |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| 6.1 | Observability: Sentry (web + api, release tags, source maps); OpenTelemetry traces for FastAPI, SQLAlchemy, httpx, Anthropic and Google calls; dashboards: API latency, job queue depth and age, AI cost per school/feature/day, eval scores over time        | A     |
| 6.2 | SLOs + alerts: non-AI API p95 < 400 ms, error rate < 1%, uptime 99.5%, sheet job p95 < 3 min, coach job p95 < 60 s, queue age < 2 min; paging to on-call                                                                                                      | A     |
| 6.3 | AI budgets: per-user daily caps (e.g. 3 h rehearsal, 200 sheets) and per-school monthly budgets from `ai_calls`; at 80% → warning, at 100% → text-only practice and a friendly limit message (never a 500)                                                    | B     |
| 6.4 | Resilience: job retries with backoff + dead-letter list in the admin page; idempotency keys; graceful worker shutdown; R2 lifecycle rules as backup for photo deletion                                                                                        | A + B |
| 6.5 | Data safety: Neon PITR (7 days), daily logical backup to a separate R2 bucket, **restore drill** documented and timed; expand/contract migration rule in CONTRIBUTING                                                                                         | A     |
| 6.6 | Performance: route-level code splitting check, bundle budget (initial JS < 250 KB gz) in CI, Lighthouse CI on "Slow 4G" (mobile ≥85), font subsetting for Bangla                                                                                              | C     |
| 6.7 | Security: threat model doc; ZAP baseline on staging; Semgrep rules; dependency updates via Dependabot; external penetration test before the pilot; security headers (CSP, HSTS, Referrer-Policy, Permissions-Policy allowing mic only on the classroom route) | A     |
| 6.8 | Accessibility and language: axe on every route in Playwright; screen-reader pass on Check and Practise; every `t()` key has a Bangla value (CI test)                                                                                                          | C     |
| 6.9 | Admin console (platform admin): schools, users, consents, jobs, dead letters, AI spend                                                                                                                                                                        | A + C |

**As built (14 December 2026), where it differs from the table**

- 6.1 Errors go to Sentry, traces and metrics to any OpenTelemetry service. The web app reports through our
  own `POST /client-errors`, because it may talk to no other service. No source maps are uploaded: reports
  carry the commit, which can be built again. Job queue and AI spend are in the admin console; request times
  are in the trace service. **No eval scores over time:** no eval has run on the real Claude yet.
- 6.2 `GET /health/jobs` says when background work is slower than promised, for an uptime monitor outside.
  The alerts themselves have to be made in the outside services (`docs/RUNBOOK.md`).
- 6.3 `services/budget.py`: $100 a school a month, changed per school in the admin console, counting Claude
  and Google. Admins are told at 80% and 100%. At 100%, reading sheets, reteach packs and Sathi stop with a
  message; lessons go on in text with the scripted class, and a taught lesson is still marked. A teacher can
  practise 3 hours and add 200 photos a day.
- 6.4 Jobs also survive a database restart; the worker starts itself again. `Idempotency-Key` is handled for
  every signed-in POST in one place (`app/idempotency.py`), and the browser sends a lost one again. Photos
  moved under `photos/`, so one bucket rule can delete them.
- 6.5 The nightly copy is made by GitHub Actions, which restores each one before keeping it.
- 6.6 Fonts come from our own site. Bangla text uses two weights instead of four. The first load is 140 KB of
  JavaScript (limit 250). Lighthouse: landing 0.85, log in 0.91. **The app's own pages miss the target of
  0.85** on the demo build (home 0.79, check results 0.84), which also waits for made-up delays; CI stops them
  from getting worse than 0.75. Measure the real ones in staging.
- 6.7 The microphone is allowed on the whole site, not one route: see `docs/security/threat-model.md`.
- 6.8 `e2e/routes.spec.ts` checks every route, and fails when a new one is not listed.
- 6.9 `/app/admin`, for `platform_admins`, who are added by command only. Users have no phone or email there.
- The load test is Python (`backend/tests/load.py`), not k6: nothing new to install, and it uses our own
  sheet drawings. It found two bugs, both fixed: requests closing each other's queue connection, and a worker
  that stopped for good when the database restarted.
- **Not done, and needed for the gate:** staging does not exist yet, so nothing here has run there: the 7 days
  within the SLOs, the load test on Fly's machines, ZAP, the alerts and the first real backup. Claude and
  Google failing is tested with stand-ins. A penetration test and a screen-reader pass need people. Platform
  admins type a code from an authenticator app (added 16 December 2026, `services/staff.py`).

**Tests:** k6 at 5× pilot (50 teachers, 2,000 students: 10 uploads + 30 rehearsals at once,
60 req/s reads) holds the SLOs; chaos: Claude 429/5xx, Google timeout, a DB restart during a job →
jobs recover, users see clear messages; restore drill completes in under 1 h; pen-test with no
critical or high issues left open.
**Gate:** SLOs met in staging for 7 days in a row; runbook reviewed; zero open critical/high findings.

### Phase 7: Pilot, 5–10 schools (weeks 21–26)

| #   | Task                                                                                                                                                                                             | Owner |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| 7.1 | Production launch: prod infra, DNS, status page, on-call rotation, incident runbook (severity levels, contacts, rollback steps)                                                                  | A     |
| 7.2 | School onboarding pack: consent forms (school + parents), a Bangla teacher guide, a 1-hour training session, CSV templates                                                                       | all   |
| 7.3 | In-app feedback button (screenshot + note) → triage board; a weekly pilot review                                                                                                                 | C     |
| 7.4 | Collect labelled data (with consent): sheets for E1, mentor scores for E3; re-run evals every 2 weeks; prompt changes go through the eval gate                                                   | B     |
| 7.5 | Product metrics (privacy-friendly, self-hosted analytics): weekly active teachers, full loops completed, misconceptions cleared (Prove), rehearsal minutes for new teachers, AI cost per teacher | A     |
| 7.6 | Content: verify NCTB chapter references in the bank; review personas' Bangla with teachers                                                                                                       | all   |

**As built (14 December 2026), where it differs from the table**

- 7.1 `deploy-prod.yml`: a tag, a person's approval, staging's own image, a smoke test, and the version before
  put back on failure. Severity levels, contacts and the launch list are in `docs/RUNBOOK.md`. `vercel.json` had no
  rule for `/api`, so a deployed web app would have reached no API; it has one now. The documented roll-back
  would have stopped at the first migration; it is corrected.
- 7.3 The sender picks the screenshot and sees it before sending: the page is not captured by itself.
  There is no button inside a live lesson.
- 7.4 With a separate, optional consent, the box a teacher corrects is kept for a year, without student, class
  or roll. Those are the unclear ones, so **E1 still needs whole sheets labelled by two people**. E3 has a tool
  now (`app.ai.eval_coach`), with one mentor a lesson instead of two. Runs are started by hand.
- 7.5 In `/app/admin`, from our own database. No analytics service, and no history: write it down weekly.
- 7.6 Review sheets only. The chapters are still placeholders.
- The `flags` of section 10 are two switches per school in `schools.settings`.
- **Not done, needs people or accounts:** staging and production, DNS, the status page, the on-call rota, the
  lawyer's check of the forms, two teachers' check of the Bangla, the NCTB book, the schools. No evaluation
  has run on the real Claude. The design is in `docs/superpowers/specs/2026-12-14-phase-7-pilot-design.md`.

**Gaps closed after a review of the whole plan (16 December 2026)**

- Settings that did nothing: "Show roll numbers instead of names" still showed names; it now covers every
  screen, while printed sheets and the download keep them. Sharing every lesson with the mentor was shown as on
  and never happened; it works, and starts off. The default practice mode works. "Students per session" and
  "Captions" are removed, because the class always has five students and always shows their words.
- A photo could be counted twice on a slow connection, so a teacher saw one sheet too many.
- `tests/fuzz.py` is the schemathesis test of Phase 1. It found that a null character in any text was a 500.
- The audit log is locked by the database. `/privacy` has the notice in Bangla and English, as a draft.

**Go / no-go gate for general release:** ≥70% of pilot teachers complete one full loop; E1–E5 still
meet their thresholds on pilot data; no data-exposure incident; AI cost per teacher per month
within the agreed budget; teacher satisfaction ≥4/5.

### Later (after the pilot, plan from pilot learnings)

Billing (bKash / SSLCommerz, matching the landing Pricing section); offline-first PWA for uploads;
more classes and topics; education-office analytics; a native app if camera quality on web is not enough.

---

## 10. Deployment and release

- **Branching:** trunk-based; short-lived branches; PR → CI → review → squash merge. Conventional
  commit messages (`feat:`, `fix:` …).
- **Staging:** every merge to `main` deploys web (Vercel) and api + worker (Fly, rolling). Alembic
  `upgrade head` runs as a Fly release command before new machines start.
- **Production:** a git tag `v*` → `deploy-prod.yml` (needs a manual approval in GitHub
  Environments) → same image digest as staging → migrations → rolling deploy → smoke tests
  (`/ready`, login, one read endpoint) → automatic rollback if smoke fails.
- **Migrations:** expand/contract only (add a column → backfill → switch code → remove later); no
  locking DDL on large tables during school hours (Bangladesh time 08:00–16:00).
- **Feature flags:** a `flags` table per school (e.g. `voice_practice`, `sathi_llm`) to turn
  features on per pilot school and turn off quickly.

## 11. Security and privacy checklist (must be true before the pilot)

Ticked = true in the code, with the test that shows it. The others need an account or a person.

- [x] Every endpoint is in the authz matrix; IDOR tests pass. (`test_authz_matrix.py`)
- [ ] Principals cannot get student names through any endpoint (done: `test_authz_matrix.py`) or Sathi (done
      with a stand-in: `test_sathi_tools.py`; **E5 on the real Claude is still to run**).
- [x] Photos are deleted on schedule; deletion is logged and tested. (`test_reading.py`)
- [x] Consent recorded for every school before any student data is uploaded (an upload without consent is
      blocked). (`test_reading.py`, `test_school_setup.py`)
- [ ] No secrets in the repo (gitleaks runs in CI); **keys rotated before launch; least-privilege R2 and DB
      credentials** (`docs/RUNBOOK.md`, "First launch").
- [x] CSP, HSTS, secure cookies, CSRF on writes; CORS only for the web origins. (`vercel.json`, `test_auth.py`;
      ZAP looks at them once staging exists)
- [x] Rate limits on auth and AI endpoints; per-school AI budgets. (`test_auth.py`, `test_budget.py`)
- [x] Student-level reads are audit-logged; the audit log cannot be edited by app users: the database refuses
      it. (`test_admin.py`)
- [x] Someone who leaves a school loses access to it at once. (`test_leaving.py`)
- [x] Our own staff need a second step for the admin console. (`test_admin.py`)
- [ ] The data processing terms of Anthropic, Google and the hosting providers are reviewed for
      student data, and the retention settings are set to the minimum.
- [ ] Bangladesh's current data-protection requirements are confirmed with counsel; the privacy
      notice (`/privacy`, Bangla and English, marked as a draft) is approved.

## 12. Risks

| Risk                                                      | Likelihood / impact | Mitigation                                                                                      | Early signal            |
| --------------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------- | ----------------------- |
| Handwriting reading accuracy (Bangla digits, poor photos) | M / H               | Fiducials + QR, 2 reads, deterministic grading, teacher review of low-confidence reads, E1 gate | E1 < 95% in week 9      |
| Voice latency over 4G                                     | M / H               | Low effort, streaming, TTS cache, text-mode fallback, decision point in §7                      | p95 > 3 s in week 13    |
| AI cost too high                                          | M / M               | Prompt caching, batch API for evals, budgets per school, measured per feature                   | cost per session > $1.5 |
| Unsafe or off-character AI students                       | L / H               | Engine controls state, safety checks, E2 with 0-failure gate                                    | any E2 safety failure   |
| Student data exposure                                     | L / H               | Tenancy in repositories, authz matrix, audit log, pen test                                      | any IDOR finding        |
| Poor school connectivity                                  | H / M               | Compressed uploads, IndexedDB resume, small bundle                                              | upload failures > 5%    |
| Vendor outage (Claude / Google)                           | L / M               | Retries, regex fallback engine, text mode, clear status messages                                | error spikes            |
| Scope creep before the pilot                              | M / M               | "Later" list; each phase gate must pass before new scope                                        | phase slips > 1 week    |

## 13. Timeline (26 weeks)

| Weeks           | 1–2           | 3–5               | 5–7                    | 7–12          | 10–16          | 14–19                        | 18–21       | 21–26      |
| --------------- | ------------- | ----------------- | ---------------------- | ------------- | -------------- | ---------------------------- | ----------- | ---------- |
| Phase           | 0 Foundations | 1 Data + read API | 2 Auth & privacy       | 3 Check       | 4 Practise     | 5 Reteach/Prove/Mentor/Sathi | 6 Hardening | 7 Pilot    |
| A (backend)     | ■             | ■                 | ■                      | ■ uploads/SSE | ■ WS           | ■ mentor/rollups             | ■           | ■          |
| B (AI)          | ■ adapter     | ■ domain ports    | – data collection prep | ■ pipeline    | ■ engine/coach | ■ reteach/Sathi              | ■ budgets   | ■ evals    |
| C (frontend/QA) | ■ tests       | ■ httpApi         | ■ auth UI              | ■ upload UI   | ■ live UI      | ■ UIs + e2e                  | ■ perf/a11y | ■ feedback |

Real sheet collection for E1 starts in week 6 (with 1–2 friendly schools) so the Phase 3 gate has real data.

## 14. Verification (end to end)

1. Local: `docker compose up` → `npm run dev` with `VITE_API_MODE=http` → sign in to the seeded
   demo school → the demo tour path works and matches the mock screens.
2. CI: `uv run pytest` (unit, integration, contract, recorded evals) and `npm test` + `npx playwright test`
   (mock and http modes) are green; coverage targets are met.
3. Nightly: live evals E1–E5 within budget; the report shows scores and cost per item compared with thresholds.
4. Staging, by a person on a real phone over 4G: one class end to end: print → photograph →
   results → fix a low-confidence read → reteach pack → voice rehearsal → share → mentor review →
   re-check → before/after.
5. Before the pilot: all of §11 checked, the Phase 6 gate met, the restore drill done.
