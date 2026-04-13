# Digital Consent Management Platform (Enterprise)

## Quick Start (local)

```bash
npm install
npm run dev
```

## Environment

Copy `env.example` to `.env` and set `DATABASE_URL` for PostgreSQL (Neon).

## Database Setup

From repository root:

```bash
npm -w server run db:setup
```

## Seed (demo credentials)

Admin:
- Email: from `SEED_ADMIN_EMAIL`
- Password: from `SEED_ADMIN_PASSWORD`

User:
- Email: from `SEED_USER_EMAIL`
- Password: from `SEED_USER_PASSWORD`

## Swagger

Backend docs:
- `GET /api-docs`

## Notes

- Frontend runs on Vercel
- Backend runs on Render
- DB is Neon Postgres

