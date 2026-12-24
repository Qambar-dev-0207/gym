# GYM / LKO — Renewal, Dues & PT Recovery Desk

A practical startup blueprint, pilot proposal, and offline interactive demo for independent gyms in **Lucknow** (100–400 active members).

Instead of competing with low-cost attendance apps (₹450–₹499/month), this project focuses on **recovering missed renewals, overdue instalments, and untracked personal training (PT) sessions** — validated through paid pilots before writing production backend code.

---

## Repository Contents

| File | Description |
|---|---|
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

## Open the Interactive Demo

No build step or server is required.

1. Download or clone this repository.
2. Open [`Gym-demo.html`](./Gym-demo.html) directly in any desktop or mobile browser.
3. Switch between **Owner desk**, **Trainer view**, and **Member app** using the top navigation bar.
   - Try **Faiz Ali** (`Grace +3d` Amber pass), **Zoya Khan** (`Expired · Locked` QR + owner `+3d Grace` override), **Kabir Singh** (`Active` with ₹500 overdue instalment), and **Aditi Verma / Meera Roy** (PT session counters).
   - Click **↺ Reset demo** anytime to restore the fictional 8-member snapshot (12 August).

> **Note:** All member names, attendance logs, payments, AutoPay toggles, and WhatsApp previews inside `Gym-demo.html` are simulated with fictional data.

---

## Current Status & Next Step

**Status:** Pre-development validation phase (no customer interviews or live integrations completed yet).

**Next milestone:** Complete the 10-day Gomti Nagar discovery sprint (20 gyms mapped → 15 interviews → 1 rush-hour observation → **3 paid `₹1,500` pilot gyms**) before building the custom production MVP. See [`COMPLETE-GUIDE-AND-WORKFLOW.md`](./COMPLETE-GUIDE-AND-WORKFLOW.md#11-10-day-gomti-nagar-validation-plan-do-before-coding) for the full checklist and go/no-go gate.
