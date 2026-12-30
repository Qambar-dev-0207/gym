"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Owner, North Lane Gym", meta: "Full desk and settings", email: "owner@northlane.demo", dot: "bg-[#16a34a]" },
  { label: "Reception, North Lane", meta: "Check-in only", email: "desk@northlane.demo", dot: "bg-[#16a34a]" },
  { label: "Trainer, Vikram Yadav", meta: "Badges and PT", email: "trainer@northlane.demo", dot: "bg-[#525252]" },
  { label: "Member, Aditi Verma", meta: "Active pass, PT 4/12", email: "aditi@northlane.demo", dot: "bg-[#16a34a]" },
  { label: "Member, Faiz Ali", meta: "Grace period pass", email: "faiz@northlane.demo", dot: "bg-[#d97706]" },
  { label: "Member, Zoya Khan", meta: "Expired, locked pass", email: "zoya@northlane.demo", dot: "bg-[#dc2626]" },
  { label: "Owner, Iron Peak Fitness", meta: "Second gym tenant", email: "owner@ironpeak.demo", dot: "bg-[#525252]" },
];

export function LoginForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("owner@northlane.demo");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotNote, setForgotNote] = useState("");

  async function submitLogin(id: string, pw: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: id, password: pw }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign-in failed");
        setLoading(false);
        return;
      }
      router.push(data.redirectTo || "/");
      router.refresh();
    } catch {
      setError("Network error, try again");
      setLoading(false);
    }
  }

  return (
    <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      <div className="lg:col-span-5 bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <h1 className="text-[28px] font-medium leading-tight text-[#171717]">Sign in</h1>
        <p className="text-[14px] text-[#525252] mt-1 mb-6">Use your gym email or 10-digit phone number</p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitLogin(identifier, password);
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="identifier" className="block text-[13px] font-medium text-[#171717] mb-1.5">
              Email or phone
            </label>
            <input
              id="identifier"
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="name@gym.in"
              className="w-full h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[16px] sm:text-[14px] text-[#171717] placeholder:text-[#737373]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="password" className="block text-[13px] font-medium text-[#171717]">
                Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotOpen((o) => !o);
                  setForgotNote("");
                }}
                className="text-[12px] text-[#00654f] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-11 sm:h-10 px-3 rounded-[8px] border border-[rgba(23,23,23,0.14)] bg-white text-[16px] sm:text-[14px] text-[#171717]"
            />
          </div>

          {forgotOpen && (
            <div className="rounded-[8px] bg-[#f4f4f5] border border-[rgba(23,23,23,0.08)] p-3 space-y-2 text-[13px] text-[#525252]">
              <p>Enter your email or phone above and request a WhatsApp reset link from your gym owner.</p>
              <button
                type="button"
                onClick={async () => {
                  if (!identifier.trim()) {
                    setForgotNote("Enter your email or phone first.");
                    return;
                  }
                  const res = await fetch("/api/auth/forgot-password", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ identifier: identifier.trim() }),
                  });
                  const d = await res.json();
                  setForgotNote(d.message || d.error || "Request logged.");
                }}
                className="h-8 px-3 rounded-[6px] border border-[rgba(23,23,23,0.14)] bg-white text-[12px] font-medium text-[#171717] cursor-pointer"
              >
                Log reset request
              </button>
              {forgotNote && <p className="text-[12px] text-[#15803d]">{forgotNote}</p>}
            </div>
          )}

          {error && (
            <div className="rounded-[8px] bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] px-3 py-2.5 text-[13px]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-ease w-full h-11 sm:h-10 inline-flex items-center justify-center gap-2 bg-[#00654f] hover:bg-[#00513f] text-white font-medium rounded-[8px] text-[14px] cursor-pointer disabled:opacity-60"
          >
            <span>{loading ? "Signing in" : "Continue"}</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 className="text-[16px] font-medium text-[#171717]">Local test accounts</h2>
          <span className="text-xs font-mono text-[#737373]">Password: demo1234</span>
        </div>

        <div className="divide-y divide-[rgba(23,23,23,0.06)]">
          {DEMO_ACCOUNTS.map((acct) => (
            <button
              key={acct.email}
              disabled={loading}
              onClick={() => {
                setIdentifier(acct.email);
                setPassword("demo1234");
                submitLogin(acct.email, "demo1234");
              }}
              className="btn-ease w-full py-3 sm:py-0 sm:h-12 px-2 rounded-[8px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-4 text-left hover:bg-[#f4f4f5] cursor-pointer disabled:opacity-50"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${acct.dot}`} aria-hidden="true" />
                <span className="text-[14px] font-medium text-[#171717]">{acct.label}</span>
              </span>
              <span className="text-[12px] sm:text-[13px] text-[#737373] pl-4 sm:pl-0 shrink-0">{acct.meta}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
