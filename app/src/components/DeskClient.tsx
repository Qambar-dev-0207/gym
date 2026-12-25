"use client";

import { useCallback, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, QrCode, Search, XCircle } from "lucide-react";
import type { EnrichedMember } from "@/lib/queries";
import { formatDateShort } from "@/lib/dates";
import { formatINR } from "@/lib/domain";
import { QrCameraScanner } from "./QrCameraScanner";
import { StatusPill } from "./StatusPill";

interface DeskSnapshot {
  today: string;
  gym: { name: string; locality: string; graceDays: number };
  metrics: { active: number; grace: number; expired: number; visitsToday: number };
  members: EnrichedMember[];
}

interface ScanOutcome {
  status: string;
  memberName?: string;
  message: string;
  duePaise?: number;
}

export function DeskClient({ initial }: { initial: DeskSnapshot }) {
  const [data, setData] = useState<DeskSnapshot>(initial);
  const [query, setQuery] = useState("");
  const [manualToken, setManualToken] = useState("");
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [mobileMode, setMobileMode] = useState<"search" | "scan">("search");

  const reload = useCallback(async () => {
    const res = await fetch("/api/snapshot", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);

  const performCheckin = useCallback(
    async (payload: { memberId?: string; passToken?: string; method: "DESK_SEARCH" | "MEMBER_QR" | "MANUAL" }) => {
      setBusy(true);
      try {
        const res = await fetch("/api/visits/checkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        setOutcome({
          status: json.status || (res.ok ? "ADMITTED" : "ERROR"),
          memberName: json.memberName,
          message: json.message || json.error || "Unable to verify check-in",
          duePaise: json.duePaise,
        });
        await reload();
      } catch {
        setOutcome({
          status: "ERROR",
          message: "Offline or unreachable — verify manually with owner",
        });
      } finally {
        setBusy(false);
      }
    },
    [reload]
  );

  const handleQrScan = useCallback(
    (decodedText: string) => {
      performCheckin({ passToken: decodedText.trim(), method: "MEMBER_QR" });
    },
    [performCheckin]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.members;
    return data.members.filter(
      (m) => m.fullName.toLowerCase().includes(q) || m.phone.includes(q) || m.phoneLast4.includes(q)
    );
  }, [data.members, query]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-medium leading-tight text-[#171717]">Check-in</h1>
          <p className="text-[13px] sm:text-[14px] text-[#737373] mt-0.5 font-mono tabular-nums">
            {formatDateShort(data.today, true)} · {data.metrics.visitsToday} visits · {data.metrics.grace} in grace
          </p>
        </div>
      </div>

      {/* Mobile 1-tap mode switch so QR scanner is never buried under member list */}
      <div className="lg:hidden grid grid-cols-2 gap-1 bg-[#f4f4f5] p-1 rounded-[10px] border border-[rgba(23,23,23,0.06)]">
        <button
          onClick={() => setMobileMode("search")}
          className={`btn-ease h-10 rounded-[8px] text-[14px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer ${
            mobileMode === "search" ? "bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)]" : "text-[#525252]"
          }`}
        >
          <Search className="w-4 h-4" strokeWidth={1.5} />
          <span>Search</span>
        </button>
        <button
          onClick={() => setMobileMode("scan")}
          className={`btn-ease h-10 rounded-[8px] text-[14px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer ${
            mobileMode === "scan" ? "bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.05)]" : "text-[#525252]"
          }`}
        >
          <QrCode className="w-4 h-4" strokeWidth={1.5} />
          <span>QR scan</span>
        </button>
      </div>

      {outcome && (
        <div
          role="status"
          className={`rounded-[12px] border p-4 flex items-start gap-3 ${
            outcome.status === "ADMITTED"
              ? "bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]"
              : outcome.status === "GRACE_ADMITTED" || outcome.status === "ALREADY_CHECKED_IN"
              ? "bg-[#fffbeb] border-[#fde68a] text-[#b45309]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]"
          }`}
        >
          {outcome.status === "ADMITTED" ? (
            <CheckCircle2 className="w-[18px] h-[18px] shrink-0 mt-0.5" strokeWidth={1.5} />
          ) : outcome.status === "GRACE_ADMITTED" || outcome.status === "ALREADY_CHECKED_IN" ? (
            <AlertCircle className="w-[18px] h-[18px] shrink-0 mt-0.5" strokeWidth={1.5} />
          ) : (
            <XCircle className="w-[18px] h-[18px] shrink-0 mt-0.5" strokeWidth={1.5} />
          )}
          <div className="space-y-0.5">
            <div className="text-[14px] font-medium">
              {outcome.memberName ? `${outcome.memberName}, ` : ""}
              {outcome.status.replaceAll("_", " ").toLowerCase()}
            </div>
            <p className="text-[13px] opacity-90">{outcome.message}</p>
            {outcome.duePaise && outcome.duePaise > 0 ? (
              <p className="text-xs font-mono tabular-nums mt-1">Pending balance: {formatINR(outcome.duePaise)}</p>
            ) : null}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section
          className={`${
            mobileMode === "scan" ? "hidden lg:block" : "block"
          } lg:col-span-7 xl:col-span-8 bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden`}
        >
          <div className="p-4 sm:p-5 pb-3 sm:pb-4 border-b border-[rgba(23,23,23,0.06)] space-y-3">
            <h2 className="text-[16px] font-medium text-[#171717]">Quick lookup</h2>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2"
                strokeWidth={1.5}
              />
              <input
                type="search"
                inputMode="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name or last 4 digits"
                className="w-full h-11 sm:h-10 pl-9 pr-3 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-[#fafafa] text-[16px] sm:text-[14px] focus:bg-white"
              />
            </div>
          </div>

          <div className="divide-y divide-[rgba(23,23,23,0.06)]">
            {filtered.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 px-4 sm:px-5 min-h-[64px] sm:h-14 py-2 sm:py-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[14px] font-medium text-[#171717] truncate">{m.fullName}</span>
                    <span className="sm:hidden">
                      <StatusPill state={m.pass.state} label={m.pass.label} compact />
                    </span>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-[#737373] mt-0.5">
                    {m.phoneLast4}
                    {m.visitedToday ? " · In" : ""}
                    {m.duePaise > 0 ? ` · ${formatINR(m.duePaise)} due` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="hidden sm:block">
                    <StatusPill state={m.pass.state} label={m.pass.label} compact />
                  </div>
                  <button
                    disabled={busy}
                    onClick={() => performCheckin({ memberId: m.id, method: "DESK_SEARCH" })}
                    className={`btn-ease h-10 sm:h-8 px-4 sm:px-3.5 rounded-[8px] text-[13px] font-medium cursor-pointer disabled:opacity-50 ${
                      m.pass.state === "ACTIVE"
                        ? "bg-[#00654f] hover:bg-[#00513f] text-white"
                        : m.pass.state === "GRACE"
                        ? "bg-[#fffbeb] border border-[#fde68a] text-[#b45309]"
                        : "bg-[#f4f4f5] border border-[rgba(23,23,23,0.08)] text-[#525252]"
                    }`}
                  >
                    {m.visitedToday ? "Verify" : "Check in"}
                  </button>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <p className="text-[14px] text-[#737373] py-10 text-center">No matching members</p>
            )}
          </div>
        </section>

        <section
          className={`${
            mobileMode === "search" ? "hidden lg:block" : "block"
          } lg:col-span-5 xl:col-span-4 bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-5`}
        >
          <div>
            <h2 className="text-[16px] font-medium text-[#171717] flex items-center gap-2">
              <QrCode className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
              <span>QR scanner</span>
            </h2>
            <p className="text-[13px] text-[#737373] mt-1">Scan a member pass from their phone</p>
          </div>

          <QrCameraScanner onScan={handleQrScan} />

          <div className="pt-4 border-t border-[rgba(23,23,23,0.06)] space-y-2">
            <label className="block text-[13px] text-[#525252]">Pass token</label>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!manualToken.trim()) return;
                performCheckin({ passToken: manualToken.trim(), method: "MEMBER_QR" });
                setManualToken("");
              }}
            >
              <input
                type="text"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                placeholder="pass_..."
                className="flex-1 h-11 sm:h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-[#fafafa] text-[16px] sm:text-[13px] font-mono"
              />
              <button
                type="submit"
                disabled={busy}
                className="btn-ease h-11 sm:h-9 px-4 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[13px] font-medium cursor-pointer"
              >
                Verify
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
