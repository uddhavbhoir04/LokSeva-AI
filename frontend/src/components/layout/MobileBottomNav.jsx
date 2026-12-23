"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FilePlus2, Files, LayoutDashboard } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";

const ALL_ROLES = ["JUNIOR", "SENIOR", "MAIN", "CLERK", "SENIOR_CLERK", "APPROVING_OFFICER"];

const MOBILE_NAV = [
  {
    href: "/dashboard",
    labelKey: "nav.homeMobile",
    icon: LayoutDashboard,
    roles: ALL_ROLES,
  },
  {
    href: "/applications",
    labelKey: "nav.appsMobile",
    icon: Files,
    roles: ALL_ROLES,
  },
  {
    href: "/applications/new",
    labelKey: "nav.newMobile",
    icon: FilePlus2,
    roles: ["JUNIOR", "CLERK"],
  },
];

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { t } = useLanguage();

  const items = user
    ? MOBILE_NAV.filter((i) => i.roles.includes(user.role))
    : [];
  if (items.length === 0) return null;

  return (
    <nav
      aria-label={t("nav.dashboard")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-teal-100 bg-white/95 backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-flow-col">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/applications"
              ? pathname === "/applications" ||
                (pathname.startsWith("/applications/") &&
                  pathname !== "/applications/new")
              : pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-[58px] flex-col items-center justify-center gap-1 px-2 py-2 text-xs font-bold transition-colors ${
                isActive ? "text-brand-teal" : "text-slate-600"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{t(item.labelKey)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
