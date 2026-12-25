import { requirePageRole } from "@/lib/auth";
import { getRecoveryReport } from "@/lib/analytics";
import { AppShell } from "@/components/AppShell";
import { ReportsClient } from "@/components/ReportsClient";

export default async function ReportsPage() {
  const session = await requirePageRole(["OWNER"]);
  const report = await getRecoveryReport(session.gymId, 30);

  return (
    <AppShell gymName={session.gymName} userName={session.name} role={session.role}>
      <ReportsClient initial={report} />
    </AppShell>
  );
}
