"use client";

import { useCallback, useMemo, useState } from "react";
import { ArrowUpRight, MessageSquare, Plus, Search, UserCheck, X } from "lucide-react";
import { formatDateShort } from "@/lib/dates";
import { buildWaMeUrl, formatINR } from "@/lib/domain";

interface LeadRow {
  id: string;
  fullName: string;
  phone: string;
  source: string;
  status: string;
  interest: string;
  trialDate: string | null;
  nextFollowUpDate: string | null;
  lostReason: string | null;
  notes: string | null;
  assignedTo: { id: string; name: string } | null;
}

interface PlanOption {
  id: string;
  name: string;
  durationDays: number;
  pricePaise: number;
}

interface StaffOption {
  id: string;
  name: string;
  role: string;
}

const STAGE_LABELS: Record<string, string> = {
  ALL: "All",
  NEW: "New",
  TRIAL_BOOKED: "Trial booked",
  TRIAL_DONE: "Trial done",
  FOLLOW_UP: "Follow-up",
  CONVERTED: "Converted",
  LOST: "Lost",
};

const SOURCE_LABELS: Record<string, string> = {
  WALK_IN: "Walk-in",
  INSTAGRAM: "Instagram",
  REFERRAL: "Referral",
  GOOGLE: "Google",
  WHATSAPP: "WhatsApp",
};

const STAGE_DOT: Record<string, string> = {
  NEW: "bg-[#525252]",
  TRIAL_BOOKED: "bg-[#2563eb]",
  TRIAL_DONE: "bg-[#d97706]",
  FOLLOW_UP: "bg-[#d97706]",
  CONVERTED: "bg-[#16a34a]",
  LOST: "bg-[#a3a3a3]",
};

export function LeadsClient({
  initialToday,
  gymName,
  initialLeads,
  plans,
  staff,
}: {
  initialToday: string;
  gymName: string;
  initialLeads: LeadRow[];
  plans: PlanOption[];
  staff: StaffOption[];
}) {
  const [today, setToday] = useState(initialToday);
  const [leads, setLeads] = useState<LeadRow[]>(initialLeads);
  const [stage, setStage] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(initialLeads[0]?.id ?? "");
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [showConvert, setShowConvert] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [addForm, setAddForm] = useState({
    fullName: "",
    phone: "",
    source: "WALK_IN",
    status: "NEW",
    interest: "GYM",
    trialDate: "",
    nextFollowUpDate: initialToday,
    notes: "",
    assignedToUserId: staff[0]?.id ?? "",
  });

  const [convertForm, setConvertForm] = useState({
    planId: plans[0]?.id ?? "",
    paidNowRupees: String((plans[0]?.pricePaise ?? 150000) / 100),
    method: "DIRECT_UPI" as "DIRECT_UPI" | "CASH",
  });

  const reload = useCallback(async () => {
    const res = await fetch("/api/leads", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setToday(json.today);
      setLeads(json.leads);
    }
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((l) => {
      if (stage !== "ALL" && l.status !== stage) return false;
      if (!q) return true;
      return l.fullName.toLowerCase().includes(q) || l.phone.includes(q);
    });
  }, [leads, stage, query]);

  const selected = leads.find((l) => l.id === selectedId) ?? filtered[0] ?? leads[0] ?? null;

  const overdueCount = leads.filter(
    (l) => l.status !== "CONVERTED" && l.status !== "LOST" && l.nextFollowUpDate && l.nextFollowUpDate <= today
  ).length;

  async function updateLead(id: string, patch: Record<string, unknown>, okText: string) {
    setBusy(true);
    setToast(null);
    try {
      const res = await fetch(`/api/leads/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) setToast({ kind: "err", text: json.error || "Update failed" });
      else {
        setToast({ kind: "ok", text: okText });
        await reload();
      }
    } finally {
      setBusy(false);
    }
  }

  function renderDetail(lead: LeadRow, isSheet = false) {
    const isClosed = lead.status === "CONVERTED";
    const isDue =
      lead.status !== "CONVERTED" && lead.status !== "LOST" && lead.nextFollowUpDate && lead.nextFollowUpDate <= today;
    const waText =
      lead.status === "TRIAL_BOOKED" && lead.trialDate
        ? `Hi ${lead.fullName.split(" ")[0]}, your trial session at ${gymName} is confirmed for ${formatDateShort(lead.trialDate)}. Reply if you want to shift the time.`
        : `Hi ${lead.fullName.split(" ")[0]}, thanks for checking out ${gymName}. Let us know if you would like to drop in for a trial or see membership plans.`;

    return (
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[18px] font-medium text-[#171717] truncate">{lead.fullName}</h2>
            <p className="text-xs font-mono tabular-nums text-[#737373] mt-0.5">
              +91 {lead.phone} · {SOURCE_LABELS[lead.source] ?? lead.source}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525252]">
              <span className={`w-1.5 h-1.5 rounded-full ${STAGE_DOT[lead.status] ?? "bg-[#737373]"}`} />
              {STAGE_LABELS[lead.status] ?? lead.status}
            </span>
            {isSheet && (
              <button
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Close"
                className="btn-ease w-9 h-9 rounded-[8px] flex items-center justify-center text-[#737373] hover:bg-[#f4f4f5] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-4 py-4 border-y border-[rgba(23,23,23,0.06)] text-[13px]">
          <div>
            <dt className="text-xs text-[#737373]">Interest</dt>
            <dd className="text-[#171717] mt-1">{lead.interest}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#737373]">Trial date</dt>
            <dd className="font-mono tabular-nums text-[#171717] mt-1">
              {lead.trialDate ? formatDateShort(lead.trialDate) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#737373]">Next follow-up</dt>
            <dd className={`font-mono tabular-nums mt-1 ${isDue ? "text-[#b45309] font-medium" : "text-[#171717]"}`}>
              {lead.nextFollowUpDate ? formatDateShort(lead.nextFollowUpDate) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#737373]">Owner</dt>
            <dd className="text-[#171717] mt-1">{lead.assignedTo?.name ?? "Unassigned"}</dd>
          </div>
          {lead.notes && (
            <div className="col-span-2 text-[13px] text-[#525252] bg-[#fafafa] rounded-[8px] p-3">
              {lead.notes}
            </div>
          )}
          {lead.lostReason && (
            <div className="col-span-2 text-xs text-[#737373]">Lost reason: {lead.lostReason}</div>
          )}
        </dl>

        {!isClosed && (
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-[#737373] mb-1.5">Move stage</label>
              <div className="grid grid-cols-2 gap-2">
                {(["NEW", "TRIAL_BOOKED", "TRIAL_DONE", "FOLLOW_UP", "LOST"] as const).map((st) => (
                  <button
                    key={st}
                    disabled={busy || lead.status === st}
                    onClick={() => updateLead(lead.id, { status: st }, `${lead.fullName} moved to ${STAGE_LABELS[st]}`)}
                    className={`btn-ease h-9 rounded-[8px] text-xs font-medium border cursor-pointer disabled:cursor-default ${
                      lead.status === st
                        ? "bg-[#171717] border-[#171717] text-white"
                        : "bg-white border-[rgba(23,23,23,0.1)] text-[#525252] hover:bg-[#f4f4f5]"
                    }`}
                  >
                    {STAGE_LABELS[st]}
                  </button>
                ))}
              </div>
            </div>

            <a
              href={buildWaMeUrl(lead.phone, waText)}
              target="_blank"
              rel="noreferrer"
              className="btn-ease w-full h-11 sm:h-9 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-white hover:bg-[#f4f4f5] text-[#171717] text-[14px] sm:text-[13px] font-medium inline-flex items-center justify-center gap-2"
            >
              <MessageSquare className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
              <span>Follow up on WhatsApp</span>
              <ArrowUpRight className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
            </a>

            <button
              disabled={busy}
              onClick={() => {
                const p = plans[0];
                setConvertForm({
                  planId: p?.id ?? "",
                  paidNowRupees: String((p?.pricePaise ?? 150000) / 100),
                  method: "DIRECT_UPI",
                });
                setMobileSheetOpen(false);
                setShowConvert(true);
              }}
              className="btn-ease w-full h-11 sm:h-10 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserCheck className="w-4 h-4" strokeWidth={1.5} />
              <span>Convert to member</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-medium leading-tight text-[#171717]">Leads</h1>
          <p className="text-[13px] sm:text-[14px] text-[#737373] mt-0.5 font-mono tabular-nums">
            {leads.length} total · {overdueCount} follow-up due
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="btn-ease h-10 sm:h-9 px-3.5 sm:px-4 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" strokeWidth={1.5} />
          <span>Add lead</span>
        </button>
      </div>

      {toast && (
        <div
          role="status"
          className={`rounded-[8px] border px-4 py-3 text-[13px] flex items-center justify-between gap-3 ${
            toast.kind === "ok"
              ? "bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]"
          }`}
        >
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="cursor-pointer opacity-70">
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 xl:col-span-8 bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
          <div className="p-4 sm:p-5 pb-3 border-b border-[rgba(23,23,23,0.06)] space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {Object.keys(STAGE_LABELS).map((st) => {
                const count = st === "ALL" ? leads.length : leads.filter((l) => l.status === st).length;
                const active = stage === st;
                return (
                  <button
                    key={st}
                    onClick={() => setStage(st)}
                    className={`btn-ease h-8 px-2.5 rounded-[6px] text-[12px] sm:text-[13px] whitespace-nowrap cursor-pointer inline-flex items-center gap-1 ${
                      active
                        ? "bg-[#171717] text-white font-medium"
                        : "bg-[#f4f4f5] text-[#525252] hover:text-[#171717]"
                    }`}
                  >
                    <span>{STAGE_LABELS[st]}</span>
                    <span className={`font-mono text-[11px] tabular-nums ${active ? "text-[#d4d4d4]" : "text-[#737373]"}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name or phone"
                className="w-full h-11 sm:h-9 pl-9 pr-3 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-[#fafafa] text-[16px] sm:text-[14px] focus:bg-white"
              />
            </div>
          </div>

          <div className="divide-y divide-[rgba(23,23,23,0.06)]">
            {filtered.map((l) => {
              const isSel = selected?.id === l.id;
              const isDue =
                l.status !== "CONVERTED" &&
                l.status !== "LOST" &&
                l.nextFollowUpDate &&
                l.nextFollowUpDate <= today;
              return (
                <button
                  key={l.id}
                  onClick={() => {
                    setSelectedId(l.id);
                    if (typeof window !== "undefined" && window.innerWidth < 1024) {
                      setMobileSheetOpen(true);
                    }
                  }}
                  className={`btn-ease w-full text-left px-4 sm:px-5 min-h-[60px] sm:h-14 py-2 sm:py-0 flex items-center justify-between gap-3 cursor-pointer ${
                    isSel ? "bg-[#f4f4f5]" : "hover:bg-[#fafafa]"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-[#171717] truncate">{l.fullName}</div>
                    <div className="text-xs font-mono tabular-nums text-[#737373] flex flex-wrap gap-x-1.5">
                      <span>{SOURCE_LABELS[l.source] ?? l.source}</span>
                      <span>· {l.interest}</span>
                      {isDue && <span className="text-[#b45309] font-medium">· Due</span>}
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-0.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525252]">
                      <span className={`w-1.5 h-1.5 rounded-full ${STAGE_DOT[l.status] ?? "bg-[#737373]"}`} />
                      {STAGE_LABELS[l.status] ?? l.status}
                    </span>
                    {l.trialDate && (
                      <div className="text-[11px] font-mono tabular-nums text-[#737373]">
                        Trial {formatDateShort(l.trialDate)}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="py-12 text-center text-[14px] text-[#737373]">No matching leads</div>
            )}
          </div>
        </section>

        <div className="hidden lg:block lg:col-span-5 xl:col-span-4">
          {selected && (
            <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              {renderDetail(selected, false)}
            </section>
          )}
        </div>
      </div>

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
            {renderDetail(selected, true)}
          </div>
        </div>
      )}

      {/* Add Lead Modal */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowAdd(false)}
        >
          <div
            className="bg-white rounded-t-[16px] sm:rounded-[16px] border border-[rgba(23,23,23,0.08)] max-w-md w-full p-5 sm:p-6 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:pb-6 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[rgba(23,23,23,0.06)]">
              <h3 className="text-[16px] font-medium">Add lead</h3>
              <button onClick={() => setShowAdd(false)} className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[#737373] cursor-pointer">
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setToast(null);
                try {
                  const res = await fetch("/api/leads", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(addForm),
                  });
                  const json = await res.json();
                  if (!res.ok) setToast({ kind: "err", text: json.error || "Failed to add lead" });
                  else {
                    setToast({ kind: "ok", text: `Added ${addForm.fullName}` });
                    setShowAdd(false);
                    setAddForm({ ...addForm, fullName: "", phone: "", notes: "" });
                    await reload();
                  }
                } finally {
                  setBusy(false);
                }
              }}
            >
              <input
                required
                placeholder="Full name"
                value={addForm.fullName}
                onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })}
                className="w-full h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[14px]"
              />
              <input
                required
                type="tel"
                placeholder="10-digit mobile"
                value={addForm.phone}
                onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                className="w-full h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[14px] font-mono"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={addForm.source}
                  onChange={(e) => setAddForm({ ...addForm, source: e.target.value })}
                  className="h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[16px] sm:text-[14px]"
                >
                  {Object.entries(SOURCE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <select
                  value={addForm.interest}
                  onChange={(e) => setAddForm({ ...addForm, interest: e.target.value })}
                  className="h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[16px] sm:text-[14px]"
                >
                  <option value="GYM">Gym</option>
                  <option value="PT">PT</option>
                  <option value="COUPLE">Couple</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs text-[#737373] mb-1">Trial date</label>
                  <input
                    type="date"
                    value={addForm.trialDate}
                    onChange={(e) => setAddForm({ ...addForm, trialDate: e.target.value })}
                    className="w-full h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#737373] mb-1">Follow-up date</label>
                  <input
                    type="date"
                    value={addForm.nextFollowUpDate}
                    onChange={(e) => setAddForm({ ...addForm, nextFollowUpDate: e.target.value })}
                    className="w-full h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]"
                  />
                </div>
              </div>
              <textarea
                rows={2}
                placeholder="Notes"
                value={addForm.notes}
                onChange={(e) => setAddForm({ ...addForm, notes: e.target.value })}
                className="w-full p-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[13px]"
              />
              <button
                disabled={busy}
                className="btn-ease w-full h-11 sm:h-10 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white font-medium text-[14px] cursor-pointer"
              >
                Save lead
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Convert to Member Modal */}
      {showConvert && selected && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowConvert(false)}
        >
          <div
            className="bg-white rounded-t-[16px] sm:rounded-[16px] border border-[rgba(23,23,23,0.08)] max-w-md w-full p-5 sm:p-6 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[rgba(23,23,23,0.06)]">
              <h3 className="text-[16px] font-medium">Convert {selected.fullName}</h3>
              <button onClick={() => setShowConvert(false)} className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[#737373] cursor-pointer">
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setToast(null);
                try {
                  const res = await fetch(`/api/leads/${selected.id}/convert`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      planId: convertForm.planId,
                      paidNowRupees: Number(convertForm.paidNowRupees || 0),
                      method: convertForm.method,
                    }),
                  });
                  const json = await res.json();
                  if (!res.ok) setToast({ kind: "err", text: json.error || "Conversion failed" });
                  else {
                    setToast({
                      kind: "ok",
                      text: `${selected.fullName} is now a member (valid through ${formatDateShort(json.endDate)})`,
                    });
                    setShowConvert(false);
                    await reload();
                  }
                } finally {
                  setBusy(false);
                }
              }}
            >
              <select
                value={convertForm.planId}
                onChange={(e) => {
                  const p = plans.find((x) => x.id === e.target.value);
                  setConvertForm({
                    ...convertForm,
                    planId: e.target.value,
                    paidNowRupees: p ? String(p.pricePaise / 100) : convertForm.paidNowRupees,
                  });
                }}
                className="w-full h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[16px] sm:text-[14px]"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatINR(p.pricePaise)}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  placeholder="Paid now ₹"
                  value={convertForm.paidNowRupees}
                  onChange={(e) => setConvertForm({ ...convertForm, paidNowRupees: e.target.value })}
                  className="h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[14px] font-mono"
                />
                <select
                  value={convertForm.method}
                  onChange={(e) => setConvertForm({ ...convertForm, method: e.target.value as "DIRECT_UPI" | "CASH" })}
                  className="h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[16px] sm:text-[14px]"
                >
                  <option value="DIRECT_UPI">Direct UPI</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>
              <button
                disabled={busy}
                className="btn-ease w-full h-11 sm:h-10 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white font-medium text-[14px] cursor-pointer"
              >
                Create member and receipt
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
