"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { fetchApplications } from "@/lib/api";
import { formatCurrencyINR, formatDateShort } from "@/lib/formatters";

const STATUS_VARIANT = {
  PENDING: "pending",
  IN_REVIEW: "pending",
  RETURNED: "info",
  APPROVED: "approved",
  REJECTED: "rejected",
};

const PRIORITY_VARIANT = {
  OVERDUE: "rejected",
  URGENT: "pending",
  NORMAL: "teal",
  RETURNED: "info",
  COMPLETED: "approved",
};

function ApplicationsListInner() {
  const { lang, t } = useLanguage();
  const { token, user } = useAuth();
  const searchParams = useSearchParams();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState(searchParams.get("stage") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "");
  const [view, setView] = useState(searchParams.get("view") || "");
  const [priority, setPriority] = useState(searchParams.get("priority") || "");
  const [page, setPage] = useState(1);

  // Sync filters when user clicks a role-based sidebar query link
  useEffect(() => {
    setStage(searchParams.get("stage") || "");
    setStatus(searchParams.get("status") || "");
    setView(searchParams.get("view") || "");
    setPriority(searchParams.get("priority") || "");
    setPage(1);
  }, [searchParams]);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadList = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const result = await fetchApplications(token, {
        search,
        stage,
        status,
        view,
        priority,
        page,
        limit: 10,
      });
      setItems(result.data || []);
      setPagination(
        result.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 }
      );
    } catch (_err) {
      setError(t("errors.generic"));
    } finally {
      setLoading(false);
    }
  }, [token, search, stage, status, view, priority, page, t]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function resetFilters() {
    setSearchInput("");
    setSearch("");
    setStage("");
    setStatus("");
    setPage(1);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("applications.title")}
        subtitle={t("applications.subtitle")}
        action={
          user?.role === "JUNIOR" || user?.role === "CLERK" ? (
            <Link href="/applications/new">
              <Button variant="primary" size="md">
                <FilePlus2 className="h-5 w-5" />
                {t("dashboard.newAppButton")}
              </Button>
            </Link>
          ) : null
        }
      />

      <Card>
        <form onSubmit={handleSearchSubmit} className="space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t("applications.searchPlaceholder")}
                aria-label={t("applications.searchPlaceholder")}
                className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-teal focus:outline-none"
              />
            </div>
            <Button type="submit" variant="primary" size="md">
              <Search className="h-4 w-4" />
              {t("common.search")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={resetFilters}
            >
              <RotateCcw className="h-4 w-4" />
              {t("common.reset")}
            </Button>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <select
              value={stage}
              onChange={(e) => {
                setStage(e.target.value);
                setPage(1);
              }}
              aria-label={t("applications.allStages")}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-800"
            >
              <option value="">{t("applications.allStages")}</option>
              <option value="CLERK_REVIEW">{t("stages.PRIMARY_REVIEW")}</option>
              <option value="DETAILED_VERIFICATION">
                {t("stages.VERIFICATION")}
              </option>
              <option value="FINAL_REVIEW">{t("stages.FINAL_REVIEW")}</option>
              <option value="COMPLETED">{t("stages.COMPLETED")}</option>
            </select>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label={t("applications.allStatuses")}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-800"
            >
              <option value="">{t("applications.allStatuses")}</option>
              <option value="PENDING">{t("statuses.PENDING")}</option>
              <option value="RETURNED">{t("statuses.RETURNED")}</option>
              <option value="APPROVED">{t("statuses.APPROVED")}</option>
              <option value="REJECTED">{t("statuses.REJECTED")}</option>
            </select>
          </div>
        </form>
      </Card>

      <Card bodyClassName="p-0 sm:p-0">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12">
            <Loader2 className="h-7 w-7 animate-spin text-brand-teal" />
            <p className="text-sm font-semibold text-slate-600">
              {t("common.loading")}
            </p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 p-8 text-center">
            <AlertCircle className="h-7 w-7 text-rose-600" />
            <p className="text-sm font-semibold text-rose-800">{error}</p>
            <Button variant="outline" size="sm" onClick={loadList}>
              <RefreshCw className="h-4 w-4" />
              {t("common.retry")}
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-bold text-slate-700">
              {t("applications.emptyTitle")}
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={resetFilters}
            >
              {t("applications.clearFilters")}
            </Button>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold text-slate-500">
                    <th className="px-5 py-3">
                      {t("applications.table.appNumber")}
                    </th>
                    <th className="px-5 py-3">
                      {t("applications.table.applicant")}
                    </th>
                    <th className="px-5 py-3">
                      {t("applications.table.village")}
                    </th>
                    <th className="px-5 py-3">
                      {t("applications.table.income")}
                    </th>
                    <th className="px-5 py-3">
                      {t("applications.table.dueDate")}
                    </th>
                    <th className="px-5 py-3">
                      {t("applications.table.stage")}
                    </th>
                    <th className="px-5 py-3">
                      {t("applications.table.status")}
                    </th>
                    <th className="px-5 py-3">
                      {t("applications.table.priority")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((app) => (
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
                      <td className="px-5 py-3.5 font-medium text-slate-800">
                        {formatCurrencyINR(app.annualIncome)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {formatDateShort(app.dueDate)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {t(`stages.${app.currentStage}`)}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant={STATUS_VARIANT[app.status] || "info"}>
                          {t(`statuses.${app.status}`)}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge
                          variant={PRIORITY_VARIANT[app.priority] || "teal"}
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
              {items.map((app) => (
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
                        {formatCurrencyINR(app.annualIncome)}
                      </p>
                    </div>
                    <Badge variant={STATUS_VARIANT[app.status] || "info"}>
                      {t(`statuses.${app.status}`)}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>{t(`stages.${app.currentStage}`)}</span>
                    <Badge variant={PRIORITY_VARIANT[app.priority] || "teal"}>
                      {t(`priorities.${app.priority}`)}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5">
              <p className="text-xs font-semibold text-slate-600 sm:text-sm">
                {t("common.pageInfo", {
                  page: pagination.page,
                  totalPages: pagination.totalPages,
                  total: pagination.total,
                })}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  {t("common.prev")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(pagination.totalPages, p + 1))
                  }
                >
                  {t("common.next")}
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

export default function ApplicationsPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-12"><Loader2 className="h-7 w-7 animate-spin text-brand-teal" /></div>}>
      <ApplicationsListInner />
    </Suspense>
  );
}
