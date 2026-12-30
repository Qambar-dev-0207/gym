import QRCode from "qrcode";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { monthDaysUpToToday, todayIST } from "@/lib/dates";
import { buildUpiLink, computePassState } from "@/lib/domain";
import { buildRotatingQrPayload, ensureMemberQrSecret } from "@/lib/qr";
import { createSignedReadUrl, MEMBER_PHOTOS_BUCKET } from "@/lib/storage";

export async function GET() {
  const auth = await requireApiAuth(["MEMBER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  if (!session.memberId) {
    return NextResponse.json({ error: "No member profile linked to this account" }, { status: 404 });
  }

  const today = todayIST();
  const member = await prisma.member.findFirst({
    where: { id: session.memberId, gymId: session.gymId },
    include: {
      gym: true,
      terms: {
        where: { status: { in: ["ACTIVE", "PAUSED"] } },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      bills: { where: { status: "OPEN" }, orderBy: { dueDate: "asc" } },
      receipts: { orderBy: { createdAt: "desc" }, take: 12 },
      visits: { orderBy: { localDate: "desc" }, take: 45 },
      ptPackages: { orderBy: { createdAt: "desc" }, take: 1 },
      dietPlans: { orderBy: { createdAt: "desc" }, take: 3 },
    },
  });

  if (!member) {
    return NextResponse.json({ error: "Member record not found" }, { status: 404 });
  }

  const term = member.terms[0] ?? null;
  const pass = computePassState(term, member.gym.graceDays, today);
  const duePaise = member.bills.reduce((s, b) => s + Math.max(0, b.amountPaise - b.paidPaise), 0);

  // Only render a live rotating 60s QR when the member is actually allowed to enter (ACTIVE or GRACE).
  // Expired / Paused passes never emit a scannable QR payload!
  const rotatingQr = pass.canEnter
    ? buildRotatingQrPayload(member.id, await ensureMemberQrSecret(member.id, member.qrSecret))
    : null;
  const qrDataUrl = rotatingQr
    ? await QRCode.toDataURL(rotatingQr.payload, {
        width: 320,
        margin: 2,
        color: { dark: "#102f2b", light: "#ffffff" },
      })
    : null;
  const photoUrl = await createSignedReadUrl(MEMBER_PHOTOS_BUCKET, member.photoPath, 300);

  const monthDays = monthDaysUpToToday(today);
  const visitedSet = new Set(member.visits.map((v) => v.localDate));
  const plans = await prisma.plan.findMany({
    where: { gymId: member.gymId, isActive: true },
    orderBy: { durationDays: "asc" },
  });
  const defaultRenewPaise = plans[0]?.pricePaise ?? 150000;
  const upiRenewLink = buildUpiLink({
    upiId: member.gym.upiId,
    gymName: member.gym.name,
    amountPaise: duePaise > 0 ? duePaise : defaultRenewPaise,
    note: `${member.fullName} ${duePaise > 0 ? "Dues" : "Renewal"}`,
  });

  return NextResponse.json(
    {
      today,
      gym: {
        name: member.gym.name,
        locality: member.gym.locality,
        slug: member.gym.slug,
        upiId: member.gym.upiId,
        graceDays: member.gym.graceDays,
      },
      member: {
        id: member.id,
        fullName: member.fullName,
        phoneLast4: member.phoneLast4,
        passToken: rotatingQr ? rotatingQr.payload : null,
        qrExpiresAtMs: rotatingQr ? rotatingQr.expiresAtMs : null,
        qrWindowSeconds: rotatingQr ? rotatingQr.windowSeconds : 60,
        photoUrl,
        preferredLang: member.preferredLang,
        consentService: member.consentService,
        consentOffers: member.consentOffers,
        consentTrainer: member.consentTrainer,
      },
      pass,
      qrDataUrl,
      currentTerm: term
        ? {
            planName: term.planNameSnapshot,
            startDate: term.startDate,
            endDate: term.endDate,
            status: term.status,
            pricePaise: term.pricePaiseSnapshot,
          }
        : null,
      duePaise,
      upiRenewLink,
      renewalPlan: plans[0] ?? null,
      visitedToday: visitedSet.has(today),
      lastVisitDate: member.visits[0]?.localDate ?? null,
      calendar: monthDays.map((d) => ({ date: d, day: Number(d.slice(-2)), visited: visitedSet.has(d) })),
      visitsThisMonth: monthDays.filter((d) => visitedSet.has(d)).length,
      ptPackage: member.ptPackages[0]
        ? {
            packName: member.ptPackages[0].packName,
            totalSessions: member.ptPackages[0].totalSessions,
            remainingSessions: member.ptPackages[0].remainingSessions,
            status: member.ptPackages[0].status,
          }
        : null,
      receipts: member.receipts.map((r) => ({
        id: r.id,
        receiptNumber: r.receiptNumber,
        kind: r.kind,
        method: r.method,
        amountPaise: r.amountPaise,
        localDate: r.localDate,
        referenceNote: r.referenceNote,
      })),
      dietPlans: member.dietPlans.map((d) => ({
        id: d.id,
        title: d.title,
        content: d.content,
        publishedDate: d.publishedDate,
      })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
