import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateOpaqueToken, nextReceiptNumber, requireApiAuth } from "@/lib/auth";
import { addDays, isValidDateStr, todayIST } from "@/lib/dates";
import { normalizePhone } from "@/lib/domain";

const createMemberSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(80),
  phone: z.string().min(10, "Valid 10-digit phone is required"),
  email: z.string().email().optional().or(z.literal("")),
  planId: z.string().optional(),
  planName: z.string().optional(),
  durationDays: z.number().int().min(1).max(730).optional(),
  priceRupees: z.number().min(0).max(500000).optional(),
  paidNowRupees: z.number().min(0).max(500000).optional(),
  method: z.enum(["DIRECT_UPI", "CASH"]).default("DIRECT_UPI"),
  startDate: z.string().optional(),
  dueDate: z.string().optional(),
  preferredLang: z.enum(["en", "hi"]).default("en"),
  consentService: z.boolean().default(true),
  consentOffers: z.boolean().default(true),
  consentTrainer: z.boolean().default(false),
  assignedTrainerId: z.string().optional().nullable(),
  notes: z.string().max(400).optional(),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  try {
    const body = await req.json();
    const parsed = createMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid member data" }, { status: 400 });
    }

    const input = parsed.data;
    const phone = normalizePhone(input.phone);
    if (phone.length !== 10) {
      return NextResponse.json({ error: "Enter a valid 10-digit Indian mobile number" }, { status: 400 });
    }

    const existing = await prisma.member.findUnique({
      where: { gymId_phone: { gymId: session.gymId, phone } },
    });
    if (existing) {
      return NextResponse.json({ error: `Member with phone ${phone} already exists (${existing.fullName})` }, { status: 409 });
    }

    const today = todayIST();
    const startDate = input.startDate && isValidDateStr(input.startDate) ? input.startDate : today;

    let planName = input.planName?.trim() || "Monthly · 30 Days";
    let durationDays = input.durationDays ?? 30;
    let pricePaise = Math.round((input.priceRupees ?? 1500) * 100);

    if (input.planId) {
      const plan = await prisma.plan.findFirst({ where: { id: input.planId, gymId: session.gymId } });
      if (!plan) return NextResponse.json({ error: "Selected plan not found" }, { status: 404 });
      planName = plan.name;
      durationDays = plan.durationDays;
      pricePaise = input.priceRupees !== undefined ? Math.round(input.priceRupees * 100) : plan.pricePaise;
    }

    const paidNowPaise =
      input.paidNowRupees !== undefined ? Math.min(pricePaise, Math.round(input.paidNowRupees * 100)) : pricePaise;
    const balancePaise = Math.max(0, pricePaise - paidNowPaise);
    const endDate = addDays(startDate, durationDays - 1);

    if (input.assignedTrainerId) {
      const tr = await prisma.user.findFirst({
        where: { id: input.assignedTrainerId, gymId: session.gymId, role: "TRAINER" },
      });
      if (!tr) return NextResponse.json({ error: "Assigned trainer not found in this gym" }, { status: 400 });
    }

    const created = await prisma.$transaction(async (tx) => {
      const member = await tx.member.create({
        data: {
          gymId: session.gymId,
          fullName: input.fullName,
          phone,
          phoneLast4: phone.slice(-4),
          email: input.email ? input.email.trim().toLowerCase() : null,
          passToken: `pass_${generateOpaqueToken(12)}`,
          qrSecret: generateOpaqueToken(32),
          assignedTrainerId: input.assignedTrainerId || null,
          joinDate: startDate,
          preferredLang: input.preferredLang,
          consentService: input.consentService,
          consentOffers: input.consentOffers,
          consentTrainer: input.consentTrainer,
          notes: input.notes?.trim() || null,
        },
      });

      const term = await tx.membershipTerm.create({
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

      if (paidNowPaise > 0) {
        const receiptNumber = await nextReceiptNumber(tx, session.gymId);
        await tx.receipt.create({
          data: {
            gymId: session.gymId,
            memberId: member.id,
            termId: term.id,
            receiptNumber,
            kind: "NEW_MEMBER",
            method: input.method,
            amountPaise: paidNowPaise,
            referenceNote: balancePaise > 0 ? "Part payment on signup" : "Full payment on signup",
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
            termId: term.id,
            description: "Balance instalment (signup)",
            amountPaise: balancePaise,
            paidPaise: 0,
            dueDate,
            status: "OPEN",
          },
        });
      }

      return member;
    });

    return NextResponse.json({ ok: true, memberId: created.id }, { status: 201 });
  } catch (err) {
    console.error("Create member error:", err);
    return NextResponse.json({ error: "Failed to add member" }, { status: 500 });
  }
}
