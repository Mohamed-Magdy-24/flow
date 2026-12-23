# Running this release

Two ways to run it: Docker Compose (one command, the way the release ships) and from source (for a
development machine). A fresh installation starts empty: no document types, no cycles, no accounts.
Nothing demo-shaped exists unless it is asked for.

Ports:

| What | Where |
| --- | --- |
| Web app | http://localhost:8080 |
| API | http://localhost:8080/api/v1 (through the web container) or http://localhost:3000/api/v1 when run from source |
| Database | port 5432 inside the Compose network, not published |

## 1. Docker Compose

```bash
git clone https://github.com/Mohamed-Magdy-24/flow.git
cd flow
cp .env.example .env
```

Open `.env` and set these five values:

```bash
POSTGRES_PASSWORD=<any strong password>
JWT_ACCESS_SECRET=<openssl rand -hex 32>
SETUP_CODE_FILE=/tmp/flow-setup-code
COOKIE_SECURE=false      # only because this runs on http://localhost
CORS_ORIGINS=http://localhost:8080
```

Then:

```bash
docker compose up -d --build
docker compose ps                     # api and web should read "healthy"
```

The `migrate` container runs the migration chain once and exits; the API waits for it. First start
takes a couple of minutes (images build once).

## 2. From source

Needs Node 20 or newer. The backend ships an embedded Postgres, so no database server is needed.

```bash
cd backend
cp .env.example .env      # DATABASE_URL already points at the embedded database
npm install
npm run pg                # embedded Postgres: 5433, database flowdb, user flow / password flow
npm run migrate           # second terminal: schema and the reference roles
npm run dev               # API on http://localhost:4000
```

`backend/.env` is the backend's own file; the web side reads `web/.env`. Replace
`JWT_ACCESS_SECRET` with `openssl rand -hex 32` (production refuses a placeholder). To use a
Postgres server you already run, point `DATABASE_URL` in `backend/.env` at it and skip `npm run pg`.

```bash
cd web
cp .env.example .env      # VITE_API_URL=http://localhost:4000/api/v1
npm install
npm run dev               # web on http://localhost:5173
```

## 3. The first administrator

There is no built-in account and no default password. On the first start, while no Administrator
exists, the server generates a one-time setup code:

- Docker: it is written to the file named by `SETUP_CODE_FILE` inside the API container:
  `docker compose exec api cat /tmp/flow-setup-code`
- From source with `NODE_ENV` not set to `production`: it is printed in the API log as
  `=== FLOW SETUP CODE: ... ===`

Then, in the web app:

1. Open the sign-up page.
2. Fill in name, email, password and job title.
3. Choose the Administrator role. The setup code field only appears once you do, because the code is
   what proves you are the person building this installation.
4. Enter the setup code in that field. That account becomes the Administrator, and the code is
   consumed for good.

The Administrator then creates the installation from inside the app, in this order, because each step
needs the one before it:

1. The location: Settings → Locations.
2. The accounts: Settings → Users, one per person, and their access on Settings → Account access.
   The department form asks for a manager, and its manager picker is empty until accounts exist, so
   accounts come before departments.
3. The departments with their managers: Settings → Locations, on the location you just created.
4. The document types and their approval cycles: Settings → Document types and Settings → Cycles.

Until a document type exists, a requester has no form to fill; until a department has a manager, a
paper cannot be filed into its first stage (the app refuses with the reason and the paper stays a
draft).

## 4. Checking it is up

```bash
curl -s http://localhost:8080/api/v1/health     # liveness: the process is up, no dependency touched
curl -s http://localhost:8080/api/v1/ready      # readiness: database, migrations and storage checks; 503 until all pass
```

## 5. Optional: demo content

A demonstration configuration (two factories, a handful of types and cycles, one account per role)
is available for a walkthrough and is never the default:

```bash
SEED_DEMO=true SEED_DEMO_PASSWORD='<password>' npm run seed     # from backend/
```

Every type and cycle it creates is marked as demo data in the app.

## 6. Optional: integrations

Settings → Integrations configures an external system: an outbound endpoint (URL, method, headers,
body template, timeout), a webhook token for inbound calls, and the mapping that says what a payload
becomes. Endpoint secrets are sealed with a key the server makes for itself. On the first start, when no key is
configured, it generates one, writes it to `INTEGRATION_SECRET_KEY_FILE` (default
`/data/secrets/integration-secret.key`, which the compose file keeps in its own volume) readable by its
own user only, and says so once in the log. Nothing has to be typed in. Keep that file with the
database backup: losing it, or replacing it, means re-entering every integration secret.
`INTEGRATION_SECRET_KEY` still wins when it is set, for an installation that keeps the key in a secret
manager.

The inbound URL is `POST /api/v1/integrations/webhook/<token>`, and the token is shown once when it is
issued.
