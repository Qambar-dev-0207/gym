"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Dumbbell, Lock, PauseCircle, Receipt, Utensils } from "lucide-react";
import { formatDateShort } from "@/lib/dates";
import { formatINR, methodLabel } from "@/lib/domain";
import { StatusPill, statusEdgeColor } from "./StatusPill";

interface MemberPayload {
  today: string;
  gym: { name: string; locality: string; slug: string; upiId: string; graceDays: number };
  member: {
    id: string;
    fullName: string;
    phoneLast4: string;
    passToken: string | null;
    preferredLang: "en" | "hi";
    consentService: boolean;
    consentOffers: boolean;
    consentTrainer: boolean;
  };
  pass: {
    state: string;
    label: string;
    canEnter: boolean;
    graceDeadline: string | null;
    graceDay: number | null;
    totalGraceDays: number;
  };
  qrDataUrl: string | null;
  currentTerm: { planName: string; startDate: string; endDate: string; status: string; pricePaise: number } | null;
  duePaise: number;
  upiRenewLink: string | null;
  renewalPlan: { name: string; durationDays: number; pricePaise: number } | null;
  visitedToday: boolean;
  lastVisitDate: string | null;
  calendar: Array<{ date: string; day: number; visited: boolean }>;
  visitsThisMonth: number;
  ptPackage: { packName: string; totalSessions: number; remainingSessions: number; status: string } | null;
  receipts: Array<{
    id: string;
    receiptNumber: number;
    kind: string;
    method: string;
    amountPaise: number;
    localDate: string;
    referenceNote: string | null;
  }>;
  dietPlans: Array<{ id: string; title: string; content: string; publishedDate: string }>;
}

export function MemberPassClient() {
  const [data, setData] = useState<MemberPayload | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/member/me", { cache: "no-store" });
      if (!res.ok) {
        const j = await res.json();
        setError(j.error || "Unable to load pass");
        return;
      }
      setData(await res.json());
    } catch {
      setError("Network error while loading your pass");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function updatePref(patch: Partial<MemberPayload["member"]>) {
    setSaving(true);
    try {
      const res = await fetch("/api/member/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) await load();
    } finally {
      setSaving(false);
    }
  }

  if (error) {
    return (
      <div className="rounded-[12px] bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] p-6 text-[14px]">
        {error}
      </div>
    );
  }
  if (!data) {
    return <div className="py-12 text-center text-[14px] text-[#737373]">Loading pass</div>;
  }

  const s = data.pass.state;
  const isLightPaused = s === "PAUSED";

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-[26px] sm:text-[28px] font-medium leading-tight text-[#171717]">My pass</h1>
        <span className="text-[13px] font-mono tabular-nums text-[#737373]">{formatDateShort(data.today, true)}</span>
      </div>

      <div className="grid md:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Crafted physical-style membership pass card (the screen's focal moment) */}
        <section
          className={`md:col-span-5 rounded-[16px] overflow-hidden border shadow-[0_8px_24px_rgba(0,0,0,0.06)] ${
            isLightPaused
              ? "bg-[#f4f4f5] border-[rgba(23,23,23,0.1)] text-[#171717]"
              : "bg-[#141415] border-[#262626] text-[#ededed]"
          }`}
          style={
            isLightPaused ? undefined : { boxShadow: "0 8px 24px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.08)" }
          }
        >
          {/* 4px signature status bar along top edge */}
          <div className={`h-1 w-full ${statusEdgeColor(s)}`} aria-hidden="true" />

          <div className="p-5 sm:p-6 space-y-4 sm:space-y-5">
            <div className="flex items-center justify-between gap-3">
              <span className={`text-[13px] font-medium ${isLightPaused ? "text-[#525252]" : "text-[#a1a1a6]"}`}>
                {data.gym.name}
              </span>
              <StatusPill state={s} label={data.pass.label} onDark={!isLightPaused} />
            </div>

            {data.qrDataUrl ? (
              <div className="bg-white rounded-[12px] p-3 w-48 sm:w-52 mx-auto border border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={data.qrDataUrl}
                  alt={`QR pass for ${data.member.fullName}`}
                  className="w-full h-auto rounded-[6px]"
                />
              </div>
            ) : s === "PAUSED" ? (
              <div className="w-48 sm:w-52 mx-auto rounded-[12px] bg-white border border-[rgba(23,23,23,0.08)] py-9 px-4 text-center">
                <PauseCircle className="w-6 h-6 mx-auto mb-2 text-[#737373]" strokeWidth={1.5} />
                <div className="text-[14px] font-medium text-[#171717]">Pass paused</div>
                <p className="text-xs text-[#737373] mt-1">See reception to resume</p>
              </div>
            ) : (
              <div className="w-52 mx-auto rounded-[12px] bg-[#1c1c1e] border border-[#2f2f33] py-10 px-4 text-center">
                <Lock className="w-6 h-6 mx-auto mb-2 text-[#dc2626]" strokeWidth={1.5} />
                <div className="text-[14px] font-medium text-[#ededed]">QR locked</div>
                <p className="text-xs text-[#a1a1a6] mt-1 font-mono tabular-nums">
                  {data.currentTerm ? `Ended ${formatDateShort(data.currentTerm.endDate)}` : "No active plan"}
                </p>
              </div>
            )}

            {s === "GRACE" && data.pass.graceDeadline && (
              <div className="rounded-[8px] bg-[#2a2112] border border-[#5c4318] text-[#fde68a] text-xs px-3 py-2 text-center font-mono tabular-nums">
                Grace day {data.pass.graceDay} of {data.pass.totalGraceDays}, renew by{" "}
                {formatDateShort(data.pass.graceDeadline)}
              </div>
            )}

            <div className="pt-4 border-t border-white/10 text-center space-y-1">
              <h2 className={`text-[20px] font-medium ${isLightPaused ? "text-[#171717]" : "text-white"}`}>
                {data.member.fullName}
              </h2>
              <p className={`text-[13px] font-mono tabular-nums ${isLightPaused ? "text-[#525252]" : "text-[#a1a1a6]"}`}>
                {s === "PAUSED"
                  ? "Hold active"
                  : s === "ACTIVE" && data.currentTerm
                  ? `Valid through ${formatDateShort(data.currentTerm.endDate, true)}`
                  : s === "GRACE" && data.pass.graceDeadline
                  ? `Grace ends ${formatDateShort(data.pass.graceDeadline, true)}`
                  : data.currentTerm
                  ? `Expired ${formatDateShort(data.currentTerm.endDate, true)}`
                  : "No active plan"}
              </p>
              {data.member.passToken && (
                <div className="font-mono text-xs text-[#737373] pt-1 break-all">{data.member.passToken}</div>
              )}
            </div>

            {data.duePaise > 0 && (
              <div className="rounded-[8px] bg-[#2a2112] border border-[#5c4318] px-3 py-2 text-xs text-[#fde68a] text-center font-mono tabular-nums">
                Pending instalment: {formatINR(data.duePaise)}
              </div>
            )}

            {s !== "PAUSED" && (
              <div className="space-y-2 pt-1">
                {data.upiRenewLink && (
                  <a
                    href={data.upiRenewLink}
                    className="btn-ease w-full h-11 px-4 rounded-[8px] bg-[#ededed] hover:bg-white text-[#171717] font-medium text-[14px] inline-flex items-center justify-center gap-2"
                  >
                    <span>
                      {data.duePaise > 0
                        ? `Pay dues ${formatINR(data.duePaise)}`
                        : `Renew ${formatINR(data.renewalPlan?.pricePaise ?? 150000)}`}
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-[#525252]" strokeWidth={1.5} />
                  </a>
                )}
                <p className="text-xs text-[#85858b] text-center font-mono">
                  {data.gym.upiId ? data.gym.upiId : "Pay at reception"}
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Right detail stack */}
        <div className="md:col-span-7 space-y-4">
          <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-baseline justify-between mb-4">
              <h3 className="text-[14px] font-medium text-[#171717]">Attendance this month</h3>
              <span className="text-[13px] font-mono tabular-nums text-[#525252]">
                {data.visitsThisMonth} visits
              </span>
            </div>
            <div className="grid grid-cols-7 sm:grid-cols-9 gap-1.5">
              {data.calendar.map((c) => (
                <div
                  key={c.date}
                  className={`h-8 flex items-center justify-center rounded-[6px] text-xs font-mono tabular-nums ${
                    c.visited ? "bg-[#00654f] text-white" : "bg-[#f4f4f5] text-[#737373]"
                  }`}
                >
                  {c.day}
                </div>
              ))}
            </div>
            <p className="text-xs text-[#737373] mt-3 font-mono tabular-nums">
              {data.visitedToday
                ? "Checked in today"
                : data.lastVisitDate
                ? `Last visit ${formatDateShort(data.lastVisitDate)}`
                : "No visits this month"}
            </p>
          </section>

          {data.ptPackage && (
            <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-medium text-[#171717] flex items-center gap-2">
                  <Dumbbell className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
                  <span>{data.ptPackage.packName}</span>
                </h3>
                <span
                  className={`text-xs font-mono tabular-nums ${
                    data.ptPackage.remainingSessions === 0 ? "text-[#b91c1c]" : "text-[#525252]"
                  }`}
                >
                  {data.ptPackage.remainingSessions} / {data.ptPackage.totalSessions} left
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[#e5e5e5] overflow-hidden">
                <div
                  className={`h-full ${data.ptPackage.remainingSessions === 0 ? "bg-[#dc2626]" : "bg-[#00654f]"}`}
                  style={{
                    width: `${Math.round(
                      (data.ptPackage.remainingSessions / Math.max(1, data.ptPackage.totalSessions)) * 100
                    )}%`,
                  }}
                />
              </div>
            </section>
          )}

          {data.dietPlans.length > 0 && (
            <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
              <h3 className="text-[14px] font-medium text-[#171717] flex items-center gap-2">
                <Utensils className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
                <span>Diet plan</span>
              </h3>
              {data.dietPlans.map((dp) => (
                <div key={dp.id} className="bg-[#fafafa] border border-[rgba(23,23,23,0.06)] rounded-[8px] p-4">
                  <div className="flex items-baseline justify-between gap-2 mb-2">
                    <span className="text-[13px] font-medium text-[#171717]">{dp.title}</span>
                    <span className="text-xs font-mono text-[#737373]">{formatDateShort(dp.publishedDate)}</span>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-[13px] text-[#525252] leading-relaxed">
                    {dp.content}
                  </pre>
                </div>
              ))}
            </section>
          )}

          <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
            <h3 className="text-[14px] font-medium text-[#171717]">Message preferences</h3>
            <div className="divide-y divide-[rgba(23,23,23,0.06)]">
              {(
                [
                  ["consentService", "Renewal and dues reminders", data.member.consentService],
                  ["consentOffers", "Offers and return invites", data.member.consentOffers],
                  ["consentTrainer", "Trainer updates", data.member.consentTrainer],
                ] as const
              ).map(([key, label, on]) => (
                <div key={key} className="flex items-center justify-between min-h-[48px]">
                  <span className="text-[13px] text-[#525252]">{label}</span>
                  <button
                    disabled={saving}
                    onClick={() => updatePref({ [key]: !on })}
                    className={`btn-ease h-9 sm:h-7 px-3.5 sm:px-3 rounded-[6px] text-xs font-medium cursor-pointer border ${
                      on
                        ? "bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]"
                        : "bg-[#f4f4f5] border-[rgba(23,23,23,0.08)] text-[#737373]"
                    }`}
                  >
                    {on ? "On" : "Off"}
                  </button>
                </div>
              ))}
              <div className="flex items-center justify-between min-h-[48px]">
                <span className="text-[13px] text-[#525252]">Language</span>
                <button
                  disabled={saving}
                  onClick={() => updatePref({ preferredLang: data.member.preferredLang === "en" ? "hi" : "en" })}
                  className="btn-ease h-9 sm:h-7 px-3.5 sm:px-3 rounded-[6px] text-xs font-medium bg-[#f4f4f5] border border-[rgba(23,23,23,0.08)] text-[#171717] cursor-pointer"
                >
                  {data.member.preferredLang === "hi" ? "Hinglish" : "English"}
                </button>
              </div>
            </div>
          </section>

          <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <h3 className="text-[14px] font-medium text-[#171717] flex items-center gap-2 mb-3">
              <Receipt className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
              <span>Receipts</span>
            </h3>
            <div className="divide-y divide-[rgba(23,23,23,0.06)]">
              {data.receipts.map((r) => (
                <div key={r.id} className="flex items-center justify-between h-10 text-[13px]">
                  <span className="text-[#525252] truncate pr-2">
                    <span className="font-mono text-xs text-[#737373]">#{r.receiptNumber}</span>{" "}
                    {methodLabel(r.method)} · {formatDateShort(r.localDate)}
                  </span>
                  <span className="font-mono tabular-nums font-medium text-[#171717]">
                    {formatINR(r.amountPaise)}
                  </span>
                </div>
              ))}
              {data.receipts.length === 0 && (
                <p className="text-[13px] text-[#737373]">No receipts yet</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
