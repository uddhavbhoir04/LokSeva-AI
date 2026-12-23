"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  FilePlus2,
  Files,
  Loader2,
  RefreshCw,
  RotateCcw,
  XCircle,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { fetchDashboard } from "@/lib/api";
import { formatDateShort } from "@/lib/formatters";

const PRIORITY_VARIANT = {
  OVERDUE: "rejected",
  URGENT: "pending",
  NORMAL: "teal",
  RETURNED: "info",
  COMPLETED: "approved",
};

export default function DashboardPage() {
  const { lang, t } = useLanguage();
  const { token, user } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const result = await fetchDashboard(token);
      setData(result);
    } catch (_err) {
      setError(t("errors.generic"));
    } finally {
      setLoading(false);
    }
  }, [token, t]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function formatRemaining(app) {
    if (app.remainingDays === null || app.remainingDays === undefined) {
      return "—";
    }
    if (app.remainingDays < 0) {
      return t("common.daysOverdue", { n: Math.abs(app.remainingDays) });
    }
    if (app.remainingDays === 0) {
      return t("common.dueToday");
    }
    return t("common.daysLeft", { n: app.remainingDays });
  }

  const metrics = data?.metrics;
  const actionable = data?.actionableApplications || [];
  const serviceDays = data?.slaConfig?.defaultServiceDays || 15;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("dashboard.title")}
        subtitle={
          user?.office
            ? lang === "mr"
              ? user.office.nameMr
              : user.office.nameEn
            : t("dashboard.subtitle")
        }
        badge={
          <Badge variant="teal">
            {t("dashboard.serviceLimitBadge", { days: serviceDays })}
          </Badge>
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadDashboard}>
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              {t("common.refresh")}
            </Button>
            {(user?.role === "JUNIOR" || user?.role === "CLERK") && (
              <Link href="/applications/new">
                <Button variant="primary" size="md">
                  <FilePlus2 className="h-5 w-5" />
                  {t("dashboard.newAppButton")}
                </Button>
              </Link>
            )}
          </div>
        }
      />

      {loading ? (
        <Card>
          <div className="flex flex-col items-center justify-center gap-2 py-12">
            <Loader2 className="h-7 w-7 animate-spin text-brand-teal" />
            <p className="text-sm font-semibold text-slate-600">
              {t("common.loading")}
            </p>
          </div>
        </Card>
      ) : error ? (
        <Card className="border-rose-200 bg-rose-50/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-rose-800">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="outline" size="sm" onClick={loadDashboard}>
              <RefreshCw className="h-4 w-4" />
              {t("common.retry")}
            </Button>
          </div>
        </Card>
      ) : metrics ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            <StatCard
              label={t("dashboard.stats.total")}
              value={metrics.totalApplications}
              icon={Files}
              tone="teal"
            />
            <StatCard
              label={t("dashboard.stats.pending")}
              value={metrics.pendingApplications}
              icon={Clock3}
              tone="sky"
            />
            <StatCard
              label={t("dashboard.stats.approved")}
              value={metrics.approvedCount}
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              label={t("dashboard.stats.rejected")}
              value={metrics.rejectedCount || 0}
              icon={XCircle}
              tone="saffron"
            />
            <StatCard
              label={t("dashboard.stats.returned")}
              value={metrics.returnedCount}
              icon={RotateCcw}
              tone="teal"
            />
            <StatCard
              label={t("dashboard.stats.overdue")}
              value={metrics.overdueCount}
              icon={AlertCircle}
              tone="saffron"
            />
            <StatCard
              label={t("dashboard.stats.immediate")}
              value={metrics.immediateAttentionCount}
              icon={AlertTriangle}
              tone="saffron"
            />
          </div>

          {/* Officer-wise Pending Workload Table (MAIN officer only) */}
          {data?.role === "MAIN" && (data?.officerWorkload || []).length > 0 && (
            <Card
              title={t("nav.officerWorkload")}
              bodyClassName="p-0 sm:p-0"
            >
              <div id="workload" className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold text-slate-500">
                      <th className="px-5 py-3">{t("dashboard.table.applicant")}</th>
                      <th className="px-5 py-3">{t("roles.MAIN")}</th>
                      <th className="px-5 py-3">{t("dashboard.stats.pending")}</th>
                      <th className="px-5 py-3">{t("dashboard.stats.overdue")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.officerWorkload.map((o) => (
                      <tr key={o.id} className="hover:bg-teal-50/40">
                        <td className="px-5 py-3 font-semibold text-slate-900">
                          {lang === "mr" ? o.fullNameMr : o.fullNameEn}
                        </td>
                        <td className="px-5 py-3">
                          <Badge variant="teal">{t(`roles.${o.role}`)}</Badge>
                        </td>
                        <td className="px-5 py-3 font-bold text-slate-800">
                          {o.pendingCount}
                        </td>
                        <td className="px-5 py-3 font-bold text-rose-700">
                          {o.overdueCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          <Card
            title={t("dashboard.actionableTitle")}
            subtitle={t("dashboard.actionableSubtitle")}
            action={
              <Link href="/applications">
                <Button variant="secondary" size="sm">
                  {t("common.viewAll")}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            }
            bodyClassName="p-0 sm:p-0"
          >
            {actionable.length === 0 ? (
              <p className="p-8 text-center text-sm font-medium text-slate-500">
                {t("dashboard.emptyActionable")}
              </p>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[740px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold text-slate-500">
                        <th className="px-5 py-3">
                          {t("dashboard.table.appNumber")}
                        </th>
                        <th className="px-5 py-3">
                          {t("dashboard.table.applicant")}
                        </th>
                        <th className="px-5 py-3">
                          {t("dashboard.table.village")}
                        </th>
                        <th className="px-5 py-3">
                          {t("dashboard.table.stage")}
                        </th>
                        <th className="px-5 py-3">
                          {t("dashboard.table.dueDate")}
                        </th>
                        <th className="px-5 py-3">
                          {t("dashboard.table.remaining")}
                        </th>
                        <th className="px-5 py-3">
                          {t("dashboard.table.priority")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {actionable.map((app) => (
                        <tr
                          key={app.id}
                          className="transition-colors hover:bg-teal-50/40"
                        >
                          <td className="px-5 py-3.5">
                            <Link
                              href={`/applications/${app.id}`}
                              className="font-bold text-brand-teal hover:underline"
                            >
                              {app.applicationNumber}
                            </Link>
                          </td>
                          <td className="px-5 py-3.5 font-semibold text-slate-900">
                            {lang === "mr"
                              ? app.applicantNameMr
                              : app.applicantNameEn}
                          </td>
                          <td className="px-5 py-3.5 text-slate-600">
                            {lang === "mr" ? app.villageMr : app.villageEn}
                          </td>
                          <td className="px-5 py-3.5 text-slate-700">
                            {t(`stages.${app.currentStage}`)}
                          </td>
                          <td className="px-5 py-3.5 text-slate-700">
                            {formatDateShort(app.dueDate)}
                          </td>
                          <td
                            className={`px-5 py-3.5 text-xs font-bold ${
                              app.isOverdue
                                ? "text-rose-700"
                                : app.isImmediateAttention
                                ? "text-amber-700"
                                : "text-slate-700"
                            }`}
                          >
                            {formatRemaining(app)}
                          </td>
                          <td className="px-5 py-3.5">
                            <Badge
                              variant={
                                PRIORITY_VARIANT[app.priority] || "teal"
                              }
                            >
                              {t(`priorities.${app.priority}`)}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="divide-y divide-slate-100 md:hidden">
                  {actionable.map((app) => (
                    <Link
                      key={app.id}
                      href={`/applications/${app.id}`}
                      className="block space-y-2 p-4 hover:bg-teal-50/40"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-brand-teal">
                            {app.applicationNumber}
                          </p>
                          <p className="text-sm font-bold text-slate-900">
                            {lang === "mr"
                              ? app.applicantNameMr
                              : app.applicantNameEn}
                          </p>
                          <p className="text-xs text-slate-600">
                            {lang === "mr" ? app.villageMr : app.villageEn} •{" "}
                            {t(`stages.${app.currentStage}`)}
                          </p>
                        </div>
                        <Badge
                          variant={PRIORITY_VARIANT[app.priority] || "teal"}
                        >
                          {t(`priorities.${app.priority}`)}
                        </Badge>
                      </div>
                      <p
                        className={`text-xs font-bold ${
                          app.isOverdue ? "text-rose-700" : "text-amber-700"
                        }`}
                      >
                        {formatRemaining(app)}
                      </p>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}
