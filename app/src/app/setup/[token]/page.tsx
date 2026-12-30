import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/auth";
import { SetupPasswordClient } from "@/components/SetupPasswordClient";

export const dynamic = "force-dynamic";

export default async function SetupTokenPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const record = token
    ? await prisma.authToken.findUnique({
        where: { tokenHash: hashToken(token) },
        include: {
          user: { select: { name: true, email: true } },
          gym: { select: { name: true } },
        },
      })
    : null;

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return (
      <div className="min-h-screen bg-[#fafafa] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[rgba(23,23,23,0.08)] rounded-[14px] p-6 space-y-4">
          <h1 className="text-[20px] font-medium text-[#171717]">Link expired or already used</h1>
          <p className="text-[14px] text-[#525252]">
            Ask your gym owner or GYM / LKO support for a fresh setup link.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center h-10 px-4 rounded-[8px] bg-[#00654f] text-white text-[14px] font-medium"
          >
            Go to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <SetupPasswordClient
      token={token}
      gymName={record.gym.name}
      userName={record.user.name}
      email={record.user.email}
      type={record.type}
    />
  );
}
