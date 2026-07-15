# InternHub — Internship Prep Dashboard

A self-hosted full-stack dashboard for managing an internship search:

- **Job Feeds** — aggregates open-source internship listing feeds (SimplifyJobs
  Summer 2026 Internships and New Grad Positions GitHub repos) into Postgres,
  with search, filtering, and one-click "track" into your pipeline.
- **Interview Pipeline** — CRUD kanban board for applications
  (Saved → Applied → OA → Phone → Onsite → Offer / Rejected) with stage history.
- **Spaced Repetition** — track LeetCode problems, system-design topics, and
  behavioral stories; grade recall 0–5 and the **SM-2 algorithm** schedules the
  next review.

## Architecture

Three Docker containers:

| Container  | Stack                                   | Role                                     |
|------------|-----------------------------------------|------------------------------------------|
| `frontend` | React 18 + Vite, served by NGINX        | SPA + reverse proxy for `/api/*`          |
| `backend`  | Node 20 + Express                       | JWT auth layer + REST API + feed poller   |
| `db`       | PostgreSQL 16                           | Persistent storage (named volume)         |

Only the frontend container publishes a host port; NGINX proxies `/api/` to the
backend over the internal Docker network, and the backend talks to Postgres the
same way.

## Quick start

Requires Docker Desktop.

```sh
cp .env.example .env
# edit .env — set POSTGRES_PASSWORD and JWT_SECRET to long random strings
docker compose up --build -d
```

Open <http://localhost:8080>, register an account, and hit **Refresh feeds** on
the Job Feeds page (the backend also auto-refreshes every `FEED_REFRESH_HOURS`).

## API overview

All routes are under `/api` and (except auth + health) require
`Authorization: Bearer <token>`.

- `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me`
- `GET|POST /api/applications`, `PUT|DELETE /api/applications/:id`
- `GET|POST /api/reviews`, `PUT|DELETE /api/reviews/:id`,
  `POST /api/reviews/:id/grade` `{ quality: 0-5 }` (SM-2 reschedule)
- `GET /api/feeds` (`?q=&source=&limit=&offset=`), `GET /api/feeds/sources`,
  `POST /api/feeds/refresh`, `POST /api/feeds/:id/track`
- `GET /api/stats` — dashboard aggregates

## Local development (without Docker)

Run Postgres somewhere, then:

```sh
cd backend && npm install
DATABASE_URL=postgres://... JWT_SECRET=dev-secret npm run dev

cd frontend && npm install
npm run dev   # Vite dev server on :5173, proxies /api to :4000
```

## Notes

- Feed sources are defined in
  `backend/src/services/feedAggregator.js` — add more open-source feeds there.
- The Postgres data lives in the `pgdata` named volume; `docker compose down -v`
  wipes it.
