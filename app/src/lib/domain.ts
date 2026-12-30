import { addDays, diffDays, formatDateShort } from "./dates";

export type Role = "SUPER_ADMIN" | "OWNER" | "DESK" | "TRAINER" | "MEMBER";
export type GymStatus = "PILOT" | "ACTIVE" | "SUSPENDED" | "CHURNED";
export type PlanTier = "PILOT" | "STANDARD" | "GROWTH";
export type PassState = "ACTIVE" | "GRACE" | "EXPIRED" | "PAUSED" | "NO_TERM";
export type PaymentMethod = "DIRECT_UPI" | "CASH" | "AUTOPAY_SIM" | "REVERSAL";

export interface TermLike {
  status: string;
  startDate: string;
  endDate: string;
  graceExtDays: number;
}

export interface ComputedPassState {
  state: PassState;
  label: string;
  canEnter: boolean;
  isExpiringSoon: boolean;
  graceDeadline: string | null;
  graceDay: number | null;
  totalGraceDays: number;
  daysUntilExpiry: number | null;
  daysPastExpiry: number | null;
}

export function computePassState(
  term: TermLike | null | undefined,
  gymGraceDays: number,
  today: string
): ComputedPassState {
  if (!term) {
    return {
      state: "NO_TERM",
      label: "No Plan",
      canEnter: false,
      isExpiringSoon: false,
      graceDeadline: null,
      graceDay: null,
      totalGraceDays: gymGraceDays,
      daysUntilExpiry: null,
      daysPastExpiry: null,
    };
  }

  if (term.status === "PAUSED") {
    return {
      state: "PAUSED",
      label: "Paused",
      canEnter: false,
      isExpiringSoon: false,
      graceDeadline: null,
      graceDay: null,
      totalGraceDays: gymGraceDays + term.graceExtDays,
      daysUntilExpiry: diffDays(today, term.endDate),
      daysPastExpiry: null,
    };
  }

  const daysUntil = diffDays(today, term.endDate);
  if (daysUntil >= 0) {
    return {
      state: "ACTIVE",
      label: "Active",
      canEnter: true,
      isExpiringSoon: daysUntil <= 7,
      graceDeadline: addDays(term.endDate, gymGraceDays + term.graceExtDays),
      graceDay: null,
      totalGraceDays: gymGraceDays + term.graceExtDays,
      daysUntilExpiry: daysUntil,
      daysPastExpiry: null,
    };
  }

  const totalGrace = Math.max(0, gymGraceDays + term.graceExtDays);
  const graceDeadline = addDays(term.endDate, totalGrace);
  const pastDays = -daysUntil;

  if (today <= graceDeadline) {
    return {
      state: "GRACE",
      label: totalGrace > 0 ? `Grace +${totalGrace}d` : "Grace",
      canEnter: true,
      isExpiringSoon: false,
      graceDeadline,
      graceDay: pastDays,
      totalGraceDays: totalGrace,
      daysUntilExpiry: daysUntil,
      daysPastExpiry: pastDays,
    };
  }

  return {
    state: "EXPIRED",
    label: "Expired · Locked",
    canEnter: false,
    isExpiringSoon: false,
    graceDeadline,
    graceDay: null,
    totalGraceDays: totalGrace,
    daysUntilExpiry: daysUntil,
    daysPastExpiry: pastDays,
  };
}

/**
 * Computes new term dates following Early vs Late renewal rule:
 * - Early renewal (current endDate >= today): starts day after endDate (zero days lost).
 * - Late renewal (expired or none): starts today (gap stays visible).
 */
export function computeRenewalDates(
  currentEndDate: string | null | undefined,
  durationDays: number,
  today: string
): { startDate: string; endDate: string; isEarly: boolean } {
  const isEarly = Boolean(currentEndDate && currentEndDate >= today);
  const startDate = isEarly && currentEndDate ? addDays(currentEndDate, 1) : today;
  const endDate = addDays(startDate, Math.max(1, durationDays) - 1);
  return { startDate, endDate, isEarly };
}

export function formatINR(paise: number): string {
  const abs = Math.abs(Math.round(paise / 100));
  const formatted = abs.toLocaleString("en-IN");
  return paise < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length > 10) return digits.slice(-10);
  return digits;
}

export function methodLabel(method: string): string {
  switch (method) {
    case "DIRECT_UPI":
      return "Direct UPI";
    case "CASH":
      return "Cash";
    case "AUTOPAY_SIM":
      return "UPI AutoPay (Sim)";
    case "REVERSAL":
      return "Refund / Reversal";
    default:
      return method;
  }
}

export function buildUpiLink(params: {
  upiId: string;
  gymName: string;
  amountPaise: number;
  note: string;
}): string | null {
  if (!params.upiId.trim()) return null;
  const rupees = (params.amountPaise / 100).toFixed(2);
  const qp = new URLSearchParams({
    pa: params.upiId.trim(),
    pn: params.gymName,
    am: rupees,
    cu: "INR",
    tn: params.note.slice(0, 48),
  });
  return `upi://pay?${qp.toString()}`;
}

export type MessagePurpose = "EXPIRY" | "GRACE" | "DUES" | "LAPSED_OFFER" | "RECEIPT" | "TRAINER";

export function buildWhatsAppMessage(params: {
  purpose: MessagePurpose;
  firstName: string;
  gymName: string;
  lang: "en" | "hi";
  endDate?: string | null;
  graceDeadline?: string | null;
  duePaise?: number;
  amountPaise?: number;
  receiptNumber?: number;
}): string {
  const { purpose, firstName, gymName, lang } = params;
  const end = params.endDate ? formatDateShort(params.endDate) : "";
  const grace = params.graceDeadline ? formatDateShort(params.graceDeadline) : "";
  const due = params.duePaise ? formatINR(params.duePaise) : "";
  const amt = params.amountPaise ? formatINR(params.amountPaise) : "";

  if (lang === "hi") {
    switch (purpose) {
      case "EXPIRY":
        return `Namaste ${firstName} ji, ${gymName} mein aapki membership ${end} tak valid hai. Direct UPI ya desk par renew kar lein taaki entry bina rukawat jaari rahe.`;
      case "GRACE":
        return `Hi ${firstName}, aapka ${gymName} pass grace period mein hai (${grace} tak). Please renew kar lein taaki QR pass lock na ho.`;
      case "DUES":
        return `Hi ${firstName}, ${gymName} par aapka ${due} instalment pending hai. Please reception par confirm kar lein.`;
      case "LAPSED_OFFER":
        return `Hi ${firstName}, phir se ${gymName} start karna chahenge? Aapka membership ${end} ko khatam hua tha. Reception par milein ya reply karein. STOP likhkar offers band karein.`;
      case "RECEIPT":
        return `Dhanyawad ${firstName}! ${amt} received (${gymName}, Receipt #${params.receiptNumber ?? ""}). Pass valid: ${end}.`;
      case "TRAINER":
        return `Hi ${firstName}, ${gymName} trainer ne aapka naya diet plan share kiya hai. Apne Member Pass mein login karke dekhein.`;
    }
  }

  switch (purpose) {
    case "EXPIRY":
      return `Hi ${firstName}, your ${gymName} pass is valid through ${end}. Renew via Direct UPI or at reception to keep access active.`;
    case "GRACE":
      return `Hi ${firstName}, your ${gymName} pass is in its grace period (ends ${grace}). Please renew soon so your QR pass does not lock.`;
    case "DUES":
      return `Hi ${firstName}, you have a pending instalment of ${due} at ${gymName}. Please check in with reception to settle it.`;
    case "LAPSED_OFFER":
      return `Hi ${firstName}, ready to restart at ${gymName}? Your pass ended on ${end}. Reply or drop by the desk to renew. Reply STOP to opt out of offers.`;
    case "RECEIPT":
      return `Thank you ${firstName}! ${amt} received at ${gymName} (Receipt #${params.receiptNumber ?? ""}). Valid through ${end}.`;
    case "TRAINER":
      return `Hi ${firstName}, your trainer at ${gymName} shared a new diet plan. Open your Member Pass to view it privately.`;
  }
}

export function buildWaMeUrl(phone: string, text: string): string {
  const digits = normalizePhone(phone);
  const full = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

export function csvEscape(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function slugifyGymName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "gym";
}

export function getAppOrigin(req?: Request): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  if (req) {
    const proto = req.headers.get("x-forwarded-proto") || (req.url.startsWith("https://") ? "https" : "http");
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    if (host) return `${proto}://${host}`;
  }
  return "http://localhost:3000";
}
