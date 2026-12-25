# GYM / LKO — Lean Pilot MVP (`app/`)

Multi-tenant gym **Renewal, Dues & PT Recovery Desk** built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Prisma**, and **SQLite** (ready to switch to PostgreSQL/Supabase/Neon later).

## Quick Start

```bash
cd app
npm install
npx prisma db push
npm run db:seed
npm run dev
```

Open `http://localhost:3000`.

## Seeded Demo Accounts (Password: `demo1234`)

| Role | Email | What It Shows |
|---|---|---|
| Owner (North Lane Gym) | `owner@northlane.demo` | Full Renewal & Grace Desk, overrides, PT packs, WhatsApp queue, CSV import/export, Wall QR poster |
| Reception / Desk | `desk@northlane.demo` | Fast search & live camera QR check-in (no grace override, no CSV export) |
| Trainer | `trainer@northlane.demo` | Privacy-safe Active/Grace/Expired badges, PT `-1` counter, diet plans (**no ₹ amounts**) |
| Member (Active) | `aditi@northlane.demo` | Green QR pass, PT 4/12, diet plan, consent controls |
| Member (Grace +3d) | `faiz@northlane.demo` | Amber QR pass inside 3-day grace period |
| Member (Expired · Locked) | `zoya@northlane.demo` | Locked Red pass (QR hidden, Direct UPI renew button) |
| Owner (Iron Peak Fitness) | `owner@ironpeak.demo` | Second gym tenant to verify multi-tenant isolation |

## Key Commands

- `npm run dev` — start local dev server
- `npm run build` — production build check
- `npm run db:push` — sync Prisma schema to SQLite
- `npm run db:seed` — re-seed canonical demo data
- `npm run db:reset` — reset database and re-seed

## Switching to PostgreSQL Later

1. In `prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "postgresql"`.
2. Set `DATABASE_URL` in `.env` to your Neon / Supabase / managed Postgres connection string.
3. Run `npx prisma db push && npm run db:seed`.

## Production Plug-in Stubs

- `src/lib/auth/otp-adapter.ts` — Phone OTP interface (plug in MSG91 / Twilio / Supabase Auth after DLT registration).
- `src/lib/payments/adapter.ts` — Optional UPI AutoPay / Razorpay interface (Phase 2 after gym merchant KYC).
