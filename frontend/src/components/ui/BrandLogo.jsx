"use client";

import { FileCheck2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

// Independent brand mark (NO official government emblem)
export default function BrandLogo({ compact = false, inverted = false }) {
  const { t } = useLanguage();

  return (
    <div className="flex items-center gap-3">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ${
          inverted
            ? "bg-white/15 text-white ring-1 ring-white/25"
            : "bg-gradient-to-br from-brand-teal to-teal-600 text-white"
        }`}
      >
        <FileCheck2 className="h-5 w-5" strokeWidth={2.2} />
      </div>

      {!compact && (
        <div className="min-w-0 leading-tight">
          <div
            className={`truncate text-base font-bold tracking-tight ${
              inverted ? "text-white" : "text-slate-900"
            }`}
          >
            {t("app.name")}
          </div>
          <div
            className={`truncate text-[11px] font-medium ${
              inverted ? "text-teal-100" : "text-brand-teal"
            }`}
          >
            {t("app.demoBadge")}
          </div>
        </div>
      )}
    </div>
  );
}
