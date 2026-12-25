"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  CreditCard,
  Dumbbell,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  UserPlus,
  X,
} from "lucide-react";
import type { EnrichedMember } from "@/lib/queries";
import { formatDateShort } from "@/lib/dates";
import { formatINR, methodLabel } from "@/lib/domain";
import { StatusPill, statusEdgeColor } from "./StatusPill";

interface PlanItem {
  id: string;
  name: string;
  durationDays: number;
  pricePaise: number;
  isActive: boolean;
}

interface StaffItem {
  id: string;
  name: string;
  role: string;
  phone: string;
  email: string | null;
  isActive: boolean;
}

interface ReceiptItem {
  id: string;
  receiptNumber: number;
  memberId: string;
  memberName: string;
  kind: string;
  method: string;
  amountPaise: number;
  referenceNote: string | null;
  localDate: string;
}

interface SnapshotData {
  today: string;
  gym: { id: string; slug: string; name: string; locality: string; upiId: string; graceDays: number };
  metrics: {
    total: number;
    active: number;
    expiringSoon: number;
    grace: number;
    expired: number;
    paused: number;
    duesTotalPaise: number;
    duesCount: number;
    visitsToday: number;
    collectedTodayPaise: number;
    totalsByMethod: Record<string, number>;
  };
  members: EnrichedMember[];
  plans: PlanItem[];
  staff: StaffItem[];
  todayReceipts: ReceiptItem[];
}

type FilterKey = "ALL" | "ACTIVE" | "EXPIRING" | "GRACE" | "DUES" | "VISITS" | "EXPIRED";

export function OwnerDeskClient({ initial }: { initial: SnapshotData }) {
  const router = useRouter();
  const [data, setData] = useState<SnapshotData>(initial);
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(initial.members[0]?.id ?? "");
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [showRenew, setShowRenew] = useState(false);
  const [showDue, setShowDue] = useState(false);
  const [showPt, setShowPt] = useState(false);
  const [showGrace, setShowGrace] = useState(false);

  const [addForm, setAddForm] = useState({
    fullName: "",
    phone: "",
    planId: initial.plans[0]?.id ?? "",
    paidNowRupees: String((initial.plans[0]?.pricePaise ?? 150000) / 100),
    method: "DIRECT_UPI" as "DIRECT_UPI" | "CASH",
    preferredLang: "en" as "en" | "hi",
  });
  const [renewForm, setRenewForm] = useState({
    planId: initial.plans[0]?.id ?? "",
    method: "DIRECT_UPI" as "DIRECT_UPI" | "CASH" | "AUTOPAY_SIM",
    paidNowRupees: "",
    referenceNote: "",
  });
  const [dueForm, setDueForm] = useState({
    billId: "",
    amountRupees: "",
    method: "DIRECT_UPI" as "DIRECT_UPI" | "CASH",
  });
  const [ptForm, setPtForm] = useState({
    packName: "PT, 12 sessions",
    totalSessions: 12,
    priceRupees: 6000,
    trainerId: initial.staff.find((s) => s.role === "TRAINER")?.id ?? "",
    method: "DIRECT_UPI" as "DIRECT_UPI" | "CASH",
  });
  const [graceReason, setGraceReason] = useState("UPI bank delay, regular member");

  const reload = useCallback(async () => {
    const res = await fetch("/api/snapshot", { cache: "no-store" });
    if (res.ok) {
      const next = await res.json();
      setData(next);
      router.refresh();
    }
  }, [router]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.members.filter((m) => {
      const matchesFilter =
        filter === "ALL"
          ? true
          : filter === "ACTIVE"
          ? m.pass.state === "ACTIVE"
          : filter === "EXPIRING"
          ? m.pass.isExpiringSoon
          : filter === "GRACE"
          ? m.pass.state === "GRACE"
          : filter === "DUES"
          ? m.duePaise > 0
          : filter === "VISITS"
          ? m.visitedToday
          : m.pass.state === "EXPIRED" || m.pass.state === "NO_TERM";
      if (!matchesFilter) return false;
      if (!q) return true;
      return m.fullName.toLowerCase().includes(q) || m.phone.includes(q) || m.phoneLast4.includes(q);
    });
  }, [data.members, filter, query]);

  const selected = data.members.find((m) => m.id === selectedId) ?? filtered[0] ?? data.members[0] ?? null;

  async function runAction(
    fn: () => Promise<Response>,
    okMsg: (j: Record<string, unknown>) => string,
    kind: "ok" | "warn" = "ok"
  ) {
    setBusy(true);
    setToast(null);
    try {
      const res = await fn();
      const json = await res.json();
      if (!res.ok) {
        setToast({ kind: "err", text: json.error || json.message || "Action failed" });
        return false;
      }
      setToast({ kind, text: okMsg(json) });
      await reload();
      return true;
    } catch {
      setToast({ kind: "err", text: "Network error" });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckin(m: EnrichedMember) {
    setBusy(true);
    setToast(null);
    try {
      const res = await fetch("/api/visits/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: m.id, method: "DESK_SEARCH" }),
      });
      const json = await res.json();
      if (json.status === "ADMITTED") setToast({ kind: "ok", text: `${m.fullName} checked in` });
      else if (json.status === "GRACE_ADMITTED" || json.status === "ALREADY_CHECKED_IN")
        setToast({ kind: "warn", text: `${m.fullName}: ${json.message}` });
      else setToast({ kind: "err", text: `${m.fullName}: ${json.message || json.error}` });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  const statCards: Array<{ key: FilterKey; label: string; value: string | number; meta: string }> = [
    { key: "ACTIVE", label: "Active", value: data.metrics.active, meta: `of ${data.metrics.total} total` },
    { key: "EXPIRING", label: "Expiring 7d", value: data.metrics.expiringSoon, meta: `${data.metrics.grace} in grace` },
    { key: "DUES", label: "Pending dues", value: formatINR(data.metrics.duesTotalPaise), meta: `${data.metrics.duesCount} bills` },
    { key: "VISITS", label: "Visits today", value: data.metrics.visitsToday, meta: `${data.metrics.expired} expired` },
  ];

  const tabs: Array<{ key: FilterKey; label: string; count: number }> = [
    { key: "ALL", label: "All", count: data.metrics.total },
    { key: "ACTIVE", label: "Active", count: data.metrics.active },
    { key: "EXPIRING", label: "Expiring", count: data.metrics.expiringSoon },
    { key: "GRACE", label: "Grace", count: data.metrics.grace },
    { key: "DUES", label: "Dues", count: data.metrics.duesCount },
    { key: "EXPIRED", label: "Expired", count: data.metrics.expired },
  ];

  const selectedPlan = data.plans.find((p) => p.id === renewForm.planId) ?? data.plans[0];
  const computedRenewRupees = selectedPlan
    ? renewForm.method === "AUTOPAY_SIM" && selectedPlan.durationDays === 30
      ? Math.max(0, selectedPlan.pricePaise / 100 - 101)
      : selectedPlan.pricePaise / 100
    : 1500;

  function renderMemberDetail(m: EnrichedMember, isSheet = false) {
    return (
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[18px] font-medium text-[#171717] truncate">{m.fullName}</h2>
            <p className="text-xs font-mono tabular-nums text-[#737373] mt-0.5">
              +91 {m.phone} · {m.preferredLang === "hi" ? "Hinglish" : "English"}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <StatusPill state={m.pass.state} label={m.pass.label} />
            {isSheet && (
              <button
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close details"
                className="btn-ease w-9 h-9 rounded-[8px] flex items-center justify-center text-[#737373] hover:bg-[#f4f4f5] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 py-4 border-y border-[rgba(23,23,23,0.06)] text-[13px]">
          <div>
            <dt className="text-xs text-[#737373]">
              {m.pass.state === "PAUSED" ? "Original end" : "Valid through"}
            </dt>
            <dd className="font-mono tabular-nums font-medium text-[#171717] mt-1">
              {m.currentTerm ? formatDateShort(m.currentTerm.endDate, true) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#737373]">Pending dues</dt>
            <dd
              className={`font-mono tabular-nums font-medium mt-1 ${
                m.duePaise > 0 ? "text-[#b45309]" : "text-[#171717]"
              }`}
            >
              {formatINR(m.duePaise)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#737373]">Plan</dt>
            <dd className="text-[#171717] mt-1">{m.currentTerm?.planNameSnapshot ?? "None"}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#737373]">Visits this month</dt>
            <dd className="font-mono tabular-nums text-[#171717] mt-1">{m.visitsThisMonth}</dd>
          </div>
          {m.pass.state === "GRACE" && m.pass.graceDeadline && (
            <div className="col-span-2 text-xs text-[#b45309] bg-[#fffbeb] border border-[#fde68a] rounded-[8px] px-3 py-2 font-mono tabular-nums">
              Grace day {m.pass.graceDay} of {m.pass.totalGraceDays}, ends{" "}
              {formatDateShort(m.pass.graceDeadline)}
            </div>
          )}
        </dl>

        <div className="space-y-2">
          <button
            disabled={busy}
            onClick={() => handleCheckin(m)}
            className="btn-ease w-full h-11 sm:h-10 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-4 h-4" strokeWidth={1.5} />
            <span>{m.visitedToday ? "Verify check-in" : "Check in"}</span>
          </button>

          {m.pass.state !== "PAUSED" && (
            <button
              disabled={busy}
              onClick={() => {
                const p = data.plans[0];
                setRenewForm({
                  planId: p?.id ?? "",
                  method: "DIRECT_UPI",
                  paidNowRupees: "",
                  referenceNote: "",
                });
                setMobileSheetOpen(false);
                setShowRenew(true);
              }}
              className="btn-ease w-full h-11 sm:h-9 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-white hover:bg-[#f4f4f5] text-[#171717] text-[14px] sm:text-[13px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <CreditCard className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
              <span>Renew membership</span>
            </button>
          )}

          {m.duePaise > 0 && m.openBills[0] && (
            <button
              disabled={busy}
              onClick={() => {
                const b = m.openBills[0];
                setDueForm({
                  billId: b.id,
                  amountRupees: String(b.remainingPaise / 100),
                  method: "DIRECT_UPI",
                });
                setMobileSheetOpen(false);
                setShowDue(true);
              }}
              className="btn-ease w-full h-11 sm:h-9 rounded-[8px] bg-[#fffbeb] border border-[#fde68a] text-[#b45309] text-[14px] sm:text-[13px] font-medium cursor-pointer"
            >
              Settle dues ({formatINR(m.duePaise)})
            </button>
          )}

          {(m.pass.state === "EXPIRED" || m.pass.state === "GRACE") && (
            <button
              disabled={busy}
              onClick={() => {
                setGraceReason("UPI bank delay, regular member");
                setMobileSheetOpen(false);
                setShowGrace(true);
              }}
              className="btn-ease w-full h-11 sm:h-9 rounded-[8px] border border-[rgba(23,23,23,0.1)] bg-[#fafafa] hover:bg-[#f4f4f5] text-[#525252] text-[13px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4 text-[#b45309]" strokeWidth={1.5} />
              <span>Grant 3-day grace</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              disabled={busy}
              onClick={() => {
                setMobileSheetOpen(false);
                setShowPt(true);
              }}
              className="btn-ease h-11 sm:h-9 rounded-[8px] border border-[rgba(23,23,23,0.08)] bg-[#fafafa] hover:bg-[#f4f4f5] text-[#171717] text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Dumbbell className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
              <span>Assign PT</span>
            </button>
            {m.currentTerm && (
              <button
                disabled={busy}
                onClick={() =>
                  runAction(
                    () =>
                      fetch(`/api/members/${m.id}/pause`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: m.pass.state === "PAUSED" ? "RESUME" : "PAUSE",
                          reason: m.pass.state === "PAUSED" ? undefined : "Owner hold",
                        }),
                      }),
                    (j) =>
                      j.status === "PAUSED"
                        ? `${m.fullName} paused`
                        : `Resumed after ${j.holdDays} day(s), ends ${formatDateShort(String(j.newEndDate))}`,
                    "warn"
                  )
                }
                className="btn-ease h-11 sm:h-9 rounded-[8px] border border-[rgba(23,23,23,0.08)] bg-[#fafafa] hover:bg-[#f4f4f5] text-[#171717] text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {m.pass.state === "PAUSED" ? (
                  <>
                    <PlayCircle className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <PauseCircle className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
                    <span>Pause</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {m.activePt && (
          <div className="pt-4 border-t border-[rgba(23,23,23,0.06)] space-y-2">
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[#525252]">{m.activePt.packName}</span>
              <span
                className={`font-mono tabular-nums text-xs font-medium ${
                  m.activePt.remainingSessions === 0 ? "text-[#b91c1c]" : "text-[#171717]"
                }`}
              >
                {m.activePt.remainingSessions} / {m.activePt.totalSessions} left
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-[#e5e5e5] overflow-hidden">
              <div
                className={`h-full ${m.activePt.remainingSessions === 0 ? "bg-[#dc2626]" : "bg-[#00654f]"}`}
                style={{
                  width: `${Math.round(
                    (m.activePt.remainingSessions / Math.max(1, m.activePt.totalSessions)) * 100
                  )}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page header */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[26px] sm:text-[28px] font-medium leading-tight text-[#171717]">Desk</h1>
          <p className="text-[13px] sm:text-[14px] text-[#737373] mt-0.5 font-mono tabular-nums truncate">
            {data.gym.locality}, {formatDateShort(data.today, true)}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => reload()}
            aria-label="Refresh"
            className="btn-ease h-10 sm:h-9 w-10 sm:w-auto sm:px-3 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-white text-[13px] font-medium text-[#171717] hover:bg-[#f4f4f5] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            onClick={() => {
              const p = data.plans[0];
              setAddForm({
                fullName: "",
                phone: "",
                planId: p?.id ?? "",
                paidNowRupees: String((p?.pricePaise ?? 150000) / 100),
                method: "DIRECT_UPI",
                preferredLang: "en",
              });
              setShowAdd(true);
            }}
            className="btn-ease h-10 sm:h-9 px-3.5 sm:px-4 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" strokeWidth={1.5} />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* 4 balanced numeric stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((c) => {
          const active = filter === c.key;
          return (
            <button
              key={c.key}
              onClick={() => setFilter(active ? "ALL" : c.key)}
              className={`btn-ease text-left rounded-[12px] border p-4 sm:p-5 cursor-pointer ${
                active
                  ? "bg-white border-[#00654f] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                  : "bg-white border-[rgba(23,23,23,0.08)] hover:border-[rgba(23,23,23,0.16)] shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
              }`}
            >
              <span className="text-[13px] text-[#525252] block">{c.label}</span>
              <span className="text-[26px] sm:text-[30px] font-medium leading-none tracking-[-0.02em] tabular-nums text-[#171717] block mt-2.5 sm:mt-3">
                {c.value}
              </span>
              <span className="text-xs text-[#737373] font-mono tabular-nums block mt-1.5 sm:mt-2">{c.meta}</span>
            </button>
          );
        })}
      </div>

      {toast && (
        <div
          role="status"
          className={`rounded-[8px] border px-4 py-3 text-[13px] flex items-center justify-between gap-4 ${
            toast.kind === "ok"
              ? "bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]"
              : toast.kind === "warn"
              ? "bg-[#fffbeb] border-[#fde68a] text-[#b45309]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]"
          }`}
        >
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="opacity-70 hover:opacity-100 cursor-pointer shrink-0">
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      )}

      {/* Main split */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 xl:col-span-8 bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
          <div className="p-4 sm:p-5 pb-3 sm:pb-4 border-b border-[rgba(23,23,23,0.06)] space-y-3">
            {/* Wrap cleanly on narrow screens so zero tab is ever clipped mid-letter */}
            <div className="flex flex-wrap items-center gap-1.5">
              {tabs.map((t) => {
                const active = filter === t.key;
                return (
                  <button
                    key={t.key}
                    onClick={() => setFilter(t.key)}
                    className={`btn-ease h-8 px-2.5 rounded-[6px] text-[12px] sm:text-[13px] whitespace-nowrap cursor-pointer inline-flex items-center gap-1 ${
                      active
                        ? "bg-[#171717] text-white font-medium"
                        : "bg-[#f4f4f5] text-[#525252] hover:text-[#171717]"
                    }`}
                  >
                    <span>{t.label}</span>
                    <span className={`font-mono text-[11px] tabular-nums ${active ? "text-[#d4d4d4]" : "text-[#737373]"}`}>
                      {t.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search
                className="w-4 h-4 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2"
                strokeWidth={1.5}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name or last 4 digits"
                className="w-full h-11 sm:h-9 pl-9 pr-3 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-[#fafafa] text-[16px] sm:text-[14px] text-[#171717] placeholder:text-[#737373] focus:bg-white"
              />
            </div>
          </div>

          <div className="divide-y divide-[rgba(23,23,23,0.06)]">
            <div className="hidden sm:grid grid-cols-12 px-5 h-9 items-center text-xs text-[#737373] bg-[#fafafa]">
              <div className="col-span-5">Member</div>
              <div className="col-span-3">Status</div>
              <div className="col-span-2 text-right">Dues</div>
              <div className="col-span-2 text-right">Ends</div>
            </div>

            {filtered.map((m) => {
              const isSel = selected?.id === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    setSelectedId(m.id);
                    if (typeof window !== "undefined" && window.innerWidth < 1024) {
                      setMobileSheetOpen(true);
                    }
                  }}
                  className={`btn-ease w-full text-left relative grid grid-cols-12 items-center px-4 sm:px-5 min-h-[60px] sm:h-14 py-2 sm:py-0 cursor-pointer ${
                    isSel ? "bg-[#f4f4f5]" : "hover:bg-[#fafafa]"
                  }`}
                >
                  {isSel && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-0 bottom-0 w-[3px] ${statusEdgeColor(m.pass.state)}`}
                    />
                  )}
                  <div className="col-span-7 sm:col-span-5 min-w-0 pr-2">
                    <div className="text-[14px] font-medium text-[#171717] truncate">{m.fullName}</div>
                    <div className="text-xs text-[#737373] font-mono tabular-nums flex flex-wrap items-center gap-x-1.5">
                      <span>{m.phoneLast4}</span>
                      {m.visitedToday && <span>· In</span>}
                      {m.activePt && (
                        <span>
                          · PT {m.activePt.remainingSessions}/{m.activePt.totalSessions}
                        </span>
                      )}
                      {m.duePaise > 0 && (
                        <span className="sm:hidden text-[#b45309] font-medium">· {formatINR(m.duePaise)}</span>
                      )}
                    </div>
                  </div>
                  <div className="col-span-5 sm:col-span-3 flex flex-col items-end sm:items-start sm:flex-row gap-0.5">
                    <StatusPill state={m.pass.state} label={m.pass.label} />
                    <span className="sm:hidden text-[11px] font-mono tabular-nums text-[#737373]">
                      {m.currentTerm ? formatDateShort(m.currentTerm.endDate) : "—"}
                    </span>
                  </div>
                  <div className="hidden sm:block col-span-2 text-right font-mono text-[13px] tabular-nums">
                    <span className={m.duePaise > 0 ? "text-[#b45309] font-medium" : "text-[#737373]"}>
                      {m.duePaise > 0 ? formatINR(m.duePaise) : "—"}
                    </span>
                  </div>
                  <div className="hidden sm:block col-span-2 text-right font-mono text-[13px] tabular-nums text-[#525252]">
                    {m.currentTerm ? formatDateShort(m.currentTerm.endDate) : "—"}
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="py-12 text-center text-[14px] text-[#737373]">No matching members</div>
            )}
          </div>
        </section>

        {/* Desktop right inspector */}
        <div className="hidden lg:block lg:col-span-5 xl:col-span-4 space-y-4">
          {selected && (
            <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              {renderMemberDetail(selected, false)}
            </section>
          )}

          <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-[14px] text-[#525252]">Collected today</h3>
              <span className="text-[22px] font-medium font-mono tabular-nums text-[#171717]">
                {formatINR(data.metrics.collectedTodayPaise)}
              </span>
            </div>
            {Object.keys(data.metrics.totalsByMethod).length > 0 && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs font-mono tabular-nums text-[#737373]">
                {Object.entries(data.metrics.totalsByMethod).map(([m, amt]) => (
                  <span key={m}>
                    {methodLabel(m)} {formatINR(amt)}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-4 divide-y divide-[rgba(23,23,23,0.06)]">
              {data.todayReceipts.map((r) => (
                <div key={r.id} className="flex items-center justify-between h-9 text-[13px]">
                  <span className="truncate pr-2 text-[#525252]">
                    <span className="font-mono text-xs text-[#737373]">#{r.receiptNumber}</span>{" "}
                    {r.memberName}
                  </span>
                  <span className="font-mono tabular-nums text-[#171717] shrink-0">
                    {formatINR(r.amountPaise)}
                  </span>
                </div>
              ))}
              {data.todayReceipts.length === 0 && (
                <p className="text-[13px] text-[#737373]">No receipts recorded today</p>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Mobile Collected today card */}
      <section className="lg:hidden bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-[14px] text-[#525252]">Collected today</h3>
          <span className="text-[20px] font-medium font-mono tabular-nums text-[#171717]">
            {formatINR(data.metrics.collectedTodayPaise)}
          </span>
        </div>
        {data.todayReceipts.length > 0 && (
          <div className="mt-3 divide-y divide-[rgba(23,23,23,0.06)]">
            {data.todayReceipts.map((r) => (
              <div key={r.id} className="flex items-center justify-between h-9 text-[13px]">
                <span className="truncate pr-2 text-[#525252]">
                  <span className="font-mono text-xs text-[#737373]">#{r.receiptNumber}</span>{" "}
                  {r.memberName}
                </span>
                <span className="font-mono tabular-nums text-[#171717] shrink-0">
                  {formatINR(r.amountPaise)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Mobile slide-up detail sheet */}
      {mobileSheetOpen && selected && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/40 flex items-end"
          onClick={() => setMobileSheetOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-[16px] p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] max-h-[88dvh] overflow-y-auto shadow-[0_-8px_24px_rgba(0,0,0,0.12)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-[#e5e5e5] mx-auto mb-4" aria-hidden="true" />
            {renderMemberDetail(selected, true)}
          </div>
        </div>
      )}

      {/* Add Member Modal */}
      {showAdd && (
        <Modal title="Add member" onClose={() => setShowAdd(false)}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await runAction(
                () =>
                  fetch("/api/members", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      fullName: addForm.fullName,
                      phone: addForm.phone,
                      planId: addForm.planId || undefined,
                      paidNowRupees: Number(addForm.paidNowRupees || 0),
                      method: addForm.method,
                      preferredLang: addForm.preferredLang,
                    }),
                  }),
                () => `Added ${addForm.fullName}`
              );
              if (ok) setShowAdd(false);
            }}
          >
            <Input label="Full name" value={addForm.fullName} onChange={(v) => setAddForm({ ...addForm, fullName: v })} required />
            <Input label="Mobile number" type="tel" value={addForm.phone} onChange={(v) => setAddForm({ ...addForm, phone: v })} required />
            <div>
              <label className="block text-[13px] font-medium mb-1.5">Plan</label>
              <select
                value={addForm.planId}
                onChange={(e) => {
                  const p = data.plans.find((x) => x.id === e.target.value);
                  setAddForm({
                    ...addForm,
                    planId: e.target.value,
                    paidNowRupees: p ? String(p.pricePaise / 100) : addForm.paidNowRupees,
                  });
                }}
                className="w-full h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[16px] sm:text-[14px]"
              >
                {data.plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatINR(p.pricePaise)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Paid now (₹)"
                type="number"
                value={addForm.paidNowRupees}
                onChange={(v) => setAddForm({ ...addForm, paidNowRupees: v })}
              />
              <div>
                <label className="block text-[13px] font-medium mb-1.5">Method</label>
                <select
                  value={addForm.method}
                  onChange={(e) => setAddForm({ ...addForm, method: e.target.value as "DIRECT_UPI" | "CASH" })}
                  className="w-full h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[16px] sm:text-[14px]"
                >
                  <option value="DIRECT_UPI">Direct UPI</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>
            </div>
            <p className="text-xs text-[#737373]">
              Any unpaid remainder is logged as a separate instalment bill
            </p>
            <button
              disabled={busy}
              className="btn-ease w-full h-11 sm:h-10 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white font-medium text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              <span>Save member</span>
            </button>
          </form>
        </Modal>
      )}

      {/* Renew Modal */}
      {showRenew && selected && (
        <Modal title={`Renew ${selected.fullName}`} onClose={() => setShowRenew(false)}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await runAction(
                () =>
                  fetch(`/api/members/${selected.id}/renew`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      planId: renewForm.planId,
                      method: renewForm.method,
                      paidNowRupees: renewForm.paidNowRupees ? Number(renewForm.paidNowRupees) : computedRenewRupees,
                      referenceNote: renewForm.referenceNote || undefined,
                    }),
                  }),
                (j) =>
                  `Receipt #${j.receiptNumber}, valid through ${formatDateShort(String(j.endDate), true)}`
              );
              if (ok) setShowRenew(false);
            }}
          >
            <div>
              <label className="block text-[13px] font-medium mb-1.5">Plan</label>
              <select
                value={renewForm.planId}
                onChange={(e) => setRenewForm({ ...renewForm, planId: e.target.value })}
                className="w-full h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[16px] sm:text-[14px]"
              >
                {data.plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatINR(p.pricePaise)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              {[
                { key: "DIRECT_UPI", label: "Direct UPI", desc: "Zero fee, verify in bank app" },
                { key: "CASH", label: "Cash", desc: "Match against evening drawer" },
                { key: "AUTOPAY_SIM", label: "UPI AutoPay (test)", desc: "₹101 off 30-day plan" },
              ].map((opt) => (
                <button
                  type="button"
                  key={opt.key}
                  onClick={() => setRenewForm({ ...renewForm, method: opt.key as "DIRECT_UPI" | "CASH" | "AUTOPAY_SIM" })}
                  className={`btn-ease w-full text-left px-3 py-3 sm:py-2.5 rounded-[8px] border cursor-pointer ${
                    renewForm.method === opt.key
                      ? "border-[#00654f] bg-[#f4f4f5]"
                      : "border-[rgba(23,23,23,0.1)] hover:bg-[#fafafa]"
                  }`}
                >
                  <div className="text-[14px] font-medium text-[#171717]">{opt.label}</div>
                  <div className="text-xs text-[#737373]">{opt.desc}</div>
                </button>
              ))}
            </div>
            <Input
              label={`Paid now (default ₹${computedRenewRupees})`}
              type="number"
              value={renewForm.paidNowRupees}
              onChange={(v) => setRenewForm({ ...renewForm, paidNowRupees: v })}
            />
            <Input
              label="Reference note"
              value={renewForm.referenceNote}
              onChange={(v) => setRenewForm({ ...renewForm, referenceNote: v })}
            />
            <button
              disabled={busy}
              className="btn-ease w-full h-11 sm:h-10 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white font-medium text-[14px] cursor-pointer"
            >
              Confirm ₹{renewForm.paidNowRupees || computedRenewRupees}
            </button>
          </form>
        </Modal>
      )}

      {/* Settle Due Modal */}
      {showDue && selected && (
        <Modal title={`Settle dues for ${selected.fullName}`} onClose={() => setShowDue(false)}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await runAction(
                () =>
                  fetch(`/api/members/${selected.id}/settle-due`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      billId: dueForm.billId,
                      amountRupees: Number(dueForm.amountRupees),
                      method: dueForm.method,
                    }),
                  }),
                (j) => `Receipt #${j.receiptNumber} recorded, membership dates unchanged`
              );
              if (ok) setShowDue(false);
            }}
          >
            <p className="text-[13px] text-[#525252]">
              Clears the pending balance without extending membership dates
            </p>
            <Input
              label="Amount (₹)"
              type="number"
              value={dueForm.amountRupees}
              onChange={(v) => setDueForm({ ...dueForm, amountRupees: v })}
              required
            />
            <select
              value={dueForm.method}
              onChange={(e) => setDueForm({ ...dueForm, method: e.target.value as "DIRECT_UPI" | "CASH" })}
              className="w-full h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[16px] sm:text-[14px]"
            >
              <option value="DIRECT_UPI">Direct UPI</option>
              <option value="CASH">Cash</option>
            </select>
            <button
              disabled={busy}
              className="btn-ease w-full h-11 sm:h-10 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white font-medium text-[14px] cursor-pointer"
            >
              Record payment
            </button>
          </form>
        </Modal>
      )}

      {/* Owner Grace Override Modal */}
      {showGrace && selected && (
        <Modal title={`Extend grace for ${selected.fullName}`} onClose={() => setShowGrace(false)}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await runAction(
                () =>
                  fetch(`/api/members/${selected.id}/grace-override`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ days: 3, reason: graceReason }),
                  }),
                (j) => `Grace extended through ${formatDateShort(String(j.newDeadline))}`,
                "warn"
              );
              if (ok) setShowGrace(false);
            }}
          >
            <p className="text-[13px] text-[#b45309] bg-[#fffbeb] border border-[#fde68a] rounded-[8px] p-3">
              Owner-only override. Logged with actor, date, and reason
            </p>
            <Input label="Reason" value={graceReason} onChange={setGraceReason} required />
            <button
              disabled={busy}
              className="btn-ease w-full h-11 sm:h-10 rounded-[8px] bg-[#171717] hover:bg-[#262626] text-white font-medium text-[14px] cursor-pointer"
            >
              Approve 3-day grace
            </button>
          </form>
        </Modal>
      )}

      {/* Assign PT Pack Modal */}
      {showPt && selected && (
        <Modal title={`Assign PT pack for ${selected.fullName}`} onClose={() => setShowPt(false)}>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await runAction(
                () =>
                  fetch(`/api/members/${selected.id}/pt`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      ...ptForm,
                      totalSessions: Number(ptForm.totalSessions),
                      priceRupees: Number(ptForm.priceRupees),
                      trainerId: ptForm.trainerId || null,
                    }),
                  }),
                () => `Assigned ${ptForm.packName} to ${selected.fullName}`
              );
              if (ok) setShowPt(false);
            }}
          >
            <Input label="Pack name" value={ptForm.packName} onChange={(v) => setPtForm({ ...ptForm, packName: v })} required />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Sessions"
                type="number"
                value={String(ptForm.totalSessions)}
                onChange={(v) => setPtForm({ ...ptForm, totalSessions: Number(v) })}
                required
              />
              <Input
                label="Price (₹)"
                type="number"
                value={String(ptForm.priceRupees)}
                onChange={(v) => setPtForm({ ...ptForm, priceRupees: Number(v) })}
                required
              />
            </div>
            <select
              value={ptForm.trainerId}
              onChange={(e) => setPtForm({ ...ptForm, trainerId: e.target.value })}
              className="w-full h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[16px] sm:text-[14px]"
            >
              <option value="">Assign trainer</option>
              {data.staff
                .filter((s) => s.role === "TRAINER" && s.isActive)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </select>
            <button
              disabled={busy}
              className="btn-ease w-full h-11 sm:h-10 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white font-medium text-[14px] cursor-pointer"
            >
              Save PT pack
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-[16px] sm:rounded-[16px] border border-[rgba(23,23,23,0.08)] max-w-md w-full p-5 sm:p-6 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:pb-6 max-h-[90dvh] overflow-y-auto shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full bg-[#e5e5e5] mx-auto mb-3 sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-[rgba(23,23,23,0.06)]">
          <h3 className="text-[16px] font-medium text-[#171717]">{title}</h3>
          <button
            onClick={onClose}
            aria-label="Close"
            className="btn-ease w-9 h-9 rounded-[8px] flex items-center justify-center text-[#737373] hover:bg-[#f4f4f5] hover:text-[#171717] cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block text-[13px] font-medium text-[#171717] mb-1.5">{label}</label>
      <input
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[16px] sm:text-[14px] text-[#171717]"
      />
    </div>
  );
}
