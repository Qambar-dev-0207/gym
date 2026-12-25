"use client";

import { useState } from "react";
import Papa from "papaparse";
import { AlertCircle, CheckCircle2, Download, Upload } from "lucide-react";

interface PreviewRow {
  row: number;
  fullName: string;
  phone: string;
  planName: string;
  endDate: string;
  dueRupees: number;
  valid: boolean;
  errors: string[];
}

interface DryRunResult {
  total: number;
  validCount: number;
  errorCount: number;
  rows: PreviewRow[];
}

const SAMPLE_CSV = `full_name,phone,plan_name,end_date,due_rupees
Rahul Verma,9839551122,Monthly · 30 Days,2027-01-20,0
Sneha Mishra,9839553344,Monthly · 30 Days,2027-01-05,500`;

export function ImportExportClient() {
  const [parsedRows, setParsedRows] = useState<Array<Record<string, unknown>>>([]);
  const [preview, setPreview] = useState<DryRunResult | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function runDryRun(
    rows: Array<{ fullName: string; phone: string; planName?: string; endDate?: string; dueRupees?: number }>
  ) {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commit: false, rows }),
      });
      const json = await res.json();
      if (!res.ok) setStatusMsg({ kind: "err", text: json.error || "Validation failed" });
      else {
        setParsedRows(rows);
        setPreview(json);
      }
    } finally {
      setBusy(false);
    }
  }

  function handleFile(file: File) {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const mapped = results.data.map((r) => ({
          fullName: r.full_name || r.fullName || r.name || "",
          phone: r.phone || r.mobile || "",
          planName: r.plan_name || r.planName || "Monthly · 30 Days",
          endDate: r.end_date || r.endDate || "",
          dueRupees: Number(r.due_rupees || r.dueRupees || r.due || 0) || 0,
        }));
        runDryRun(mapped);
      },
      error: () => setStatusMsg({ kind: "err", text: "Unable to parse CSV file" }),
    });
  }

  async function commitImport() {
    if (!parsedRows.length) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commit: true, rows: parsedRows }),
      });
      const json = await res.json();
      if (!res.ok) setStatusMsg({ kind: "err", text: json.error || "Import failed" });
      else {
        setStatusMsg({
          kind: "ok",
          text: `Imported ${json.importedCount} member(s), skipped ${json.skippedCount}`,
        });
        setPreview(null);
        setParsedRows([]);
      }
    } finally {
      setBusy(false);
    }
  }

  function downloadTemplate() {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gym-roster-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-medium leading-tight text-[#171717]">Import and export</h1>
        <p className="text-[14px] text-[#737373] mt-1">
          Preview CSV imports before writing, or download your full gym register anytime
        </p>
      </div>

      {statusMsg && (
        <div
          className={`rounded-[8px] border px-4 py-3 text-[13px] flex items-center gap-2 ${
            statusMsg.kind === "ok"
              ? "bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]"
          }`}
        >
          {statusMsg.kind === "ok" ? (
            <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
          ) : (
            <AlertCircle className="w-4 h-4" strokeWidth={1.5} />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
          <h2 className="text-[16px] font-medium text-[#171717]">Import members</h2>
          <p className="text-[13px] text-[#525252]">
            Columns: <span className="font-mono text-xs">full_name, phone, plan_name, end_date, due_rupees</span>
          </p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
            <label className="btn-ease h-11 sm:h-9 px-4 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[14px] sm:text-[13px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" strokeWidth={1.5} />
              <span>Choose CSV</span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                  e.target.value = "";
                }}
              />
            </label>
            <button
              onClick={downloadTemplate}
              className="btn-ease h-11 sm:h-9 px-4 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-white hover:bg-[#f4f4f5] text-[#171717] text-[14px] sm:text-[13px] font-medium cursor-pointer"
            >
              Download template
            </button>
          </div>
        </section>

        <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
          <h2 className="text-[16px] font-medium text-[#171717]">Export register</h2>
          <p className="text-[13px] text-[#525252]">Owner-only CSV downloads for members and payment receipts</p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
            <a
              href="/api/export?type=members"
              className="btn-ease h-11 sm:h-9 px-4 rounded-[8px] bg-[#171717] hover:bg-[#262626] text-white text-[14px] sm:text-[13px] font-medium inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" strokeWidth={1.5} />
              <span>Members CSV</span>
            </a>
            <a
              href="/api/export?type=receipts"
              className="btn-ease h-11 sm:h-9 px-4 rounded-[8px] border border-[rgba(23,23,23,0.12)] bg-white hover:bg-[#f4f4f5] text-[#171717] text-[14px] sm:text-[13px] font-medium inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4 text-[#737373]" strokeWidth={1.5} />
              <span>Receipts CSV</span>
            </a>
          </div>
        </section>
      </div>

      {preview && (
        <section className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-medium text-[#171717]">Preview</h2>
              <p className="text-xs font-mono tabular-nums text-[#737373]">
                {preview.validCount} ready · {preview.errorCount} skipped
              </p>
            </div>
            <button
              disabled={busy || preview.validCount === 0}
              onClick={commitImport}
              className="btn-ease h-9 px-4 rounded-[8px] bg-[#00654f] hover:bg-[#00513f] text-white text-[13px] font-medium cursor-pointer disabled:opacity-50"
            >
              Import {preview.validCount} row(s)
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] text-left border-collapse">
              <thead>
                <tr className="border-b border-[rgba(23,23,23,0.08)] text-xs text-[#737373]">
                  <th className="py-2 pr-4 font-normal">#</th>
                  <th className="py-2 pr-4 font-normal">Name</th>
                  <th className="py-2 pr-4 font-normal">Phone</th>
                  <th className="py-2 pr-4 font-normal">Plan</th>
                  <th className="py-2 pr-4 font-normal">Ends</th>
                  <th className="py-2 pr-4 text-right font-normal">Due</th>
                  <th className="py-2 font-normal">Result</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r) => (
                  <tr key={r.row} className="border-b border-[rgba(23,23,23,0.05)]">
                    <td className="py-2.5 pr-4 font-mono text-xs text-[#737373]">{r.row}</td>
                    <td className="py-2.5 pr-4 font-medium">{r.fullName}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{r.phone}</td>
                    <td className="py-2.5 pr-4 text-[#525252]">{r.planName}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{r.endDate}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">₹{r.dueRupees}</td>
                    <td className="py-2.5 text-xs">
                      {r.valid ? (
                        <span className="text-[#15803d]">Ready</span>
                      ) : (
                        <span className="text-[#b91c1c]">{r.errors.join(", ")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
