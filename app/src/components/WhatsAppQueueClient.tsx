"use client";

import { useState } from "react";
import { ArrowUpRight, Check, MessageSquare } from "lucide-react";
import { buildWaMeUrl, buildWhatsAppMessage, formatINR, type MessagePurpose } from "@/lib/domain";
import { formatDateShort } from "@/lib/dates";
import { StatusPill } from "./StatusPill";

export interface QueueItem {
  memberId: string;
  fullName: string;
  phone: string;
  lang: "en" | "hi";
  state: string;
  label: string;
  purpose: MessagePurpose;
  endDate: string | null;
  graceDeadline: string | null;
  duePaise: number;
  suppressed: boolean;
  suppressionReason?: string;
}

export function WhatsAppQueueClient({
  gymName,
  items,
}: {
  gymName: string;
  items: QueueItem[];
}) {
  const [langOverride, setLangOverride] = useState<"auto" | "en" | "hi">("auto");
  const [logged, setLogged] = useState<Record<string, boolean>>({});

  const grouped: Record<MessagePurpose, QueueItem[]> = {
    GRACE: items.filter((i) => i.purpose === "GRACE"),
    EXPIRY: items.filter((i) => i.purpose === "EXPIRY"),
    DUES: items.filter((i) => i.purpose === "DUES"),
    LAPSED_OFFER: items.filter((i) => i.purpose === "LAPSED_OFFER"),
    RECEIPT: [],
    TRAINER: [],
  };

  const sections: Array<{ key: MessagePurpose; title: string }> = [
    { key: "GRACE", title: "Grace period" },
    { key: "EXPIRY", title: "Expiring in 7 days" },
    { key: "DUES", title: "Pending instalments" },
    { key: "LAPSED_OFFER", title: "Return invites" },
  ];

  async function logAndOpen(item: QueueItem, text: string, url: string) {
    window.open(url, "_blank", "noopener,noreferrer");
    const res = await fetch("/api/messages/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId: item.memberId, purpose: item.purpose, body: text }),
    });
    if (res.ok) {
      setLogged((prev) => ({ ...prev, [`${item.memberId}-${item.purpose}`]: true }));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium leading-tight text-[#171717]">Follow-ups</h1>
          <p className="text-[14px] text-[#737373] mt-1">
            Pre-filled WhatsApp messages opened on your phone
          </p>
        </div>

        <div className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center gap-1 bg-[#f4f4f5] border border-[rgba(23,23,23,0.06)] p-1 rounded-[8px]">
          {(["auto", "hi", "en"] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLangOverride(l)}
              className={`btn-ease h-9 sm:h-7 px-3 rounded-[6px] text-xs font-medium cursor-pointer ${
                langOverride === l ? "bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.04)]" : "text-[#737373]"
              }`}
            >
              {l === "auto" ? "Default" : l === "hi" ? "Hinglish" : "English"}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        {sections.map((sec) => {
          const list = grouped[sec.key];
          return (
            <section
              key={sec.key}
              className="bg-white border border-[rgba(23,23,23,0.08)] rounded-[12px] shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden"
            >
              <div className="px-5 h-12 border-b border-[rgba(23,23,23,0.06)] flex items-center justify-between">
                <h2 className="text-[15px] font-medium text-[#171717]">{sec.title}</h2>
                <span className="text-xs font-mono tabular-nums text-[#737373]">{list.length}</span>
              </div>

              {list.length === 0 ? (
                <p className="px-5 py-6 text-[13px] text-[#737373]">No follow-ups due</p>
              ) : (
                <div className="divide-y divide-[rgba(23,23,23,0.06)]">
                  {list.map((item) => {
                    const lang = langOverride === "auto" ? item.lang : langOverride;
                    const text = buildWhatsAppMessage({
                      purpose: item.purpose,
                      firstName: item.fullName.split(" ")[0],
                      gymName,
                      lang,
                      endDate: item.endDate,
                      graceDeadline: item.graceDeadline,
                      duePaise: item.duePaise,
                    });
                    const url = buildWaMeUrl(item.phone, text);
                    const isSent = Boolean(logged[`${item.memberId}-${item.purpose}`]);

                    return (
                      <div
                        key={`${item.memberId}-${item.purpose}`}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-3 flex-wrap">
                            <span className="text-[14px] font-medium text-[#171717]">{item.fullName}</span>
                            <StatusPill state={item.state} label={item.label} compact />
                            {item.endDate && (
                              <span className="text-xs font-mono tabular-nums text-[#737373]">
                                Ends {formatDateShort(item.endDate)}
                              </span>
                            )}
                            {item.duePaise > 0 && sec.key === "DUES" && (
                              <span className="text-xs font-mono tabular-nums text-[#b45309]">
                                {formatINR(item.duePaise)} due
                              </span>
                            )}
                          </div>
                          {item.suppressed ? (
                            <p className="text-[13px] text-[#b91c1c]">{item.suppressionReason}</p>
                          ) : (
                            <p className="text-[13px] text-[#525252] max-w-2xl">{text}</p>
                          )}
                        </div>

                        {!item.suppressed && (
                          <button
                            onClick={() => logAndOpen(item, text, url)}
                            className={`btn-ease h-11 sm:h-9 px-4 sm:px-3.5 rounded-[8px] text-[14px] sm:text-[13px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer ${
                              isSent
                                ? "bg-[#f0fdf4] border border-[#bbf7d0] text-[#15803d]"
                                : "bg-[#00654f] hover:bg-[#00513f] text-white"
                            }`}
                          >
                            {isSent ? (
                              <>
                                <Check className="w-4 h-4" strokeWidth={1.5} />
                                <span>Sent</span>
                              </>
                            ) : (
                              <>
                                <MessageSquare className="w-4 h-4" strokeWidth={1.5} />
                                <span>WhatsApp</span>
                                <ArrowUpRight className="w-4 h-4 opacity-80" strokeWidth={1.5} />
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
