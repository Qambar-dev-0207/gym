import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { isValidDateStr, todayIST } from "@/lib/dates";
import { normalizePhone } from "@/lib/domain";

export async function GET() {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const [leads, plans, staff] = await Promise.all([
    prisma.lead.findMany({
      where: { gymId: session.gymId },
      include: { assignedTo: { select: { id: true, name: true } } },
      orderBy: [{ status: "asc" }, { nextFollowUpDate: "asc" }, { createdAt: "desc" }],
    }),
    prisma.plan.findMany({ where: { gymId: session.gymId, isActive: true }, orderBy: { durationDays: "asc" } }),
    prisma.user.findMany({
      where: { gymId: session.gymId, role: { in: ["OWNER", "DESK", "TRAINER"] }, isActive: true },
      select: { id: true, name: true, role: true },
    }),
  ]);

  return NextResponse.json(
    { today: todayIST(), gymName: session.gymName, leads, plans, staff },
    { headers: { "Cache-Control": "no-store" } }
  );
}

const createLeadSchema = z.object({
  fullName: z.string().trim().min(2, "Name is required").max(80),
  phone: z.string().min(10, "Enter a 10-digit phone number"),
  source: z.enum(["WALK_IN", "INSTAGRAM", "REFERRAL", "GOOGLE", "WHATSAPP"]).default("WALK_IN"),
  status: z.enum(["NEW", "TRIAL_BOOKED", "TRIAL_DONE", "FOLLOW_UP"]).default("NEW"),
  interest: z.enum(["GYM", "PT", "COUPLE", "OTHER"]).default("GYM"),
  trialDate: z.string().optional().nullable(),
  nextFollowUpDate: z.string().optional().nullable(),
  notes: z.string().max(400).optional().nullable(),
  assignedToUserId: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const body = await req.json();
  const parsed = createLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid lead data" }, { status: 400 });
  }

  const input = parsed.data;
  const phone = normalizePhone(input.phone);
  if (phone.length !== 10) {
    return NextResponse.json({ error: "Enter a valid 10-digit mobile number" }, { status: 400 });
  }

  const existing = await prisma.lead.findUnique({
    where: { gymId_phone: { gymId: session.gymId, phone } },
  });
  if (existing) {
    return NextResponse.json({ error: `Lead already exists (${existing.fullName})` }, { status: 409 });
  }

  if (input.assignedToUserId) {
    const u = await prisma.user.findFirst({ where: { id: input.assignedToUserId, gymId: session.gymId } });
    if (!u) return NextResponse.json({ error: "Assigned staff member not found" }, { status: 400 });
  }

  const today = todayIST();
  const lead = await prisma.lead.create({
    data: {
      gymId: session.gymId,
      fullName: input.fullName,
      phone,
      source: input.source,
      status: input.status,
      interest: input.interest,
      trialDate: input.trialDate && isValidDateStr(input.trialDate) ? input.trialDate : null,
      nextFollowUpDate:
        input.nextFollowUpDate && isValidDateStr(input.nextFollowUpDate) ? input.nextFollowUpDate : today,
      notes: input.notes?.trim() || null,
      assignedToUserId: input.assignedToUserId || session.userId,
    },
  });

  return NextResponse.json({ ok: true, lead }, { status: 201 });
}
