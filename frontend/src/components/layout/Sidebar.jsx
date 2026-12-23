"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock3,
  FilePlus2,
  Files,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  Send,
  Users,
  X,
  XCircle,
} from "lucide-react";
import BrandLogo from "@/components/ui/BrandLogo";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";

const ROLE_MENUS = {
  JUNIOR: [
    { href: "/dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard },
    { href: "/applications/new", labelKey: "nav.newApplication", icon: FilePlus2 },
    { href: "/applications?view=mine", labelKey: "nav.myApplications", icon: Files },
    { href: "/applications?stage=CLERK_REVIEW&status=PENDING", labelKey: "nav.pendingReview", icon: Clock3 },
    { href: "/applications?status=RETURNED", labelKey: "nav.returnedApplications", icon: RotateCcw },
    { href: "/applications?view=forwarded", labelKey: "nav.forwardedApplications", icon: Send },
  ],
  SENIOR: [
    { href: "/dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard },
    { href: "/applications?stage=DETAILED_VERIFICATION&status=PENDING", labelKey: "nav.pendingVerification", icon: Clock3 },
    { href: "/applications?view=mine", labelKey: "nav.myApplications", icon: Files },
    { href: "/applications?view=junior", labelKey: "nav.juniorApplications", icon: Users },
    { href: "/applications?status=RETURNED", labelKey: "nav.returnedApplications", icon: RotateCcw },
    { href: "/applications?view=forwarded", labelKey: "nav.forwardedApplications", icon: Send },
  ],
  MAIN: [
    { href: "/dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard },
    { href: "/applications", labelKey: "nav.applications", icon: Files },
    { href: "/applications?stage=FINAL_REVIEW&status=PENDING", labelKey: "nav.pendingDecisions", icon: Clock3 },
    { href: "/dashboard#workload", labelKey: "nav.officerWorkload", icon: Users },
    { href: "/applications?status=APPROVED", labelKey: "nav.approvedApplications", icon: CheckCircle2 },
    { href: "/applications?status=REJECTED", labelKey: "nav.rejectedApplications", icon: XCircle },
    { href: "/applications?status=RETURNED", labelKey: "nav.returnedApplications", icon: RotateCcw },
    { href: "/applications?priority=OVERDUE", labelKey: "nav.overdueApplications", icon: AlertCircle },
  ],
};

function SidebarInner({ isOpen, onClose }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { lang, t } = useLanguage();
  const { user, logout } = useAuth();

  const roleKey =
    user?.role === "CLERK"
      ? "JUNIOR"
      : user?.role === "SENIOR_CLERK"
      ? "SENIOR"
      : user?.role === "APPROVING_OFFICER"
      ? "MAIN"
      : user?.role || "JUNIOR";

  const items = ROLE_MENUS[roleKey] || ROLE_MENUS.JUNIOR;
  const currentQuery = searchParams.toString();
  const currentFull = currentQuery ? `${pathname}?${currentQuery}` : pathname;

  const displayName = user
    ? lang === "mr"
      ? user.fullNameMr
      : user.fullNameEn
    : "";

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[2px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-68 flex-col border-r border-teal-100 bg-white shadow-lg transition-transform duration-200 lg:static lg:z-auto lg:w-64 lg:translate-x-0 lg:shadow-none ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-20 items-center justify-between border-b border-slate-100 px-5">
          <Link href="/dashboard" onClick={onClose}>
            <BrandLogo />
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.closeMenu")}
            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === currentFull ||
              (item.href === "/applications" && currentFull === "/applications");

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-brand-teal text-white shadow-sm"
                    : "text-slate-700 hover:bg-teal-50/80 hover:text-brand-teal"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? "text-amber-300" : "text-slate-400"
                  }`}
                />
                <span className="truncate">{t(item.labelKey)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="mb-3 rounded-xl bg-gradient-to-br from-teal-50 via-white to-violet-50/60 p-3 ring-1 ring-teal-100">
            <p className="truncate text-sm font-bold text-slate-900">
              {displayName}
            </p>
            {user && (
              <p className="text-xs font-semibold text-brand-teal">
                {t(`roles.${roleKey}`)}
              </p>
            )}
            {user?.office?.code && (
              <p className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span className="truncate">{user.office.code}</span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              logout();
            }}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-brand-teal"
          >
            <LogOut className="h-4 w-4" />
            {t("common.logout")}
          </button>
        </div>
      </aside>
    </>
  );
}

export default function Sidebar(props) {
  return (
    <Suspense fallback={<div className="hidden w-64 border-r border-teal-100 bg-white lg:block" />}>
      <SidebarInner {...props} />
    </Suspense>
  );
}
