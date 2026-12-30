"use client";

import { useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Plus, RefreshCw, Search, X } from "lucide-react";
import { formatINR } from "@/lib/domain";

export interface AdminGymRow {
  id: string;
  slug: string;
  name: string;
  locality: string;
  city: string;
  upiId: string;
  graceDays: number;
  wallQrToken: string;
  status: string;
  planTier: string;
  monthlyFeePaise: number;
  subscriptionEndsAt: string | null;
  onboardedAt: string;
  supportNotes: string | null;
  owner: {
    id: string;
    name: string;
    email: string | null;
    phone: string;
    isActive: boolean;
  } | null;
  memberCount: number;
  planCount: number;
  openLeadsCount: number;
  visitsToday: number;
  visits7d: number;
  openDuesPaise: number;
}

export interface AdminSummary {
  totalGyms: number;
  activeCount: number;
  pilotCount: number;
  suspendedCount: number;
  expiringCount: number;
  mrrPaise: number;
  totalMembers: number;
  totalVisitsToday: number;
}

interface InviteResult {
  gymName: string;
  ownerName: string;
  ownerEmail: string | null;
  inviteUrl: string;
  waUrl: string;
  expiresAt: string;
}

const STATUS_STYLE: Record<string, { dot: string; text: string; label: string }> = {
  ACTIVE: { dot: "bg-[#16a34a]", text: "text-[#15803d]", label: "Active" },
  PILOT: { dot: "bg-[#d97706]", text: "text-[#b45309]", label: "Pilot" },
  SUSPENDED: { dot: "bg-[#dc2626]", text: "text-[#b91c1c]", label: "Suspended" },
  CHURNED: { dot: "bg-[#737373]", text: "text-[#525252]", label: "Churned" },
};

export function AdminConsoleClient({
  initialSummary,
  initialGyms,
}: {
  initialSummary: AdminSummary;
  initialGyms: AdminGymRow[];
}) {
  const [summary, setSummary] = useState(initialSummary);
  const [gyms, setGyms] = useState(initialGyms);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [inviteModal, setInviteModal] = useState<InviteResult | null>(null);
  const [selected, setSelected] = useState<AdminGymRow | null>(null);
  const [copied, setCopied] = useState(false);

  const [form, setForm] = useState({
    name: "",
    locality: "Gomti Nagar",
    city: "Lucknow",
    upiId: "",
    graceDays: "3",
    planTier: "PILOT",
    monthlyFeeRupees: "1500",
    subscriptionDays: "30",
    ownerName: "",
    ownerPhone: "",
    ownerEmail: "",
    supportNotes: "",
  });

  const [editForm, setEditForm] = useState({
    status: "PILOT",
    planTier: "PILOT",
    monthlyFeeRupees: "1500",
    subscriptionEndsAt: "",
    supportNotes: "",
    reason: "",
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return gyms.filter((g) => {
      if (statusFilter !== "ALL" && g.status !== statusFilter) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.locality.toLowerCase().includes(q) ||
        g.owner?.name.toLowerCase().includes(q) ||
        g.owner?.email?.toLowerCase().includes(q) ||
        g.owner?.phone.includes(q)
      );
    });
  }, [gyms, statusFilter, query]);

  async function refresh() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/gyms", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to refresh gyms");
      const data = await res.json();
      setSummary(data.summary);
      setGyms(data.gyms);
    } catch (e) {
      setToast({ msg: e instanceof Error ? e.message : "Refresh failed", err: true });
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setToast(null);
    try {
      const res = await fetch("/api/admin/gyms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          graceDays: Number(form.graceDays),
          monthlyFeeRupees: Number(form.monthlyFeeRupees),
          subscriptionDays: Number(form.subscriptionDays),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not onboard gym");
      setShowCreate(false);
      setForm({
        name: "",
        locality: "Gomti Nagar",
        city: "Lucknow",
        upiId: "",
        graceDays: "3",
        planTier: "PILOT",
        monthlyFeeRupees: "1500",
        subscriptionDays: "30",
        ownerName: "",
        ownerPhone: "",
        ownerEmail: "",
        supportNotes: "",
      });
      setInviteModal({
        gymName: data.gym.name,
        ownerName: data.owner.name,
        ownerEmail: data.owner.email,
        inviteUrl: data.inviteUrl,
        waUrl: data.waUrl,
        expiresAt: data.expiresAt,
      });
      await refresh();
    } catch (err) {
      setToast({ msg: err instanceof Error ? err.message : "Create failed", err: true });
    } finally {
      setLoading(false);
    }
  }

  function openEdit(g: AdminGymRow) {
    setSelected(g);
    setEditForm({
      status: g.status,
      planTier: g.planTier,
      monthlyFeeRupees: String(Math.round(g.monthlyFeePaise / 100)),
      subscriptionEndsAt: g.subscriptionEndsAt ?? "",
      supportNotes: g.supportNotes ?? "",
      reason: "",
    });
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/gyms/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editForm.status,
          planTier: editForm.planTier,
          monthlyFeeRupees: Number(editForm.monthlyFeeRupees),
          subscriptionEndsAt: editForm.subscriptionEndsAt || null,
          supportNotes: editForm.supportNotes || null,
          reason: editForm.reason || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setSelected(null);
      setToast({ msg: `Updated ${selected.name}.` });
      await refresh();
    } catch (err) {
      setToast({ msg: err instanceof Error ? err.message : "Update failed", err: true });
    } finally {
      setLoading(false);
    }
  }

  async function handleRegenerateInvite(g: AdminGymRow) {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/gyms/${g.id}/owner-invite`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate invite");
      setSelected(null);
      setInviteModal({
        gymName: g.name,
        ownerName: data.ownerName,
        ownerEmail: data.ownerEmail,
        inviteUrl: data.inviteUrl,
        waUrl: data.waUrl,
        expiresAt: data.expiresAt,
      });
    } catch (err) {
      setToast({ msg: err instanceof Error ? err.message : "Invite failed", err: true });
    } finally {
      setLoading(false);
    }
  }

  async function copyText(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-medium text-[#171717] tracking-tight">Platform console</h1>
          <p className="text-[14px] text-[#525252]">Onboard gyms, manage subscriptions, and monitor aggregate health.</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={refresh}
            disabled={loading}
            className="btn-ease h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-white text-[13px] font-medium text-[#525252] inline-flex items-center gap-1.5 hover:bg-[#f4f4f5] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} strokeWidth={1.5} />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => setShowCreate(true)}
            className="btn-ease h-9 px-3.5 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            <span>Onboard gym</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`px-4 py-3 rounded-[8px] border text-[13px] ${
            toast.err
              ? "bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]"
              : "bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]"
          }`}
        >
          {toast.msg}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-4 sm:p-5">
          <div className="text-[13px] text-[#525252]">Paying gyms</div>
          <div className="mt-2 font-mono text-[24px] font-medium tabular-nums text-[#171717]">{summary.activeCount}</div>
          <div className="mt-1 font-mono text-[11px] text-[#737373]">{summary.pilotCount} pilot · {summary.suspendedCount} suspended</div>
        </div>
        <div className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-4 sm:p-5">
          <div className="text-[13px] text-[#525252]">Active MRR</div>
          <div className="mt-2 font-mono text-[24px] font-medium tabular-nums text-[#171717]">{formatINR(summary.mrrPaise)}</div>
          <div className="mt-1 font-mono text-[11px] text-[#737373]">{summary.expiringCount} expiring in 7d</div>
        </div>
        <div className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-4 sm:p-5">
          <div className="text-[13px] text-[#525252]">Total members</div>
          <div className="mt-2 font-mono text-[24px] font-medium tabular-nums text-[#171717]">{summary.totalMembers}</div>
          <div className="mt-1 font-mono text-[11px] text-[#737373]">across {summary.totalGyms} gyms</div>
        </div>
        <div className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-4 sm:p-5">
          <div className="text-[13px] text-[#525252]">Visits today</div>
          <div className="mt-2 font-mono text-[24px] font-medium tabular-nums text-[#171717]">{summary.totalVisitsToday}</div>
          <div className="mt-1 font-mono text-[11px] text-[#737373]">platform-wide</div>
        </div>
      </div>

      <div className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] overflow-hidden">
        <div className="p-4 border-b border-[rgba(23,23,23,0.06)] flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="flex flex-wrap gap-1.5">
            {["ALL", "PILOT", "ACTIVE", "SUSPENDED", "CHURNED"].map((s) => {
              const active = statusFilter === s;
              return (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`h-8 px-3 rounded-[6px] text-[12px] font-medium cursor-pointer ${
                    active ? "bg-[#171717] text-white" : "bg-[#f4f4f5] text-[#525252] hover:bg-[#e4e4e7]"
                  }`}
                >
                  {s === "ALL" ? "All" : STATUS_STYLE[s]?.label ?? s}
                </button>
              );
            })}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search gym or owner"
              className="w-full h-9 pl-9 pr-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[13px] outline-none focus:border-[#00654f]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[rgba(23,23,23,0.06)] text-[12px] text-[#737373] font-normal">
                <th className="py-3 px-4 font-normal">Gym</th>
                <th className="py-3 px-4 font-normal">Status</th>
                <th className="py-3 px-4 font-normal">Plan / Fee</th>
                <th className="py-3 px-4 font-normal">Members</th>
                <th className="py-3 px-4 font-normal">Visits (today / 7d)</th>
                <th className="py-3 px-4 font-normal">Open dues</th>
                <th className="py-3 px-4 font-normal">Ends</th>
                <th className="py-3 px-4 font-normal text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(23,23,23,0.06)] text-[13px]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#737373]">
                    No gyms match this filter.
                  </td>
                </tr>
              ) : (
                filtered.map((g) => {
                  const st = STATUS_STYLE[g.status] ?? STATUS_STYLE.PILOT;
                  return (
                    <tr key={g.id} className="hover:bg-[#fafafa]">
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#171717]">{g.name}</div>
                        <div className="text-[12px] text-[#737373]">
                          {g.locality}, {g.city} · {g.owner?.name ?? "No owner"}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${st.text}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-[12px]">
                        <div>{g.planTier}</div>
                        <div className="text-[#737373]">{formatINR(g.monthlyFeePaise)}/mo</div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">{g.memberCount}</td>
                      <td className="py-3 px-4 font-mono tabular-nums">
                        {g.visitsToday} / {g.visits7d}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">{formatINR(g.openDuesPaise)}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-[12px] text-[#525252]">
                        {g.subscriptionEndsAt ?? "—"}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => openEdit(g)}
                          className="h-8 px-3 rounded-[6px] border border-[rgba(23,23,23,0.12)] text-[12px] font-medium text-[#171717] hover:bg-[#f4f4f5] cursor-pointer"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Gym Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-[14px] border border-[rgba(23,23,23,0.1)] w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[18px] font-medium text-[#171717]">Onboard new gym</h2>
              <button onClick={() => setShowCreate(false)} className="p-1 text-[#737373] hover:text-[#171717] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-[12px] text-[#525252] mb-1">Gym name</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Apex Strength Club" className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] text-[#525252] mb-1">Locality</label>
                  <input required value={form.locality} onChange={(e) => setForm({ ...form, locality: e.target.value })} className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]" />
                </div>
                <div>
                  <label className="block text-[12px] text-[#525252] mb-1">City</label>
                  <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] text-[#525252] mb-1">Tier</label>
                  <select value={form.planTier} onChange={(e) => setForm({ ...form, planTier: e.target.value })} className="w-full h-10 px-2 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[13px] bg-white">
                    <option value="PILOT">Pilot</option>
                    <option value="STANDARD">Standard</option>
                    <option value="GROWTH">Growth</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] text-[#525252] mb-1">Fee (₹/mo)</label>
                  <input type="number" min="0" value={form.monthlyFeeRupees} onChange={(e) => setForm({ ...form, monthlyFeeRupees: e.target.value })} className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]" />
                </div>
                <div>
                  <label className="block text-[12px] text-[#525252] mb-1">Days</label>
                  <input type="number" min="1" value={form.subscriptionDays} onChange={(e) => setForm({ ...form, subscriptionDays: e.target.value })} className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] text-[#525252] mb-1">Gym UPI ID (optional)</label>
                  <input value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} placeholder="gymname@okaxis" className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]" />
                </div>
                <div>
                  <label className="block text-[12px] text-[#525252] mb-1">Grace days</label>
                  <input type="number" min="0" max="14" value={form.graceDays} onChange={(e) => setForm({ ...form, graceDays: e.target.value })} className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]" />
                </div>
              </div>
              <hr className="border-[rgba(23,23,23,0.08)] my-2" />
              <div className="text-[13px] font-medium text-[#171717]">Owner account</div>
              <div>
                <label className="block text-[12px] text-[#525252] mb-1">Owner name</label>
                <input required value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] text-[#525252] mb-1">Owner mobile</label>
                  <input required value={form.ownerPhone} onChange={(e) => setForm({ ...form, ownerPhone: e.target.value })} placeholder="9839000000" className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]" />
                </div>
                <div>
                  <label className="block text-[12px] text-[#525252] mb-1">Owner email</label>
                  <input required type="email" value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} placeholder="owner@gym.in" className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]" />
                </div>
              </div>
              <div className="pt-2 flex gap-2 justify-end">
                <button type="button" onClick={() => setShowCreate(false)} className="h-10 px-4 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px] text-[#525252] cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="h-10 px-4 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[14px] font-medium cursor-pointer disabled:opacity-60">
                  {loading ? "Creating..." : "Create gym & invite"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Gym Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-[14px] border border-[rgba(23,23,23,0.1)] w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-[18px] font-medium text-[#171717]">{selected.name}</h2>
                <p className="text-[12px] text-[#737373]">
                  Slug: <span className="font-mono">{selected.slug}</span> · Owner: {selected.owner?.email ?? "—"}
                </p>
              </div>
              <button onClick={() => setSelected(null)} className="p-1 text-[#737373] hover:text-[#171717] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleRegenerateInvite(selected)}
                disabled={loading}
                className="h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[13px] font-medium text-[#171717] hover:bg-[#f4f4f5] cursor-pointer"
              >
                Regenerate owner invite
              </button>
              <a
                href={`/checkin/${selected.slug}?token=${selected.wallQrToken}`}
                target="_blank"
                rel="noreferrer"
                className="h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[13px] font-medium text-[#171717] hover:bg-[#f4f4f5] inline-flex items-center gap-1.5"
              >
                <span>Wall QR</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#737373]" />
              </a>
            </div>

            <form onSubmit={handleUpdate} className="space-y-3 border-t border-[rgba(23,23,23,0.08)] pt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] text-[#525252] mb-1">Status</label>
                  <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className="w-full h-10 px-2 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[13px] bg-white">
                    <option value="PILOT">Pilot</option>
                    <option value="ACTIVE">Active (Paying)</option>
                    <option value="SUSPENDED">Suspended (Locks access)</option>
                    <option value="CHURNED">Churned</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] text-[#525252] mb-1">Plan tier</label>
                  <select value={editForm.planTier} onChange={(e) => setEditForm({ ...editForm, planTier: e.target.value })} className="w-full h-10 px-2 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[13px] bg-white">
                    <option value="PILOT">Pilot</option>
                    <option value="STANDARD">Standard</option>
                    <option value="GROWTH">Growth</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] text-[#525252] mb-1">Monthly fee (₹)</label>
                  <input type="number" min="0" value={editForm.monthlyFeeRupees} onChange={(e) => setEditForm({ ...editForm, monthlyFeeRupees: e.target.value })} className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]" />
                </div>
                <div>
                  <label className="block text-[12px] text-[#525252] mb-1">Subscription ends</label>
                  <input type="date" value={editForm.subscriptionEndsAt} onChange={(e) => setEditForm({ ...editForm, subscriptionEndsAt: e.target.value })} className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px]" />
                </div>
              </div>
              <div>
                <label className="block text-[12px] text-[#525252] mb-1">Internal support notes</label>
                <textarea rows={2} value={editForm.supportNotes} onChange={(e) => setEditForm({ ...editForm, supportNotes: e.target.value })} className="w-full p-2.5 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[13px]" />
              </div>
              <div>
                <label className="block text-[12px] text-[#525252] mb-1">Audit reason (optional)</label>
                <input value={editForm.reason} onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })} placeholder="e.g. Converted pilot to quarterly plan" className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[13px]" />
              </div>
              <div className="pt-2 flex gap-2 justify-end">
                <button type="button" onClick={() => setSelected(null)} className="h-10 px-4 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px] text-[#525252] cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="h-10 px-4 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[14px] font-medium cursor-pointer disabled:opacity-60">
                  Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invite Modal */}
      {inviteModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-[14px] border border-[rgba(23,23,23,0.1)] w-full max-w-md p-6 space-y-4">
            <h2 className="text-[18px] font-medium text-[#171717]">Owner setup link ready</h2>
            <p className="text-[13px] text-[#525252]">
              Share this single-use link with <strong>{inviteModal.ownerName}</strong> ({inviteModal.gymName}). It expires in 7 days.
            </p>
            <div className="p-3 rounded-[8px] bg-[#f4f4f5] border border-[rgba(23,23,23,0.08)] font-mono text-[12px] break-all text-[#171717]">
              {inviteModal.inviteUrl}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                onClick={() => copyText(inviteModal.inviteUrl)}
                className="flex-1 h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[13px] font-medium text-[#171717] inline-flex items-center justify-center gap-1.5 hover:bg-[#f4f4f5] cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-[#16a34a]" /> : <Copy className="w-4 h-4 text-[#737373]" />}
                <span>{copied ? "Copied" : "Copy link"}</span>
              </button>
              <a
                href={inviteModal.waUrl}
                target="_blank"
                rel="noreferrer"
                className="flex-1 h-10 px-3 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5"
              >
                <span>Send on WhatsApp</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <button onClick={() => setInviteModal(null)} className="w-full h-9 text-[13px] text-[#737373] hover:text-[#171717] cursor-pointer">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
