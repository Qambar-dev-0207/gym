import type { PassState } from "@/lib/domain";

const DOT_COLOR: Record<string, string> = {
  ACTIVE: "bg-[#16a34a]",
  GRACE: "bg-[#d97706]",
  EXPIRED: "bg-[#dc2626]",
  NO_TERM: "bg-[#dc2626]",
  PAUSED: "bg-[#737373]",
};

const TEXT_COLOR: Record<string, string> = {
  ACTIVE: "text-[#15803d]",
  GRACE: "text-[#b45309]",
  EXPIRED: "text-[#b91c1c]",
  NO_TERM: "text-[#b91c1c]",
  PAUSED: "text-[#525252]",
};

const LABELS: Record<string, string> = {
  ACTIVE: "Active",
  GRACE: "Grace",
  EXPIRED: "Expired",
  NO_TERM: "No plan",
  PAUSED: "Paused",
};

export function statusEdgeColor(state: PassState | string): string {
  switch (state) {
    case "ACTIVE":
      return "bg-[#16a34a]";
    case "GRACE":
      return "bg-[#d97706]";
    case "EXPIRED":
    case "NO_TERM":
      return "bg-[#dc2626]";
    default:
      return "bg-[#a3a3a3]";
  }
}

export function StatusPill({
  state,
  label,
  compact = false,
  onDark = false,
}: {
  state: PassState | string;
  label?: string;
  compact?: boolean;
  onDark?: boolean;
}) {
  const cleanLabel =
    label && !compact
      ? label.replace(" · Locked", ", locked").replace("Grace +", "Grace +")
      : LABELS[state] ?? state;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
        onDark ? "text-[#e5e5e5]" : TEXT_COLOR[state] ?? "text-[#525252]"
      }`}
    >
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${DOT_COLOR[state] ?? "bg-[#737373]"}`}
      />
      <span>{cleanLabel}</span>
    </span>
  );
}
