import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await ctx.params;

  const member = await prisma.member.findFirst({
    where: { id, gymId: session.gymId },
    include: {
      terms: { orderBy: { createdAt: "desc" }, take: 8 },
      receipts: { orderBy: { createdAt: "desc" }, take: 12 },
      visits: { orderBy: { localDate: "desc" }, take: 30 },
      bills: { orderBy: { createdAt: "desc" }, take: 10 },
      ptPackages: {
        orderBy: { createdAt: "desc" },
        take: 4,
        include: { logs: { orderBy: { createdAt: "desc" }, take: 10 } },
      },
      dietPlans: { orderBy: { createdAt: "desc" }, take: 5 },
      auditLogs: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { actor: { select: { name: true, role: true } } },
      },
      messageLogs: { orderBy: { createdAt: "desc" }, take: 10 },
    },
  });

  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  return NextResponse.json(member, { headers: { "Cache-Control": "no-store" } });
}

const patchMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  preferredLang: z.enum(["en", "hi"]).optional(),
  consentService: z.boolean().optional(),
  consentOffers: z.boolean().optional(),
  consentTrainer: z.boolean().optional(),
  assignedTrainerId: z.string().nullable().optional(),
  notes: z.string().max(400).nullable().optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await ctx.params;

  const existing = await prisma.member.findFirst({ where: { id, gymId: session.gymId } });
  if (!existing) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = patchMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }

  const data = parsed.data;
  if (data.assignedTrainerId) {
    const tr = await prisma.user.findFirst({
      where: { id: data.assignedTrainerId, gymId: session.gymId, role: "TRAINER" },
    });
    if (!tr) return NextResponse.json({ error: "Trainer not found" }, { status: 400 });
  }

  const updated = await prisma.member.update({
    where: { id: existing.id },
    data,
  });

  return NextResponse.json({ ok: true, member: updated });
}
