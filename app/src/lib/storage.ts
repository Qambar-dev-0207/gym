export const MEMBER_PHOTOS_BUCKET = "member-photos";
export const PAYMENT_PROOFS_BUCKET = "payment-proofs";

function getStorageConfig(): { url: string; serviceKey: string } | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey || !url.startsWith("https://")) {
    return null;
  }
  return { url, serviceKey };
}

export function isStorageConfigured(): boolean {
  return getStorageConfig() !== null;
}

export async function uploadPrivateObject(params: {
  bucket: string;
  path: string;
  bytes: Uint8Array;
  contentType: string;
}): Promise<{ ok: true; path: string } | { ok: false; status: number; error: string }> {
  const cfg = getStorageConfig();
  if (!cfg) {
    return {
      ok: false,
      status: 503,
      error: "Supabase Storage is not configured yet (set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).",
    };
  }

  const endpoint = `${cfg.url}/storage/v1/object/${encodeURIComponent(params.bucket)}/${params.path}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cfg.serviceKey}`,
      apikey: cfg.serviceKey,
      "Content-Type": params.contentType,
      "x-upsert": "true",
    },
    body: Buffer.from(params.bytes),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    console.error("Storage upload failed:", res.status, txt);
    return { ok: false, status: 502, error: "Failed to upload file to private storage." };
  }

  return { ok: true, path: params.path };
}

export async function createSignedReadUrl(
  bucket: string,
  path: string | null | undefined,
  expiresInSeconds = 300
): Promise<string | null> {
  if (!path) return null;
  const cfg = getStorageConfig();
  if (!cfg) return null;

  try {
    const endpoint = `${cfg.url}/storage/v1/object/sign/${encodeURIComponent(bucket)}/${path}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.serviceKey}`,
        apikey: cfg.serviceKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { signedURL?: string };
    if (!data.signedURL) return null;
    return data.signedURL.startsWith("http")
      ? data.signedURL
      : `${cfg.url}/storage/v1${data.signedURL}`;
  } catch {
    return null;
  }
}

export async function deletePrivateObject(bucket: string, path: string | null | undefined): Promise<void> {
  if (!path) return;
  const cfg = getStorageConfig();
  if (!cfg) return;

  try {
    const endpoint = `${cfg.url}/storage/v1/object/${encodeURIComponent(bucket)}`;
    await fetch(endpoint, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${cfg.serviceKey}`,
        apikey: cfg.serviceKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefixes: [path] }),
    });
  } catch {
    // non-fatal cleanup
  }
}
