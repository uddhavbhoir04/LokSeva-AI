"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  History,
  Loader2,
  UserCheck,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { fetchApplicationById } from "@/lib/api";
import {
  ACTION_LABELS,
  ROLE_LABELS,
  STAGE_LABELS,
  formatDateTimeShort,
} from "@/lib/formatters";

export default function ApplicationHistoryPage() {
  const params = useParams();
  const appId = params?.id;
  const { token } = useAuth();
  const { lang } = useLanguage();

  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDetail = useCallback(async () => {
    if (!token || !appId) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetchApplicationById(token, appId);
      setApp(res.data);
    } catch (err) {
      setError(err.message || "Unable to load history");
    } finally {
      setLoading(false);
    }
  }, [token, appId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  // Merge immutable officer workflow events & AI assistance notes chronologically
  // with unmistakable visual distinction between official actions and AI suggestions.
  const timeline = useMemo(() => {
    if (!app) return [];

    const officerEvents = (app.workflowHistory || []).map((h) => ({
      id: `wf-${h.id}`,
      kind: "OFFICER_ACTION",
      timestamp: h.createdAt,
      title: ACTION_LABELS[h.actionName]?.[lang] || h.actionName,
      actorName: h.actor
        ? lang === "mr"
          ? h.actor.fullNameMr
          : h.actor.fullNameEn
        : lang === "mr"
        ? "प्रणाली"
        : "System",
      actorRole: ROLE_LABELS[h.actorRole]?.[lang] || h.actorRole,
      stageTransition: `${
        h.fromStage ? STAGE_LABELS[h.fromStage]?.[lang] || h.fromStage : "—"
      } → ${STAGE_LABELS[h.toStage]?.[lang] || h.toStage}`,
      statusTransition: `${h.fromStatus || "—"} → ${h.toStatus}`,
      comment: h.commentMr || "",
    }));

    const aiEvents = (app.aiAssistanceLogs || []).map((note) => ({
      id: `ai-${note.id}`,
      kind: "AI_SUGGESTION",
      timestamp: note.createdAt,
      title:
        lang === "mr"
          ? "AI सहाय्य सूचना (अधिकृत कृती नाही)"
          : "AI Assistance Suggestion (Not Official Action)",
      modelName: note.modelName || "demo",
      isFallback: Boolean(note.isFallback),
      comment: note.responseMr || "",
    }));

    return [...officerEvents, ...aiEvents].sort(
      (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
  }, [app, lang]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          lang === "mr"
            ? `संपूर्ण कालक्रमानुसार इतिहास ${
                app ? `— ${app.applicationNumber}` : ""
              }`
            : `Complete Chronological History ${
                app ? `— ${app.applicationNumber}` : ""
              }`
        }
        subtitle={
          lang === "mr"
            ? "अर्ज नोंदणी, कागदपत्रे, अधिकारी तपासणी, परत/पुन्हा सादर, AI सूचना व अंतिम निर्णय"
            : "Creation, documents, officer reviews, returns, resubmissions, AI suggestions, and final decisions"
        }
        action={
          <Link href={appId ? `/applications/${appId}` : "/applications"}>
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              {lang === "mr" ? "अर्जाकडे परत जा" : "Back to Application"}
            </Button>
          </Link>
        }
      />

      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-xs font-semibold">
        <span className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-brand-teal">
          <UserCheck className="h-4 w-4" />
          {lang === "mr"
            ? "अधिकृत अधिकारी कृती (अपरिवर्तनीय नोंद)"
            : "Official Officer Action (Immutable)"}
        </span>
        <span className="inline-flex items-center gap-2 rounded-full border-2 border-dashed border-violet-300 bg-violet-50 px-3 py-1.5 text-violet-800">
          <Bot className="h-4 w-4" />
          {lang === "mr"
            ? "AI सहाय्य सूचना (अधिकृत कृती नाही)"
            : "AI Suggestion (Not an Official Action)"}
        </span>
      </div>

      {loading ? (
        <Card>
          <div className="flex justify-center py-14">
            <Loader2 className="h-8 w-8 animate-spin text-brand-teal" />
          </div>
        </Card>
      ) : error ? (
        <Card className="border-rose-200 bg-rose-50/60">
          <div className="flex items-center gap-2 text-sm font-semibold text-rose-800">
            <AlertCircle className="h-5 w-5" />
            <span>{error}</span>
          </div>
        </Card>
      ) : (
        <Card>
          <ol className="relative space-y-4 border-l-2 border-slate-200 pl-6">
            {timeline.map((ev) => {
              const isAi = ev.kind === "AI_SUGGESTION";
              return (
                <li
                  key={ev.id}
                  className={`relative rounded-2xl p-4 ${
                    isAi
                      ? "border-2 border-dashed border-violet-300 bg-gradient-to-br from-violet-50/70 to-white"
                      : "border border-teal-200 bg-white shadow-sm"
                  }`}
                >
                  <span
                    className={`absolute -left-[33px] top-5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white ${
                      isAi ? "bg-violet-500" : "bg-brand-teal"
                    }`}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {isAi ? (
                        <Bot className="h-4 w-4 text-violet-700" />
                      ) : (
                        <History className="h-4 w-4 text-brand-teal" />
                      )}
                      <span
                        className={`text-sm font-bold ${
                          isAi ? "text-violet-900" : "text-slate-900"
                        }`}
                      >
                        {ev.title}
                      </span>
                      <Badge variant={isAi ? "info" : "teal"}>
                        {isAi
                          ? ev.isFallback
                            ? "FALLBACK"
                            : ev.modelName
                          : lang === "mr"
                          ? "अधिकारी कृती"
                          : "Officer"}
                      </Badge>
                    </div>
                    <span className="text-xs font-medium text-slate-500">
                      {formatDateTimeShort(ev.timestamp)}
                    </span>
                  </div>

                  {!isAi && (
                    <p className="mt-1.5 text-xs font-semibold text-slate-700">
                      {ev.actorName} ({ev.actorRole}) • {ev.stageTransition} •{" "}
                      {ev.statusTransition}
                    </p>
                  )}

                  {ev.comment && (
                    <p className="mt-2 text-sm leading-relaxed text-slate-800">
                      {ev.comment}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </Card>
      )}
    </div>
  );
}
