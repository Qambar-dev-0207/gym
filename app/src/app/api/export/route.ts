import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { csvEscape } from "@/lib/domain";
import { getGymSnapshot } from "@/lib/queries";

export async function GET(req: Request) {
  // STRICTLY OWNER ONLY — desk staff and trainers cannot export the gym register!
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const url = new URL(req.url);
  const type = url.searchParams.get("type") === "receipts" ? "receipts" : "members";

  if (type === "receipts") {
    const receipts = await prisma.receipt.findMany({
      where: { gymId: session.gymId },
      include: { member: { select: { fullName: true, phone: true } }, recordedBy: { select: { name: true } } },
      orderBy: { receiptNumber: "desc" },
    });
    const header = ["receipt_number", "date", "member_name", "phone", "kind", "method", "amount_inr", "note", "recorded_by"];
    const lines = [
      header.join(","),
      ...receipts.map((r) =>
        [
          r.receiptNumber,
          r.localDate,
          r.member.fullName,
          r.member.phone,
          r.kind,
          r.method,
          (r.amountPaise / 100).toFixed(2),
          r.referenceNote ?? "",
          r.recordedBy.name,
        ]
          .map(csvEscape)
          .join(",")
      ),
    ];
    return new NextResponse(lines.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${session.gymSlug}-receipts.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const snap = await getGymSnapshot(session.gymId);
  const header = [
    "full_name",
    "phone",
    "status",
    "plan_name",
    "start_date",
    "end_date",
    "grace_deadline",
    "due_inr",
    "pt_remaining",
    "pt_total",
    "last_visit",
    "consent_service",
    "consent_offers",
  ];
  const lines = [
    header.join(","),
    ...snap.members.map((m) =>
      [
        m.fullName,
        m.phone,
        m.pass.state,
        m.currentTerm?.planNameSnapshot ?? "",
        m.currentTerm?.startDate ?? "",
        m.currentTerm?.endDate ?? "",
        m.pass.graceDeadline ?? "",
        (m.duePaise / 100).toFixed(2),
        m.activePt?.remainingSessions ?? "",
        m.activePt?.totalSessions ?? "",
        m.lastVisitDate ?? "",
        m.consentService ? "yes" : "no",
        m.consentOffers ? "yes" : "no",
      ]
        .map(csvEscape)
        .join(",")
    ),
  ];

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${session.gymSlug}-members.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
