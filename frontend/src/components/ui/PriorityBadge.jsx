"use client";

import Badge from "./Badge";
import { PRIORITY_LABELS } from "@/lib/formatters";
import { useLanguage } from "@/context/LanguageContext";

// Displays pure rule-based priority badge (never AI-determined)
export default function PriorityBadge({ priority }) {
  const { lang } = useLanguage();
  const meta = PRIORITY_LABELS[priority] || PRIORITY_LABELS.NORMAL;

  return <Badge variant={meta.variant}>{lang === "mr" ? meta.mr : meta.en}</Badge>;
}
