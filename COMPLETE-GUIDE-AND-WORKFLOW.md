# Lucknow Gym Automation — Complete Guide & Workflow (v2)

> **What this is:** A plain-English, end-to-end guide to the startup idea, updated after honest market, pricing, payment, and rush-hour reality checks.
> **Core rule:** *Validate with 3 paying gyms in Gomti Nagar first — deliver the pilot manually using existing tools + 1-tap WhatsApp, then build only the automation that saves you real hours.*

---

## 1. The Idea in One Sentence

Instead of selling another **₹450/month gym attendance app**, we sell a **Renewal, Dues & PT Recovery Desk** for independent gyms in Lucknow (100–400 active members):

- **For the gym owner:** One clear screen showing *who is expiring this week, who owes money, whose grace period is ending, and how many PT sessions are left* — plus zero-fee UPI renewals (and optional AutoPay for loyal regulars).
- **For reception / desk:** Fast check-in (<3 seconds) with a clear **Green / Amber / Red** pass status and simple cash/UPI receipt logging.
- **For trainers:** Simple **Active / Grace / Expired** badge (no awkward rupee/debt talk) plus a **PT session counter (12 → 0)** that locks when sessions run out.
- **For members:** A mobile-friendly web pass (PWA — no app store download) with live status, visit history, diet plan, and 1-tap renewal.

---

## 2. What Changed from v1 → v2 (And Why)

| Area | Old Plan (v1) | Updated Plan (v2) | Why We Changed It |
|---|---|---|---|
| **Category** | Gym management software | **Renewal, Dues & PT Recovery Desk** | Avoids competing head-on with NexFit (₹450+GST) & Gym Manager (₹499). |
| **Pricing** | ₹499 pilot → ₹799/mo + separate WhatsApp | **₹1,500 pilot** → **₹1,500/mo** (Standard) or **₹2,500/mo** (Growth) + **₹2,000 setup** (post-pilot, waived on prepay) | High-touch support breaks ₹799/mo math; ₹1,500–₹2,500/mo survives 90 min/mo of real support. |
| **WhatsApp** | Official Meta WABA per gym from Day 1 | **1-tap `wa.me` links** (pilots 1–5) → **Official BSP API** (10+ paying gyms) | Avoids weeks of Meta approvals, template rejections & per-gym billing burn. |
| **Payments** | Razorpay gateway default (~2% fee) | **Direct zero-fee UPI + Cash** default → **Optional UPI AutoPay** add-on (with discount) | Small gyms hate 2% gateway fees & KYC friction; loyal regulars can opt into AutoPay. |
| **Expired QR** | Hard stop on expiry day | **3-State Pass:** Active (Green) → **Grace Period (Amber, +3d)** → **Expired (Red, QR Locked)** | Avoids embarrassing paying regulars on Day 1 while still stopping weeks of free access. |
| **Trainers** | Mentioned only for diet plans | **Badge-only view (no ₹ amounts)** + **PT Session Counter (12 → 0)** | Keeps trainers out of awkward fee talk; catches high-value PT revenue leakage. |
| **Check-in speed** | Rotating 60s member QR + staff camera | **Test desk last-4 search & static wall QR first**; rotating QR only if proxy sharing occurs | Faster in dim, crowded 6–8 AM & 6–8 PM rush hours and works for dead phones. |
| **Build order** | 6-week build after verbal commits | **Deliver first 3 paid pilots manually**, then build only bottleneck features | Protects ~₹2.20L and 6 weeks if owners cap out at ₹499/mo. |

---

## 3. Complete End-to-End Business Workflow

This is how one member moves through the gym — from Day 1 registration to renewal (or exit) — with **zero confusion**.

```mermaid
flowchart TD
    A["1. Member Joins or Migrated from Register"] --> B["2. Plan + Payment Recorded (Cash / Direct UPI / Optional AutoPay)"]
    B --> C["3. Member Gets Web Pass Link via WhatsApp (No App Download)"]
    C --> D["4. Daily Check-In (Desk Search / Wall QR / Pass QR)"]
    D --> E{"Check Membership Status"}

    E -->|"Active (Green)"| F["Log 1 Visit Today + Show Name & Paid-Through Date"]
    E -->|"Grace Period (+3 days, Amber)"| G["Allow Entry + Quietly Flag Desk & Owner + Prompt Renewal"]
    E -->|"Past Grace / Expired (Red)"| H["Lock & Hide QR + Show 'Renew Now' Button + Private Desk Review"]
    E -->|"Paused (Owner Hold)"| I["Block Check-In + Show 'Contact Desk to Resume'"]

    F --> J["5. Automated / 1-Tap Renewal Queue (3 Days Before + Expiry Day)"]
    G --> J
    H --> K{"Member Action"}
    K -->|"Pays Renewal"| L["Verify Payment (Direct UPI / Cash / AutoPay)"]
    K -->|"Requests +3d Extension"| M["Owner-Only 1-Tap Override (Logged with Reason)"]
    K -->|"Stops Coming"| N["1 Opted-In Return Invite (7 Days Later, STOP Allowed)"]

    J --> L
    L --> O["Update End Date + Issue Receipt + Cancel Old Reminders"]
    O --> C
    M --> G
```

---

## 4. The 3-State Pass & Grace Period Logic

Never just show a broken or "timed-out" QR — members assume the app crashed and crowd the reception desk. Every pass is always in one clear state:

| State | Visual Color | Member Sees | At the Door | Who Acts |
|---|---|---|---|---|
| **Active** | **Green** | Live QR pass + *"Valid through 15 Aug"* | Check-in approved (1 visit/day) | Nobody — smooth entry |
| **Grace Period** *(default: 3 days after expiry)* | **Amber** | Live QR pass + *"Renew by 13 Aug to keep access"* | **Entry still allowed**, quietly flagged on desk & owner lists | Desk/Owner sends friendly WhatsApp reminder privately |
| **Expired / Past Grace** | **Red** | **QR locked & hidden**, replaced by **"Renew Now"** button | **Cannot mark attendance** until renewed or owner overrides | Member renews OR **Owner** logs `+3d Grace` override |
| **Paused** | **Neutral / Grey** | QR paused + *"Hold active — see desk to resume"* | Blocked until resumed | Owner resumes once (extends end date by hold days) |

> **Separate rule for Pending Instalments (Dues):**
> A member can be **Active (Green)** *and* still owe an agreed instalment (e.g., Kabir Singh: valid to 31 Aug, ₹500 overdue). **Settling dues clears the balance but does NOT add extra membership days.** Renewing creates a new 30-day term.

> **Owner-Only Override Rule:**
> Reception staff **cannot** silently extend expired memberships. Only the **Owner** gets a `+3 Days Grace` override button, and every override saves *who approved it, when, and why* (e.g., *"UPI bank lag"* or *"Regular travelling"*).

---

## 5. Role-Based Views (Who Sees What)

Splitting permissions properly keeps money private, removes awkwardness for trainers, and stops leakage.

| Feature / Data | Owner | Reception / Desk | Trainer | Member |
|---|:-:|:-:|:-:|:-:|
| Exact ₹ revenue, dues & collections | ✅ | Partial (today's receipts only) | ❌ Hidden | Own receipts only |
| `Active / Grace / Expired` status badge | ✅ | ✅ | ✅ Badge only | Own pass only |
| Check-in & manual override | ✅ (`+3d Grace`) | Check-in only (no override) | ❌ | Own QR pass |
| Mark Cash / Direct UPI received | ✅ | ✅ (flagged for owner close) | ❌ | Submit / view receipt |
| Full roster CSV export & refunds | ✅ | ❌ | ❌ | Own data export |
| **PT Session Counter (`12 → 0`)** | ✅ | View count | ✅ Deduct / view | Own count |
| Diet plan publish / view | ✅ | ❌ | ✅ Assigned clients | Own private plan |

### Why Personal Training (PT) Tracking Matters
In many Indian gyms, **untracked PT sessions lose more money than missed ₹1,500 memberships.**
- A member buys a **12-session PT pack**.
- Even if their regular gym membership is **Active (Green)**, once PT hits **`0 / 12 remaining`**, the **PT pass locks independently**.
- The trainer sees *"PT Pack Ended — check with reception"* without ever arguing about fees.

---

## 6. Payment Workflow: Direct UPI First → Optional UPI AutoPay

```mermaid
flowchart LR
    subgraph Default["Phase 1: Default (Zero Fee, Zero KYC Wait)"]
        A1["Member Taps 'Renew Now'"] --> A2["Pays Gym's Direct UPI QR / Link or Cash"]
        A2 --> A3["Staff / Owner Matches Bank or Cash Drawer"]
        A3 --> A4["1-Tap 'Verify Payment' → Receipt + New Dates"]
    end

    subgraph AutoPay["Phase 2: Optional UPI AutoPay (Loyal Members)"]
        B1["Member Chooses AutoPay Tier (e.g. ₹100 Off / Mo)"] --> B2["One-Time UPI Mandate Setup (≤ ₹15,000)"]
        B2 --> B3["RBI 24-Hr Pre-Debit Alert on GPay / PhonePe / Paytm"]
        B3 --> B4{"Debit Result"}
        B4 -->|"Success"| B5["Auto-Extend 30 Days + WhatsApp Receipt"]
        B4 -->|"Failed / Revoked"| B6["Grace Period Starts + 1-Tap Retry / Desk Fallback"]
    end
```

### AutoPay Reality Check (India)
- **Make it optional with a reward:** e.g., *₹1,500/mo manual UPI vs. ₹1,399/mo on AutoPay* (or locked-in rate + extra freeze days). Never force new Day-1 joiners.
- **Give members easy control:** Clear 1-tap Pause / Cancel instructions build trust (members can also revoke in GPay/PhonePe/Paytm anytime).
- **Expect gateway costs & KYC:** Standard gateways charge ~1.5%–2% + GST per auto-debit and require full business bank/PAN/registration KYC. **Verify owners are willing to complete KYC before building AutoPay!**
- **Early vs. Late renewals:**
  - *Early renewal* (pays on 12 Aug while valid through 15 Aug): new 30 days start **16 Aug → 14 Sep**.
  - *Late renewal* (expired 5 Aug, pays 12 Aug): new 30 days start **12 Aug → 10 Sep** (gap stays visible).

---

## 7. WhatsApp Workflow: Manual First → Official API at Scale

| Stage | How It Works | Cost & Approval |
|---|---|---|
| **Stage 1 (Pilots 1–5)** | App/sheet creates a daily **"Follow-Up Queue"** with pre-filled Hindi/Hinglish/English `wa.me` links. Desk or founder taps → sends from gym's existing WhatsApp. | **₹0 API cost**, **0 days wait**, human-paced, no template rejections. |
| **Stage 2 (10+ paying gyms)** | Official WhatsApp Business API via a BSP (e.g., AiSensy, Interakt, Wati, Gupshup) with embedded signup, opt-in logs, and `STOP` suppression. | Usage capped inside ₹1,500–₹2,500/mo plan (e.g., 300 utility + 50 marketing sends). |

### Exact Reminder Rules
1. **3 days before expiry:** Friendly service reminder (*"Your pass is valid through 15 Aug — renew to stay active."*).
2. **Expiry day / Grace Day 1:** Clear reminder noting 3-day grace deadline.
3. **Payment received:** Receipt + updated valid-through date; **immediately cancels old expiry reminders**.
4. **Pending instalment:** Factual balance reminder (separate from renewal).
5. **7 days after lapse:** *Maximum 1* return invitation — **only if promotional opt-in is ON**.
6. **STOP means STOP:** Opting out stops messages immediately while keeping the member's QR pass fully usable.

---

## 8. Updated Pricing & Unit Economics (Illustrative Planning Model)

| Tier | Pilot / Setup | Monthly Price | What's Included | Est. Variable Cost* | Monthly Contribution | Gyms to Cover ₹30k Fixed |
|---|---:|---:|---|---:|---:|---:|
| **Standard Desk** | ₹1,500 pilot *(₹2,000 setup post-pilot, waived on quarterly prepay)* | **₹1,500 / mo** | Up to 300 active members, 3-state QR/desk pass, dues ledger, PT counter, 1-tap `wa.me` queue (or capped BSP API later), WhatsApp support (10 AM–6 PM) | ~₹350 | **₹1,150** *(76.7%)* | **26 gyms** |
| **Growth / DFY** | ₹1,500 pilot *(₹2,000 setup post-pilot)* | **₹2,500 / mo** | Everything in Standard **+** done-for-you weekly renewal follow-ups, Monday owner recovery report, PT audit & optional AutoPay setup | ~₹600 | **₹1,900** *(76.0%)* | **16 gyms** |
| *Old v1 (Comparison)* | *₹499 pilot* | *₹799 / mo + ₹110 WA* | *High-touch local support* | *~₹250 (₹550 @ 90 min)* | *₹549 (₹249 @ 90 min)* | *55–121 gyms* |

*\*Assumed variable cost includes support time (₹300/hr), hosting/OTP, capped messaging bundle, and tools. Excludes taxes, one-time build cost, and customer acquisition cost. Confirm live vendor quotes before launch.*

> **The Owner Pitch Math (Use Their Own Numbers):**
> If a gym charges **₹1,500/month**, recovering just **2 lost renewals** (or **1 missed PT package**) pays for the entire ₹1,500–₹2,500/month subscription — before counting the hours saved chasing registers.

---

## 9. Rush-Hour Check-In Rules (Test Before Locking Tech)

During morning (**6–8 AM**) and evening (**6–8 PM**) rushes, check-ins must take **under 3 seconds**:

1. **Test Method 1 — Desk Quick-Search:** Staff types last 4 digits of phone or first name → taps `Check In`. Works with dead phones and zero camera lag.
2. **Test Method 2 — Static Wall QR:** Printed gym QR taped at reception → *member* scans it on their own phone. Eliminates the staff phone bottleneck.
3. **Test Method 3 — Rotating 60s Member QR:** Only add this if owners tell you screenshot sharing/proxy entry is actually costing them real revenue.
4. **Offline / Internet Outage Rule:** Show `"Cannot verify — provisional entry"` rather than a fake green approval. Reconcile once back online.

---

## 10. Consistent Reference Datasets (Don't Mix Them in Pitches!)

Use these two clearly separated examples so your pitch always stays tight:

- **Interactive Demo Walkthrough ([Gym-demo.html](file:///c:/Users/qamba/OneDrive/Desktop/gym/Gym-demo.html)) — 8 fictional members · North Lane Gym · 12 Aug:**
  - `Active: 5` (Aditi Verma, Kabir Singh, Dev Sharma, Meera Roy, Anuj Sen)
  - `Grace Period (+3d): 1` (Faiz Ali — ended 10 Aug, Day 2 of grace, Amber QR works)
  - `Expired (QR Locked): 1` (Zoya Khan — ended 5 Aug, 7 days lapsed, QR locked)
  - `Paused: 1` (Riya Gupta — owner hold, original end 28 Aug)
  - `Dues Pending: 2` — **₹800 total** (Kabir ₹500 + Anuj ₹300)
  - `PT Tracked: 2` (Aditi: 4/12 left · Meera: 0/12 **PT locked**)
- **Realistic Pilot Gym Scenario (Illustrative 250-member gym):**
  - 250 active · 22 expiring in 7 days · 8 in 3-day grace · 14 expired · ₹9,500 pending instalments · 85 daily visits · ₹1,500/mo standard plan.

---

## 11. 10-Day Gomti Nagar Validation Plan (Do Before Coding!)

| Days | Action | Deliverable |
|---|---|---|
| **Days 1–2** | Map **20 independent gyms** in Gomti Nagar (100–400 active members, monthly/quarterly plans, staffed desk). Skip chains & annual-only gyms. | Target list with owner name & quiet hour (11 AM–4 PM). |
| **Days 3–6** | Run **15 short interviews** (demo stays closed first!), observe **1 rush-hour shift**, and ask **10 members** exiting the gym. | Completed scorecards (see below). |
| **Days 7–10** | Pitch the **₹1,500 30-day Renewal & Dues Recovery Pilot** (manual/tracker + 1-tap `wa.me` queue) to the top 6–8 qualified gyms. | **3 signed, paid pilot gyms** with named desk lead. |

### 6 Must-Ask Discovery Questions
1. *Last month, how many memberships expired — and how many actually renewed within 7 days?*
2. *How much in pending instalments is sitting in your register right now?*
3. *Do you lose more money on **regular membership expiries**, or on **untracked PT sessions / cash leakage**?*
4. *How do you handle a regular whose plan expired 2 days ago — block them at the door, or give a grace period?*
5. *If loyal members could turn on **UPI AutoPay**, would you complete business KYC and absorb ~2% gateway fees?*
6. *(To members)* *Would you turn on **UPI AutoPay** for ₹100 off/month if you could cancel anytime in GPay/PhonePe?*

### Clear Go / No-Go Gate After Day 10
- **✅ GO (Build Lean MVP):** **3 gyms pay ₹1,500+ for the 30-day pilot.** Run month 1 manually/on existing tools, track exact ₹ recovered, then build *only* the pieces that save you hours.
- **🔄 PIVOT UPMARKET:** Owners love the workflow but refuse >₹499/mo → shift target to PT-heavy studios, CrossFit/Pilates boxes, or multi-branch gyms paying ₹2,500–₹5,000/mo.
- **🛑 STOP / RETHINK:** Owners don't care about renewals, dues, or PT tracking → saved yourself ₹2.20L & 6 weeks! Test a sharper wedge (e.g., *Instagram/walk-in lead conversion*).

---

## 12. Folder Map (All Project Files)

| File | Role |
|---|---|
| `COMPLETE-GUIDE-AND-WORKFLOW.md` | This master plain-English v2 guide & workflow (editable). |
| `Lucknow-Gym-Guide-and-Workflow-v2.pdf` | Clean, printable PDF version of the v2 guide & visual workflows. |
| `Gym-owner-pilot-offer.pdf` | Updated 1-page sales proposal sheet to hand to Lucknow gym owners. |
| `Gym-demo.html` | Updated offline interactive prototype (3-state pass, Grace override, Trainer badge view, PT counter, AutoPay toggle, `wa.me` preview). |
| `Lucknow-gym-MVP-and-pilot.pdf` | Original 16-page v1 technical architecture & engineering reference (DB schema, RLS, webhooks, DPDP Act 2025). |
| `app/` | Production Next.js 16 + Prisma 6 + Supabase PostgreSQL web app & API backend (cookie + Bearer token auth). |
| `mobile/` | Unified Flutter app (Owner, Reception, Trainer, Member logins in one app; Gradle `9.5.0` / AGP `9.3.1` / Flutter `3.50.4`). |

---

## 13. Starting the Web & Mobile App

For full prerequisites, troubleshooting, and demo credentials, see [**How to Start & Run the App** in `README.md`](./README.md#how-to-start--run-the-app).

Quick start:

```powershell
# 1. Start the backend & web app (port 3000)
Set-Location ".\app"
npx next dev -H 0.0.0.0 -p 3000

# 2. Run the Flutter app on a USB-connected Android phone
Set-Location ".\mobile"
adb -s <SERIAL> reverse tcp:3000 tcp:3000
flutter run -d <SERIAL> --dart-define=API_BASE_URL=http://127.0.0.1:3000

# Or on an Android emulator (defaults to http://10.0.2.2:3000)
flutter run -d emulator-5554

# Or in Chrome
flutter run -d chrome
```

Demo password for all seeded accounts: `demo1234` (`admin@gymlko.demo` for `/admin` web console; `owner@northlane.demo`, `desk@northlane.demo`, `trainer@northlane.demo`, `aditi@northlane.demo`, `faiz@northlane.demo`, `zoya@northlane.demo`, `owner@ironpeak.demo`).

---

## 14. Production Build Status (What Is Built vs. What Is Left)

See [**Build Progress** in `README.md`](./README.md#build-progress--what-is-built-vs-what-is-left) for full details. Summary as of commit `a3fa628`:

| Phase | Scope | Status |
|---|---|---|
| **Pitch Demo** | Standalone offline Android demo (`PITCH_DEMO=true`, `in.gymlko.gymlko_app.demo`) + `Scan-cards.html` | Done |
| **Phase 0** | Rate limiting, security headers, `/api/health`, Prisma migrations baseline, RLS SQL, `DEPLOYMENT.md`, `SHOW_DEMO_ACCOUNTS` flag | Done (`838135b`) |
| **Phase 1** | `SUPER_ADMIN` `/admin` console, assisted gym onboarding, single-use Owner invite, gym suspension guards | Done (`838135b`) |
| **Phase 2** | Member & staff WhatsApp invite/reset links, neutral forgot-password, change password, active devices, `/reset/[token]` | Done (`0dd5e04`) |
| **Phase 3** | 60s rotating HMAC QR pass + countdown bar, private member photo upload/display (`member-photos`), Wall QR link fix, live Android 16 QA | Done (`a3fa628`) |
| **Phase 4** | Direct UPI UTR/screenshot submission & verification queue, immutable refunds, shareable PDF receipts | **Left (next)** |
| **Phase 5** | Full mobile ↔ web parity (`Settings`, `Plans`, `Staff`, `Member Detail`, `CSV Export`, templates, `material_ui` migration) | **Left** |
| **Phase 6** | Supabase Mumbai (`ap-south-1`) + Vercel prod deploy, DPDP `/privacy` `/terms` `/delete-account`, signed Play Store AAB, monitoring | **Left** |
| **Phase 7** | *(Deferred)* Razorpay + UPI AutoPay, automated WhatsApp Business API, self-serve signup, offline check-in queue, iOS App Store | Deferred |
