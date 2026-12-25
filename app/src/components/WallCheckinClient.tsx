"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, XCircle } from "lucide-react";
import { BrandMark } from "./AppShell";

export function WallCheckinClient({
  slug,
  token,
  gymName,
  signedInMemberName,
}: {
  slug: string;
  token: string;
  gymName: string;
  signedInMemberName: string | null;
}) {
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ status: string; message: string } | null>(null);

  async function submitCheckin(useSession: boolean) {
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/wall-checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, token, phone: useSession ? undefined : phone }),
      });
      const json = await res.json();
      setResult({
        status: json.status || (res.ok ? "ADMITTED" : "ERROR"),
        message: json.message || json.error || "Unable to check in",
      });
    } catch {
      setResult({ status: "ERROR", message: "Network error — check in at reception" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[16px] p-6 sm:p-8 max-w-md w-full shadow-[0_8px_24px_rgba(0,0,0,0.05)] space-y-6">
      <div className="flex flex-col items-center text-center gap-2">
        <BrandMark />
        <h1 className="text-[24px] font-medium text-[#171717] mt-1">{gymName}</h1>
        <p className="text-[14px] text-[#737373]">Daily attendance check-in</p>
      </div>

      {result && (
        <div
          role="status"
          className={`rounded-[8px] border p-3.5 flex items-start gap-2.5 text-[13px] ${
            result.status === "ADMITTED"
              ? "bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]"
              : result.status === "GRACE_ADMITTED" || result.status === "ALREADY_CHECKED_IN"
              ? "bg-[#fffbeb] border-[#fde68a] text-[#b45309]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]"
          }`}
        >
          {result.status === "ADMITTED" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
          ) : result.status === "GRACE_ADMITTED" || result.status === "ALREADY_CHECKED_IN" ? (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
          ) : (
            <XCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
          )}
          <span>{result.message}</span>
        </div>
      )}

      {signedInMemberName && (
        <button
          disabled={busy}
          onClick={() => submitCheckin(true)}
          className="btn-ease w-full h-11 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white font-medium text-[14px] cursor-pointer"
        >
          Check in as {signedInMemberName}
        </button>
      )}

      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          submitCheckin(false);
        }}
      >
        <div>
          <label className="block text-[13px] font-medium text-[#171717] mb-1.5">
            {signedInMemberName ? "Another member phone" : "Mobile number or last 4 digits"}
          </label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9839104821"
            className="w-full h-11 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[15px] font-mono tabular-nums"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="btn-ease w-full h-11 rounded-[8px] bg-[#171717] hover:bg-[#262626] text-white font-medium text-[14px] cursor-pointer disabled:opacity-50"
        >
          {busy ? "Checking" : "Mark attendance"}
        </button>
      </form>
    </div>
  );
}
