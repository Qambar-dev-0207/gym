import { requirePageRole } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { SettingsClient } from "@/components/SettingsClient";

export default async function SettingsPage() {
  const session = await requirePageRole(["OWNER"]);
  return (
    <AppShell gymName={session.gymName} userName={session.name} role={session.role}>
      <SettingsClient />
    </AppShell>
  );
}
