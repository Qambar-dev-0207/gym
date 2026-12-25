import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { isValidDateStr } from "@/lib/dates";

const patchLeadSchema = z.object({
  status: z.enum(["NEW", "TRIAL_BOOKED", "TRIAL_DONE", "FOLLOW_UP", "LOST"]).optional(),
  trialDate: z.string().nullable().optional(),
  nextFollowUpDate: z.string().nullable().optional(),
  lostReason: z.string().max(200).nullable().optional(),
  notes: z.string().max(400).nullable().optional(),
  interest: z.enum(["GYM", "PT", "COUPLE", "OTHER"]).optional(),
  assignedToUserId: z.string().nullable().optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await ctx.params;

  const existing = await prisma.lead.findFirst({ where: { id, gymId: session.gymId } });
  if (!existing) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  if (existing.status === "CONVERTED") {
    return NextResponse.json({ error: "Converted leads cannot be changed" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = patchLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid update" }, { status: 400 });
  }

  const d = parsed.data;
  const updated = await prisma.lead.update({
    where: { id: existing.id },
    data: {
      ...(d.status ? { status: d.status } : {}),
      ...(d.interest ? { interest: d.interest } : {}),
      ...(d.trialDate !== undefined
        ? { trialDate: d.trialDate && isValidDateStr(d.trialDate) ? d.trialDate : null }
        : {}),
      ...(d.nextFollowUpDate !== undefined
        ? { nextFollowUpDate: d.nextFollowUpDate && isValidDateStr(d.nextFollowUpDate) ? d.nextFollowUpDate : null }
        : {}),
      ...(d.lostReason !== undefined ? { lostReason: d.lostReason?.trim() || null } : {}),
      ...(d.notes !== undefined ? { notes: d.notes?.trim() || null } : {}),
      ...(d.assignedToUserId !== undefined ? { assignedToUserId: d.assignedToUserId || null } : {}),
    },
  });

  return NextResponse.json({ ok: true, lead: updated });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await ctx.params;

  const deleted = await prisma.lead.deleteMany({ where: { id, gymId: session.gymId } });
  if (deleted.count === 0) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
