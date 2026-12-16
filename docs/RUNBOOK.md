# Runbook

For whoever is on call. Commands run from `backend/`; on Fly, first `fly ssh console -a <app>`.

## What we promise (SLOs)

| Promise                                      | Measured by                                 | Page when                            |
| -------------------------------------------- | ------------------------------------------- | ------------------------------------ |
| The site is up 99.5% of a month              | Uptime monitor on `GET /api/v1/ready`       | It fails twice in a row, 1 min apart |
| Non-AI requests: 95% within 400 ms           | Trace service, `http.server` duration       | Over 400 ms for 10 min               |
| Fewer than 1% of requests fail               | Trace service, share of 5xx answers         | Over 1% for 5 min                    |
| Reading a class: 95% within 3 min            | Uptime monitor on `GET /api/v1/health/jobs` | It fails twice in a row, 1 min apart |
| Marking a lesson: 95% within 60 s            | the same                                    | the same                             |
| No job waits over 2 min, a worker is running | the same                                    | the same                             |

`/health/jobs` answers 503 with the reason in `error.message`. The limits are in `app/services/slo.py`.

In the trace service, leave `/sathi/messages`, `/rewrite-bn`, `/events` and `/live` out of the 400 ms
alert: they wait for Claude, or stay open.

**One-time set-up**

1. Sentry: a project, with its address in `SENTRY_DSN`. Alert on every new issue. It gets the errors of the
   API, the worker and the web app (which reports through `POST /client-errors`).
2. A service that takes OpenTelemetry (Grafana Cloud, for example): `OTEL_EXPORTER_OTLP_ENDPOINT` and
   `OTEL_EXPORTER_OTLP_HEADERS`. Make the two alerts above, and a panel of p95 per route.
3. An uptime monitor outside Fly and Vercel, on the two addresses above, that pages the person on call.

Job queue, failed jobs and AI spend per school, feature and day: **`/app/admin`**, for platform admins.

```
python -m app.jobs.schools add-admin USER_ID      # USER_ID: "signed in user ..." in the log
python -m app.jobs.schools remove-admin USER_ID   # the day they leave the team
```

## When something is wrong

Every answer has an `x-request-id`. Search the logs and Sentry for it.

| What you see                       | What to do                                                                                                                                                 |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/ready` is 503                    | The database. Check Neon's status. The API and the worker reconnect by themselves; jobs that were cut off start again within 5 minutes.                    |
| "no worker is running"             | `fly status`, then `fly machine restart` on the worker. Its log says why it stopped.                                                                       |
| "... has waited N s"               | Claude may be slow (status.anthropic.com), or a big school came at once: `fly scale count worker=2`.                                                       |
| Failed jobs in `/app/admin`        | Read the error in Sentry, fix the cause, then **Run again**. Teachers can also try again themselves.                                                       |
| "used its AI budget"               | Look at the spend. If it is real use, raise the school's budget in `/app/admin`: it works at once.                                                         |
| Claude is down                     | Jobs try 5 times over about 6 minutes, then fail with a message. Lessons go on with the scripted class. Nothing to do; run failed jobs again afterwards.   |
| Google is down                     | Lessons go on in text: students are silent, and teachers are asked to type.                                                                                |
| A browser error without file names | Its `web_version` is the commit. `git checkout` it, `npx vite build --sourcemap`, and look the position up.                                                |
| Student data may have been exposed | **Highest severity.** Take the route offline (roll back, below), keep the logs and `audit_log`, tell the project lead at once, and do not delete anything. |

**Trouble at one school only:** turn off voice practice or Sathi for it in `/app/admin`. It works at once;
lessons go on in text.

**Roll back:** `fly releases -a <app> --image`, then
`fly deploy --config <its file> --image <the one before> --skip-release-command`. Without that last flag the
older code tries to migrate, does not know the newer migration, and the roll-back stops. On Vercel:
Deployments, then Promote the one before. Migrations only add things (`CONTRIBUTING.md`), so the older code
works on the newer database. Never `alembic downgrade` in production.

## Who may open the admin console

1. `python -m app.jobs.schools add-admin USER_ID` prints an address that starts with `otpauth://`. Make a QR code
   of it **on your own computer**, never on a website, or type its secret into an authenticator app.
2. In `/app/admin` the person types the app's 6-digit code. It opens for 12 hours, in that browser only.
3. Lost phone: `remove-admin`, then change `SESSION_SECRET`, because each secret is worked out from it. After
   any change of `SESSION_SECRET`, run `add-admin` again for everyone.

## Incidents

| Level | What it is                                                       | Start within       | Tell the schools                       |
| ----- | ---------------------------------------------------------------- | ------------------ | -------------------------------------- |
| 1     | Student data may have been seen by someone else, or is lost      | 15 minutes, always | The lead phones the head teacher today |
| 2     | Nobody can sign in, or sheets cannot be read, in school hours    | 30 minutes         | Status page, and a text to the admins  |
| 3     | One school or one feature is broken, and there is a way round it | The same day       | Only who reported it                   |
| 4     | Looks wrong, nothing is lost                                     | The weekly review  | No                                     |

School hours are 08:00 to 16:00 in Bangladesh, Sunday to Thursday.

1. One person leads, and writes down the time of each step. In doubt, take the higher level.
2. Stop the harm first (a switch, a roll-back), then look for the cause.
3. Level 1: keep the logs and `audit_log`, and delete nothing. The lead decides with a lawyer who must be told.
4. Within a week, write below what happened, why, and what changes, with a name and a date. No blame.

**Contacts. Fill these in before the first school starts.**

| Who                               | Name | Phone |
| --------------------------------- | ---- | ----- |
| On call this week, and the backup |      |       |
| Project lead (level 1, always)    |      |       |
| Lawyer                            |      |       |
| SMS gateway support               |      |       |

| Date | Level | What happened | Lasted | What changes |
| ---- | ----- | ------------- | ------ | ------------ |
|      |       |               |        |              |

## First launch

Staging first: everything here needs it, and Phase 6's gate (7 days within the promises above) runs there.

1. Fly: make the apps `shikkhok-api-staging` and `shikkhok-api`, and set the secrets named at the top of
   each `backend/fly.*.toml`. **Production has its own database, bucket and keys.**
2. Vercel: one project per address, with `VITE_API_MODE=http`. `vercel.json` sends `/api` to the production
   API only on the production address; every other address, previews too, gets staging. With an address of
   your own, change it there (twice), and `WEB_URL` and `ALLOWED_ORIGINS` in `fly.production.toml`.
3. Both buckets: private, PUT allowed from the web address, and the rule under "Photos".
4. Make a school called "Smoke test" in production, with one principal and no teachers, for
   `scripts/smoke.sh`. A school without teachers is not counted in the pilot figures.
5. Status page: a hosted one, outside Fly and Vercel, watching the addresses under "What we promise".
6. Run the restore drill and the list in `docs/PRODUCTION_PLAN.md` section 11.

**Known limit:** the API sees Vercel's address, not the teacher's, so limits per internet address are shared
by everyone (50 log-ins a minute, 100 SMS codes in 10 minutes), and the audit log has that address. Enough for
10 schools; stagger the trainings.

## Backups

Two, independent of each other:

1. **Neon history, 7 days.** For a mistake of today. In the Neon console: make a branch from a moment just
   before it, check it, and point `DATABASE_URL` at it (its **direct** address).
2. **A nightly copy in another bucket** (`.github/workflows/backup.yml`). For losing Neon. The workflow
   restores every copy into an empty database before it keeps it, and fails if that takes over an hour.

**Set-up**

1. Neon: set the history to 7 days. Make a user that can only read: `create role backup login password ...;
grant pg_read_all_data to backup;`
2. R2: a private bucket `shikkhok-backups`, and a token that can write to that bucket only.
3. Delete copies after 30 days, so an erased school does not stay in them for longer:
   `npx wrangler r2 bucket lifecycle add shikkhok-backups old --expire-days 30`
4. GitHub: the `backup` environment with the secrets named at the top of the workflow, then the variable
   `BACKUP_ENABLED=true`. Run it once by hand.

**Restore from the nightly copy**

1. Make an empty database. `scripts/restore-drill.sh 2026-12-14.dump "$NEW_DATABASE_URL"` fills and checks it.
2. `fly secrets set DATABASE_URL=...`, which restarts the app. Check `/ready` and log in.
3. Close again every school that was closed after the copy was made (`python -m app.jobs.schools delete
SCHOOL_ID`), then run `python -m app.jobs.schools daily`, so nothing erased stays alive again.
4. Ask in the admins' group who withdrew from quality checks since the copy: their consent is back too.
   The pictures are not in the copy.

**Drill log.** Do one with production data before the pilot, and every three months.

| Date       | Data                         | Time | By                      |
| ---------- | ---------------------------- | ---- | ----------------------- |
| 2026-12-14 | Local test data (23 schools) | 1 s  | Local run of the script |

## Photos

The nightly job deletes photos after the days each school chose (30 at most). The bucket is the safety net:
anything under `photos/` goes after 37 days, even if our job is broken.

`npx wrangler r2 bucket lifecycle add <bucket> photos photos/ --expire-days 37`

Consent forms and voices are outside `photos/` and are not touched. Nor are `feedback/` (screenshots, 30 days)
and `quality/` (answer boxes of schools that agreed, a year): the nightly job deletes those. Safety nets:
`--expire-days 37` for `feedback/` and `--expire-days 372` for `quality/`.

## Load test

`tests/load.py` is five times the pilot: 50 teachers, 2,000 students, 60 reads a second, 10 classes of 40
photos at once, and 30 lessons. How to run it is at the top of the file.

| Date       | Where                                 | Reads p95 | Slowest class | Lessons kept | Errors |
| ---------- | ------------------------------------- | --------- | ------------- | ------------ | ------ |
| 2026-12-14 | One laptop, made-up AI answers, 3 min | 21 ms     | 14 s          | 30 of 30     | 0      |

It says nothing about how long Claude and Google take, or about Fly's smaller machines: run it in staging.
