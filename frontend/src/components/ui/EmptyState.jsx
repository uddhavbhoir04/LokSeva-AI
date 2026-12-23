"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import Button from "./Button";
import Badge from "./Badge";
import { useLanguage } from "@/context/LanguageContext";

// Clean placeholder block used for Phase 1 pages before business logic is added
export default function EmptyState({
  icon: Icon,
  title,
  description,
  showBackButton = true,
}) {
  const { t } = useLanguage();

  return (
    <div className="rounded-2xl border border-dashed border-teal-200 bg-gradient-to-br from-white via-brand-mint-soft/70 to-brand-cream/50 p-8 text-center shadow-card sm:p-12">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-brand-teal ring-1 ring-teal-200/70">
        {Icon && <Icon className="h-8 w-8" />}
      </div>

      <div className="mt-4 flex justify-center">
        <Badge variant="pending">{t("common.comingSoon")}</Badge>
      </div>

      <h3 className="mt-4 text-xl font-bold text-slate-900">{title}</h3>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
        {description}
      </p>

      {showBackButton && (
        <div className="mt-6 flex justify-center">
          <Link href="/dashboard">
            <Button variant="secondary" size="md">
              <ArrowLeft className="h-4 w-4" />
              {t("common.backToDashboard")}
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}
