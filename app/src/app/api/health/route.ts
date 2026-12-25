import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const gyms = await prisma.gym.count();
    return NextResponse.json({ ok: true, gyms, service: "gymlko-mvp" });
  } catch (err) {
    console.error("Health check error:", err);
    return NextResponse.json({ ok: false, error: "Database unavailable" }, { status: 500 });
  }
}
