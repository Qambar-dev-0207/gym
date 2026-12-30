import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { todayIST } from "../src/lib/dates";

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.SUPER_ADMIN_EMAIL || "admin@gymlko.demo").trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD || "demo1234";

  const platformGym = await prisma.gym.upsert({
    where: { slug: "_platform" },
    update: { isPlatform: true, status: "ACTIVE" },
    create: {
      slug: "_platform",
      name: "GYM / LKO Platform",
      locality: "Platform",
      city: "Lucknow",
      wallQrToken: "platform_disabled_wall_qr",
      status: "ACTIVE",
      planTier: "GROWTH",
      monthlyFeePaise: 0,
      onboardedAt: todayIST(),
      isPlatform: true,
    },
  });

  const admin = await prisma.user.upsert({
    where: { email },
    update: { role: "SUPER_ADMIN", gymId: platformGym.id, isActive: true },
    create: {
      gymId: platformGym.id,
      role: "SUPER_ADMIN",
      name: "Platform Admin",
      email,
      phone: "9999999999",
      passwordHash: bcrypt.hashSync(password, 10),
      isActive: true,
    },
  });

  console.log(`Super-Admin ready: ${admin.email} (id=${admin.id})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
