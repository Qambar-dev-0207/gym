import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const createPlanSchema = z.object({
  name: z.string().trim().min(2).max(60),
  durationDays: z.number().int().min(1).max(730),
  priceRupees: z.number().min(0).max(500000),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const body = await req.json();
  const parsed = createPlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid plan" }, { status: 400 });
  }

  const plan = await prisma.plan.create({
    data: {
      gymId: session.gymId,
      name: parsed.data.name,
      durationDays: parsed.data.durationDays,
      pricePaise: Math.round(parsed.data.priceRupees * 100),
    },
  });

  return NextResponse.json({ ok: true, plan }, { status: 201 });
}

export async function DELETE(req: Request) {
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing plan id" }, { status: 400 });

  await prisma.plan.updateMany({
    where: { id, gymId: session.gymId },
    data: { isActive: false },
  });
  return NextResponse.json({ ok: true });
}
