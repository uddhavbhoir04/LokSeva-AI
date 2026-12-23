"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Layers,
  Loader2,
  Lock,
  Mail,
  Sparkles,
} from "lucide-react";
import BrandLogo from "@/components/ui/BrandLogo";
import Button from "@/components/ui/Button";
import DisclaimerBanner from "@/components/ui/DisclaimerBanner";
import Input from "@/components/ui/Input";
import LanguageToggle from "@/components/ui/LanguageToggle";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";

const DEMO_ACCOUNTS = [
  { email: "junior1.shirur@lokseva.example", role: "JUNIOR" },
  { email: "senior1.shirur@lokseva.example", role: "SENIOR" },
  { email: "main.shirur@lokseva.example", role: "MAIN" },
];

export default function LoginPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const { login, isAuthenticated, loading: authLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [authLoading, isAuthenticated, router]);

  function fillDemoAccount(demoEmail) {
    setEmail(demoEmail);
    setPassword("Demo@123");
    setErrorMessage("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    if (!email.trim() || !password) {
      setErrorMessage(t("errors.fieldsRequired"));
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      router.push("/dashboard");
    } catch (error) {
      setErrorMessage(
        error.status === 401
          ? t("errors.invalidCredentials")
          : t("errors.generic")
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-app-gradient">
      <DisclaimerBanner />

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid w-full overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-card lg:grid-cols-12">
          <div className="relative flex flex-col justify-between bg-hero-gradient p-8 text-white sm:p-10 lg:col-span-6">
            <div>
              <BrandLogo inverted />
              <div className="mt-7 inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200 ring-1 ring-white/20">
                <Sparkles className="h-3.5 w-3.5" />
                {t("login.badge")}
              </div>
              <h1 className="mt-4 text-3xl font-bold leading-snug tracking-tight">
                {t("login.heroTitle")}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-teal-50">
                {t("login.heroDesc")}
              </p>

              <ul className="mt-7 space-y-4">
                {[
                  [CheckCircle2, "login.feature1Title", "login.feature1Desc"],
                  [Layers, "login.feature2Title", "login.feature2Desc"],
                  [Bot, "login.feature3Title", "login.feature3Desc"],
                ].map(([Icon, titleKey, descKey]) => (
                  <li key={titleKey} className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-amber-300">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold">{t(titleKey)}</p>
                      <p className="text-xs text-teal-100">{t(descKey)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 border-t border-white/15 pt-4 text-xs text-teal-100">
              {t("login.supportLine")}
            </div>
          </div>

          <div className="flex flex-col justify-center bg-white p-8 sm:p-10 lg:col-span-6">
            <div className="mb-6 flex justify-end">
              <LanguageToggle />
            </div>

            <div className="mx-auto w-full max-w-md">
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                {t("login.title")}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                {t("login.subtitle")}
              </p>

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <Input
                  id="email"
                  type="email"
                  icon={Mail}
                  label={t("login.emailLabel")}
                  placeholder={t("login.emailPlaceholder")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  disabled={submitting}
                />
                <Input
                  id="password"
                  type="password"
                  icon={Lock}
                  label={t("login.passwordLabel")}
                  placeholder={t("login.passwordPlaceholder")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  disabled={submitting}
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      {t("login.signingIn")}
                    </>
                  ) : (
                    <>
                      {t("login.submitButton")}
                      <ArrowRight className="h-5 w-5" />
                    </>
                  )}
                </Button>
              </form>

              <div className="mt-6 rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50/80 to-violet-50/50 p-4">
                <p className="text-xs font-bold text-brand-teal">
                  {t("login.demoTitle")}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {t("login.demoPasswordLabel")}{" "}
                  <code className="rounded bg-white px-1.5 py-0.5 font-semibold text-slate-900">
                    Demo@123
                  </code>
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-3">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => fillDemoAccount(acc.email)}
                      className="rounded-xl border border-teal-200/80 bg-white px-3 py-2 text-center text-xs font-bold text-slate-800 transition-colors hover:border-brand-teal hover:bg-teal-50"
                    >
                      {t(`roles.${acc.role}`)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
