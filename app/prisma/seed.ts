import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { addDays, todayIST } from "../src/lib/dates";

const prisma = new PrismaClient();
const tok = (prefix: string) => `${prefix}_${crypto.randomBytes(12).toString("base64url")}`;

async function main() {
  const today = todayIST();
  const pw = (s: string) => bcrypt.hashSync(s, 10);

  // Clean existing demo data idempotently
  await prisma.lead.deleteMany();
  await prisma.messageLog.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.dietPlan.deleteMany();
  await prisma.ptSessionLog.deleteMany();
  await prisma.ptPackage.deleteMany();
  await prisma.visit.deleteMany();
  await prisma.receipt.deleteMany();
  await prisma.bill.deleteMany();
  await prisma.membershipTerm.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  await prisma.member.deleteMany();
  await prisma.plan.deleteMany();
  await prisma.gym.deleteMany();

  // ---------------- GYM 1: North Lane Gym (Canonical 8 members) ----------------
  const north = await prisma.gym.create({
    data: {
      slug: "north-lane-lko",
      name: "North Lane Gym",
      locality: "Gomti Nagar",
      city: "Lucknow",
      upiId: "northlanegym@okaxis",
      graceDays: 3,
      wallQrToken: "wall_north_lane_demo",
    },
  });

  await prisma.plan.createMany({
    data: [
      { gymId: north.id, name: "Monthly · 30 Days", durationDays: 30, pricePaise: 150000 },
      { gymId: north.id, name: "Quarterly · 90 Days", durationDays: 90, pricePaise: 400000 },
      { gymId: north.id, name: "Half-Yearly · 180 Days", durationDays: 180, pricePaise: 750000 },
    ],
  });

  const owner = await prisma.user.create({
    data: {
      gymId: north.id,
      role: "OWNER",
      name: "Arjun Malhotra",
      email: "owner@northlane.demo",
      phone: "9839000001",
      passwordHash: pw("demo1234"),
    },
  });

  const desk = await prisma.user.create({
    data: {
      gymId: north.id,
      role: "DESK",
      name: "Pooja Tiwari",
      email: "desk@northlane.demo",
      phone: "9839000002",
      passwordHash: pw("demo1234"),
    },
  });

  const trainer = await prisma.user.create({
    data: {
      gymId: north.id,
      role: "TRAINER",
      name: "Vikram Yadav",
      email: "trainer@northlane.demo",
      phone: "9839000003",
      passwordHash: pw("demo1234"),
    },
  });

  // Canonical 8 members anchored dynamically around `today`
  const roster = [
    {
      name: "Aditi Verma",
      phone: "9839104821",
      email: "aditi@northlane.demo",
      planName: "Monthly · 30 Days",
      duration: 30,
      pricePaise: 150000,
      startOffset: -26,
      endOffset: 3, // Active, expiring soon
      status: "ACTIVE",
      duePaise: 0,
      visitOffsets: [-11, -9, -7, -6, -3, -1],
      pt: { packName: "PT · 12 Sessions", total: 12, remaining: 4, pricePaise: 600000 },
      consentTrainer: true,
      lang: "en",
      diet: {
        title: "Week 2 · Fat Loss & Strength",
        content:
          "Breakfast: Poha + curd + boiled eggs/sprouts\nLunch: 2 rotis, dal, seasonal sabzi, salad\nPre-workout: Banana + black coffee\nDinner: Rice bowl + paneer/chicken tikka",
      },
    },
    {
      name: "Kabir Singh",
      phone: "9839107394",
      email: null,
      planName: "Monthly · 30 Days",
      duration: 30,
      pricePaise: 150000,
      startOffset: -10,
      endOffset: 19, // Active WITH overdue ₹500 instalment
      status: "ACTIVE",
      duePaise: 50000,
      visitOffsets: [-9, -8, -5, -3, -2],
      pt: null,
      consentTrainer: false,
      lang: "hi",
    },
    {
      name: "Zoya Khan",
      phone: "9839101156",
      email: "zoya@northlane.demo",
      planName: "Monthly · 30 Days",
      duration: 30,
      pricePaise: 150000,
      startOffset: -36,
      endOffset: -7, // Past 3-day grace -> EXPIRED / LOCKED
      status: "ACTIVE",
      duePaise: 0,
      visitOffsets: [-11, -9, -8],
      pt: null,
      consentTrainer: false,
      lang: "hi",
    },
    {
      name: "Riya Gupta",
      phone: "9839106042",
      email: null,
      planName: "Monthly · 30 Days",
      duration: 30,
      pricePaise: 150000,
      startOffset: -13,
      endOffset: 16,
      status: "PAUSED",
      pauseReason: "Out of station for work travel",
      pausedOffset: -4,
      duePaise: 0,
      visitOffsets: [-11, -8],
      pt: null,
      consentTrainer: false,
      lang: "en",
    },
    {
      name: "Dev Sharma",
      phone: "9839109280",
      email: null,
      planName: "Monthly · 30 Days",
      duration: 30,
      pricePaise: 150000,
      startOffset: -11,
      endOffset: 18, // Active but hasn't visited in 10 days (silent churn!)
      status: "ACTIVE",
      duePaise: 0,
      visitOffsets: [-11, -10],
      pt: null,
      consentTrainer: false,
      lang: "en",
    },
    {
      name: "Faiz Ali",
      phone: "9839103517",
      email: "faiz@northlane.demo",
      planName: "Monthly · 30 Days",
      duration: 30,
      pricePaise: 150000,
      startOffset: -31,
      endOffset: -2, // Grace day 2 of 3 (Amber!)
      status: "ACTIVE",
      duePaise: 0,
      visitOffsets: [-10, -8, -4, -2],
      pt: null,
      consentTrainer: false,
      lang: "hi",
    },
    {
      name: "Meera Roy",
      phone: "9839108603",
      email: null,
      planName: "Monthly · 30 Days",
      duration: 30,
      pricePaise: 150000,
      startOffset: -14,
      endOffset: 15, // Active gym, but PT 0/12 EXHAUSTED (locked!)
      status: "ACTIVE",
      duePaise: 0,
      visitOffsets: [-10, -8, -7, -5, -3, 0],
      pt: { packName: "PT · 12 Sessions", total: 12, remaining: 0, pricePaise: 600000 },
      consentTrainer: true,
      lang: "en",
    },
    {
      name: "Anuj Sen",
      phone: "9839102945",
      email: null,
      planName: "Monthly · 30 Days",
      duration: 30,
      pricePaise: 150000,
      startOffset: -18,
      endOffset: 11, // Active with ₹300 instalment due
      status: "ACTIVE",
      duePaise: 30000,
      visitOffsets: [-8, -5, -3, -1],
      pt: null,
      consentTrainer: false,
      lang: "en",
    },
  ];

  let receiptNo = 100;
  for (const r of roster) {
    const member = await prisma.member.create({
      data: {
        gymId: north.id,
        fullName: r.name,
        phone: r.phone,
        phoneLast4: r.phone.slice(-4),
        email: r.email,
        passToken: tok("pass"),
        assignedTrainerId: r.pt ? trainer.id : null,
        joinDate: addDays(today, r.startOffset),
        consentService: true,
        consentOffers: true,
        consentTrainer: r.consentTrainer,
        preferredLang: r.lang,
      },
    });

    const term = await prisma.membershipTerm.create({
      data: {
        gymId: north.id,
        memberId: member.id,
        planNameSnapshot: r.planName,
        durationDaysSnapshot: r.duration,
        pricePaiseSnapshot: r.pricePaise,
        startDate: addDays(today, r.startOffset),
        endDate: addDays(today, r.endOffset),
        status: r.status,
        pausedAt: r.status === "PAUSED" ? new Date(Date.now() - 4 * 86_400_000) : null,
        pausedLocalDate: r.status === "PAUSED" && r.pausedOffset ? addDays(today, r.pausedOffset) : null,
        pauseReason: r.pauseReason ?? null,
      },
    });

    if (r.duePaise > 0) {
      await prisma.bill.create({
        data: {
          gymId: north.id,
          memberId: member.id,
          termId: term.id,
          description: "Balance instalment (approved partial payment)",
          amountPaise: r.duePaise,
          paidPaise: 0,
          dueDate: addDays(today, -1),
          status: "OPEN",
        },
      });
    }

    // Historical receipt (not today so "Collected today" starts cleanly at ₹0)
    receiptNo += 1;
    await prisma.receipt.create({
      data: {
        gymId: north.id,
        memberId: member.id,
        termId: term.id,
        receiptNumber: receiptNo,
        kind: "NEW_MEMBER",
        method: receiptNo % 2 === 0 ? "DIRECT_UPI" : "CASH",
        amountPaise: r.pricePaise - r.duePaise,
        referenceNote: r.duePaise > 0 ? "Part payment — balance pending" : "Initial signup payment",
        recordedByUserId: desk.id,
        localDate: addDays(today, r.startOffset),
      },
    });

    for (const off of r.visitOffsets) {
      const vd = addDays(today, off);
      await prisma.visit.create({
        data: {
          gymId: north.id,
          memberId: member.id,
          localDate: vd,
          method: off === 0 ? "DESK_SEARCH" : "MEMBER_QR",
          outcome: r.endOffset < off ? "GRACE_ADMITTED" : "ADMITTED",
          recordedByUserId: desk.id,
        },
      });
    }

    if (r.pt) {
      await prisma.ptPackage.create({
        data: {
          gymId: north.id,
          memberId: member.id,
          trainerId: trainer.id,
          packName: r.pt.packName,
          totalSessions: r.pt.total,
          remainingSessions: r.pt.remaining,
          pricePaise: r.pt.pricePaise,
          status: r.pt.remaining === 0 ? "EXHAUSTED" : "ACTIVE",
          purchasedDate: addDays(today, -20),
        },
      });
    }

    if (r.diet) {
      await prisma.dietPlan.create({
        data: {
          gymId: north.id,
          memberId: member.id,
          trainerId: trainer.id,
          title: r.diet.title,
          content: r.diet.content,
          publishedDate: addDays(today, -1),
        },
      });
    }

    // Create Member login accounts for Aditi, Zoya, and Faiz so all 3 QR states are 1-click testable!
    if (r.email) {
      await prisma.user.create({
        data: {
          gymId: north.id,
          role: "MEMBER",
          name: r.name,
          email: r.email,
          phone: r.phone,
          passwordHash: pw("demo1234"),
          memberId: member.id,
        },
      });
    }
  }

  await prisma.auditLog.create({
    data: {
      gymId: north.id,
      actorUserId: owner.id,
      action: "PAUSE",
      reason: "Seeded hold for Riya Gupta (work travel)",
    },
  });

  // Historical superseded terms + renewal receipts over past 8 weeks (for Monday Recovery Report & trend chart)
  const northMembers = await prisma.member.findMany({ where: { gymId: north.id }, orderBy: { fullName: "asc" } });
  const histByIdx: Array<{ memberIdx: number; prevEndOff: number; renewPayOff: number; method: "DIRECT_UPI" | "CASH"; amount: number; kind: "RENEWAL" | "PT_PACK" }> = [
    { memberIdx: 0, prevEndOff: -27, renewPayOff: -26, method: "DIRECT_UPI", amount: 150000, kind: "RENEWAL" },
    { memberIdx: 0, prevEndOff: -55, renewPayOff: -53, method: "CASH", amount: 150000, kind: "RENEWAL" },
    { memberIdx: 1, prevEndOff: -11, renewPayOff: -10, method: "DIRECT_UPI", amount: 150000, kind: "RENEWAL" },
    { memberIdx: 1, prevEndOff: -42, renewPayOff: -40, method: "DIRECT_UPI", amount: 150000, kind: "RENEWAL" },
    { memberIdx: 3, prevEndOff: -14, renewPayOff: -13, method: "CASH", amount: 150000, kind: "RENEWAL" },
    { memberIdx: 4, prevEndOff: -12, renewPayOff: -11, method: "DIRECT_UPI", amount: 150000, kind: "RENEWAL" },
    { memberIdx: 4, prevEndOff: -46, renewPayOff: -44, method: "DIRECT_UPI", amount: 150000, kind: "RENEWAL" },
    { memberIdx: 6, prevEndOff: -15, renewPayOff: -14, method: "DIRECT_UPI", amount: 150000, kind: "RENEWAL" },
    { memberIdx: 6, prevEndOff: -20, renewPayOff: -20, method: "DIRECT_UPI", amount: 600000, kind: "PT_PACK" },
    { memberIdx: 7, prevEndOff: -19, renewPayOff: -18, method: "CASH", amount: 150000, kind: "RENEWAL" },
    { memberIdx: 7, prevEndOff: -50, renewPayOff: -48, method: "CASH", amount: 150000, kind: "RENEWAL" },
    { memberIdx: 5, prevEndOff: -32, renewPayOff: -31, method: "DIRECT_UPI", amount: 150000, kind: "RENEWAL" },
    { memberIdx: 2, prevEndOff: -37, renewPayOff: -36, method: "CASH", amount: 150000, kind: "RENEWAL" },
  ];
  for (const h of histByIdx) {
    const m = northMembers[h.memberIdx];
    if (!m) continue;
    const oldTerm =
      h.kind === "RENEWAL"
        ? await prisma.membershipTerm.create({
            data: {
              gymId: north.id,
              memberId: m.id,
              planNameSnapshot: "Monthly · 30 Days",
              durationDaysSnapshot: 30,
              pricePaiseSnapshot: h.amount,
              startDate: addDays(today, h.prevEndOff - 29),
              endDate: addDays(today, h.prevEndOff),
              status: "SUPERSEDED",
            },
          })
        : null;
    receiptNo += 1;
    await prisma.receipt.create({
      data: {
        gymId: north.id,
        memberId: m.id,
        termId: oldTerm?.id ?? null,
        receiptNumber: receiptNo,
        kind: h.kind,
        method: h.method,
        amountPaise: h.amount,
        referenceNote: h.kind === "PT_PACK" ? "PT · 12 Sessions" : "Historical renewal",
        recordedByUserId: owner.id,
        localDate: addDays(today, h.renewPayOff),
      },
    });
  }

  // Realistic Lucknow trial & walk-in lead pipeline
  const convertedAditi = northMembers.find((m) => m.fullName === "Aditi Verma");
  await prisma.lead.createMany({
    data: [
      {
        gymId: north.id,
        fullName: "Nikhil Srivastava",
        phone: "9839401101",
        source: "INSTAGRAM",
        status: "NEW",
        interest: "GYM",
        nextFollowUpDate: today,
        notes: "DM'd asking about evening slot timing",
        assignedToUserId: desk.id,
      },
      {
        gymId: north.id,
        fullName: "Tanvi Mishra",
        phone: "9839401102",
        source: "WALK_IN",
        status: "TRIAL_BOOKED",
        interest: "PT",
        trialDate: today,
        nextFollowUpDate: today,
        notes: "Interested in female weight-loss PT",
        assignedToUserId: trainer.id,
      },
      {
        gymId: north.id,
        fullName: "Rohan Dubey",
        phone: "9839401103",
        source: "REFERRAL",
        status: "TRIAL_DONE",
        interest: "GYM",
        trialDate: addDays(today, -2),
        nextFollowUpDate: addDays(today, -1), // overdue follow-up!
        notes: "Friend of Kabir Singh — liked morning crowd",
        assignedToUserId: owner.id,
      },
      {
        gymId: north.id,
        fullName: "Shreya Shukla",
        phone: "9839401104",
        source: "GOOGLE",
        status: "FOLLOW_UP",
        interest: "COUPLE",
        trialDate: addDays(today, -4),
        nextFollowUpDate: today,
        notes: "Checking quarterly couple quote with husband",
        assignedToUserId: owner.id,
      },
      {
        gymId: north.id,
        fullName: "Harsh Tiwari",
        phone: "9839401105",
        source: "WHATSAPP",
        status: "NEW",
        interest: "GYM",
        nextFollowUpDate: addDays(today, 1),
        notes: "Asked for student fee option",
        assignedToUserId: desk.id,
      },
      {
        gymId: north.id,
        fullName: "Aarav Joshi",
        phone: "9839401106",
        source: "INSTAGRAM",
        status: "TRIAL_DONE",
        interest: "PT",
        trialDate: addDays(today, -3),
        nextFollowUpDate: addDays(today, -1), // overdue!
        notes: "Asked about 12-session PT split payment",
        assignedToUserId: owner.id,
      },
      {
        gymId: north.id,
        fullName: "Aditi Verma",
        phone: "9839104821",
        source: "REFERRAL",
        status: "CONVERTED",
        interest: "PT",
        trialDate: addDays(today, -28),
        convertedMemberId: convertedAditi?.id ?? null,
        notes: "Converted to Monthly + 12 PT pack",
        assignedToUserId: owner.id,
      },
      {
        gymId: north.id,
        fullName: "Pranav Dixit",
        phone: "9839401108",
        source: "WALK_IN",
        status: "LOST",
        interest: "GYM",
        lostReason: "Shifted to Aliganj branch",
        notes: "Relocated for college",
        assignedToUserId: desk.id,
      },
      {
        gymId: north.id,
        fullName: "Kavya Rastogi",
        phone: "9839401109",
        source: "INSTAGRAM",
        status: "TRIAL_BOOKED",
        interest: "GYM",
        trialDate: addDays(today, 1),
        nextFollowUpDate: addDays(today, 1),
        notes: "Morning 7 AM trial confirmed",
        assignedToUserId: desk.id,
      },
    ],
  });

  // ---------------- GYM 2: Iron Peak Fitness (Multi-tenant isolation proof) ----------------
  const iron = await prisma.gym.create({
    data: {
      slug: "iron-peak-indira",
      name: "Iron Peak Fitness",
      locality: "Indira Nagar",
      city: "Lucknow",
      upiId: "ironpeak@okicici",
      graceDays: 2,
      wallQrToken: "wall_iron_peak_demo",
    },
  });

  await prisma.plan.create({
    data: { gymId: iron.id, name: "Monthly · 30 Days", durationDays: 30, pricePaise: 180000 },
  });

  const ironOwner = await prisma.user.create({
    data: {
      gymId: iron.id,
      role: "OWNER",
      name: "Siddharth Rao",
      email: "owner@ironpeak.demo",
      phone: "9839200001",
      passwordHash: pw("demo1234"),
    },
  });

  const rohan = await prisma.member.create({
    data: {
      gymId: iron.id,
      fullName: "Rohan Verma",
      phone: "9839201122",
      phoneLast4: "1122",
      passToken: tok("pass"),
      joinDate: addDays(today, -15),
    },
  });

  await prisma.membershipTerm.create({
    data: {
      gymId: iron.id,
      memberId: rohan.id,
      planNameSnapshot: "Monthly · 30 Days",
      durationDaysSnapshot: 30,
      pricePaiseSnapshot: 180000,
      startDate: addDays(today, -15),
      endDate: addDays(today, 14),
      status: "ACTIVE",
    },
  });

  await prisma.receipt.create({
    data: {
      gymId: iron.id,
      memberId: rohan.id,
      receiptNumber: 101,
      kind: "NEW_MEMBER",
      method: "DIRECT_UPI",
      amountPaise: 180000,
      recordedByUserId: ironOwner.id,
      localDate: addDays(today, -15),
    },
  });

  console.log("Seed complete!");
  console.log("Gyms: North Lane Gym (8 members) | Iron Peak Fitness (1 member)");
  console.log("Demo password for all seeded accounts: demo1234");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
