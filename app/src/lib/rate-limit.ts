import { NextResponse } from "next/server";

interface Bucket {
  timestamps: number[];
}

const store = new Map<string, Bucket>();
let lastPruneAt = Date.now();
const PRUNE_INTERVAL_MS = 60_000;

export function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

function prune(now: number, maxWindowMs: number) {
  if (now - lastPruneAt < PRUNE_INTERVAL_MS) return;
  lastPruneAt = now;
  const cutoff = now - maxWindowMs;
  for (const [key, bucket] of store.entries()) {
    const kept = bucket.timestamps.filter((t) => t > cutoff);
    if (kept.length === 0) {
      store.delete(key);
    } else {
      bucket.timestamps = kept;
    }
  }
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  prune(now, Math.max(windowMs, 15 * 60_000));

  const cutoff = now - windowMs;
  const current = store.get(key);
  const kept = current ? current.timestamps.filter((t) => t > cutoff) : [];

  if (kept.length >= limit) {
    const oldest = kept[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    store.set(key, { timestamps: kept });
    return { allowed: false, retryAfterSeconds };
  }

  kept.push(now);
  store.set(key, { timestamps: kept });
  return { allowed: true, retryAfterSeconds: 0 };
}

export function rateLimitResponse(retryAfterSeconds: number, message = "Too many requests. Please try again shortly.") {
  return NextResponse.json(
    { error: message, retryAfterSeconds },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSeconds) },
    }
  );
}
