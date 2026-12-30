import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { formatDateShort, todayIST } from "@/lib/dates";
import { computePassState, normalizePhone } from "@/lib/domain";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

const wallSchema = z.object({
  slug: z.string().min(1),
  token: z.string().min(1),
  phone: z.string().optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`wall-checkin:ip:${ip}`, 20, 5 * 60_000);
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSeconds, "Too many check-in attempts. Please ask reception for help.");
  }

  const body = await req.json();
  const parsed = wallSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid Wall QR payload" }, { status: 400 });
  }

  const gym = await prisma.gym.findUnique({ where: { slug: parsed.data.slug } });
  if (!gym || gym.isPlatform || gym.wallQrToken !== parsed.data.token) {
    return NextResponse.json({ error: "This Wall QR poster is invalid or has been rotated." }, { status: 403 });
  }
  if (gym.status === "SUSPENDED") {
    return NextResponse.json({ error: "This gym's subscription is paused. Please contact reception." }, { status: 403 });
  }

  const session = await getSession();
  let member = null;

  if (parsed.data.phone && parsed.data.phone.trim()) {
    const raw = parsed.data.phone.replace(/\D/g, "");
    if (raw.length === 10 || raw.length === 12) {
      const normalized = normalizePhone(raw);
      member = await prisma.member.findFirst({
        where: { gymId: gym.id, phone: normalized },
        include: {
          terms: {
            where: { status: { in: ["ACTIVE", "PAUSED"] } },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      });
    } else if (raw.length === 4) {
      const matches = await prisma.member.findMany({
        where: { gymId: gym.id, phoneLast4: raw },
        include: {
          terms: {
            where: { status: { in: ["ACTIVE", "PAUSED"] } },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      });
      if (matches.length > 1) {
        return NextResponse.json(
          { status: "AMBIGUOUS", message: "Multiple members share those last 4 digits. Please enter your full 10-digit phone number." },
          { status: 409 }
        );
      }
      member = matches[0] ?? null;
    } else {
      return NextResponse.json({ error: "Enter your full 10-digit phone or last 4 digits." }, { status: 400 });
    }
  } else if (session?.memberId && session.gymId === gym.id) {
    member = await prisma.member.findFirst({
      where: { id: session.memberId, gymId: gym.id },
      include: {
        terms: {
          where: { status: { in: ["ACTIVE", "PAUSED"] } },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });
  } else {
    return NextResponse.json({ error: "Enter your mobile number to check in." }, { status: 400 });
  }

  if (!member) {
    return NextResponse.json(
      { status: "NOT_FOUND", message: "Number not found at this gym. Please check in at reception." },
      { status: 404 }
    );
  }

  const today = todayIST();
  const pass = computePassState(member.terms[0] ?? null, gym.graceDays, today);
  const firstName = member.fullName.split(" ")[0];

  if (pass.state === "PAUSED") {
    return NextResponse.json({
      status: "PAUSED",
      memberName: firstName,
      message: "Your pass is paused. Please ask reception to resume your dates.",
    });
  }
  if (pass.state === "EXPIRED" || pass.state === "NO_TERM") {
    return NextResponse.json({
      status: "LOCKED",
      memberName: firstName,
      message: "Pass expired past grace period. Please renew at reception before your workout.",
    });
  }

  const existing = await prisma.visit.findUnique({
    where: { gymId_memberId_localDate: { gymId: gym.id, memberId: member.id, localDate: today } },
  });
  if (existing) {
    return NextResponse.json({
      status: "ALREADY_CHECKED_IN",
      memberName: firstName,
      passState: pass.state,
      message: `Welcome back ${firstName}! You are already checked in today.`,
    });
  }

  const outcome = pass.state === "GRACE" ? "GRACE_ADMITTED" : "ADMITTED";
  await prisma.visit.create({
    data: {
      gymId: gym.id,
      memberId: member.id,
      localDate: today,
      method: "WALL_QR",
      outcome,
      note: "Self check-in via Wall QR",
    },
  });

  return NextResponse.json({
    status: outcome,
    memberName: firstName,
    passState: pass.state,
    message:
      outcome === "GRACE_ADMITTED"
        ? `Checked in, ${firstName}! Note: Your pass is in grace period until ${pass.graceDeadline ? formatDateShort(pass.graceDeadline) : "soon"} — please renew at reception.`
        : `Checked in, ${firstName}! Have a great workout.`,
  });
}
