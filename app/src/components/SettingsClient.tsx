"use client";

import { useCallback, useEffect, useState } from "react";
import { Printer, RefreshCw, UserPlus } from "lucide-react";
import { formatINR } from "@/lib/domain";
import { BrandMark } from "./AppShell";

interface SettingsPayload {
  gym: { id: string; slug: string; name: string; locality: string; upiId: string; graceDays: number };
  plans: Array<{ id: string; name: string; durationDays: number; pricePaise: number; isActive: boolean }>;
  staff: Array<{ id: string; name: string; role: string; phone: string; email: string | null; isActive: boolean }>;
  audits: Array<{
    id: string;
    action: string;
    reason: string;
    createdAt: string;
    actor: { name: string; role: string };
    member: { fullName: string } | null;
  }>;
  wallUrl: string;
  wallQrDataUrl: string;
}

export function SettingsClient() {
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [toast, setToast] = useState("");
  const [gymForm, setGymForm] = useState({ name: "", locality: "", upiId: "", graceDays: 3 });
  const [planForm, setPlanForm] = useState({ name: "", durationDays: 30, priceRupees: 1500 });
  const [staffForm, setStaffForm] = useState({
    name: "",
    role: "DESK" as "DESK" | "TRAINER",
    phone: "",
    email: "",
    password: "",
  });

  const load = useCallback(async () => {
    const res = await fetch("/api/settings", { cache: "no-store" });
    if (res.ok) {
      const json: SettingsPayload = await res.json();
      setData(json);
      setGymForm({
        name: json.gym.name,
        locality: json.gym.locality,
        upiId: json.gym.upiId,
        graceDays: json.gym.graceDays,
      });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) return <div className="py-12 text-center text-[14px] text-[#737373]">Loading settings</div>;

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h1 className="text-[28px] font-medium leading-tight text-[#171717]">Settings</h1>
        <p className="text-[14px] text-[#737373] mt-1">Gym profile, plans, staff accounts, and wall check-in poster</p>
      </div>

      {toast && (
        <div className="no-print rounded-[8px] border border-[#bbf7d0] bg-[#f0fdf4] text-[#15803d] px-4 py-2.5 text-[13px]">
          {toast}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6 no-print">
          <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
            <h2 className="text-[16px] font-medium text-[#171717]">Gym profile</h2>
            <form
              className="grid sm:grid-cols-2 gap-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await fetch("/api/settings", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ ...gymForm, graceDays: Number(gymForm.graceDays) }),
                });
                if (res.ok) {
                  setToast("Saved");
                  await load();
                }
              }}
            >
              <div>
                <label className="block text-[13px] font-medium mb-1.5">Name</label>
                <input
                  value={gymForm.name}
                  onChange={(e) => setGymForm({ ...gymForm, name: e.target.value })}
                  className="w-full h-11 sm:h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium mb-1.5">Locality</label>
                <input
                  value={gymForm.locality}
                  onChange={(e) => setGymForm({ ...gymForm, locality: e.target.value })}
                  className="w-full h-11 sm:h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium mb-1.5">Direct UPI ID</label>
                <input
                  value={gymForm.upiId}
                  onChange={(e) => setGymForm({ ...gymForm, upiId: e.target.value })}
                  placeholder="yourgym@okaxis"
                  className="w-full h-11 sm:h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[14px] font-mono"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium mb-1.5">Grace days after expiry</label>
                <input
                  type="number"
                  min={0}
                  max={14}
                  value={gymForm.graceDays}
                  onChange={(e) => setGymForm({ ...gymForm, graceDays: Number(e.target.value) })}
                  className="w-full h-11 sm:h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[14px] font-mono tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <button className="btn-ease w-full sm:w-auto h-11 sm:h-9 px-4 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[14px] sm:text-[13px] font-medium cursor-pointer">
                  Save changes
                </button>
              </div>
            </form>
          </section>

          <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
            <h2 className="text-[16px] font-medium text-[#171717]">Plans</h2>
            <div className="divide-y divide-[rgba(23,23,23,0.06)]">
              {data.plans
                .filter((p) => p.isActive)
                .map((p) => (
                  <div key={p.id} className="flex items-center justify-between h-10 text-[14px]">
                    <span className="text-[#171717]">
                      {p.name}{" "}
                      <span className="text-xs font-mono text-[#737373] ml-1">{p.durationDays}d</span>
                    </span>
                    <span className="font-mono tabular-nums text-[#171717]">{formatINR(p.pricePaise)}</span>
                  </div>
                ))}
            </div>
            <form
              className="grid sm:grid-cols-12 gap-2 pt-3 border-t border-[rgba(23,23,23,0.06)]"
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await fetch("/api/plans", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    name: planForm.name,
                    durationDays: Number(planForm.durationDays),
                    priceRupees: Number(planForm.priceRupees),
                  }),
                });
                if (res.ok) {
                  setPlanForm({ name: "", durationDays: 30, priceRupees: 1500 });
                  setToast("Plan added");
                  await load();
                }
              }}
            >
              <input
                required
                placeholder="Plan name"
                value={planForm.name}
                onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                className="sm:col-span-5 h-11 sm:h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[13px]"
              />
              <input
                type="number"
                required
                placeholder="Days"
                value={planForm.durationDays}
                onChange={(e) => setPlanForm({ ...planForm, durationDays: Number(e.target.value) })}
                className="sm:col-span-2 h-11 sm:h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[13px] font-mono"
              />
              <input
                type="number"
                required
                placeholder="Price ₹"
                value={planForm.priceRupees}
                onChange={(e) => setPlanForm({ ...planForm, priceRupees: Number(e.target.value) })}
                className="sm:col-span-3 h-11 sm:h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[13px] font-mono"
              />
              <button className="sm:col-span-2 btn-ease h-11 sm:h-9 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[14px] sm:text-[13px] font-medium cursor-pointer">
                Add
              </button>
            </form>
          </section>

          <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
            <h2 className="text-[16px] font-medium text-[#171717]">Staff accounts</h2>
            <div className="divide-y divide-[rgba(23,23,23,0.06)]">
              {data.staff.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <div className="text-[14px] font-medium text-[#171717]">
                      {s.name}
                      <span className="text-xs font-mono text-[#737373] ml-2">{s.role.toLowerCase()}</span>
                    </div>
                    <div className="text-xs font-mono text-[#737373]">{s.email || s.phone}</div>
                  </div>
                  {s.role !== "OWNER" && (
                    <button
                      onClick={async () => {
                        await fetch("/api/staff", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ staffId: s.id, isActive: !s.isActive }),
                        });
                        setToast(s.isActive ? `Disabled ${s.name}` : `Enabled ${s.name}`);
                        await load();
                      }}
                      className={`btn-ease h-8 px-3 rounded-[6px] text-xs font-medium cursor-pointer border ${
                        s.isActive
                          ? "bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]"
                          : "bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]"
                      }`}
                    >
                      {s.isActive ? "Disable" : "Enable"}
                    </button>
                  )}
                </div>
              ))}
            </div>
            <form
              className="grid sm:grid-cols-2 gap-2 pt-3 border-t border-[rgba(23,23,23,0.06)]"
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await fetch("/api/staff", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify(staffForm),
                });
                if (res.ok) {
                  setStaffForm({ name: "", role: "DESK", phone: "", email: "", password: "" });
                  setToast("Staff added");
                  await load();
                }
              }}
            >
              <input
                required
                placeholder="Name"
                value={staffForm.name}
                onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                className="h-11 sm:h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[13px]"
              />
              <select
                value={staffForm.role}
                onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value as "DESK" | "TRAINER" })}
                className="h-11 sm:h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[16px] sm:text-[13px]"
              >
                <option value="DESK">Reception</option>
                <option value="TRAINER">Trainer</option>
              </select>
              <input
                required
                type="tel"
                placeholder="Phone"
                value={staffForm.phone}
                onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                className="h-11 sm:h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[13px] font-mono"
              />
              <input
                required
                placeholder="Password"
                value={staffForm.password}
                onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                className="h-11 sm:h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[16px] sm:text-[13px]"
              />
              <button className="sm:col-span-2 btn-ease h-11 sm:h-9 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[14px] sm:text-[13px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer">
                <UserPlus className="w-4 h-4" strokeWidth={1.5} />
                <span>Add account</span>
              </button>
            </form>
          </section>
        </div>

        {/* Right: Printable Wall QR Poster (second focal moment) + Audit Log */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-[#171717] rounded-[16px] p-8 text-center space-y-5 shadow-[0_8px_24px_rgba(0,0,0,0.04)]">
            <div className="flex flex-col items-center gap-2">
              <BrandMark />
              <div className="text-xs text-[#737373] mt-1">Scan to check in</div>
              <h2 className="text-[24px] font-medium text-[#171717] leading-tight">{data.gym.name}</h2>
            </div>

            <div className="w-56 h-56 mx-auto p-3 rounded-[12px] border border-[rgba(23,23,23,0.1)] bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={data.wallQrDataUrl} alt="Printable wall check-in QR" className="w-full h-full" />
            </div>

            <p className="text-[13px] text-[#525252]">Place at reception for member self check-in</p>

            <div className="no-print text-xs font-mono text-[#737373] truncate px-2" title={data.wallUrl}>
              /checkin/{data.gym.slug}
            </div>

            <div className="no-print flex flex-wrap gap-2 justify-center pt-1">
              <button
                onClick={() => window.print()}
                className="btn-ease h-9 px-4 rounded-[8px] bg-[#171717] hover:bg-[#262626] text-white text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" strokeWidth={1.5} />
                <span>Print poster</span>
              </button>
              <a
                href={data.wallUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-ease h-9 px-4 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-white hover:bg-[#f4f4f5] text-[#171717] text-[13px] font-medium inline-flex items-center"
              >
                Open page
              </a>
              <button
                onClick={async () => {
                  const res = await fetch("/api/settings", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ rotateWallQr: true }),
                  });
                  if (res.ok) {
                    setToast("Wall QR rotated");
                    await load();
                  }
                }}
                className="btn-ease h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-white hover:bg-[#f4f4f5] text-[#525252] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
                <span>Rotate</span>
              </button>
            </div>
          </section>

          <section className="no-print bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
            <h3 className="text-[14px] font-medium text-[#171717]">Audit log</h3>
            <div className="divide-y divide-[rgba(23,23,23,0.06)] max-h-80 overflow-y-auto">
              {data.audits.map((a) => (
                <div key={a.id} className="py-2.5 text-[13px]">
                  <div className="text-[#171717] font-medium">
                    {a.action.replaceAll("_", " ").toLowerCase()}
                    {a.member ? ` · ${a.member.fullName}` : ""}
                  </div>
                  <div className="text-[#525252] text-xs mt-0.5">{a.reason}</div>
                  <div className="text-xs font-mono text-[#737373] mt-0.5">{a.actor.name}</div>
                </div>
              ))}
              {data.audits.length === 0 && (
                <p className="text-[13px] text-[#737373]">No audit events yet</p>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
