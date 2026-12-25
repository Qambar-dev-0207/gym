import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateOpaqueToken, requireApiAuth } from "@/lib/auth";
import { addDays, isValidDateStr, todayIST } from "@/lib/dates";
import { normalizePhone } from "@/lib/domain";

const rowSchema = z.object({
  fullName: z.string().trim().min(2),
  phone: z.string().min(8),
  planName: z.string().optional().default("Monthly · 30 Days"),
  endDate: z.string().optional(),
  dueRupees: z.number().min(0).optional().default(0),
});

const importSchema = z.object({
  commit: z.boolean().default(false),
  rows: z.array(rowSchema).max(500),
});

export async function POST(req: Request) {
  // STRICTLY OWNER ONLY
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const body = await req.json();
  const parsed = importSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid CSV payload" }, { status: 400 });
  }

  const today = todayIST();
  const existingPhones = new Set(
    (
      await prisma.member.findMany({
        where: { gymId: session.gymId },
        select: { phone: true },
      })
    ).map((m) => m.phone)
  );

  const seenInCsv = new Set<string>();
  const evaluated = parsed.data.rows.map((r, index) => {
    const phone = normalizePhone(r.phone);
    const errors: string[] = [];
    if (phone.length !== 10) errors.push("Phone must be 10 digits");
    if (existingPhones.has(phone)) errors.push("Already exists in gym");
    if (seenInCsv.has(phone)) errors.push("Duplicate inside CSV");
    if (r.endDate && r.endDate.trim() && !isValidDateStr(r.endDate.trim())) {
      errors.push("Invalid endDate (use YYYY-MM-DD)");
    }
    if (phone.length === 10) seenInCsv.add(phone);
    return {
      row: index + 1,
      fullName: r.fullName,
      phone,
      planName: r.planName?.trim() || "Monthly · 30 Days",
      endDate: r.endDate?.trim() || addDays(today, 29),
      dueRupees: Number.isFinite(r.dueRupees) ? r.dueRupees : 0,
      valid: errors.length === 0,
      errors,
    };
  });

  if (!parsed.data.commit) {
    return NextResponse.json({
      dryRun: true,
      total: evaluated.length,
      validCount: evaluated.filter((x) => x.valid).length,
      errorCount: evaluated.filter((x) => !x.valid).length,
      rows: evaluated,
    });
  }

  const validRows = evaluated.filter((x) => x.valid);
  const importedCount = await prisma.$transaction(async (tx) => {
    let count = 0;
    for (const r of validRows) {
      const startDate = r.endDate >= today ? addDays(r.endDate, -29) : addDays(r.endDate, -29);
      const member = await tx.member.create({
        data: {
          gymId: session.gymId,
          fullName: r.fullName,
          phone: r.phone,
          phoneLast4: r.phone.slice(-4),
          passToken: `pass_${generateOpaqueToken(12)}`,
          joinDate: startDate,
          // Default promotional offers OFF for migrated imports until explicit opt-in!
          consentService: true,
          consentOffers: false,
          consentTrainer: false,
        },
      });
      const term = await tx.membershipTerm.create({
        data: {
          gymId: session.gymId,
          memberId: member.id,
          planNameSnapshot: r.planName,
          durationDaysSnapshot: 30,
          pricePaiseSnapshot: 150000,
          startDate,
          endDate: r.endDate,
          status: "ACTIVE",
        },
      });
      if (r.dueRupees > 0) {
        await tx.bill.create({
          data: {
            gymId: session.gymId,
            memberId: member.id,
            termId: term.id,
            description: "Imported pending instalment",
            amountPaise: Math.round(r.dueRupees * 100),
            paidPaise: 0,
            dueDate: today,
            status: "OPEN",
          },
        });
      }
      count += 1;
    }

    await tx.auditLog.create({
      data: {
        gymId: session.gymId,
        actorUserId: session.userId,
        action: "CSV_IMPORT",
        reason: `Imported ${count} member(s) from CSV (skipped ${evaluated.length - count})`,
      },
    });

    return count;
  });

  return NextResponse.json({
    ok: true,
    importedCount,
    skippedCount: evaluated.length - importedCount,
  });
}
