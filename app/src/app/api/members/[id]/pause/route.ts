import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { addDays, diffDays, todayIST } from "@/lib/dates";

const pauseSchema = z.object({
  action: z.enum(["PAUSE", "RESUME"]),
  reason: z.string().trim().max(200).optional(),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await ctx.params;

  const body = await req.json();
  const parsed = pauseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid pause request" }, { status: 400 });
  }

  const term = await prisma.membershipTerm.findFirst({
    where: { memberId: id, gymId: session.gymId, status: { in: ["ACTIVE", "PAUSED"] } },
    orderBy: { createdAt: "desc" },
  });
  if (!term) {
    return NextResponse.json({ error: "No active or paused membership found" }, { status: 404 });
  }

  const today = todayIST();

  if (parsed.data.action === "PAUSE") {
    if (term.status === "PAUSED") {
      return NextResponse.json({ error: "Already paused" }, { status: 400 });
    }
    await prisma.$transaction([
      prisma.membershipTerm.update({
        where: { id: term.id },
        data: {
          status: "PAUSED",
          pausedAt: new Date(),
          pausedLocalDate: today,
          pauseReason: parsed.data.reason || "Owner approved hold",
        },
      }),
      prisma.auditLog.create({
        data: {
          gymId: session.gymId,
          actorUserId: session.userId,
          memberId: id,
          action: "PAUSE",
          reason: parsed.data.reason || "Owner approved hold",
        },
      }),
    ]);
    return NextResponse.json({ ok: true, status: "PAUSED" });
  }

  if (term.status !== "PAUSED") {
    return NextResponse.json({ error: "Membership is not paused" }, { status: 400 });
  }
  const holdDays = term.pausedLocalDate ? Math.max(0, diffDays(term.pausedLocalDate, today)) : 0;
  const newEndDate = addDays(term.endDate, holdDays);

  await prisma.$transaction([
    prisma.membershipTerm.update({
      where: { id: term.id },
      data: {
        status: "ACTIVE",
        pausedAt: null,
        pausedLocalDate: null,
        pauseReason: null,
        endDate: newEndDate,
        totalPausedDays: term.totalPausedDays + holdDays,
      },
    }),
    prisma.auditLog.create({
      data: {
        gymId: session.gymId,
        actorUserId: session.userId,
        memberId: id,
        action: "RESUME",
        reason: `Resumed after ${holdDays} hold day(s). New end date: ${newEndDate}`,
        metaJson: JSON.stringify({ holdDays, newEndDate }),
      },
    }),
  ]);

  return NextResponse.json({ ok: true, status: "ACTIVE", holdDays, newEndDate });
}
