import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { nextReceiptNumber, requireApiAuth } from "@/lib/auth";
import { todayIST } from "@/lib/dates";

const settleSchema = z.object({
  billId: z.string(),
  amountRupees: z.number().positive("Amount must be greater than zero"),
  method: z.enum(["DIRECT_UPI", "CASH"]).default("DIRECT_UPI"),
  referenceNote: z.string().max(200).optional(),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = settleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid payment" }, { status: 400 });
  }

  const bill = await prisma.bill.findFirst({
    where: { id: parsed.data.billId, memberId: id, gymId: session.gymId, status: "OPEN" },
  });
  if (!bill) {
    return NextResponse.json({ error: "Open bill not found" }, { status: 404 });
  }

  const remaining = Math.max(0, bill.amountPaise - bill.paidPaise);
  const payPaise = Math.min(remaining, Math.round(parsed.data.amountRupees * 100));
  if (payPaise <= 0) {
    return NextResponse.json({ error: "Bill is already settled" }, { status: 400 });
  }

  const today = todayIST();
  const result = await prisma.$transaction(async (tx) => {
    const newPaid = bill.paidPaise + payPaise;
    const isFullyPaid = newPaid >= bill.amountPaise;

    await tx.bill.update({
      where: { id: bill.id },
      data: { paidPaise: newPaid, status: isFullyPaid ? "PAID" : "OPEN" },
    });

    const receiptNumber = await nextReceiptNumber(tx, session.gymId);
    const receipt = await tx.receipt.create({
      data: {
        gymId: session.gymId,
        memberId: id,
        termId: bill.termId,
        billId: bill.id,
        receiptNumber,
        kind: "DUES",
        method: parsed.data.method,
        amountPaise: payPaise,
        referenceNote: parsed.data.referenceNote?.trim() || "Instalment settled (plan dates unchanged)",
        recordedByUserId: session.userId,
        localDate: today,
      },
    });

    return { receipt, isFullyPaid };
  });

  return NextResponse.json({
    ok: true,
    receiptNumber: result.receipt.receiptNumber,
    isFullyPaid: result.isFullyPaid,
  });
}
