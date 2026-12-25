import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const logSchema = z.object({
  memberId: z.string(),
  purpose: z.enum(["EXPIRY", "GRACE", "DUES", "LAPSED_OFFER", "RECEIPT", "TRAINER"]),
  body: z.string().min(1).max(1000),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const json = await req.json();
  const parsed = logSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid message log" }, { status: 400 });
  }

  const member = await prisma.member.findFirst({ where: { id: parsed.data.memberId, gymId: session.gymId } });
  if (!member) return NextResponse.json({ error: "Member not found" }, { status: 404 });

  const log = await prisma.messageLog.create({
    data: {
      gymId: session.gymId,
      memberId: member.id,
      purpose: parsed.data.purpose,
      body: parsed.data.body,
      channel: "WA_ME",
      sentByUserId: session.userId,
    },
  });

  return NextResponse.json({ ok: true, id: log.id });
}
