"use client";

import { Info } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

// Prominent demonstration-only disclaimer shown on both login and dashboard screens
export default function DisclaimerBanner({ compact = false }) {
  const { t } = useLanguage();

  return (
    <div
      role="note"
      className={`border-b border-amber-200/80 bg-gradient-to-r from-amber-50 via-brand-cream to-emerald-50/70 ${
        compact ? "px-4 py-2" : "px-4 py-2.5 sm:px-6"
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 text-center text-xs font-medium text-amber-950 sm:text-sm">
        <Info className="h-4 w-4 shrink-0 text-brand-saffron-dark" />
        <p>
          <span className="font-bold">{t("app.disclaimerTitle")}</span>{" "}
          {t("app.disclaimerText")}
        </p>
      </div>
    </div>
  );
}
