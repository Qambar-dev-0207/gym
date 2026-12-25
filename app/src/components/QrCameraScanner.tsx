"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, CameraOff } from "lucide-react";

export function QrCameraScanner({
  onScan,
  activeLabel = "Stop camera",
  idleLabel = "Scan with camera",
}: {
  onScan: (decodedText: string) => void;
  activeLabel?: string;
  idleLabel?: string;
}) {
  const reactId = useId().replace(/:/g, "");
  const elementId = `qr-reader-${reactId}`;
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const lastScanRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      setError("");
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        const qr = new Html5Qrcode(elementId);
        scannerRef.current = qr;
        await qr.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (text: string) => {
            const now = Date.now();
            if (lastScanRef.current.text === text && now - lastScanRef.current.at < 2500) {
              return;
            }
            lastScanRef.current = { text, at: now };
            onScan(text);
          },
          () => {}
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? `Camera unavailable: ${err.message}`
            : "Camera unavailable on this device"
        );
        setScanning(false);
      }
    }

    if (scanning) {
      start();
    }

    return () => {
      cancelled = true;
      const inst = scannerRef.current;
      scannerRef.current = null;
      if (inst) {
        inst
          .stop()
          .then(() => inst.clear())
          .catch(() => {});
      }
    };
  }, [scanning, elementId, onScan]);

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setScanning((s) => !s)}
        className={`btn-ease w-full h-10 inline-flex items-center justify-center gap-2 px-4 rounded-[8px] text-[14px] font-medium cursor-pointer border ${
          scanning
            ? "bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]"
            : "bg-[#171717] border-[#171717] text-white hover:bg-[#262626]"
        }`}
      >
        {scanning ? (
          <CameraOff className="w-4 h-4" strokeWidth={1.5} />
        ) : (
          <Camera className="w-4 h-4" strokeWidth={1.5} />
        )}
        <span>{scanning ? activeLabel : idleLabel}</span>
      </button>

      {error && (
        <div className="text-[13px] rounded-[8px] bg-[#fffbeb] border border-[#fde68a] text-[#b45309] px-3 py-2">
          {error}
        </div>
      )}

      <div
        id={elementId}
        className={`overflow-hidden rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-[#141415] ${
          scanning ? "min-h-[240px]" : "hidden"
        }`}
      />
    </div>
  );
}
