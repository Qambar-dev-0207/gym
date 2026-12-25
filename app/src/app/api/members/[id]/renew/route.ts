import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { nextReceiptNumber, requireApiAuth } from "@/lib/auth";
import { addDays, isValidDateStr, todayIST } from "@/lib/dates";
import { computeRenewalDates } from "@/lib/domain";

const renewSchema = z.object({
  planId: z.string().optional(),
  planName: z.string().optional(),
  durationDays: z.number().int().min(1).max(730).optional(),
  priceRupees: z.number().min(0).max(500000).optional(),
  paidNowRupees: z.number().min(0).max(500000).optional(),
  method: z.enum(["DIRECT_UPI", "CASH", "AUTOPAY_SIM"]).default("DIRECT_UPI"),
  referenceNote: z.string().max(200).optional(),
  dueDate: z.string().optional(),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = renewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid renewal request" }, { status: 400 });
  }
  const input = parsed.data;

  const member = await prisma.member.findFirst({
    where: { id, gymId: session.gymId },
    include: {
      terms: {
        where: { status: { in: ["ACTIVE", "PAUSED"] } },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });
  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  const currentTerm = member.terms[0] ?? null;
  if (currentTerm?.status === "PAUSED") {
    return NextResponse.json({ error: "Resume the paused membership before renewing." }, { status: 400 });
  }

  let planName = input.planName?.trim() || "Monthly · 30 Days";
  let durationDays = input.durationDays ?? 30;
  let pricePaise = Math.round((input.priceRupees ?? (input.method === "AUTOPAY_SIM" ? 1399 : 1500)) * 100);

  if (input.planId) {
    const plan = await prisma.plan.findFirst({ where: { id: input.planId, gymId: session.gymId } });
    if (!plan) return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    planName = plan.name;
    durationDays = plan.durationDays;
    pricePaise =
      input.priceRupees !== undefined
        ? Math.round(input.priceRupees * 100)
        : input.method === "AUTOPAY_SIM" && plan.durationDays === 30
        ? Math.max(0, plan.pricePaise - 10100)
        : plan.pricePaise;
  }

  const paidNowPaise =
    input.paidNowRupees !== undefined ? Math.min(pricePaise, Math.round(input.paidNowRupees * 100)) : pricePaise;
  const balancePaise = Math.max(0, pricePaise - paidNowPaise);

  const today = todayIST();
  const { startDate, endDate, isEarly } = computeRenewalDates(currentTerm?.endDate, durationDays, today);

  const result = await prisma.$transaction(async (tx) => {
    if (currentTerm) {
      await tx.membershipTerm.update({
        where: { id: currentTerm.id },
        data: { status: "SUPERSEDED" },
      });
    }

    const newTerm = await tx.membershipTerm.create({
      data: {
        gymId: session.gymId,
        memberId: member.id,
        planNameSnapshot: planName,
        durationDaysSnapshot: durationDays,
        pricePaiseSnapshot: pricePaise,
        startDate,
        endDate,
        status: "ACTIVE",
      },
    });

    let receipt = null;
    if (paidNowPaise > 0) {
      const receiptNumber = await nextReceiptNumber(tx, session.gymId);
      receipt = await tx.receipt.create({
        data: {
          gymId: session.gymId,
          memberId: member.id,
          termId: newTerm.id,
          receiptNumber,
          kind: "RENEWAL",
          method: input.method,
          amountPaise: paidNowPaise,
          referenceNote:
            input.referenceNote?.trim() ||
            (isEarly ? "Early renewal (remaining days protected)" : "Renewal payment"),
          recordedByUserId: session.userId,
          localDate: today,
        },
      });
    }

    if (balancePaise > 0) {
      const dueDate = input.dueDate && isValidDateStr(input.dueDate) ? input.dueDate : addDays(today, 7);
      await tx.bill.create({
        data: {
          gymId: session.gymId,
          memberId: member.id,
          termId: newTerm.id,
          description: `Balance instalment (${planName})`,
          amountPaise: balancePaise,
          paidPaise: 0,
          dueDate,
          status: "OPEN",
        },
      });
    }

    return { newTerm, receipt };
  });

  return NextResponse.json({
    ok: true,
    isEarly,
    startDate: result.newTerm.startDate,
    endDate: result.newTerm.endDate,
    receiptNumber: result.receipt?.receiptNumber ?? null,
  });
}
