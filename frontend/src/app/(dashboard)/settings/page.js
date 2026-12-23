"use client";

import { Settings } from "lucide-react";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import LanguageToggle from "@/components/ui/LanguageToggle";
import PageHeader from "@/components/ui/PageHeader";
import { useLanguage } from "@/context/LanguageContext";

export default function SettingsPage() {
  const { t } = useLanguage();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("pages.settings.title")}
        subtitle={t("pages.settings.subtitle")}
      />

      <Card
        title={t("common.language")}
        subtitle={`${t("common.marathi")} / ${t("common.english")}`}
        action={<LanguageToggle />}
      >
        <p className="text-sm text-slate-600">{t("app.disclaimerText")}</p>
      </Card>

      <EmptyState
        icon={Settings}
        title={t("pages.settings.emptyTitle")}
        description={t("pages.settings.emptyDesc")}
      />
    </div>
  );
}
