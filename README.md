# GYM / LKO — Renewal, Dues & PT Recovery Desk

A practical startup blueprint, pilot proposal, and offline interactive demo for independent gyms in **Lucknow** (100–400 active members).

Instead of competing with low-cost attendance apps (₹450–₹499/month), this project focuses on **recovering missed renewals, overdue instalments, and untracked personal training (PT) sessions** — validated through paid pilots before writing production backend code.

---

## Repository Contents

| File / Folder | Description |
|---|---|
| [`app/`](./app/) | Production web app & API backend (Next.js 16 + TypeScript + Tailwind v4 + Prisma 6 + Supabase PostgreSQL), supporting cookie auth (web) and Bearer token auth (mobile). |
| [`mobile/`](./mobile/) | Unified Flutter app (Android / iOS / Web) where **Owner**, **Reception**, **Trainer**, and **Member** share one app with role-based login, routing, QR scanner, and locked expired pass. |
| [`COMPLETE-GUIDE-AND-WORKFLOW.md`](./COMPLETE-GUIDE-AND-WORKFLOW.md) | Editable plain-English master guide (v2) covering positioning, workflows, pricing, AutoPay vs. Direct UPI, WhatsApp rollout, and the 10-day discovery plan. |
| [`Lucknow-Gym-Guide-and-Workflow-v2.pdf`](./Lucknow-Gym-Guide-and-Workflow-v2.pdf) | Printable 6-page visual PDF version of the v2 guide, including lifecycle diagram, 3-state pass mockups, role matrix, unit economics, and interview scorecard. |
| [`Gym-owner-pilot-offer.pdf`](./Gym-owner-pilot-offer.pdf) | One-page pilot proposal handout designed to leave with prospective gym owners. |
| [`Gym-demo.html`](./Gym-demo.html) | Self-contained offline interactive prototype (desktop & mobile) with **Owner desk**, **Trainer view**, and **Member app** modes. |
| [`Lucknow-gym-MVP-and-pilot.pdf`](./Lucknow-gym-MVP-and-pilot.pdf) | Original 16-page v1 technical architecture & engineering reference (PostgreSQL schema, RLS, webhooks, DPDP Act 2025 notes). |
| `WhatsApp Image *.jpeg` | Five reference screenshots capturing the initial v1 product/architecture diagrams and launch notes. |

---

## Core Workflow

```mermaid
flowchart TD
    A["1. Join or Migrate Register"] --> B["2. Send Web Pass Link via WhatsApp (No App Download)"]
    B --> C["3. Check-In (<3s): Desk Search / Wall QR / Pass QR"]
    C --> D{"Pass Status"}
    D -->|"Active (Green)"| E["Log 1 Visit + Valid-Through Date"]
    D -->|"Grace +3d (Amber)"| F["Allow Entry + Flag Privately at Desk"]
    D -->|"Past Grace (Red)"| G["QR Locked & Hidden + 'Renew Now'"]
    D -->|"Paused (Hold)"| H["Hold Active · Reminders Off"]
    E --> I["4. 1-Tap wa.me Follow-Up Queue"]
    F --> I
    G --> J{"Action"}
    J -->|"Pays"| K["Verify Direct UPI / Cash (or Optional AutoPay)"]
    J -->|"Delay"| L["Owner-Only +3d Grace Override (Logged)"]
    I --> K
    L --> F
    K --> M["Receipt + Updated Dates + Old Reminders Cancelled"]
```

---

## Key v2 Highlights

- **3-State Membership Pass:** `Active` (Green) → `Grace Period` (Amber, +3 days — still enters, flagged privately) → `Expired / Past Grace` (Red — QR locked and replaced by a *Renew Now* CTA).
- **Owner-Only Overrides:** Reception staff cannot silently extend expired passes; only the owner can grant a logged `+3 days grace` extension.
- **Trainer Privacy & PT Tracking:** Trainers see only `Active / Grace / Expired` badges (no rupee figures) plus a session-based **PT Counter (`12 → 0`)** that locks independently of regular gym access.
- **Zero-Fee First Payments:** Default to **Direct UPI + Cash** with 1-tap verification; layer in **optional UPI AutoPay** (e.g., discounted rate for loyal regulars, 24-hour RBI pre-debit alert, easy cancel) once demand and KYC readiness are verified.
- **Pragmatic WhatsApp Rollout:** Stage 1 pilots use pre-filled **1-tap `wa.me` links** (zero Meta approval wait); official BSP API is deferred until 10+ paying gyms.
- **Pricing Under Test:** `₹1,500` one-time 30-day pilot → `₹1,500/mo` (Standard Desk) or `₹2,500/mo` (Growth / DFY), with a `₹2,000` post-pilot setup fee waived on quarterly/annual prepay.

---

## How to Start & Run the App

### Prerequisites

- **Node.js 20+** and **npm** (for `app/`)
- **Flutter `3.50.4+`** / Dart `3.14.4+` (installed outside `C:\Program Files\`, e.g. `C:\Users\<you>\flutter`)
- **JDK 17** (configured via `flutter config --jdk-dir="..."`)
- **Android SDK 36**, `platform-tools` (`adb`), `build-tools 36.0.0`, `emulator`, and **NDK `28.2.13676358`** (for Android builds)
- Optional: **Android CLI** (`android`) for SDK management, emulator commands, and **Android Device Hub**

### 1. Start the Backend & Web App (`app/`)

Copy `app/.env.example` to `app/.env` and configure `DATABASE_URL` (Supabase pooler, port `6543`, `?pgbouncer=true`), `DIRECT_URL` (direct port `5432`), and `SESSION_SECRET`.

```powershell
Set-Location ".\app"
npm install
npx prisma generate
npx prisma db push      # only on a fresh database
npx prisma db seed      # loads demo gyms, members, receipts & leads
npm run dev             # runs on http://localhost:3000
```

> To let phones on the same Wi-Fi/LAN reach the backend directly, bind all interfaces:
> ```powershell
> npx next dev -H 0.0.0.0 -p 3000
> ```

### 2. Run the Flutter Mobile App (`mobile/`)

First fetch packages once:

```powershell
Set-Location ".\mobile"
flutter pub get
```

Then pick a target:

#### Option A — Physical Android phone over USB (recommended)

1. Enable **Developer Options → USB Debugging** on the phone and connect via USB.
2. Check the device serial:
   ```powershell
   adb devices
   ```
3. Forward port `3000` over USB so the phone reaches your local backend with zero firewall issues:
   ```powershell
   adb -s <SERIAL> reverse tcp:3000 tcp:3000
   ```
4. Run (or build & install) pointing at `http://127.0.0.1:3000`:
   ```powershell
   flutter run -d <SERIAL> --dart-define=API_BASE_URL=http://127.0.0.1:3000
   ```
   Or build a fast `arm64` debug APK and install it directly:
   ```powershell
   flutter build apk --debug --target-platform android-arm64 --dart-define=API_BASE_URL=http://127.0.0.1:3000
   adb -s <SERIAL> install -r -t build\app\outputs\flutter-apk\app-debug.apk
   adb -s <SERIAL> shell am start -n in.gymlko.gymlko_app/.MainActivity
   ```

#### Option B — Physical phone on the same Wi-Fi / LAN (no USB cable)

1. Start `app/` with `npx next dev -H 0.0.0.0 -p 3000`.
2. Find your PC's local IPv4 address (`ipconfig`), e.g. `192.168.1.12`.
3. Inside the app's **Sign in** screen, tap **Server URL** (top right), enter `http://192.168.1.12:3000`, and tap **Save**.

#### Option C — Android Emulator

1. Start an emulator (e.g. `Pixel_9a` or `medium_phone`) from **Android Device Hub** or `android emulator start Pixel_9a`.
2. Run (Android emulators automatically default to `http://10.0.2.2:3000`):
   ```powershell
   flutter run -d emulator-5554
   ```

#### Option D — Chrome (Web)

```powershell
flutter run -d chrome
```

#### Option E — Production Backend

```powershell
flutter run --dart-define=API_BASE_URL=https://your-deployed-app.vercel.app
```

### Seeded Demo Accounts (password: `demo1234`)

All roles share the **same Flutter app** (and web login at `/login`) and are routed automatically by role:

| Role | Email | What you'll see |
|---|---|---|
| **Super-Admin (Web only)** | `admin@gymlko.demo` | `/admin` platform console: onboard gyms, manage pilot/paid plans, suspend/reactivate, MRR & health |
| **Owner** | `owner@northlane.demo` | 4-tab shell: `Desk`, `Check-in`, `Leads`, `More` (`Reports`, `Follow-ups`, `Account & security`) |
| **Reception / Desk** | `desk@northlane.demo` | 3-tab shell: `Check-in`, `Leads`, `Follow-ups` + Account & security |
| **Trainer** | `trainer@northlane.demo` | Privacy-safe `Active / Grace / Expired` badges (no ₹), PT counter, diet plans + Account & security |
| **Member (Live QR)** | `aditi@northlane.demo` | 60s rotating `GYM1.*` QR pass with countdown bar, PT 4/12, diet plan, receipts |
| **Member (Grace)** | `faiz@northlane.demo` | Grace-period / expired check-in flow + renewal CTA |
| **Member (Expired)** | `zoya@northlane.demo` | Locked/hidden QR pass + Direct UPI renew button |
| **Second Gym Tenant** | `owner@ironpeak.demo` | Isolated multi-tenant data check |

To create the local Super-Admin account non-destructively (keeps existing seeded gyms):
```powershell
Set-Location ".\app"; npx tsx prisma/seed-admin.ts
```

> **Note:** Also check [`app/DEPLOYMENT.md`](./app/DEPLOYMENT.md) for setting up **Supabase Mumbai (`ap-south-1`)**, private Storage buckets (`member-photos`, `payment-proofs`), and **Vercel** production env vars (`QR_HMAC_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, etc.).

### Quick Verification Commands

```powershell
# Backend build check
Set-Location ".\app"; npm run build

# Mobile static analysis & tests
Set-Location ".\mobile"; flutter analyze; flutter test
```

### Common Windows / Android Setup Gotchas

- **Do not install Flutter inside `C:\Program Files\`:** Windows restricts writes to `bin\cache\flutter.bat.lock` and Git reports dubious ownership. Place it in a user-writable folder without spaces (e.g. `C:\Users\<you>\flutter`).
- **`unknown skin name 'pixel_9a'` on headless emulators:** Without Android Studio installed, set `showDeviceFrame=no`, `skin.name=1080x2424`, and `skin.path=_no_skin` inside `~/.android/avd/Pixel_9a.avd/config.ini`.
- **`device unauthorized` on Play Store AVDs:** Google Play system images enforce the on-screen *"Allow USB debugging?"* prompt. Launch once without `-no-window` (`emulator.exe -avd <name>`), check *Always allow from this computer*, and tap **Allow**.
- **Flutter `3.50.4` Android builds:** `mobile/android/` is already upgraded to Gradle `9.5.0`, AGP `9.3.1`, Kotlin `2.4.20`, and JDK `17` (`compilerOptions`). If `sdkmanager` fails to parse `ndk;28.2.13676358`, install it directly with `android sdk install ndk/28.2.13676358`.

---

## Open the Interactive Demo (Offline, No Setup)

No build step or server is required.

1. Download or clone this repository.
2. Open [`Gym-demo.html`](./Gym-demo.html) directly in any desktop or mobile browser.
3. Switch between **Owner desk**, **Trainer view**, and **Member app** using the top navigation bar.
   - Try **Faiz Ali** (`Grace +3d` Amber pass), **Zoya Khan** (`Expired · Locked` QR + owner `+3d Grace` override), **Kabir Singh** (`Active` with ₹500 overdue instalment), and **Aditi Verma / Meera Roy** (PT session counters).
   - Click **↺ Reset demo** anytime to restore the fictional 8-member snapshot (12 August).

> **Note:** All member names, attendance logs, payments, AutoPay toggles, and WhatsApp previews inside `Gym-demo.html` and seeded demo accounts are fictional.

---

## Build Progress — What Is Built vs. What Is Left

### Already Built & Verified (`main` @ `a3fa628`)

- **Core Pilot Web App (`app/`) & Supabase PostgreSQL**
  - Multi-tenant schema (15+ tables) with `gymId` isolation across gyms.
  - Owner Desk, Check-in Scanner, Trainer Privacy View (no `₹` amounts), Member Pass, Leads Pipeline, Reports & Cohort Analytics, Monday Summary, 1-tap `wa.me` Follow-ups, Wall QR self check-in (`/checkin/[slug]`), CSV Import/Export, and Settings.
  - Non-breaking dual auth: `HttpOnly` cookie (web) + `Authorization: Bearer` token (mobile).
- **Standalone Offline Pitch Demo (`mobile/`, `--dart-define=PITCH_DEMO=true`)**
  - Separate app ID (`in.gymlko.gymlko_app.demo`) with shared local register, role picker, reset demo, and printable [`output/android/Scan-cards.html`](./output/android/Scan-cards.html).
- **Phase 0 — Production Foundation & Security (`838135b`)**
  - Sliding-window rate limiting on login, wall check-in, and desk scan routes.
  - HTTP security headers (`nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy`).
  - DB-backed `/api/health` with latency telemetry.
  - Versioned Prisma migration baseline (`prisma/migrations/0_init/`), PostgreSQL **RLS lockdown SQL** (`prisma/rls.sql`), and [`app/DEPLOYMENT.md`](./app/DEPLOYMENT.md) checklist for **Supabase Mumbai (`ap-south-1`) + Vercel**.
  - Production release flag `SHOW_DEMO_ACCOUNTS` (hides demo accounts in release builds).
- **Phase 1 — Super-Admin Panel & Assisted Gym Onboarding (`838135b`)**
  - `SUPER_ADMIN` role + `/admin` web console with aggregate tenant KPIs, MRR, status management (`PILOT | ACTIVE | SUSPENDED | CHURNED`), and immediate session revocation on suspend.
  - Atomic gym onboarding (`Gym` + 3 default plans + `OWNER` + single-use invite link + `wa.me` link).
  - `/setup/[token]` & `AuthToken` single-use hashed token lifecycle.
- **Phase 2 — Complete Auth, Invites, Password Reset & Device Sessions (`0dd5e04`)**
  - Member WhatsApp invite links (`POST /api/members/[id]/invite`), member reset links (`POST /api/members/[id]/reset-link`), and staff invite/reset links (`POST /api/staff/[id]/invite`).
  - Neutral rate-limited **Forgot password?** flow (`/api/auth/forgot-password`), `/reset/[token]`, **Change password** (auto-revokes other devices), and **Active devices** management (`GET/DELETE /api/auth/sessions`).
  - Mobile **Account & security** screen accessible to Owner, Desk, Trainer, and Member (plus **App invite** + **Reset link** with clipboard fallback in Owner sheet).
- **Phase 3 — 60-Second Rotating QR Pass, Member Photos & Live QA (`a3fa628`)**
  - HMAC-SHA256 60s rotating QR (`GYM1.<memberId>.<window>.<sig16>`) with ±1 minute clock-skew tolerance, `QR_EXPIRED` / `QR_INVALID` rejection (`409`), and lazy `qrSecret` backfill.
  - Live countdown bar & auto-refresh on app resume in Flutter `MemberPassView` (with offline tap-to-retry fallback; expired/paused passes never emit a QR).
  - Private Supabase Storage client (`app/src/lib/storage.ts`), `POST/DELETE /api/members/[id]/photo`, **Take photo / Choose from gallery** picker in Owner sheet, and face-photo verification card on Reception scan outcome (with `NetworkImage` error fallback).
  - **Physical Android 16 (`23090RA98I`) QA completed** after Phases 0–3: fixed 21 total issues including Gradle `9.5.0` / AGP `9.3.1` / Kotlin `2.4.20` upgrade, `SUPER_ADMIN` mobile guard, `_dependents.isEmpty` tab-switch crash, Android 3-button nav bar overlap in bottom sheets, KPI card & language toggle overflows, and single-row filter chips.

### What Is Left (To Reach Full Production v1)

- [ ] **Phase 4 — Direct UPI Verification Queue, Receipts & Refund/Audit Parity**
  - `PaymentSubmission` table + private `payment-proofs` screenshot uploads.
  - Member **UTR / screenshot submission** after tapping `upi://pay` (`Pending / Approved / Rejected` status chips).
  - Owner/Desk **Verification Queue** with atomic approve/reject (duplicate UTR protection + double-approve `409` race guard).
  - Owner **Refund / Reversal** immutable ledger flow + downloadable/shareable **PDF receipts**.
- [ ] **Phase 5 — Full Mobile ↔ Web Parity & Operational Polish**
  - Missing Flutter Owner screens under `More`: **Gym Settings** (UPI ID, grace days, Wall QR poster/rotate), **Plans CRUD**, **Staff CRUD** (invite/reset/deactivate), **Member Detail Screen** (full edit, receipts, visits, PT/diet, audit timeline), **CSV Export** share, and **Payment Verification Queue** badge.
  - Customizable Hinglish/English WhatsApp template editor + trainer diet plan templates + assigned-member filter.
  - Migrate remaining Flutter `3.47+` `package:flutter/material.dart` → `package:material_ui/material_ui.dart` deprecation infos.
- [ ] **Phase 6 — Production Deployment, DPDP Compliance & Play Store Launch**
  - Provision production **Supabase Mumbai (`ap-south-1`)** project, run `prisma migrate deploy` + `prisma/rls.sql`, create private `member-photos` & `payment-proofs` buckets, deploy `app/` to **Vercel**, and rotate secrets.
  - Add `/privacy`, `/terms`, and `/delete-account` public pages (Play Store + DPDP Act 2025), member data export & erasure request workflow.
  - Generate production upload keystore, launcher icon & native splash, build signed AAB, complete Play Console Internal → Closed Pilot → Production release, add Sentry + `/api/health` uptime monitoring.
  - Onboard first **3 paid Gomti Nagar pilot gyms**.
- [ ] **Phase 7 — Post-v1 Expansion *(Deferred until 10+ paying gyms)***
  - Live **Razorpay checkout + UPI AutoPay mandates** (KYC, webhooks, 24h RBI pre-debit alerts).
  - Automated **WhatsApp Business API** (BSP / Meta Cloud API + scheduled cron jobs).
  - Self-serve gym signup & automated SaaS billing.
  - Offline check-in queue + iOS App Store build.

**Next milestone:** Start **Phase 4 — Direct UPI Verification Queue, Receipts & Refund/Audit Parity**. For the business & discovery playbook, see [`COMPLETE-GUIDE-AND-WORKFLOW.md`](./COMPLETE-GUIDE-AND-WORKFLOW.md#11-10-day-gomti-nagar-validation-plan-do-before-coding).
