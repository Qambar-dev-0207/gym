import { requirePageRole } from "@/lib/auth";
import { getGymSnapshot } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { OwnerDeskClient } from "@/components/OwnerDeskClient";

export default async function OwnerPage() {
  const session = await requirePageRole(["OWNER"]);
  const snapshot = await getGymSnapshot(session.gymId);

  return (
    <AppShell gymName={session.gymName} userName={session.name} role={session.role}>
      <OwnerDeskClient initial={snapshot} />
    </AppShell>
  );
}
