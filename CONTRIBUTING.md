# Contributing

Read `CLAUDE.md` first: it has the hard rules, the folders and the commands.

## Every change

- A short-lived branch, a pull request, green CI, and a review by another developer.
- Code and its tests in the same pull request. After a change to an API response: `npm run api:types`.
- Commit messages: `feat:`, `fix:`, `docs:`, `chore:` and so on.

## Database migrations: expand, then contract

While we deploy, old and new code run side by side on one database. So a migration must never break
the code that is running now:

1. **Expand.** Add the new column or table. It is nullable, or has a server default.
2. **Deploy** code that writes both the old and the new place, and fill in the old rows.
3. **Deploy** code that reads only the new place.
4. **Contract.** In a later release, drop the old column.

Never rename or drop something in the same release that stops using it.

On tables that have data:

- Create an index with `postgresql_concurrently=True`, in an `autocommit_block()`.
- Add a constraint as `NOT VALID`, and validate it in a second statement.
- Do not run migrations in school hours (08:00 to 16:00 in Bangladesh).

Every migration needs a working `downgrade()`: CI runs up, down and up again. A view changes with a new
migration that drops and creates it (`backend/app/db/views.py`).

## Prompts

Never edit a released prompt (`backend/app/ai/prompts/<name>.v<N>.md`). Add the next version, and run its
evaluation. The old and the new result go in the pull request, and a worse one is not released. For reading
sheets and for the coach, run the "Quality checks" workflow on the branch: it uses answers and lessons of
pilot schools that agreed to it. It costs real money.

## Dependencies

Dependabot opens the updates. Adding a new one needs a reason in the pull request. No SDKs of other AI
or backend-as-a-service vendors.
