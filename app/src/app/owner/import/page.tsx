import { requirePageRole } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { ImportExportClient } from "@/components/ImportExportClient";

export default async function ImportPage() {
  const session = await requirePageRole(["OWNER"]);
  return (
    <AppShell gymName={session.gymName} userName={session.name} role={session.role}>
      <ImportExportClient />
    </AppShell>
  );
}
