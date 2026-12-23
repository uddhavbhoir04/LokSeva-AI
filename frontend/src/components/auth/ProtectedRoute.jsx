"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";

export default function ProtectedRoute({ children, allowedRoles = null }) {
  const router = useRouter();
  const { user, loading, isAuthenticated } = useAuth();
  const { t } = useLanguage();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [loading, isAuthenticated, router]);

  if (loading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-app-gradient px-4">
        <Loader2 className="h-8 w-8 animate-spin text-brand-teal" />
        <p className="text-sm font-semibold text-slate-700">
          {t("errors.checkingSession")}
        </p>
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-brand-cream p-8 text-center shadow-card">
        <p className="text-sm font-bold text-slate-900">
          {t("errors.accessDenied")}
        </p>
      </div>
    );
  }

  return children;
}
