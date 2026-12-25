import { requirePageRole } from "@/lib/auth";
import { getTrainerSnapshot } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { TrainerClient } from "@/components/TrainerClient";

export default async function TrainerPage() {
  const session = await requirePageRole(["TRAINER", "OWNER"]);
  const snapshot = await getTrainerSnapshot(session.gymId, session.userId);

  return (
    <AppShell gymName={session.gymName} userName={session.name} role={session.role}>
      <TrainerClient initial={snapshot} />
    </AppShell>
  );
}
