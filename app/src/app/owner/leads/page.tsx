import { requirePageRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { todayIST } from "@/lib/dates";
import { AppShell } from "@/components/AppShell";
import { LeadsClient } from "@/components/LeadsClient";

export default async function LeadsPage() {
  const session = await requirePageRole(["OWNER", "DESK"]);
  const [leads, plans, staff] = await Promise.all([
    prisma.lead.findMany({
      where: { gymId: session.gymId },
      include: { assignedTo: { select: { id: true, name: true } } },
      orderBy: [{ status: "asc" }, { nextFollowUpDate: "asc" }, { createdAt: "desc" }],
    }),
    prisma.plan.findMany({ where: { gymId: session.gymId, isActive: true }, orderBy: { durationDays: "asc" } }),
    prisma.user.findMany({
      where: { gymId: session.gymId, role: { in: ["OWNER", "DESK", "TRAINER"] }, isActive: true },
      select: { id: true, name: true, role: true },
    }),
  ]);

  return (
    <AppShell gymName={session.gymName} userName={session.name} role={session.role}>
      <LeadsClient
        initialToday={todayIST()}
        gymName={session.gymName}
        initialLeads={leads}
        plans={plans}
        staff={staff}
      />
    </AppShell>
  );
}
