"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Dumbbell,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  ScanLine,
  Settings,
  Shield,
  UserPlus,
  X,
} from "lucide-react";
import type { Role } from "@/lib/domain";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  SUPER_ADMIN: [{ href: "/admin", label: "Gyms & onboarding", shortLabel: "Gyms", icon: Shield }],
  OWNER: [
    { href: "/owner", label: "Desk", shortLabel: "Desk", icon: LayoutDashboard },
    { href: "/desk", label: "Check-in", shortLabel: "Check-in", icon: ScanLine },
    { href: "/owner/leads", label: "Leads", shortLabel: "Leads", icon: UserPlus },
    { href: "/owner/reports", label: "Reports", shortLabel: "Reports", icon: BarChart3 },
    { href: "/owner/whatsapp", label: "Follow-ups", shortLabel: "WhatsApp", icon: MessageSquare },
    { href: "/owner/import", label: "Import and export", shortLabel: "CSV", icon: FileSpreadsheet },
    { href: "/owner/settings", label: "Settings", shortLabel: "Settings", icon: Settings },
  ],
  DESK: [
    { href: "/desk", label: "Check-in", shortLabel: "Check-in", icon: ScanLine },
    { href: "/owner/leads", label: "Leads", shortLabel: "Leads", icon: UserPlus },
    { href: "/owner/whatsapp", label: "Follow-ups", shortLabel: "WhatsApp", icon: MessageSquare },
  ],
  TRAINER: [{ href: "/trainer", label: "Members and PT", shortLabel: "Members", icon: Dumbbell }],
  MEMBER: [{ href: "/member", label: "My pass", shortLabel: "My pass", icon: ScanLine }],
};

const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: "Super-Admin",
  OWNER: "Owner",
  DESK: "Reception",
  TRAINER: "Trainer",
  MEMBER: "Member",
};

export function BrandMark({ dark = false }: { dark?: boolean }) {
  return (
    <span className="flex items-end gap-[2px] h-4 shrink-0" aria-hidden="true">
      <i className={`w-[3px] h-2 rounded-[1px] block ${dark ? "bg-[#e5e5e5]" : "bg-[#00654f]"}`} />
      <i className={`w-[3px] h-3 rounded-[1px] block ${dark ? "bg-[#e5e5e5]" : "bg-[#00654f]"}`} />
      <i className={`w-[3px] h-4 rounded-[1px] block ${dark ? "bg-[#e5e5e5]" : "bg-[#00654f]"}`} />
    </span>
  );
}

export function AppShell({
  gymName,
  userName,
  role,
  children,
}: {
  gymName: string;
  userName: string;
  role: Role;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const nav = NAV_BY_ROLE[role];
  const hasBottomNav = role === "OWNER" || role === "DESK";

  // Keep mobile bottom bar crisp: 4 tabs for OWNER (secondary items in header menu), 3 for DESK
  const mobileBottomNav = role === "OWNER" ? [nav[0], nav[1], nav[2], nav[3]] : nav;

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  if (role === "MEMBER") {
    return (
      <div className="min-h-screen flex flex-col bg-[#fafafa]">
        <header className="no-print h-14 bg-white border-b border-[rgba(23,23,23,0.08)] sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
          <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
            <Link href="/member" className="flex items-center gap-2.5 min-w-0">
              <BrandMark />
              <span className="text-[15px] font-medium text-[#171717] truncate">{gymName}</span>
            </Link>
            <div className="flex items-center gap-3 shrink-0">
              <span className="hidden sm:inline text-[13px] text-[#737373]">{userName}</span>
              <button
                onClick={handleLogout}
                className="btn-ease inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] border border-[rgba(23,23,23,0.1)] bg-white text-[13px] font-medium text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717] cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </header>
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-[calc(env(safe-area-inset-bottom)+24px)]">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#fafafa]">
      {/* Desktop sidebar */}
      <aside className="no-print hidden lg:flex flex-col w-60 shrink-0 bg-[#f5f5f5] border-r border-[rgba(23,23,23,0.08)] sticky top-0 h-screen">
        <div className="h-16 px-4 flex items-center gap-2.5 border-b border-[rgba(23,23,23,0.06)]">
          <BrandMark />
          <div className="min-w-0">
            <div className="text-[15px] font-medium text-[#171717] leading-tight truncate">{gymName}</div>
            <div className="text-xs text-[#737373] leading-tight">GYM / LKO</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          <div className="px-2 pb-2 text-xs text-[#737373]">Workspace</div>
          {nav.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || (item.href !== "/owner" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`btn-ease h-9 px-2.5 rounded-[8px] flex items-center gap-2.5 text-[14px] ${
                  active
                    ? "bg-white text-[#171717] font-medium border border-[rgba(23,23,23,0.08)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                    : "text-[#525252] hover:bg-[#ebebec] hover:text-[#171717] border border-transparent"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? "text-[#00654f]" : "text-[#737373]"}`}
                  strokeWidth={1.5}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[rgba(23,23,23,0.06)] space-y-2">
          <div className="px-2 py-1">
            <div className="text-[13px] font-medium text-[#171717] truncate">{userName}</div>
            <div className="text-xs text-[#737373]">{ROLE_LABEL[role]}</div>
          </div>
          <button
            onClick={handleLogout}
            className="btn-ease w-full h-9 px-2.5 rounded-[8px] flex items-center gap-2.5 text-[13px] text-[#525252] hover:bg-[#ebebec] hover:text-[#171717] cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile header */}
        <header className="no-print lg:hidden h-14 bg-white border-b border-[rgba(23,23,23,0.08)] sticky top-0 z-30 px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark />
            <span className="text-[15px] font-medium truncate">{gymName}</span>
          </div>
          <button
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle menu"
            className="btn-ease w-10 h-10 rounded-[8px] border border-[rgba(23,23,23,0.1)] flex items-center justify-center text-[#171717] cursor-pointer"
          >
            {menuOpen ? <X className="w-[18px] h-[18px]" strokeWidth={1.5} /> : <Menu className="w-[18px] h-[18px]" strokeWidth={1.5} />}
          </button>
        </header>

        {/* Mobile dropdown menu (account + secondary items like CSV import/export) */}
        {menuOpen && (
          <div className="no-print lg:hidden fixed inset-x-0 top-14 z-40 bg-white border-b border-[rgba(23,23,23,0.1)] shadow-[0_8px_24px_rgba(0,0,0,0.08)] px-4 py-3 space-y-1">
            <div className="px-3 py-2 border-b border-[rgba(23,23,23,0.06)] mb-1">
              <div className="text-[14px] font-medium text-[#171717]">{userName}</div>
              <div className="text-xs text-[#737373]">{ROLE_LABEL[role]}</div>
            </div>
            {nav.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href || (item.href !== "/owner" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className={`h-11 px-3 rounded-[8px] flex items-center gap-3 text-[14px] ${
                    active ? "bg-[#f4f4f5] text-[#171717] font-medium" : "text-[#525252]"
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] text-[#737373]" strokeWidth={1.5} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <button
              onClick={handleLogout}
              className="w-full h-11 px-3 rounded-[8px] flex items-center gap-3 text-[14px] text-[#b91c1c] cursor-pointer"
            >
              <LogOut className="w-[18px] h-[18px]" strokeWidth={1.5} />
              <span>Sign out</span>
            </button>
          </div>
        )}

        <main
          className={`flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 lg:py-8 ${
            hasBottomNav ? "pb-[calc(env(safe-area-inset-bottom)+84px)] lg:pb-8" : "pb-[calc(env(safe-area-inset-bottom)+24px)] lg:pb-8"
          }`}
        >
          {children}
        </main>

        {/* Thumb-zone bottom tab bar for mobile OWNER / DESK */}
        {hasBottomNav && (
          <nav
            aria-label="Primary mobile navigation"
            className="no-print lg:hidden fixed inset-x-0 bottom-0 z-30 bg-white/95 backdrop-blur border-t border-[rgba(23,23,23,0.08)] pb-[env(safe-area-inset-bottom)]"
          >
            <div className={`grid ${mobileBottomNav.length === 2 ? "grid-cols-2" : mobileBottomNav.length === 3 ? "grid-cols-3" : "grid-cols-4"} h-16`}>
              {mobileBottomNav.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href || (item.href !== "/owner" && pathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`btn-ease flex flex-col items-center justify-center gap-1 relative ${
                      active ? "text-[#00654f]" : "text-[#737373]"
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0 inset-x-5 h-[2px] bg-[#00654f] rounded-b-full"
                      />
                    )}
                    <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2 : 1.5} />
                    <span className="text-[11px] font-medium leading-none">{item.shortLabel}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
