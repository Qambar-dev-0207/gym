import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { formatDateShort, todayIST } from "@/lib/dates";
import { computePassState } from "@/lib/domain";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const checkinSchema = z.object({
  memberId: z.string().optional(),
  passToken: z.string().optional(),
  method: z.enum(["DESK_SEARCH", "MEMBER_QR", "MANUAL"]).default("DESK_SEARCH"),
  note: z.string().max(200).optional(),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const limit = checkRateLimit(`checkin:user:${session.userId}`, 120, 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, "Slow down — too many scan requests.");
  }

  const body = await req.json();
  const parsed = checkinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid check-in request" }, { status: 400 });
  }

  const { memberId, passToken, method, note } = parsed.data;
  if (!memberId && !passToken) {
    return NextResponse.json({ error: "Provide memberId or passToken" }, { status: 400 });
  }

  // Strictly scoped to verified session.gymId (prevents cross-gym QR pass check-ins!)
  const member = await prisma.member.findFirst({
    where: passToken
      ? { passToken: passToken.trim(), gymId: session.gymId }
      : { id: memberId, gymId: session.gymId },
    include: {
      terms: {
        where: { status: { in: ["ACTIVE", "PAUSED"] } },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      bills: { where: { status: "OPEN" } },
      ptPackages: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  if (!member) {
    return NextResponse.json(
      {
        status: "NOT_FOUND",
        message: passToken ? "Pass not recognised for this gym." : "Member not found in this gym.",
      },
      { status: 404 }
    );
  }

  const today = todayIST();
  const term = member.terms[0] ?? null;
  const pass = computePassState(term, session.gymGraceDays, today);
  const duePaise = member.bills.reduce((s, b) => s + Math.max(0, b.amountPaise - b.paidPaise), 0);

  if (pass.state === "PAUSED") {
    return NextResponse.json({
      status: "PAUSED",
      memberId: member.id,
      memberName: member.fullName,
      pass,
      duePaise,
      message: "Pass is paused (on hold). Ask the owner to resume.",
    });
  }

  if (pass.state === "EXPIRED" || pass.state === "NO_TERM") {
    return NextResponse.json({
      status: "LOCKED",
      memberId: member.id,
      memberName: member.fullName,
      pass,
      duePaise,
      message:
        pass.state === "NO_TERM"
          ? "No active membership plan. Renew at desk before entry."
          : `Pass locked — expired on ${term ? formatDateShort(term.endDate) : "—"} (grace ended). Renew or request owner +3d override.`,
    });
  }

  const existing = await prisma.visit.findUnique({
    where: { gymId_memberId_localDate: { gymId: session.gymId, memberId: member.id, localDate: today } },
  });

  if (existing) {
    return NextResponse.json({
      status: "ALREADY_CHECKED_IN",
      memberId: member.id,
      memberName: member.fullName,
      pass,
      duePaise,
      checkInTime: existing.createdAt.toISOString(),
      message: `Already checked in today (${pass.state === "GRACE" ? "Grace period" : "Active"}). No duplicate visit logged.`,
    });
  }

  const outcome = pass.state === "GRACE" ? "GRACE_ADMITTED" : "ADMITTED";
  const visit = await prisma.visit.create({
    data: {
      gymId: session.gymId,
      memberId: member.id,
      localDate: today,
      method,
      outcome,
      recordedByUserId: session.userId,
      note: note?.trim() || null,
    },
  });

  return NextResponse.json({
    status: outcome,
    memberId: member.id,
    memberName: member.fullName,
    pass,
    duePaise,
    visitId: visit.id,
    message:
      outcome === "GRACE_ADMITTED"
        ? `Grace entry allowed (grace ends ${pass.graceDeadline ? formatDateShort(pass.graceDeadline) : "soon"}). Quietly flagged for renewal follow-up.`
        : `Entry approved — 1 visit logged for ${formatDateShort(today)}.`,
  });
}
