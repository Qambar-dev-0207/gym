import { requirePageRole } from "@/lib/auth";
import { getGymSnapshot } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { WhatsAppQueueClient, type QueueItem } from "@/components/WhatsAppQueueClient";

export default async function WhatsAppPage() {
  const session = await requirePageRole(["OWNER", "DESK"]);
  const snap = await getGymSnapshot(session.gymId);

  const items: QueueItem[] = [];
  for (const m of snap.members) {
    const lang = m.preferredLang === "hi" ? "hi" : "en";
    if (m.pass.state === "GRACE") {
      items.push({
        memberId: m.id,
        fullName: m.fullName,
        phone: m.phone,
        lang,
        state: m.pass.state,
        label: m.pass.label,
        purpose: "GRACE",
        endDate: m.currentTerm?.endDate ?? null,
        graceDeadline: m.pass.graceDeadline,
        duePaise: m.duePaise,
        suppressed: !m.consentService,
        suppressionReason: !m.consentService ? "Service reminders opted out" : undefined,
      });
    } else if (m.pass.isExpiringSoon) {
      items.push({
        memberId: m.id,
        fullName: m.fullName,
        phone: m.phone,
        lang,
        state: m.pass.state,
        label: m.pass.label,
        purpose: "EXPIRY",
        endDate: m.currentTerm?.endDate ?? null,
        graceDeadline: m.pass.graceDeadline,
        duePaise: m.duePaise,
        suppressed: !m.consentService,
        suppressionReason: !m.consentService ? "Service reminders opted out" : undefined,
      });
    } else if (m.pass.state === "EXPIRED") {
      items.push({
        memberId: m.id,
        fullName: m.fullName,
        phone: m.phone,
        lang,
        state: m.pass.state,
        label: m.pass.label,
        purpose: "LAPSED_OFFER",
        endDate: m.currentTerm?.endDate ?? null,
        graceDeadline: m.pass.graceDeadline,
        duePaise: m.duePaise,
        suppressed: !m.consentOffers,
        suppressionReason: !m.consentOffers ? "Promotional offers opted out (STOP respected)" : undefined,
      });
    }

    if (m.duePaise > 0) {
      items.push({
        memberId: m.id,
        fullName: m.fullName,
        phone: m.phone,
        lang,
        state: m.pass.state,
        label: m.pass.label,
        purpose: "DUES",
        endDate: m.currentTerm?.endDate ?? null,
        graceDeadline: m.pass.graceDeadline,
        duePaise: m.duePaise,
        suppressed: !m.consentService,
        suppressionReason: !m.consentService ? "Service reminders opted out" : undefined,
      });
    }
  }

  return (
    <AppShell gymName={session.gymName} userName={session.name} role={session.role}>
      <WhatsAppQueueClient gymName={snap.gym.name} items={items} />
    </AppShell>
  );
}
