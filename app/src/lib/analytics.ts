import { prisma } from "./prisma";
import { addDays, diffDays, formatDateShort, todayIST } from "./dates";
import { computePassState, formatINR } from "./domain";

export interface WeeklyCollectionPoint {
  weekStart: string;
  weekEnd: string;
  label: string;
  totalPaise: number;
  upiPaise: number;
  cashPaise: number;
  autoPayPaise: number;
  receiptCount: number;
  isCurrent: boolean;
}

export interface RecoveryReportData {
  today: string;
  rangeDays: number;
  gym: { name: string; locality: string; ownerPhone: string; upiId: string; graceDays: number };
  cohort: {
    dueCount: number;
    renewedCount: number;
    pendingGraceCount: number;
    lapsedCount: number;
    renewalRatePct: number;
    recoveredPaise: number;
    atRiskPaise: number;
    members: Array<{
      memberId: string;
      fullName: string;
      phone: string;
      endDate: string;
      planPricePaise: number;
      outcome: "RENEWED" | "GRACE" | "LAPSED" | "UPCOMING";
    }>;
  };
  collections: {
    rangeTotalPaise: number;
    upiPaise: number;
    cashPaise: number;
    autoPayPaise: number;
    refundPaise: number;
    receiptCount: number;
    weeklySeries: WeeklyCollectionPoint[];
  };
  silentChurn: Array<{
    memberId: string;
    fullName: string;
    phone: string;
    lastVisitDate: string | null;
    daysAbsent: number;
    endDate: string;
    consentService: boolean;
    lang: "en" | "hi";
  }>;
  ptWatch: Array<{
    packageId: string;
    memberId: string;
    fullName: string;
    phone: string;
    packName: string;
    remainingSessions: number;
    totalSessions: number;
    status: string;
  }>;
  leads: {
    total: number;
    openCount: number;
    overdueCount: number;
    convertedCount: number;
    conversionRatePct: number;
    byStage: Array<{ status: string; label: string; count: number }>;
    bySource: Array<{ source: string; label: string; total: number; converted: number; ratePct: number }>;
  };
  mondaySummaryText: string;
}

const LEAD_SOURCE_LABEL: Record<string, string> = {
  WALK_IN: "Walk-in",
  INSTAGRAM: "Instagram",
  REFERRAL: "Referral",
  GOOGLE: "Google",
  WHATSAPP: "WhatsApp",
};

const LEAD_STAGE_ORDER = [
  { status: "NEW", label: "New" },
  { status: "TRIAL_BOOKED", label: "Trial booked" },
  { status: "TRIAL_DONE", label: "Trial done" },
  { status: "FOLLOW_UP", label: "Follow-up" },
  { status: "CONVERTED", label: "Converted" },
  { status: "LOST", label: "Lost" },
];

export async function getRecoveryReport(gymId: string, rangeDaysRaw = 30): Promise<RecoveryReportData> {
  const rangeDays = [7, 30, 90].includes(rangeDaysRaw) ? rangeDaysRaw : 30;
  const today = todayIST();
  const rangeStart = addDays(today, -(rangeDays - 1));
  const seriesStart = addDays(today, -55); // 8 full weeks inclusive

  const [gym, ownerUser, members, receipts, leads] = await Promise.all([
    prisma.gym.findUniqueOrThrow({ where: { id: gymId } }),
    prisma.user.findFirst({ where: { gymId, role: "OWNER" }, select: { phone: true } }),
    prisma.member.findMany({
      where: { gymId },
      include: {
        terms: { orderBy: { endDate: "desc" } },
        visits: { orderBy: { localDate: "desc" }, take: 1 },
        ptPackages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: { fullName: "asc" },
    }),
    prisma.receipt.findMany({
      where: { gymId, localDate: { gte: seriesStart < rangeStart ? seriesStart : rangeStart } },
      orderBy: { localDate: "asc" },
    }),
    prisma.lead.findMany({
      where: { gymId },
    }),
  ]);

  // 1. Renewal cohort over selected window (terms whose endDate fell in [rangeStart, today])
  const cohortMembers: RecoveryReportData["cohort"]["members"] = [];
  let renewedCount = 0;
  let pendingGraceCount = 0;
  let lapsedCount = 0;
  let recoveredPaise = 0;
  let atRiskPaise = 0;

  for (const m of members) {
    // Check if any term ended inside the cohort window
    const dueTerm = m.terms.find((t) => t.endDate >= rangeStart && t.endDate <= today && t.status !== "PAUSED");
    if (!dueTerm) continue;

    // Successor term = any newer-dated term (works even for backfilled/imported historical terms)
    const hasSuccessor = m.terms.some(
      (other) => other.id !== dueTerm.id && other.startDate > dueTerm.startDate && other.endDate > dueTerm.endDate
    );

    if (hasSuccessor) {
      renewedCount += 1;
      recoveredPaise += dueTerm.pricePaiseSnapshot;
      cohortMembers.push({
        memberId: m.id,
        fullName: m.fullName,
        phone: m.phone,
        endDate: dueTerm.endDate,
        planPricePaise: dueTerm.pricePaiseSnapshot,
        outcome: "RENEWED",
      });
    } else {
      const pass = computePassState(dueTerm, gym.graceDays, today);
      atRiskPaise += dueTerm.pricePaiseSnapshot;
      if (pass.state === "GRACE") {
        pendingGraceCount += 1;
        cohortMembers.push({
          memberId: m.id,
          fullName: m.fullName,
          phone: m.phone,
          endDate: dueTerm.endDate,
          planPricePaise: dueTerm.pricePaiseSnapshot,
          outcome: "GRACE",
        });
      } else {
        lapsedCount += 1;
        cohortMembers.push({
          memberId: m.id,
          fullName: m.fullName,
          phone: m.phone,
          endDate: dueTerm.endDate,
          planPricePaise: dueTerm.pricePaiseSnapshot,
          outcome: "LAPSED",
        });
      }
    }
  }

  const dueCount = cohortMembers.length;
  const renewalRatePct = dueCount > 0 ? Math.round((renewedCount / dueCount) * 1000) / 10 : 0;

  // 2. Collections summary (rangeStart -> today) + 8-week trend series
  let rangeTotalPaise = 0;
  let upiPaise = 0;
  let cashPaise = 0;
  let autoPayPaise = 0;
  let refundPaise = 0;
  let rangeReceiptCount = 0;

  for (const r of receipts) {
    if (r.localDate < rangeStart || r.localDate > today) continue;
    rangeTotalPaise += r.amountPaise;
    rangeReceiptCount += 1;
    if (r.amountPaise < 0 || r.method === "REVERSAL") refundPaise += Math.abs(r.amountPaise);
    else if (r.method === "DIRECT_UPI") upiPaise += r.amountPaise;
    else if (r.method === "CASH") cashPaise += r.amountPaise;
    else if (r.method === "AUTOPAY_SIM") autoPayPaise += r.amountPaise;
  }

  const weeklySeries: WeeklyCollectionPoint[] = [];
  for (let w = 7; w >= 0; w--) {
    const weekEnd = addDays(today, -w * 7);
    const weekStart = addDays(weekEnd, -6);
    let total = 0;
    let upi = 0;
    let cash = 0;
    let auto = 0;
    let cnt = 0;
    for (const r of receipts) {
      if (r.localDate >= weekStart && r.localDate <= weekEnd) {
        total += r.amountPaise;
        cnt += 1;
        if (r.method === "DIRECT_UPI") upi += r.amountPaise;
        else if (r.method === "CASH") cash += r.amountPaise;
        else if (r.method === "AUTOPAY_SIM") auto += r.amountPaise;
      }
    }
    weeklySeries.push({
      weekStart,
      weekEnd,
      label: formatDateShort(weekStart),
      totalPaise: Math.max(0, total),
      upiPaise: Math.max(0, upi),
      cashPaise: Math.max(0, cash),
      autoPayPaise: Math.max(0, auto),
      receiptCount: cnt,
      isCurrent: w === 0,
    });
  }

  // 3. Silent churn watchlist: ACTIVE members with no visit in >= 7 days
  const silentChurn: RecoveryReportData["silentChurn"] = [];
  const ptWatch: RecoveryReportData["ptWatch"] = [];

  for (const m of members) {
    const activeTerm = m.terms.find((t) => t.status === "ACTIVE" || t.status === "PAUSED") ?? null;
    const pass = computePassState(activeTerm, gym.graceDays, today);
    const lastVisit = m.visits[0]?.localDate ?? null;

    if (pass.state === "ACTIVE" && activeTerm) {
      const refDate = lastVisit ?? activeTerm.startDate;
      const absent = Math.max(0, diffDays(refDate, today));
      if (absent >= 7) {
        silentChurn.push({
          memberId: m.id,
          fullName: m.fullName,
          phone: m.phone,
          lastVisitDate: lastVisit,
          daysAbsent: absent,
          endDate: activeTerm.endDate,
          consentService: m.consentService,
          lang: m.preferredLang === "hi" ? "hi" : "en",
        });
      }
    }

    const pt = m.ptPackages[0];
    if (pt && pt.remainingSessions <= 2) {
      ptWatch.push({
        packageId: pt.id,
        memberId: m.id,
        fullName: m.fullName,
        phone: m.phone,
        packName: pt.packName,
        remainingSessions: pt.remainingSessions,
        totalSessions: pt.totalSessions,
        status: pt.status,
      });
    }
  }
  silentChurn.sort((a, b) => b.daysAbsent - a.daysAbsent);
  ptWatch.sort((a, b) => a.remainingSessions - b.remainingSessions);

  // 4. Lead funnel + source breakdown
  const byStage = LEAD_STAGE_ORDER.map((s) => ({
    status: s.status,
    label: s.label,
    count: leads.filter((l) => l.status === s.status).length,
  }));

  const sourceMap = new Map<string, { total: number; converted: number }>();
  for (const l of leads) {
    const entry = sourceMap.get(l.source) ?? { total: 0, converted: 0 };
    entry.total += 1;
    if (l.status === "CONVERTED") entry.converted += 1;
    sourceMap.set(l.source, entry);
  }
  const bySource = Array.from(sourceMap.entries())
    .map(([source, v]) => ({
      source,
      label: LEAD_SOURCE_LABEL[source] ?? source,
      total: v.total,
      converted: v.converted,
      ratePct: v.total > 0 ? Math.round((v.converted / v.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  const totalLeads = leads.length;
  const convertedCount = leads.filter((l) => l.status === "CONVERTED").length;
  const openCount = leads.filter((l) => l.status !== "CONVERTED" && l.status !== "LOST").length;
  const overdueCount = leads.filter(
    (l) =>
      l.status !== "CONVERTED" &&
      l.status !== "LOST" &&
      l.nextFollowUpDate &&
      l.nextFollowUpDate <= today
  ).length;
  const conversionRatePct = totalLeads > 0 ? Math.round((convertedCount / totalLeads) * 100) : 0;

  // 5. Plain-English Monday Owner Recovery Summary (copy / wa.me ready)
  const mondaySummaryText = [
    `${gym.name} — Recovery summary (${formatDateShort(rangeStart)} to ${formatDateShort(today)})`,
    `Renewals due: ${renewedCount}/${dueCount} renewed (${renewalRatePct}%)`,
    `Recovered: ${formatINR(recoveredPaise)} | At risk: ${formatINR(atRiskPaise)}`,
    `Collections: ${formatINR(rangeTotalPaise)} (UPI ${formatINR(upiPaise)}, Cash ${formatINR(cashPaise)})`,
    `Silent churn (7d+ absent): ${silentChurn.length} active member(s)`,
    `PT packs ending (0-2 left): ${ptWatch.length}`,
    `Trial leads: ${openCount} open (${overdueCount} due today), ${convertedCount}/${totalLeads} converted`,
  ].join("\n");

  return {
    today,
    rangeDays,
    gym: {
      name: gym.name,
      locality: gym.locality,
      ownerPhone: ownerUser?.phone ?? "",
      upiId: gym.upiId,
      graceDays: gym.graceDays,
    },
    cohort: {
      dueCount,
      renewedCount,
      pendingGraceCount,
      lapsedCount,
      renewalRatePct,
      recoveredPaise,
      atRiskPaise,
      members: cohortMembers.sort((a, b) => a.endDate.localeCompare(b.endDate)),
    },
    collections: {
      rangeTotalPaise,
      upiPaise,
      cashPaise,
      autoPayPaise,
      refundPaise,
      receiptCount: rangeReceiptCount,
      weeklySeries,
    },
    silentChurn,
    ptWatch,
    leads: {
      total: totalLeads,
      openCount,
      overdueCount,
      convertedCount,
      conversionRatePct,
      byStage,
      bySource,
    },
    mondaySummaryText,
  };
}
