# Deployment Guide (Vercel + Render + Neon)

## Frontend (Vercel)
1. Deploy the `client/` directory.
2. Build command: `npm run -w client build`
3. Output: `client/dist`
4. Environment variables:
   - `VITE_API_BASE_URL` (Render backend URL)

## Backend (Render)
1. Deploy `server/`.
2. Build command: `npm run db:setup`
3. Start command: `npm run start`
4. Environment variables:
   - `DATABASE_URL` (Neon)
   - `CLIENT_ORIGIN` (Vercel frontend URL)
   - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`
   - `SKIP_DB_SETUP=true` if you handle migrations separately

## Seed credentials
Seed script creates demo users:
- Admin: `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`
- User: `SEED_USER_EMAIL` / `SEED_USER_PASSWORD`

