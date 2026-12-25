import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { todayIST } from "@/lib/dates";

const bodySchema = z.object({
  note: z.string().max(200).optional(),
});

export async function POST(req: Request, ctx: { params: Promise<{ packageId: string }> }) {
  const auth = await requireApiAuth(["OWNER", "TRAINER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { packageId } = await ctx.params;

  let note: string | undefined;
  try {
    const json = await req.json();
    const parsed = bodySchema.safeParse(json);
    if (parsed.success) note = parsed.data.note;
  } catch {
    // optional JSON body
  }

  const today = todayIST();

  const result = await prisma.$transaction(async (tx) => {
    const pack = await tx.ptPackage.findFirst({
      where: { id: packageId, gymId: session.gymId },
    });
    if (!pack) {
      return { ok: false as const, error: "PT package not found", httpStatus: 404 as const };
    }
    if (pack.remainingSessions <= 0 || pack.status !== "ACTIVE") {
      return { ok: false as const, error: "PT pack exhausted — member must renew at reception.", httpStatus: 409 as const };
    }

    const updated = await tx.ptPackage.update({
      where: { id: pack.id },
      data: {
        remainingSessions: pack.remainingSessions - 1,
        status: pack.remainingSessions - 1 <= 0 ? "EXHAUSTED" : "ACTIVE",
      },
    });

    await tx.ptSessionLog.create({
      data: {
        gymId: session.gymId,
        ptPackageId: pack.id,
        memberId: pack.memberId,
        loggedByUserId: session.userId,
        localDate: today,
        note: note?.trim() || null,
      },
    });

    return { ok: true as const, remainingSessions: updated.remainingSessions, status: updated.status };
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.httpStatus });
  }
  return NextResponse.json(result);
}
