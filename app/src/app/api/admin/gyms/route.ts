import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createAuthToken, generateOpaqueToken, hashPassword, requireApiAuth } from "@/lib/auth";
import { addDays, todayIST } from "@/lib/dates";
import { buildWaMeUrl, getAppOrigin, normalizePhone, slugifyGymName } from "@/lib/domain";

export const dynamic = "force-dynamic";

const createGymSchema = z.object({
  name: z.string().min(2, "Enter gym name").max(80),
  locality: z.string().min(2).max(60).default("Gomti Nagar"),
  city: z.string().min(2).max(60).default("Lucknow"),
  upiId: z.string().max(80).optional().default(""),
  graceDays: z.coerce.number().int().min(0).max(14).default(3),
  planTier: z.enum(["PILOT", "STANDARD", "GROWTH"]).default("PILOT"),
  monthlyFeeRupees: z.coerce.number().min(0).max(100000).default(1500),
  subscriptionDays: z.coerce.number().int().min(1).max(730).default(30),
  ownerName: z.string().min(2, "Enter owner name").max(80),
  ownerPhone: z.string().min(10, "Enter valid 10-digit owner phone"),
  ownerEmail: z.string().email("Enter valid owner email"),
  supportNotes: z.string().max(500).optional(),
});

export async function GET() {
  const auth = await requireApiAuth(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;

  const today = todayIST();
  const weekAgo = addDays(today, -6);
  const weekAhead = addDays(today, 7);

  const gyms = await prisma.gym.findMany({
    where: { isPlatform: false },
    orderBy: [{ createdAt: "desc" }],
    include: {
      users: {
        where: { role: "OWNER" },
        select: { id: true, name: true, email: true, phone: true, isActive: true },
        take: 1,
      },
      _count: {
        select: {
          members: true,
          leads: true,
          plans: true,
        },
      },
    },
  });

  const gymIds = gyms.map((g) => g.id);

  // Aggregate counts only — never leak individual member PII into Super-Admin console.
  const [visits7d, visitsToday, openBills, activeLeads] = await Promise.all([
    prisma.visit.groupBy({
      by: ["gymId"],
      where: { gymId: { in: gymIds }, localDate: { gte: weekAgo } },
      _count: { _all: true },
    }),
    prisma.visit.groupBy({
      by: ["gymId"],
      where: { gymId: { in: gymIds }, localDate: today },
      _count: { _all: true },
    }),
    prisma.bill.findMany({
      where: { gymId: { in: gymIds }, status: "OPEN" },
      select: { gymId: true, amountPaise: true, paidPaise: true },
    }),
    prisma.lead.groupBy({
      by: ["gymId"],
      where: { gymId: { in: gymIds }, status: { notIn: ["CONVERTED", "LOST"] } },
      _count: { _all: true },
    }),
  ]);

  const v7Map = new Map(visits7d.map((r) => [r.gymId, r._count._all]));
  const vtMap = new Map(visitsToday.map((r) => [r.gymId, r._count._all]));
  const leadMap = new Map(activeLeads.map((r) => [r.gymId, r._count._all]));
  const duesMap = new Map<string, number>();
  for (const b of openBills) {
    duesMap.set(b.gymId, (duesMap.get(b.gymId) ?? 0) + Math.max(0, b.amountPaise - b.paidPaise));
  }

  let mrrPaise = 0;
  let activeCount = 0;
  let pilotCount = 0;
  let suspendedCount = 0;
  let expiringCount = 0;
  let totalMembers = 0;
  let totalVisitsToday = 0;

  const rows = gyms.map((g) => {
    totalMembers += g._count.members;
    const vt = vtMap.get(g.id) ?? 0;
    totalVisitsToday += vt;
    if (g.status === "ACTIVE") {
      activeCount++;
      mrrPaise += g.monthlyFeePaise;
    } else if (g.status === "PILOT") {
      pilotCount++;
    } else if (g.status === "SUSPENDED") {
      suspendedCount++;
    }
    if (
      g.subscriptionEndsAt &&
      (g.status === "ACTIVE" || g.status === "PILOT") &&
      g.subscriptionEndsAt <= weekAhead
    ) {
      expiringCount++;
    }

    return {
      id: g.id,
      slug: g.slug,
      name: g.name,
      locality: g.locality,
      city: g.city,
      upiId: g.upiId,
      graceDays: g.graceDays,
      wallQrToken: g.wallQrToken,
      status: g.status,
      planTier: g.planTier,
      monthlyFeePaise: g.monthlyFeePaise,
      subscriptionEndsAt: g.subscriptionEndsAt,
      onboardedAt: g.onboardedAt || g.createdAt.toISOString().slice(0, 10),
      supportNotes: g.supportNotes,
      owner: g.users[0] ?? null,
      memberCount: g._count.members,
      planCount: g._count.plans,
      openLeadsCount: leadMap.get(g.id) ?? 0,
      visitsToday: vt,
      visits7d: v7Map.get(g.id) ?? 0,
      openDuesPaise: duesMap.get(g.id) ?? 0,
    };
  });

  return NextResponse.json({
    today,
    summary: {
      totalGyms: gyms.length,
      activeCount,
      pilotCount,
      suspendedCount,
      expiringCount,
      mrrPaise,
      totalMembers,
      totalVisitsToday,
    },
    gyms: rows,
  });
}

export async function POST(req: Request) {
  const auth = await requireApiAuth(["SUPER_ADMIN"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const body = await req.json();
  const parsed = createGymSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid gym details" }, { status: 400 });
  }

  const d = parsed.data;
  const ownerEmail = d.ownerEmail.trim().toLowerCase();
  const ownerPhone = normalizePhone(d.ownerPhone);
  if (ownerPhone.length !== 10) {
    return NextResponse.json({ error: "Enter a valid 10-digit owner phone number." }, { status: 400 });
  }

  const existingEmail = await prisma.user.findUnique({ where: { email: ownerEmail } });
  if (existingEmail) {
    return NextResponse.json({ error: "A user with that email already exists." }, { status: 409 });
  }

  const baseSlug = slugifyGymName(`${d.name}-${d.locality}`);
  const slugConflict = await prisma.gym.findUnique({ where: { slug: baseSlug } });
  const slug = slugConflict ? `${baseSlug}-${crypto.randomBytes(2).toString("hex")}` : baseSlug;
  const today = todayIST();
  const subscriptionEndsAt = addDays(today, d.subscriptionDays);
  const unusablePassword = await hashPassword(generateOpaqueToken(32));

  const result = await prisma.$transaction(async (tx) => {
    const gym = await tx.gym.create({
      data: {
        slug,
        name: d.name.trim(),
        locality: d.locality.trim(),
        city: d.city.trim(),
        upiId: d.upiId.trim(),
        graceDays: d.graceDays,
        wallQrToken: `wall_${generateOpaqueToken(12)}`,
        status: d.planTier === "PILOT" ? "PILOT" : "ACTIVE",
        planTier: d.planTier,
        monthlyFeePaise: Math.round(d.monthlyFeeRupees * 100),
        subscriptionEndsAt,
        onboardedAt: today,
        supportNotes: d.supportNotes?.trim() || null,
        isPlatform: false,
      },
    });

    await tx.plan.createMany({
      data: [
        { gymId: gym.id, name: "Monthly · 30 Days", durationDays: 30, pricePaise: 150000 },
        { gymId: gym.id, name: "Quarterly · 90 Days", durationDays: 90, pricePaise: 400000 },
        { gymId: gym.id, name: "Half-Yearly · 180 Days", durationDays: 180, pricePaise: 750000 },
      ],
    });

    const owner = await tx.user.create({
      data: {
        gymId: gym.id,
        role: "OWNER",
        name: d.ownerName.trim(),
        email: ownerEmail,
        phone: ownerPhone,
        passwordHash: unusablePassword,
        isActive: true,
      },
    });

    const invite = await createAuthToken({
      tx,
      userId: owner.id,
      gymId: gym.id,
      type: "INVITE",
      createdByUserId: session.userId,
    });

    await tx.auditLog.create({
      data: {
        gymId: gym.id,
        actorUserId: session.userId,
        action: "ADMIN_ONBOARD_GYM",
        reason: `Onboarded ${gym.name} (${gym.planTier}) with owner ${owner.email}`,
      },
    });

    return { gym, owner, invite };
  });

  const origin = getAppOrigin(req);
  const inviteUrl = `${origin}/setup/${result.invite.rawToken}`;
  const waText = `Namaste ${result.owner.name.split(" ")[0]} ji, ${result.gym.name} ka GYM / LKO account ready hai. Is link se password set karke login karein (7 days valid):\n${inviteUrl}`;
  const waUrl = buildWaMeUrl(result.owner.phone, waText);

  return NextResponse.json(
    {
      ok: true,
      gym: {
        id: result.gym.id,
        name: result.gym.name,
        slug: result.gym.slug,
        status: result.gym.status,
        planTier: result.gym.planTier,
        subscriptionEndsAt: result.gym.subscriptionEndsAt,
      },
      owner: {
        id: result.owner.id,
        name: result.owner.name,
        email: result.owner.email,
        phone: result.owner.phone,
      },
      inviteUrl,
      waUrl,
      expiresAt: result.invite.expiresAt.toISOString(),
    },
    { status: 201 }
  );
}
