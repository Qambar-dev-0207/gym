"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Copy, Dumbbell, MessageSquare, UserX } from "lucide-react";
import type { RecoveryReportData } from "@/lib/analytics";
import { formatDateShort } from "@/lib/dates";
import { buildWaMeUrl, formatINR } from "@/lib/domain";

export function ReportsClient({ initial }: { initial: RecoveryReportData }) {
  const [data, setData] = useState<RecoveryReportData>(initial);
  const [loadingRange, setLoadingRange] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [hoveredWeek, setHoveredWeek] = useState<number | null>(null);

  async function changeRange(range: number) {
    setLoadingRange(range);
    try {
      const res = await fetch(`/api/reports?range=${range}`, { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoadingRange(null);
    }
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(data.mondaySummaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  }

  const maxWeekPaise = Math.max(
    150000,
    ...data.collections.weeklySeries.map((w) => w.totalPaise)
  );
  // Nice rounded chart ceiling in rupees
  const maxWeekRupees = Math.ceil(maxWeekPaise / 100 / 2000) * 2000 || 2000;
  const activePoint =
    hoveredWeek !== null ? data.collections.weeklySeries[hoveredWeek] : null;
  const maxSourceTotal = Math.max(1, ...data.leads.bySource.map((s) => s.total));

  return (
    <div className="space-y-6">
      {/* Header + range selector */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-medium leading-tight text-[#171717]">
            Reports
          </h1>
          <p className="text-[13px] sm:text-[14px] text-[#737373] mt-0.5 font-mono tabular-nums">
            {data.gym.locality}, last {data.rangeDays} days
          </p>
        </div>

        <div className="inline-flex items-center gap-1 bg-[#f4f4f5] border border-[rgba(23,23,23,0.06)] p-1 rounded-[8px]">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              disabled={loadingRange !== null}
              onClick={() => changeRange(d)}
              className={`btn-ease h-9 sm:h-7 px-3 rounded-[6px] text-xs font-medium cursor-pointer font-mono tabular-nums ${
                data.rangeDays === d
                  ? "bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                  : "text-[#737373] hover:text-[#171717]"
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* 4 numeric KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <span className="text-[13px] text-[#525252] block">Renewal rate</span>
          <span className="text-[26px] sm:text-[30px] font-medium leading-none tracking-[-0.02em] font-mono tabular-nums text-[#171717] block mt-2.5 sm:mt-3">
            {data.cohort.dueCount > 0 ? `${data.cohort.renewalRatePct}%` : "—"}
          </span>
          <span className="text-xs text-[#737373] font-mono tabular-nums block mt-1.5 sm:mt-2">
            {data.cohort.renewedCount} of {data.cohort.dueCount} due
          </span>
        </div>

        <div className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <span className="text-[13px] text-[#525252] block">Collections</span>
          <span className="text-[26px] sm:text-[30px] font-medium leading-none tracking-[-0.02em] font-mono tabular-nums text-[#171717] block mt-2.5 sm:mt-3">
            {formatINR(data.collections.rangeTotalPaise)}
          </span>
          <span className="text-xs text-[#737373] font-mono tabular-nums block mt-1.5 sm:mt-2">
            {data.collections.receiptCount} receipts
          </span>
        </div>

        <div className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <span className="text-[13px] text-[#525252] block">Silent churn</span>
          <span className="text-[26px] sm:text-[30px] font-medium leading-none tracking-[-0.02em] font-mono tabular-nums text-[#171717] block mt-2.5 sm:mt-3">
            {data.silentChurn.length}
          </span>
          <span className="text-xs text-[#737373] font-mono tabular-nums block mt-1.5 sm:mt-2">
            7d+ absent
          </span>
        </div>

        <div className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <span className="text-[13px] text-[#525252] block">Trial conversion</span>
          <span className="text-[26px] sm:text-[30px] font-medium leading-none tracking-[-0.02em] font-mono tabular-nums text-[#171717] block mt-2.5 sm:mt-3">
            {data.leads.total > 0 ? `${data.leads.conversionRatePct}%` : "—"}
          </span>
          <span className="text-xs text-[#737373] font-mono tabular-nums block mt-1.5 sm:mt-2">
            {data.leads.convertedCount} of {data.leads.total} leads
          </span>
        </div>
      </div>

      {/* Main asymmetric row: 8-week Collections Bar Chart (2/3) + Lead Source Breakdown (1/3) */}
      <div className="grid lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        <section className="lg:col-span-8 bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h2 className="text-[16px] font-medium text-[#171717]">Weekly collections</h2>
              <p className="text-xs font-mono tabular-nums text-[#737373] mt-0.5">
                Last 8 weeks · UPI {formatINR(data.collections.upiPaise)} · Cash {formatINR(data.collections.cashPaise)}
              </p>
            </div>
            {activePoint ? (
              <div className="text-right font-mono tabular-nums text-xs">
                <div className="text-[#171717] font-medium">{formatINR(activePoint.totalPaise)}</div>
                <div className="text-[#737373]">
                  {formatDateShort(activePoint.weekStart)}–{formatDateShort(activePoint.weekEnd)} ({activePoint.receiptCount})
                </div>
              </div>
            ) : (
              <div className="text-right font-mono tabular-nums text-xs text-[#737373]">
                Current week highlighted
              </div>
            )}
          </div>

          {/* Crisp SVG bar chart — neutral steps, single forest-green accent on current week */}
          <div className="flex-1 flex flex-col justify-end">
            <div className="relative h-56 sm:h-64 w-full">
              {/* Hairline Y-grid */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => (
                <div
                  key={frac}
                  className="absolute inset-x-0 flex items-center"
                  style={{ bottom: `${frac * 100}%` }}
                >
                  <span className="text-[10px] font-mono tabular-nums text-[#737373] w-12 pr-2 text-right shrink-0">
                    {frac === 0 ? "₹0" : `₹${Math.round((maxWeekRupees * frac) / 1000)}k`}
                  </span>
                  <div className="flex-1 border-t border-[rgba(23,23,23,0.06)]" />
                </div>
              ))}

              {/* Bars */}
              <div className="absolute inset-y-0 left-12 right-1 grid grid-cols-8 gap-2 sm:gap-4 items-end">
                {data.collections.weeklySeries.map((pt, idx) => {
                  const pct = Math.max(pt.totalPaise > 0 ? 4 : 0, Math.round((pt.totalPaise / 100 / maxWeekRupees) * 100));
                  const active = hoveredWeek === idx;
                  return (
                    <button
                      key={pt.weekStart}
                      type="button"
                      onMouseEnter={() => setHoveredWeek(idx)}
                      onMouseLeave={() => setHoveredWeek(null)}
                      onFocus={() => setHoveredWeek(idx)}
                      onBlur={() => setHoveredWeek(null)}
                      onClick={() => setHoveredWeek(active ? null : idx)}
                      aria-label={`${pt.label}: ${formatINR(pt.totalPaise)}`}
                      className="h-full flex items-end justify-center cursor-pointer group"
                    >
                      <div
                        className={`w-full max-w-[38px] rounded-t-[4px] transition-colors ${
                          pt.isCurrent
                            ? "bg-[#00654f]"
                            : active
                            ? "bg-[#737373]"
                            : "bg-[#e4e4e7] group-hover:bg-[#a1a1aa]"
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* X-axis week labels */}
            <div className="pl-12 pr-1 grid grid-cols-8 gap-2 sm:gap-4 mt-2">
              {data.collections.weeklySeries.map((pt) => (
                <div
                  key={pt.weekStart}
                  className={`text-[10px] sm:text-[11px] font-mono tabular-nums text-center truncate ${
                    pt.isCurrent ? "text-[#171717] font-medium" : "text-[#737373]"
                  }`}
                >
                  {pt.label}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Narrower ranked list: Lead sources */}
        <section className="lg:col-span-4 bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-medium text-[#171717]">Leads by source</h2>
              <Link href="/owner/leads" className="text-xs font-medium text-[#00654f] hover:underline">
                Open pipeline
              </Link>
            </div>

            {data.leads.bySource.length === 0 ? (
              <p className="text-[13px] text-[#737373]">No trial leads logged yet</p>
            ) : (
              <div className="space-y-3.5">
                {data.leads.bySource.map((s) => (
                  <div key={s.source} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-[13px]">
                      <span className="text-[#171717]">{s.label}</span>
                      <span className="font-mono tabular-nums text-xs text-[#737373]">
                        {s.total} · {s.converted} joined
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#f4f4f5] overflow-hidden">
                      <div
                        className="h-full bg-[#00654f] rounded-full"
                        style={{ width: `${Math.round((s.total / maxSourceTotal) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[rgba(23,23,23,0.06)] grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="text-[18px] font-medium font-mono tabular-nums text-[#171717]">
                {data.leads.openCount}
              </div>
              <div className="text-[11px] text-[#737373]">Open</div>
            </div>
            <div>
              <div className="text-[18px] font-medium font-mono tabular-nums text-[#b45309]">
                {data.leads.overdueCount}
              </div>
              <div className="text-[11px] text-[#737373]">Due today</div>
            </div>
            <div>
              <div className="text-[18px] font-medium font-mono tabular-nums text-[#00654f]">
                {data.leads.convertedCount}
              </div>
              <div className="text-[11px] text-[#737373]">Converted</div>
            </div>
          </div>
        </section>
      </div>

      {/* Monday Recovery Report (copy / WhatsApp) */}
      <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-medium text-[#171717]">Monday recovery summary</h2>
            <p className="text-[13px] text-[#737373] mt-0.5">
              Recovered {formatINR(data.cohort.recoveredPaise)} · At risk {formatINR(data.cohort.atRiskPaise)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <button
              onClick={copySummary}
              className="btn-ease flex-1 sm:flex-none h-10 sm:h-9 px-3.5 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-white hover:bg-[#f4f4f5] text-[13px] font-medium text-[#171717] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-[#16a34a]" strokeWidth={1.5} /> : <Copy className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
            {data.gym.ownerPhone && (
              <a
                href={buildWaMeUrl(data.gym.ownerPhone, data.mondaySummaryText)}
                target="_blank"
                rel="noreferrer"
                className="btn-ease flex-1 sm:flex-none h-10 sm:h-9 px-3.5 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[13px] font-medium inline-flex items-center justify-center gap-2"
              >
                <MessageSquare className="w-4 h-4" strokeWidth={1.5} />
                <span>Send to owner</span>
                <ArrowUpRight className="w-4 h-4 opacity-80" strokeWidth={1.5} />
              </a>
            )}
          </div>
        </div>

        <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#525252] bg-[#fafafa] border border-[rgba(23,23,23,0.06)] rounded-[8px] p-4">
          {data.mondaySummaryText}
        </pre>

        {data.cohort.members.length > 0 && (
          <div className="divide-y divide-[rgba(23,23,23,0.06)] pt-1">
            {data.cohort.members.map((cm) => (
              <div key={`${cm.memberId}-${cm.endDate}`} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                <div className="min-w-0">
                  <span className="font-medium text-[#171717]">{cm.fullName}</span>
                  <span className="text-xs font-mono text-[#737373] ml-2">Due {formatDateShort(cm.endDate)}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums text-xs">
                  <span className="text-[#525252]">{formatINR(cm.planPricePaise)}</span>
                  <span
                    className={
                      cm.outcome === "RENEWED"
                        ? "text-[#15803d]"
                        : cm.outcome === "GRACE"
                        ? "text-[#b45309]"
                        : "text-[#b91c1c]"
                    }
                  >
                    {cm.outcome === "RENEWED" ? "Renewed" : cm.outcome === "GRACE" ? "In grace" : "Lapsed"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bottom split: Silent churn + PT renewal watch */}
      <div className="grid lg:grid-cols-2 gap-5 sm:gap-6 items-start">
        <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-medium text-[#171717] flex items-center gap-2">
              <UserX className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
              <span>Silent churn (7d+ absent)</span>
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#737373]">{data.silentChurn.length}</span>
          </div>
          <p className="text-[13px] text-[#737373]">Active members who stopped showing up — friendly check-in, not a sales pitch</p>

          {data.silentChurn.length === 0 ? (
            <p className="text-[13px] text-[#737373] py-4">Every active member visited this week</p>
          ) : (
            <div className="divide-y divide-[rgba(23,23,23,0.06)]">
              {data.silentChurn.map((m) => {
                const msg =
                  m.lang === "hi"
                    ? `Hi ${m.fullName.split(" ")[0]}, kaafi din se gym mein dekha nahi. Sab theek hai? Koi timing issue ho toh batayein.`
                    : `Hi ${m.fullName.split(" ")[0]}, missed seeing you at ${data.gym.name} this week. Hope everything is well — let us know if we can help with your schedule.`;
                return (
                  <div key={m.memberId} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[14px] font-medium text-[#171717] truncate">{m.fullName}</div>
                      <div className="text-xs font-mono tabular-nums text-[#737373]">
                        {m.daysAbsent}d absent · ends {formatDateShort(m.endDate)}
                      </div>
                    </div>
                    {m.consentService && (
                      <a
                        href={buildWaMeUrl(m.phone, msg)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-ease h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-white hover:bg-[#f4f4f5] text-xs font-medium text-[#171717] inline-flex items-center gap-1.5 shrink-0"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#737373]" strokeWidth={1.5} />
                        <span>Check in</span>
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-medium text-[#171717] flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
              <span>PT renewal watch</span>
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#737373]">{data.ptWatch.length}</span>
          </div>
          <p className="text-[13px] text-[#737373]">Personal training packs with 2 or fewer sessions remaining</p>

          {data.ptWatch.length === 0 ? (
            <p className="text-[13px] text-[#737373] py-4">No PT packs nearing zero</p>
          ) : (
            <div className="divide-y divide-[rgba(23,23,23,0.06)]">
              {data.ptWatch.map((p) => (
                <div key={p.packageId} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-[#171717] truncate">{p.fullName}</div>
                    <div className="text-xs text-[#737373]">{p.packName}</div>
                  </div>
                  <span
                    className={`font-mono tabular-nums text-xs font-medium shrink-0 ${
                      p.remainingSessions === 0 ? "text-[#b91c1c]" : "text-[#b45309]"
                    }`}
                  >
                    {p.remainingSessions} / {p.totalSessions} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
