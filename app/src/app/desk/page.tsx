import { requirePageRole } from "@/lib/auth";
import { getGymSnapshot } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { DeskClient } from "@/components/DeskClient";

export default async function DeskPage() {
  const session = await requirePageRole(["OWNER", "DESK"]);
  const snapshot = await getGymSnapshot(session.gymId);

  return (
    <AppShell gymName={session.gymName} userName={session.name} role={session.role}>
      <DeskClient initial={snapshot} />
    </AppShell>
  );
}
