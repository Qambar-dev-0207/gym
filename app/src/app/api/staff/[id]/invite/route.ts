import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createAuthToken, requireApiAuth } from "@/lib/auth";
import { buildWaMeUrl, getAppOrigin } from "@/lib/domain";

const bodySchema = z.object({
  type: z.enum(["INVITE", "RESET"]).default("RESET"),
});

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await context.params;

  let type: "INVITE" | "RESET" = "RESET";
  try {
    const raw = await req.json();
    const parsed = bodySchema.safeParse(raw);
    if (parsed.success) type = parsed.data.type;
  } catch {
    // allow empty body defaulting to RESET
  }

  const staff = await prisma.user.findFirst({
    where: { id, gymId: session.gymId, role: { in: ["DESK", "TRAINER"] } },
  });
  if (!staff) {
    return NextResponse.json({ error: "Staff member not found" }, { status: 404 });
  }

  const tok = await createAuthToken({
    userId: staff.id,
    gymId: session.gymId,
    type,
    createdByUserId: session.userId,
  });

  await prisma.auditLog.create({
    data: {
      gymId: session.gymId,
      actorUserId: session.userId,
      action: type === "INVITE" ? "STAFF_INVITE_CREATED" : "STAFF_RESET_CREATED",
      reason: `Generated ${type.toLowerCase()} link for ${staff.name} (${staff.role})`,
    },
  });

  const origin = getAppOrigin(req);
  const path = type === "INVITE" ? "setup" : "reset";
  const url = `${origin}/${path}/${tok.rawToken}`;
  const first = staff.name.split(" ")[0];
  const waText =
    type === "INVITE"
      ? `Hi ${first}, ${session.gymName} staff account (${staff.role}) ready hai. Password set karein:\n${url}`
      : `Hi ${first}, ${session.gymName} staff password reset link (1 hour valid):\n${url}`;

  return NextResponse.json({
    ok: true,
    type,
    url,
    waUrl: buildWaMeUrl(staff.phone, waText),
    expiresAt: tok.expiresAt.toISOString(),
  });
}
