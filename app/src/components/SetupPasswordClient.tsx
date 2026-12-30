"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BrandMark } from "./AppShell";

export function SetupPasswordClient({
  token,
  gymName,
  userName,
  type,
  email,
}: {
  token: string;
  gymName: string;
  userName: string;
  type: string;
  email: string | null;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/accept-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save password");
      router.push(data.redirectTo || "/login");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save password");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#fafafa] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[rgba(23,23,23,0.08)] rounded-[14px] p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-[15px] font-semibold text-[#171717]">GYM / LKO</span>
        </div>

        <div>
          <h1 className="text-[22px] font-medium text-[#171717]">
            {type === "RESET" ? "Reset password" : "Set up your account"}
          </h1>
          <p className="mt-1 text-[14px] text-[#525252]">
            Welcome, {userName} ({gymName}){email ? ` · ${email}` : ""}.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-[#171717] mb-1">New password</label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px] outline-none focus:border-[#00654f]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-[#171717] mb-1">Confirm password</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] text-[14px] outline-none focus:border-[#00654f]"
            />
          </div>
          {error && (
            <div className="px-3 py-2.5 rounded-[8px] bg-[#fef2f2] border border-[#fecaca] text-[13px] text-[#b91c1c]">
              {error}
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full h-10 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[14px] font-medium cursor-pointer disabled:opacity-60"
          >
            {busy ? "Saving..." : type === "RESET" ? "Update password & sign in" : "Activate account"}
          </button>
        </form>
      </div>
    </div>
  );
}
