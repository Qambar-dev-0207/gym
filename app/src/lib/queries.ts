import { prisma } from "./prisma";
import { todayIST } from "./dates";
import { computePassState, type ComputedPassState } from "./domain";

export interface EnrichedMember {
  id: string;
  fullName: string;
  phone: string;
  phoneLast4: string;
  email: string | null;
  passToken: string;
  joinDate: string;
  preferredLang: string;
  consentService: boolean;
  consentOffers: boolean;
  consentTrainer: boolean;
  notes: string | null;
  assignedTrainerId: string | null;
  assignedTrainerName: string | null;
  currentTerm: {
    id: string;
    planNameSnapshot: string;
    durationDaysSnapshot: number;
    pricePaiseSnapshot: number;
    startDate: string;
    endDate: string;
    graceExtDays: number;
    status: string;
    pausedLocalDate: string | null;
    pauseReason: string | null;
    totalPausedDays: number;
  } | null;
  pass: ComputedPassState;
  duePaise: number;
  openBills: Array<{
    id: string;
    description: string;
    amountPaise: number;
    paidPaise: number;
    remainingPaise: number;
    dueDate: string;
  }>;
  visitedToday: boolean;
  lastVisitDate: string | null;
  visitsThisMonth: number;
  activePt: {
    id: string;
    packName: string;
    totalSessions: number;
    remainingSessions: number;
    status: string;
    trainerId: string | null;
  } | null;
  dietPlansCount: number;
}

export async function getGymSnapshot(gymId: string) {
  const today = todayIST();
  const monthPrefix = today.slice(0, 7);

  const gym = await prisma.gym.findUniqueOrThrow({ where: { id: gymId } });

  const [membersRaw, todayReceipts, plans, staff] = await Promise.all([
    prisma.member.findMany({
      where: { gymId },
      include: {
        assignedTrainer: { select: { id: true, name: true } },
        terms: {
          where: { status: { in: ["ACTIVE", "PAUSED"] } },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        bills: {
          where: { status: "OPEN" },
          orderBy: { dueDate: "asc" },
        },
        visits: {
          orderBy: { localDate: "desc" },
          take: 45,
        },
        ptPackages: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        _count: { select: { dietPlans: true } },
      },
      orderBy: { fullName: "asc" },
    }),
    prisma.receipt.findMany({
      where: { gymId, localDate: today },
      include: { member: { select: { fullName: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.plan.findMany({
      where: { gymId },
      orderBy: { durationDays: "asc" },
    }),
    prisma.user.findMany({
      where: { gymId, role: { in: ["OWNER", "DESK", "TRAINER"] } },
      select: { id: true, name: true, role: true, phone: true, email: true, isActive: true },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    }),
  ]);

  const members: EnrichedMember[] = membersRaw.map((m) => {
    const term = m.terms[0] ?? null;
    const pass = computePassState(term, gym.graceDays, today);
    const openBills = m.bills
      .map((b) => ({
        id: b.id,
        description: b.description,
        amountPaise: b.amountPaise,
        paidPaise: b.paidPaise,
        remainingPaise: Math.max(0, b.amountPaise - b.paidPaise),
        dueDate: b.dueDate,
      }))
      .filter((b) => b.remainingPaise > 0);
    const duePaise = openBills.reduce((s, b) => s + b.remainingPaise, 0);
    const visitedToday = m.visits.some((v) => v.localDate === today);
    const lastVisitDate = m.visits[0]?.localDate ?? null;
    const visitsThisMonth = m.visits.filter((v) => v.localDate.startsWith(monthPrefix)).length;
    const pt = m.ptPackages[0] ?? null;

    return {
      id: m.id,
      fullName: m.fullName,
      phone: m.phone,
      phoneLast4: m.phoneLast4,
      email: m.email,
      passToken: m.passToken,
      joinDate: m.joinDate,
      preferredLang: m.preferredLang,
      consentService: m.consentService,
      consentOffers: m.consentOffers,
      consentTrainer: m.consentTrainer,
      notes: m.notes,
      assignedTrainerId: m.assignedTrainerId,
      assignedTrainerName: m.assignedTrainer?.name ?? null,
      currentTerm: term
        ? {
            id: term.id,
            planNameSnapshot: term.planNameSnapshot,
            durationDaysSnapshot: term.durationDaysSnapshot,
            pricePaiseSnapshot: term.pricePaiseSnapshot,
            startDate: term.startDate,
            endDate: term.endDate,
            graceExtDays: term.graceExtDays,
            status: term.status,
            pausedLocalDate: term.pausedLocalDate,
            pauseReason: term.pauseReason,
            totalPausedDays: term.totalPausedDays,
          }
        : null,
      pass,
      duePaise,
      openBills,
      visitedToday,
      lastVisitDate,
      visitsThisMonth,
      activePt: pt
        ? {
            id: pt.id,
            packName: pt.packName,
            totalSessions: pt.totalSessions,
            remainingSessions: pt.remainingSessions,
            status: pt.status,
            trainerId: pt.trainerId,
          }
        : null,
      dietPlansCount: m._count.dietPlans,
    };
  });

  const totalsByMethod: Record<string, number> = {};
  let collectedTodayPaise = 0;
  for (const r of todayReceipts) {
    collectedTodayPaise += r.amountPaise;
    totalsByMethod[r.method] = (totalsByMethod[r.method] ?? 0) + r.amountPaise;
  }

  const metrics = {
    total: members.length,
    active: members.filter((m) => m.pass.state === "ACTIVE").length,
    expiringSoon: members.filter((m) => m.pass.isExpiringSoon).length,
    grace: members.filter((m) => m.pass.state === "GRACE").length,
    expired: members.filter((m) => m.pass.state === "EXPIRED" || m.pass.state === "NO_TERM").length,
    paused: members.filter((m) => m.pass.state === "PAUSED").length,
    duesTotalPaise: members.reduce((s, m) => s + m.duePaise, 0),
    duesCount: members.filter((m) => m.duePaise > 0).length,
    visitsToday: members.filter((m) => m.visitedToday).length,
    collectedTodayPaise,
    totalsByMethod,
  };

  return {
    today,
    gym: {
      id: gym.id,
      slug: gym.slug,
      name: gym.name,
      locality: gym.locality,
      city: gym.city,
      upiId: gym.upiId,
      graceDays: gym.graceDays,
      wallQrToken: gym.wallQrToken,
    },
    metrics,
    members,
    plans,
    staff,
    todayReceipts: todayReceipts.map((r) => ({
      id: r.id,
      receiptNumber: r.receiptNumber,
      memberId: r.memberId,
      memberName: r.member.fullName,
      kind: r.kind,
      method: r.method,
      amountPaise: r.amountPaise,
      referenceNote: r.referenceNote,
      localDate: r.localDate,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

/**
 * Privacy-safe snapshot for TRAINER role: strictly omits all rupee amounts, bills, receipts, and CSV exports.
 */
export async function getTrainerSnapshot(gymId: string, trainerUserId: string) {
  const full = await getGymSnapshot(gymId);
  const dietPlans = await prisma.dietPlan.findMany({
    where: { gymId },
    orderBy: { createdAt: "desc" },
  });

  const latestDietByMember = new Map<string, { id: string; title: string; content: string; publishedDate: string }>();
  for (const d of dietPlans) {
    if (!latestDietByMember.has(d.memberId)) {
      latestDietByMember.set(d.memberId, {
        id: d.id,
        title: d.title,
        content: d.content,
        publishedDate: d.publishedDate,
      });
    }
  }

  return {
    today: full.today,
    gymName: full.gym.name,
    trainerUserId,
    members: full.members.map((m) => ({
      id: m.id,
      fullName: m.fullName,
      phoneLast4: m.phoneLast4,
      passState: m.pass.state,
      passLabel:
        m.pass.state === "ACTIVE"
          ? "Active"
          : m.pass.state === "GRACE"
          ? "Grace"
          : m.pass.state === "PAUSED"
          ? "Paused"
          : "Expired",
      visitedToday: m.visitedToday,
      assignedToMe: m.assignedTrainerId === trainerUserId,
      activePt: m.activePt,
      latestDiet: latestDietByMember.get(m.id) ?? null,
    })),
  };
}
