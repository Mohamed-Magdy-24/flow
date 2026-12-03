<p align="center">
  <img src="assets/icon.svg" alt="Flow logo" width="128" height="128">
</p>

# Flow

**Track every document from request to approval, across all factories.**

## What it is

Flow is a document-tracking and multi-stage accounting approval system for a company with multiple factories.

- Create and track business documents such as purchase requests and payment vouchers.
- Strict sequential approvals: department manager, factory manager, accounting, treasury, CFO, then GM.
- Paper handover tracking for documents that still move on paper.
- A chat thread on each document, with notifications.
- An archive of completed documents.
- Dashboards for finance leadership.
- An external portal for suppliers and customers.
- English interface with full Arabic (RTL) support.
- Available on web, Android and iOS.

## Status

Friday slice (web): login and roles, two factories, PR/CDV/PCV documents, 9-step and 2-step workflows, inbox, timeline and handover, in-app notifications, English and Arabic (RTL), light and dark themes. Not built yet: attachments, chat, dashboards, Excel/OCR import, delegation, mobile app, 2FA, portal.

## Run

```
cp .env.example .env   # set secrets
docker compose up --build
docker compose exec api node dist/infrastructure/db/seed-cli.js   # demo data, if built
```

Web: http://localhost:8080. Local dev: `cd backend && npm run migrate && npm run dev`, `cd web && npm run dev`.

Tests: `npm test` in `backend` (needs embedded Postgres) and in `web`. Rules: docs/ENGINEERING_RULES.md.
