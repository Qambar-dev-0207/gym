import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const prefSchema = z.object({
  consentService: z.boolean().optional(),
  consentOffers: z.boolean().optional(),
  consentTrainer: z.boolean().optional(),
  preferredLang: z.enum(["en", "hi"]).optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireApiAuth(["MEMBER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  if (!session.memberId) {
    return NextResponse.json({ error: "No linked member profile" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = prefSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid preferences" }, { status: 400 });
  }

  const updated = await prisma.member.update({
    where: { id: session.memberId },
    data: parsed.data,
    select: {
      consentService: true,
      consentOffers: true,
      consentTrainer: true,
      preferredLang: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      gymId: session.gymId,
      actorUserId: session.userId,
      memberId: session.memberId,
      action: "MEMBER_CONSENT",
      reason: `Updated preferences: ${JSON.stringify(parsed.data)}`,
    },
  });

  return NextResponse.json({ ok: true, preferences: updated });
}
