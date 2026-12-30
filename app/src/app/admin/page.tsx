import { prisma } from "@/lib/prisma";
import { requirePageRole } from "@/lib/auth";
import { addDays, todayIST } from "@/lib/dates";
import { AppShell } from "@/components/AppShell";
import { AdminConsoleClient } from "@/components/AdminConsoleClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await requirePageRole(["SUPER_ADMIN"]);
  const today = todayIST();
  const weekAhead = addDays(today, 7);
  const weekAgo = addDays(today, -6);

  const gyms = await prisma.gym.findMany({
    where: { isPlatform: false },
    orderBy: [{ createdAt: "desc" }],
    include: {
      users: {
        where: { role: "OWNER" },
        select: { id: true, name: true, email: true, phone: true, isActive: true },
        take: 1,
      },
      _count: { select: { members: true, leads: true, plans: true } },
    },
  });

  const gymIds = gyms.map((g) => g.id);
  const [visits7d, visitsToday, openBills, activeLeads] = await Promise.all([
    prisma.visit.groupBy({ by: ["gymId"], where: { gymId: { in: gymIds }, localDate: { gte: weekAgo } }, _count: { _all: true } }),
    prisma.visit.groupBy({ by: ["gymId"], where: { gymId: { in: gymIds }, localDate: today }, _count: { _all: true } }),
    prisma.bill.findMany({ where: { gymId: { in: gymIds }, status: "OPEN" }, select: { gymId: true, amountPaise: true, paidPaise: true } }),
    prisma.lead.groupBy({ by: ["gymId"], where: { gymId: { in: gymIds }, status: { notIn: ["CONVERTED", "LOST"] } }, _count: { _all: true } }),
  ]);

  const v7Map = new Map(visits7d.map((r) => [r.gymId, r._count._all]));
  const vtMap = new Map(visitsToday.map((r) => [r.gymId, r._count._all]));
  const leadMap = new Map(activeLeads.map((r) => [r.gymId, r._count._all]));
  const duesMap = new Map<string, number>();
  for (const b of openBills) {
    duesMap.set(b.gymId, (duesMap.get(b.gymId) ?? 0) + Math.max(0, b.amountPaise - b.paidPaise));
  }

  let mrrPaise = 0;
  let activeCount = 0;
  let pilotCount = 0;
  let suspendedCount = 0;
  let expiringCount = 0;
  let totalMembers = 0;
  let totalVisitsToday = 0;

  const rows = gyms.map((g) => {
    totalMembers += g._count.members;
    const vt = vtMap.get(g.id) ?? 0;
    totalVisitsToday += vt;
    if (g.status === "ACTIVE") {
      activeCount++;
      mrrPaise += g.monthlyFeePaise;
    } else if (g.status === "PILOT") pilotCount++;
    else if (g.status === "SUSPENDED") suspendedCount++;
    if (g.subscriptionEndsAt && (g.status === "ACTIVE" || g.status === "PILOT") && g.subscriptionEndsAt <= weekAhead) {
      expiringCount++;
    }
    return {
      id: g.id,
      slug: g.slug,
      name: g.name,
      locality: g.locality,
      city: g.city,
      upiId: g.upiId,
      graceDays: g.graceDays,
      wallQrToken: g.wallQrToken,
      status: g.status,
      planTier: g.planTier,
      monthlyFeePaise: g.monthlyFeePaise,
      subscriptionEndsAt: g.subscriptionEndsAt,
      onboardedAt: g.onboardedAt || g.createdAt.toISOString().slice(0, 10),
      supportNotes: g.supportNotes,
      owner: g.users[0] ?? null,
      memberCount: g._count.members,
      planCount: g._count.plans,
      openLeadsCount: leadMap.get(g.id) ?? 0,
      visitsToday: vt,
      visits7d: v7Map.get(g.id) ?? 0,
      openDuesPaise: duesMap.get(g.id) ?? 0,
    };
  });

  return (
    <AppShell gymName="GYM / LKO Admin" userName={session.name} role={session.role}>
      <AdminConsoleClient
        initialSummary={{
          totalGyms: gyms.length,
          activeCount,
          pilotCount,
          suspendedCount,
          expiringCount,
          mrrPaise,
          totalMembers,
          totalVisitsToday,
        }}
        initialGyms={rows}
      />
    </AppShell>
  );
}
