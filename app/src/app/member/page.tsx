import { requirePageRole } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { MemberPassClient } from "@/components/MemberPassClient";

export default async function MemberPage() {
  const session = await requirePageRole(["MEMBER"]);
  return (
    <AppShell gymName={session.gymName} userName={session.name} role={session.role}>
      <MemberPassClient />
    </AppShell>
  );
}
