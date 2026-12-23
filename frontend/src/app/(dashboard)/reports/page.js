"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  Clock3,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  Timer,
} from "lucide-react";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { fetchImpactMetrics } from "@/lib/api";
import { STAGE_LABELS } from "@/lib/formatters";

function formatHours(val, lang) {
  if (val === null || val === undefined) {
    return lang === "mr" ? "माहिती अपुरी" : "N/A";
  }
  return lang === "mr" ? `${val} तास` : `${val} hrs`;
}

function ReportsContent() {
  const { token, user } = useAuth();
  const { lang } = useLanguage();

  const [days, setDays] = useState("all");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadMetrics = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetchImpactMetrics(token, days);
      setData(res);
    } catch (err) {
      setError(
        err.message ||
          (lang === "mr"
            ? "आकडेवारी लोड करताना त्रुटी आली."
            : "Failed to load impact metrics.")
      );
    } finally {
      setLoading(false);
    }
  }, [token, days, lang]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  const m = data?.metrics;
  const stageHours = m?.averageStageHours || {};
  const maxStageHrs = Math.max(
    1,
    ...Object.values(stageHours).map((v) => Number(v) || 0)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          lang === "mr"
            ? "प्रभाव मोजमाप व अहवाल"
            : "Impact Metrics & Reports"
        }
        subtitle={
          user?.office
            ? `${user.office.code} • ${
                lang === "mr" ? user.office.nameMr : user.office.nameEn
              }`
            : undefined
        }
        badge={
          data?.dateRange ? (
            <Badge variant="teal">
              {data.dateRange.from || "—"} → {data.dateRange.to}
            </Badge>
          ) : null
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={days}
              onChange={(e) => setDays(e.target.value)}
              aria-label={lang === "mr" ? "कालावधी निवडा" : "Select date range"}
              className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800"
            >
              <option value="all">
                {lang === "mr" ? "संपूर्ण कालावधी" : "All Time"}
              </option>
              <option value="30">
                {lang === "mr" ? "मागील ३० दिवस" : "Last 30 Days"}
              </option>
              <option value="90">
                {lang === "mr" ? "मागील ९० दिवस" : "Last 90 Days"}
              </option>
            </select>
            <Button variant="outline" size="sm" onClick={loadMetrics}>
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              {lang === "mr" ? "ताजे करा" : "Refresh"}
            </Button>
          </div>
        }
      />

      {/* Honesty Notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-brand-cream px-4 py-3 text-sm font-medium text-amber-950">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-saffron-dark" />
        <p>
          {lang === "mr"
            ? "सूचना: येथे कोणतीही काल्पनिक वेळ बचत दाखवलेली नाही. सर्व आकडेवारी आपल्या कार्यालयातील प्रत्यक्ष डेटाबेस नोंदींवर आधारित आहे."
            : "Note: No fabricated time savings are displayed. Every metric is computed directly from live database records for your office."}
        </p>
      </div>

      {loading ? (
        <Card>
          <div className="flex justify-center py-14">
            <Loader2 className="h-8 w-8 animate-spin text-brand-teal" />
          </div>
        </Card>
      ) : error ? (
        <Card className="border-rose-200 bg-rose-50/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-rose-800">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="outline" size="sm" onClick={loadMetrics}>
              {lang === "mr" ? "पुन्हा प्रयत्न करा" : "Retry"}
            </Button>
          </div>
        </Card>
      ) : m ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              label={
                lang === "mr"
                  ? "सरासरी प्रक्रिया वेळ"
                  : "Avg Processing Time"
              }
              value={formatHours(m.averageProcessingHours, lang)}
              note={
                lang === "mr"
                  ? `पूर्ण झालेले अर्ज: ${m.completedCount}`
                  : `Completed applications: ${m.completedCount}`
              }
              icon={Timer}
              tone="teal"
            />
            <StatCard
              label={
                lang === "mr"
                  ? "मध्यम प्रक्रिया वेळ (Median)"
                  : "Median Processing Time"
              }
              value={formatHours(m.medianProcessingHours, lang)}
              note={
                lang === "mr"
                  ? "५०% पूर्ण अर्जांचा वेळ"
                  : "50th percentile of completed cases"
              }
              icon={Clock3}
              tone="sky"
            />
            <StatCard
              label={lang === "mr" ? "प्रलंबित अर्ज" : "Pending Applications"}
              value={m.pendingCount}
              note={
                lang === "mr"
                  ? `एकूण अर्ज: ${m.totalApplications}`
                  : `Total in range: ${m.totalApplications}`
              }
              icon={Clock3}
              tone="teal"
            />
            <StatCard
              label={
                lang === "mr"
                  ? "मुदत उलटलेल्या अर्जांची टक्केवारी"
                  : "Overdue Percentage"
              }
              value={`${m.overduePercentage}%`}
              note={
                lang === "mr"
                  ? `${m.overdueCount} / ${m.actionableCount} सक्रिय अर्ज`
                  : `${m.overdueCount} of ${m.actionableCount} active cases`
              }
              icon={AlertTriangle}
              tone="saffron"
            />
            <StatCard
              label={
                lang === "mr" ? "परत पाठवलेले प्रमाण" : "Returned Rate"
              }
              value={`${m.returnedRate}%`}
              note={
                lang === "mr"
                  ? `${m.returnedCount} / ${m.totalApplications} अर्ज`
                  : `${m.returnedCount} of ${m.totalApplications} cases`
              }
              icon={RotateCcw}
              tone="saffron"
            />
            <StatCard
              label={
                lang === "mr" ? "AI सहाय्य वापर संख्या" : "AI Assistance Usage"
              }
              value={m.aiUsage.total}
              note={
                lang === "mr"
                  ? `Gemini: ${m.aiUsage.gemini} • फॉलबॅक: ${m.aiUsage.ruleBasedFallback}`
                  : `Gemini: ${m.aiUsage.gemini} • Fallback: ${m.aiUsage.ruleBasedFallback}`
              }
              icon={Bot}
              tone="emerald"
            />
          </div>

          {/* Stage-wise Average Duration */}
          <Card
            title={
              lang === "mr"
                ? "प्रत्येक टप्प्यावरील सरासरी वेळ"
                : "Average Time Spent per Workflow Stage"
            }
            subtitle={
              lang === "mr"
                ? "अपरिवर्तनीय इतिहास नोंदींच्या वेळेवरून मोजले"
                : "Derived from consecutive immutable workflow_history timestamps"
            }
          >
            <div className="space-y-4">
              {["CLERK_REVIEW", "DETAILED_VERIFICATION", "FINAL_REVIEW"].map(
                (stageKey) => {
                  const val = stageHours[stageKey];
                  const pct =
                    val !== null && val !== undefined
                      ? Math.round((val / maxStageHrs) * 100)
                      : 0;
                  const label = STAGE_LABELS[stageKey];
                  return (
                    <div key={stageKey} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm font-semibold">
                        <span className="text-slate-800">
                          {lang === "mr" ? label.mr : label.en}
                        </span>
                        <span className="text-brand-teal">
                          {formatHours(val, lang)}
                        </span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-brand-teal"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </Card>

          {/* Formulas Explanation */}
          <Card
            title={
              lang === "mr"
                ? "मोजमापाची सूत्रे (Formulas)"
                : "Metric Formulas & Definitions"
            }
          >
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {Object.entries(data.formulas || {}).map(([key, text]) => (
                <div
                  key={key}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                >
                  <dt className="font-bold text-slate-900">{key}</dt>
                  <dd className="mt-1 text-slate-600">{text}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </>
      ) : null}
    </div>
  );
}

export default function ReportsPage() {
  return (
    <ProtectedRoute allowedRoles={["SENIOR_CLERK", "APPROVING_OFFICER"]}>
      <ReportsContent />
    </ProtectedRoute>
  );
}
