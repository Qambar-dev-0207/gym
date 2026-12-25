import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateOpaqueToken, nextReceiptNumber, requireApiAuth } from "@/lib/auth";
import { addDays, todayIST } from "@/lib/dates";

const convertSchema = z.object({
  planId: z.string(),
  paidNowRupees: z.number().min(0).max(500000).optional(),
  method: z.enum(["DIRECT_UPI", "CASH"]).default("DIRECT_UPI"),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await ctx.params;

  const lead = await prisma.lead.findFirst({ where: { id, gymId: session.gymId } });
  if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  if (lead.status === "CONVERTED") {
    return NextResponse.json({ error: "Lead is already converted" }, { status: 409 });
  }

  const body = await req.json();
  const parsed = convertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid conversion request" }, { status: 400 });
  }

  const plan = await prisma.plan.findFirst({ where: { id: parsed.data.planId, gymId: session.gymId } });
  if (!plan) return NextResponse.json({ error: "Plan not found" }, { status: 404 });

  const existingMember = await prisma.member.findUnique({
    where: { gymId_phone: { gymId: session.gymId, phone: lead.phone } },
  });
  if (existingMember) {
    return NextResponse.json(
      { error: `A member with phone ${lead.phone} already exists (${existingMember.fullName})` },
      { status: 409 }
    );
  }

  const today = todayIST();
  const endDate = addDays(today, Math.max(1, plan.durationDays) - 1);
  const pricePaise = plan.pricePaise;
  const paidPaise =
    parsed.data.paidNowRupees !== undefined
      ? Math.min(pricePaise, Math.round(parsed.data.paidNowRupees * 100))
      : pricePaise;
  const balancePaise = Math.max(0, pricePaise - paidPaise);

  const result = await prisma.$transaction(async (tx) => {
    const member = await tx.member.create({
      data: {
        gymId: session.gymId,
        fullName: lead.fullName,
        phone: lead.phone,
        phoneLast4: lead.phone.slice(-4),
        passToken: `pass_${generateOpaqueToken(12)}`,
        joinDate: today,
        consentService: true,
        consentOffers: true,
        consentTrainer: false,
        notes: lead.notes,
      },
    });

    const term = await tx.membershipTerm.create({
      data: {
        gymId: session.gymId,
        memberId: member.id,
        planNameSnapshot: plan.name,
        durationDaysSnapshot: plan.durationDays,
        pricePaiseSnapshot: pricePaise,
        startDate: today,
        endDate,
        status: "ACTIVE",
      },
    });

    let receiptNumber: number | null = null;
    if (paidPaise > 0) {
      receiptNumber = await nextReceiptNumber(tx, session.gymId);
      await tx.receipt.create({
        data: {
          gymId: session.gymId,
          memberId: member.id,
          termId: term.id,
          receiptNumber,
          kind: "NEW_MEMBER",
          method: parsed.data.method,
          amountPaise: paidPaise,
          referenceNote: `Converted from ${lead.source.toLowerCase()} lead`,
          recordedByUserId: session.userId,
          localDate: today,
        },
      });
    }

    if (balancePaise > 0) {
      await tx.bill.create({
        data: {
          gymId: session.gymId,
          memberId: member.id,
          termId: term.id,
          description: "Balance instalment (lead conversion)",
          amountPaise: balancePaise,
          paidPaise: 0,
          dueDate: addDays(today, 7),
          status: "OPEN",
        },
      });
    }

    await tx.lead.update({
      where: { id: lead.id },
      data: {
        status: "CONVERTED",
        convertedMemberId: member.id,
        nextFollowUpDate: null,
      },
    });

    await tx.auditLog.create({
      data: {
        gymId: session.gymId,
        actorUserId: session.userId,
        memberId: member.id,
        action: "LEAD_CONVERTED",
        reason: `Converted ${lead.fullName} (${lead.source}) to ${plan.name}`,
      },
    });

    return { member, receiptNumber, endDate };
  });

  return NextResponse.json({ ok: true, memberId: result.member.id, receiptNumber: result.receiptNumber, endDate: result.endDate }, { status: 201 });
}
