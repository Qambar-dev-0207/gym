"use client";

import { useCallback, useState } from "react";
import { Dumbbell, Lock, Utensils, X } from "lucide-react";
import { formatDateShort } from "@/lib/dates";
import { StatusPill, statusEdgeColor } from "./StatusPill";

interface TrainerMember {
  id: string;
  fullName: string;
  phoneLast4: string;
  passState: string;
  passLabel: string;
  visitedToday: boolean;
  assignedToMe: boolean;
  activePt: {
    id: string;
    packName: string;
    totalSessions: number;
    remainingSessions: number;
    status: string;
  } | null;
  latestDiet: {
    id: string;
    title: string;
    content: string;
    publishedDate: string;
  } | null;
}

interface TrainerSnapshot {
  today: string;
  gymName: string;
  members: TrainerMember[];
}

export function TrainerClient({ initial }: { initial: TrainerSnapshot }) {
  const [data, setData] = useState<TrainerSnapshot>(initial);
  const [selectedId, setSelectedId] = useState<string>(
    initial.members.find((m) => m.activePt)?.id ?? initial.members[0]?.id ?? ""
  );
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const selected = data.members.find((m) => m.id === selectedId) ?? data.members[0] ?? null;

  const [dietTitle, setDietTitle] = useState(selected?.latestDiet?.title ?? "Week 1 plan");
  const [dietContent, setDietContent] = useState(selected?.latestDiet?.content ?? "");
  const [showDietEditor, setShowDietEditor] = useState(false);

  const reload = useCallback(async () => {
    const res = await fetch("/api/snapshot", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);

  async function logPtSession(packageId: string, memberName: string) {
    setBusy(true);
    setToast(null);
    try {
      const res = await fetch(`/api/pt/${packageId}/decrement`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: "Logged by trainer" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setToast({ kind: "err", text: json.error || "Unable to log session" });
      } else if (json.remainingSessions === 0) {
        setToast({ kind: "err", text: `${memberName}: PT pack ended, refer to reception` });
      } else {
        setToast({ kind: "ok", text: `${memberName}: ${json.remainingSessions} PT sessions left` });
      }
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function saveDiet(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setToast(null);
    try {
      const res = await fetch(`/api/members/${selected.id}/diet`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: dietTitle, content: dietContent }),
      });
      const json = await res.json();
      if (!res.ok) setToast({ kind: "err", text: json.error || "Failed to publish plan" });
      else {
        setToast({ kind: "ok", text: `Published ${dietTitle} to ${selected.fullName}` });
        setShowDietEditor(false);
        await reload();
      }
    } finally {
      setBusy(false);
    }
  }

  function renderDetail(m: TrainerMember, isSheet = false) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[18px] font-medium text-[#171717] truncate">{m.fullName}</h2>
          <div className="flex items-center gap-2 shrink-0">
            <StatusPill state={m.passState} label={m.passLabel} compact />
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

        <p
          className={`rounded-[8px] px-3 py-2.5 text-[13px] ${
            m.passState === "ACTIVE"
              ? "bg-[#f4f4f5] text-[#525252]"
              : m.passState === "GRACE"
              ? "bg-[#fffbeb] text-[#b45309]"
              : "bg-[#fef2f2] text-[#b91c1c]"
          }`}
        >
          {m.passState === "ACTIVE"
            ? "Active membership, ready to train"
            : m.passState === "GRACE"
            ? "In short grace window, reception handles renewal"
            : m.passState === "PAUSED"
            ? "Membership on hold, direct member to reception"
            : "Pass paused past grace, direct member to reception"}
        </p>

        <div className="pt-4 border-t border-[rgba(23,23,23,0.06)] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-medium text-[#171717] flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
              <span>Personal training</span>
            </h3>
            {m.activePt && (
              <span
                className={`text-xs font-mono tabular-nums ${
                  m.activePt.remainingSessions === 0 ? "text-[#b91c1c]" : "text-[#525252]"
                }`}
              >
                {m.activePt.remainingSessions} / {m.activePt.totalSessions}
              </span>
            )}
          </div>

          {m.activePt ? (
            <>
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
              <button
                disabled={busy || m.activePt.remainingSessions <= 0}
                onClick={() => logPtSession(m.activePt!.id, m.fullName)}
                className={`btn-ease w-full h-11 sm:h-10 rounded-[8px] text-[14px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed ${
                  m.activePt.remainingSessions <= 0
                    ? "bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c]"
                    : "bg-[#00654f] hover:bg-[#00513f] text-white"
                }`}
              >
                {m.activePt.remainingSessions <= 0 ? (
                  <>
                    <Lock className="w-4 h-4" strokeWidth={1.5} />
                    <span>Pack ended</span>
                  </>
                ) : (
                  <span>Log 1 session</span>
                )}
              </button>
            </>
          ) : (
            <p className="text-[13px] text-[#737373]">No PT pack assigned</p>
          )}
        </div>

        <div className="pt-4 border-t border-[rgba(23,23,23,0.06)] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-medium text-[#171717] flex items-center gap-2">
              <Utensils className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
              <span>Diet plan</span>
            </h3>
            <button
              onClick={() => setShowDietEditor((s) => !s)}
              className="btn-ease h-9 sm:h-8 px-3 rounded-[6px] border border-[rgba(23,23,23,0.1)] text-xs font-medium text-[#525252] hover:text-[#171717] hover:bg-[#f4f4f5] cursor-pointer"
            >
              {showDietEditor ? "Cancel" : m.latestDiet ? "New plan" : "Add plan"}
            </button>
          </div>

          {showDietEditor ? (
            <form onSubmit={saveDiet} className="space-y-3">
              <input
                type="text"
                required
                value={dietTitle}
                onChange={(e) => setDietTitle(e.target.value)}
                placeholder="Plan title"
                className="w-full h-11 sm:h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[14px]"
              />
              <textarea
                required
                rows={4}
                value={dietContent}
                onChange={(e) => setDietContent(e.target.value)}
                placeholder="Meals and notes"
                className="w-full p-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[13px]"
              />
              <button
                disabled={busy}
                className="btn-ease w-full h-11 sm:h-9 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[14px] sm:text-[13px] font-medium cursor-pointer"
              >
                Publish plan
              </button>
            </form>
          ) : m.latestDiet ? (
            <div className="bg-[#fafafa] border border-[rgba(23,23,23,0.06)] rounded-[8px] p-4 text-[13px]">
              <div className="flex items-baseline justify-between gap-2 mb-2">
                <span className="font-medium text-[#171717]">{m.latestDiet.title}</span>
                <span className="text-xs font-mono text-[#737373]">
                  {formatDateShort(m.latestDiet.publishedDate)}
                </span>
              </div>
              <pre className="whitespace-pre-wrap font-sans text-[13px] text-[#525252] leading-relaxed">
                {m.latestDiet.content}
              </pre>
            </div>
          ) : (
            <p className="text-[13px] text-[#737373]">No plan published</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-[26px] sm:text-[28px] font-medium leading-tight text-[#171717]">Members and PT</h1>
        <p className="text-[13px] sm:text-[14px] text-[#737373] mt-0.5 font-mono tabular-nums">
          {formatDateShort(data.today, true)} · Badges and sessions only
        </p>
      </div>

      {toast && (
        <div
          role="status"
          className={`rounded-[8px] border px-4 py-3 text-[13px] ${
            toast.kind === "ok"
              ? "bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]"
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 xl:col-span-8 bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
          <div className="px-4 sm:px-5 h-10 flex items-center justify-between text-xs text-[#737373] bg-[#fafafa] border-b border-[rgba(23,23,23,0.06)]">
            <span>Member</span>
            <span>Status</span>
          </div>
          <div className="divide-y divide-[rgba(23,23,23,0.06)]">
            {data.members.map((m) => {
              const isSel = selected?.id === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    setSelectedId(m.id);
                    setDietTitle(m.latestDiet?.title ?? "Week 1 plan");
                    setDietContent(m.latestDiet?.content ?? "");
                    setShowDietEditor(false);
                    if (typeof window !== "undefined" && window.innerWidth < 1024) {
                      setMobileSheetOpen(true);
                    }
                  }}
                  className={`btn-ease w-full text-left relative flex items-center justify-between gap-4 px-4 sm:px-5 min-h-[60px] sm:h-14 py-2 sm:py-0 cursor-pointer ${
                    isSel ? "bg-[#f4f4f5]" : "hover:bg-[#fafafa]"
                  }`}
                >
                  {isSel && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 top-0 bottom-0 w-[3px] ${statusEdgeColor(m.passState)}`}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium text-[#171717] truncate">{m.fullName}</div>
                    <div className="text-xs font-mono tabular-nums text-[#737373]">
                      {m.activePt
                        ? `PT ${m.activePt.remainingSessions}/${m.activePt.totalSessions}`
                        : "Gym access"}
                      {m.visitedToday ? " · In today" : ""}
                    </div>
                  </div>
                  <StatusPill state={m.passState} label={m.passLabel} compact />
                </button>
              );
            })}
          </div>
        </section>

        {/* Desktop side panel */}
        <div className="hidden lg:block lg:col-span-5 xl:col-span-4">
          {selected && (
            <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              {renderDetail(selected, false)}
            </section>
          )}
        </div>
      </div>

      {/* Mobile bottom sheet */}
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
    </div>
  );
}
