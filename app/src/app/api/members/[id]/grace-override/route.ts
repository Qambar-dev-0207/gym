import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { addDays, diffDays, todayIST } from "@/lib/dates";

const overrideSchema = z.object({
  days: z.number().int().min(1).max(7).default(3),
  reason: z.string().trim().min(3, "Enter a short reason for the audit log").max(200),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  // STRICTLY OWNER ONLY — reception staff cannot hand out free grace extensions!
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = overrideSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid override" }, { status: 400 });
  }

  const member = await prisma.member.findFirst({
    where: { id, gymId: session.gymId },
    include: {
      terms: {
        where: { status: "ACTIVE" },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });
  if (!member || !member.terms[0]) {
    return NextResponse.json({ error: "Member or active/expired term not found" }, { status: 404 });
  }

  const term = member.terms[0];
  const today = todayIST();
  const currentDeadline = addDays(term.endDate, session.gymGraceDays + term.graceExtDays);
  const baseDate = currentDeadline >= today ? currentDeadline : addDays(today, -1);
  const newDeadline = addDays(baseDate, parsed.data.days);
  const newGraceExtDays = Math.max(0, diffDays(addDays(term.endDate, session.gymGraceDays), newDeadline));

  await prisma.$transaction([
    prisma.membershipTerm.update({
      where: { id: term.id },
      data: { graceExtDays: newGraceExtDays },
    }),
    prisma.auditLog.create({
      data: {
        gymId: session.gymId,
        actorUserId: session.userId,
        memberId: member.id,
        action: "GRACE_OVERRIDE",
        reason: parsed.data.reason,
        metaJson: JSON.stringify({ days: parsed.data.days, newDeadline }),
      },
    }),
  ]);

  return NextResponse.json({ ok: true, newDeadline });
}
