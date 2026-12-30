# GYM / LKO — Production Deployment Checklist (Supabase Mumbai + Vercel)

This checklist sets up the **production** backend and web dashboard completely separate from your dev/demo database.

## 1. Create Supabase Project (`ap-south-1` — Mumbai)

1. Go to Supabase Dashboard → **New project**.
2. Region: **South Asia (Mumbai) — `ap-south-1`** (lowest latency for Lucknow gyms).
3. Save the strong database password in a password manager (never commit it).
4. Under **Connect → Connection Strings**, copy:
   - **Transaction pooler (port `6543`)** → `DATABASE_URL` (append `?pgbouncer=true`).
   - **Direct connection (port `5432`)** → `DIRECT_URL`.
5. Under **Project Settings → API**, copy:
   - **Project URL** (`https://<project>.supabase.co`) → `SUPABASE_URL`.
   - **`service_role` key** (server-only, never `NEXT_PUBLIC_`) → `SUPABASE_SERVICE_ROLE_KEY`.
6. *(Prepared for Phases 3–4)* Under **Storage → New bucket**, create two **private** buckets:
   - `member-photos` (limit `2 MB`, JPEG/WebP/PNG)
   - `payment-proofs` (limit `5 MB`, JPEG/WebP/PNG)

## 2. Apply Schema Migration & Lock Down RLS

From `app/` with production `DATABASE_URL` and `DIRECT_URL` exported in your shell (do not overwrite your local `.env`):

```powershell
npx prisma migrate deploy
```

Then open **Supabase SQL Editor** and run [`prisma/rls.sql`](./prisma/rls.sql) to enable Row-Level Security on all 15 tables and revoke direct `anon` / `authenticated` PostgREST access.

## 3. Fix Local `app/.env` Hygiene (if applicable)

- Ensure `NEXT_PUBLIC_SUPABASE_URL` (if present) is an `https://<project>.supabase.co` URL, **never** a `postgresql://` connection string.
- Never commit `.env` files to Git.

## 4. Deploy `app/` to Vercel

1. Import `https://github.com/Qambar-dev-0207/gym` in Vercel.
2. Set **Root Directory** to `app`.
3. Add Environment Variables (Production):
   - `DATABASE_URL` (pooler `6543`, `?pgbouncer=true`)
   - `DIRECT_URL` (direct `5432`)
   - `SESSION_SECRET` (random 32+ bytes)
   - `QR_HMAC_SECRET` (separate random 32+ bytes)
   - `NEXT_PUBLIC_APP_NAME` = `GYM / LKO`
   - `NEXT_PUBLIC_APP_URL` = `https://your-domain.in`
   - `SUPABASE_URL` = `https://<project>.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY` = *(server-only secret)*
   - `SUPER_ADMIN_EMAILS` = your admin email
4. Deploy and verify:
   ```powershell
   curl https://your-domain.in/api/health
   # Expect: {"ok":true,"service":"gymlko-api","dbLatencyMs":...}
   ```

## 5. Build Production vs. Pitch Demo Android APKs

```powershell
Set-Location "..\mobile"

# Production app (in.gymlko.gymlko_app — demo accounts hidden)
flutter build appbundle --release `
  --dart-define=API_BASE_URL=https://your-domain.in `
  --dart-define=SHOW_DEMO_ACCOUNTS=false

# Standalone offline Pitch Demo APK (in.gymlko.gymlko_app.demo)
flutter build apk --release --dart-define=PITCH_DEMO=true
```
