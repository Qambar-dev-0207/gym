import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { todayIST } from "@/lib/dates";

const dietSchema = z.object({
  title: z.string().trim().min(2).max(120),
  content: z.string().trim().min(5).max(3000),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER", "TRAINER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await ctx.params;

  const member = await prisma.member.findFirst({ where: { id, gymId: session.gymId } });
  if (!member) return NextResponse.json({ error: "Member not found" }, { status: 404 });

  const body = await req.json();
  const parsed = dietSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid diet plan" }, { status: 400 });
  }

  const created = await prisma.dietPlan.create({
    data: {
      gymId: session.gymId,
      memberId: member.id,
      trainerId: session.userId,
      title: parsed.data.title,
      content: parsed.data.content,
      publishedDate: todayIST(),
    },
  });

  await prisma.member.update({
    where: { id: member.id },
    data: { consentTrainer: true },
  });

  return NextResponse.json({ ok: true, dietPlan: created }, { status: 201 });
}
