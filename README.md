# Hlx Talent CRM

Internal ATS for Hlx's own hiring. Node.js + Express + SQLite, session-based login, two accounts (Lauren + manager).

## Local setup

```bash
npm install
cp .env.example .env        # edit SESSION_SECRET before deploying anywhere real
npm run seed                 # creates the two user accounts (see scripts/seed-users.js for temp passwords)
npm start
```

Visit `http://localhost:3000` — you'll be redirected to `/login`.

Temp passwords are set in `scripts/seed-users.js` (or override via `LAUREN_TEMP_PASSWORD` / `NIMA_TEMP_PASSWORD` env vars before running `npm run seed`). Re-run `npm run seed` any time to reset a password.

## Project layout

- `server/index.js` — Express app entry point, session config, static file serving
- `server/db/index.js` — SQLite schema (better-sqlite3, file-based DB)
- `server/routes/auth.js` — login/logout/session endpoints
- `server/routes/api.js` — REST API for roles, candidates, candidate notes, general notes
- `server/middleware/auth.js` — session guard for all app/API routes
- `public/` — static frontend (login page + single-page app, vanilla JS, no build step)
- `scripts/seed-users.js` — creates/updates the two login accounts

## Deploying to Render (free tier)

1. Push this repo to GitHub.
2. On [render.com](https://render.com), create a new **Web Service** from the repo.
3. Build command: `npm install`. Start command: `npm start`.
4. Add environment variables:
   - `SESSION_SECRET` — a long random string
   - `DB_PATH` — `/var/data/hlx-crm.sqlite` (requires a Render **persistent disk** mounted at `/var/data`, since the free filesystem is ephemeral and resets on redeploy)
   - `NODE_ENV` — `production`
5. Add a free persistent disk (Render dashboard → Disks) mounted at `/var/data` so the SQLite file survives redeploys.
6. Deploy. Once live, SSH/shell into the instance (or run a one-off job) to run `npm run seed`.
7. Visit the live URL, confirm login works for both accounts.

## Deploying to Railway (free tier)

1. Push this repo to GitHub, create a new Railway project from it.
2. Railway auto-detects Node and runs `npm install` + `npm start`.
3. Add a **volume** mounted at e.g. `/data` and set `DB_PATH=/data/hlx-crm.sqlite` so the database persists across deploys.
4. Set `SESSION_SECRET` and `NODE_ENV=production` in the Railway environment variables.
5. Use Railway's shell (or a one-off run) to execute `npm run seed` once, then visit the deployed URL.

## Notes

- This is a like-for-like rebuild of the original Claude-artifact version of the CRM: same data model, same stages/statuses, same branding — now backed by a real database and real login instead of a shared link.
- No self-service password reset yet — re-run the seed script with new env vars to rotate a password.
