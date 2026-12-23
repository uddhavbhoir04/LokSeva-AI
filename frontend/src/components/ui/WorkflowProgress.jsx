"use client";

import { STAGE_LABELS } from "@/lib/formatters";
import { useLanguage } from "@/context/LanguageContext";

// Visual 4-step workflow progress bar for income certificate applications
export default function WorkflowProgress({ currentStage, status, percent = 25 }) {
  const { lang } = useLanguage();
  const stageMeta = STAGE_LABELS[currentStage] || STAGE_LABELS.INITIAL_SCRUTINY;

  const barColor =
    status === "REJECTED"
      ? "bg-rose-500"
      : status === "RETURNED"
      ? "bg-amber-500"
      : status === "APPROVED"
      ? "bg-emerald-600"
      : "bg-brand-teal";

  return (
    <div className="min-w-[130px] space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700">
        <span className="truncate">
          {lang === "mr" ? stageMeta.mr : stageMeta.en}
        </span>
        <span className="shrink-0 text-[11px] text-slate-500">{percent}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
        />
      </div>
    </div>
  );
}
