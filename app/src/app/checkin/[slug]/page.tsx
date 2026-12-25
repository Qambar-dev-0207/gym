import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { WallCheckinClient } from "@/components/WallCheckinClient";

export default async function WallCheckinPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { slug } = await params;
  const { token } = await searchParams;
  const gym = await prisma.gym.findUnique({ where: { slug } });
  const session = await getSession();

  const valid = gym && token && gym.wallQrToken === token;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[#fafafa]">
      {valid ? (
        <WallCheckinClient
          slug={gym.slug}
          token={token}
          gymName={gym.name}
          signedInMemberName={session?.gymId === gym.id && session.memberId ? session.name : null}
        />
      ) : (
        <div className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[16px] p-6 max-w-md w-full text-center space-y-2 shadow-[0_8px_24px_rgba(0,0,0,0.05)]">
          <h1 className="text-[20px] font-medium text-[#b91c1c]">Check-in link inactive</h1>
          <p className="text-[14px] text-[#525252]">
            Scan the latest poster at reception
          </p>
        </div>
      )}
    </div>
  );
}
