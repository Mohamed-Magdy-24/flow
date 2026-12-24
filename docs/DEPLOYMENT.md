# Deployment and releases — web + backend

How the web app and the backend API are released and deployed. The mobile
app is separate: it ships through `mobile-release.yml` on `mobile-v*` tags.

## The model

- **Runtime:** one host running the `docker-compose.yml` stack — Postgres
  (`db`), one-shot migrations (`migrate`), the API (`api`) and the web app
  behind nginx (`web`, published on port 8080). There is no Kubernetes and
  no image registry; images are built on the host from a checked-out tag.
- **Versioning:** one version for the whole product. It lives in
  `backend/package.json`, `web/package.json` and `mobile/pubspec.yaml`, and
  every version has a `## X.Y.Z` section in `CHANGELOG.md`.
- **Release automation:** the `release-web-backend` workflow
  (`.github/workflows/release-web-backend.yml`). Pushing a `v*` tag runs it:
  it verifies the exact tagged tree with the full compose stack, builds the
  `flow-api` and `flow-web` images with that version, and publishes the
  GitHub Release using the CHANGELOG section as the notes. It does **not**
  deploy to any host — deploying is the checkout step below.

## Cutting a release

1. Bump the version in `backend/package.json`, `web/package.json` and
   `mobile/pubspec.yaml`, and add the `## X.Y.Z` section to `CHANGELOG.md`
   (include any upgrade notes, like the migration notes in past releases).
2. Merge that change to `main` through a pull request, with CI green.
3. Tag and push: `git tag vX.Y.Z && git push origin vX.Y.Z`
   (for the mobile build, also tag `mobile-vX.Y.Z` as before).
4. Watch the `release-web-backend` run. Green means the tagged tree boots
   as the full stack, both images build, and the GitHub Release exists.
   Red means **no release**: fix on `main`, delete the tag locally and on
   the remote, and re-tag. Never deploy a tag whose run is red.
5. To rehearse without tagging, run the workflow manually from the Actions
   tab (`workflow_dispatch`) and enter the version — that is a dry run:
   verify + build only, nothing is published.

## Deploying on a host

First time:

```
git clone <repo> flow && cd flow
git checkout vX.Y.Z
cp .env.example .env   # then set real values (see below)
docker compose up -d --build
curl -fsS http://localhost:8080/api/v1/health
```

`.env` must carry real secrets before the first boot: `POSTGRES_PASSWORD`,
a random `JWT_ACCESS_SECRET` (`openssl rand -hex 32` — production refuses
to start with the sample value), and `CORS_ORIGINS` for the public origin.
While no Administrator exists, the API writes a one-time setup code to a
file inside the API container — it is **never printed in production logs**.
Read it once with `docker compose exec api cat /tmp/flow-setup-code`, then
register the Administrator with it (sign-up page → Administrator), as
described in the README. The code is consumed by that registration.

Production checklist beyond the first boot (details:
`docs/PRODUCTION_RUNBOOK.md`): serve the site over HTTPS behind a TLS
reverse proxy and keep `COOKIE_SECURE=true` (plain HTTP is for a temporary
LAN test only, with `COOKIE_SECURE=false`); set `ALERT_WEBHOOK_URL` in
`.env` so error/sign-in bursts page the operator; install the nightly
backup and per-minute uptime cron lines and copy backups off-host; point
an external uptime monitor at the public `/api/v1/ready` URL.

**Clean delivery, zero demo data.** A fresh deployment contains no demo
papers, users, locations, document types or cycles. Migrations seed only
reference data (the role catalogue and its capability bundles); the compose
stack runs migrations only, never the demo seed, and `SEED_DEMO=true` is
refused outright when `NODE_ENV=production`. The first Administrator is
created by the owner through the setup-code sign-up above; locations, paper
types and cycles are then configured in the product. Demo content exists
only behind `SEED_DEMO=true` in development and test fixtures.

Upgrading to a newer release:

```
git fetch --tags
git checkout vX.Y.Z
docker compose up -d --build
curl -fsS http://localhost:8080/api/v1/health
```

The `migrate` service applies database migrations automatically before the
API starts. Read the new version's CHANGELOG upgrade notes first — some
migrations must run at a quiet time.

Rollback: check out the previous `v*` tag and run the same
`docker compose up -d --build`. Note that migrations are not reversed by a
rollback; if a release's notes say a migration is one-way, restore from a
database backup instead.

## Operational notes

- With the bundled compose file, run one `api` container: request and
  sign-in limits are counted in that process's memory. To run several API
  replicas, set `REDIS_URL` so every replica counts against the same
  limits (see `.env.example` and `docs/SECURITY.md`); the rest of the
  scale-out work (shared attachment storage, realtime fan-out) still
  applies.
- Keep `COOKIE_SECURE=true` unless the site is temporarily served over
  plain HTTP on a LAN address.
- The `compose-smoke` workflow runs the same full-stack check on every
  push to `main`, so a red `main` is caught before any tag is cut.
