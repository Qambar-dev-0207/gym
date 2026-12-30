import crypto from "node:crypto";
import { prisma } from "./prisma";
import { generateOpaqueToken } from "./auth";

export const QR_WINDOW_SECONDS = 60;
const QR_PREFIX = "GYM1";

function getGlobalHmacSecret(): string {
  const dedicated = process.env.QR_HMAC_SECRET?.trim();
  if (dedicated) return dedicated;
  const fallback = process.env.SESSION_SECRET?.trim();
  if (fallback) return fallback;
  if (process.env.NODE_ENV === "production") {
    console.error("SECURITY WARNING: Neither QR_HMAC_SECRET nor SESSION_SECRET is configured in production!");
  }
  return "dev-only-gymlko-qr-secret-change-in-prod";
}

export function currentQrWindow(nowMs = Date.now()): number {
  return Math.floor(nowMs / 1000 / QR_WINDOW_SECONDS);
}

export function windowExpiresAtMs(window: number): number {
  return (window + 1) * QR_WINDOW_SECONDS * 1000;
}

export function computeQrSignature(memberId: string, qrSecret: string, window: number): string {
  const key = `${qrSecret}:${getGlobalHmacSecret()}`;
  return crypto
    .createHmac("sha256", key)
    .update(`${memberId}.${window}`)
    .digest("hex")
    .slice(0, 16);
}

export function buildRotatingQrPayload(
  memberId: string,
  qrSecret: string,
  nowMs = Date.now()
): { payload: string; window: number; expiresAtMs: number; windowSeconds: number } {
  const window = currentQrWindow(nowMs);
  const sig = computeQrSignature(memberId, qrSecret, window);
  return {
    payload: `${QR_PREFIX}.${memberId}.${window}.${sig}`,
    window,
    expiresAtMs: windowExpiresAtMs(window),
    windowSeconds: QR_WINDOW_SECONDS,
  };
}

export function isRotatingQrPayload(raw: string): boolean {
  return raw.trim().startsWith(`${QR_PREFIX}.`);
}

export function parseRotatingQrPayload(
  raw: string
): { memberId: string; window: number; sig: string } | null {
  const parts = raw.trim().split(".");
  if (parts.length !== 4 || parts[0] !== QR_PREFIX) return null;
  const memberId = parts[1]?.trim();
  const windowNum = Number(parts[2]);
  const sig = parts[3]?.trim().toLowerCase();
  if (!memberId || !Number.isInteger(windowNum) || windowNum <= 0 || !sig || sig.length !== 16) {
    return null;
  }
  return { memberId, window: windowNum, sig };
}

export function verifyRotatingQrSignature(
  memberId: string,
  qrSecret: string,
  window: number,
  sig: string,
  nowMs = Date.now()
): { ok: true } | { ok: false; code: "QR_EXPIRED" | "QR_INVALID" } {
  if (!qrSecret) return { ok: false, code: "QR_INVALID" };

  const expected = computeQrSignature(memberId, qrSecret, window);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(sig, "hex");
  if (a.length !== b.length || a.length === 0 || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, code: "QR_INVALID" };
  }

  // Allow ±1 window (handles up to ~60s clock drift while rejecting old screenshots).
  const nowWin = currentQrWindow(nowMs);
  if (Math.abs(nowWin - window) > 1) {
    return { ok: false, code: "QR_EXPIRED" };
  }

  return { ok: true };
}

export async function ensureMemberQrSecret(memberId: string, currentSecret: string | null | undefined): Promise<string> {
  if (currentSecret && currentSecret.length >= 16) return currentSecret;
  const fresh = generateOpaqueToken(32);
  await prisma.member.update({
    where: { id: memberId },
    data: { qrSecret: fresh },
  });
  return fresh;
}
