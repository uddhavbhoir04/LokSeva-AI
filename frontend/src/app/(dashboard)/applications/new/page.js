"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Info, Loader2, Save } from "lucide-react";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import PageHeader from "@/components/ui/PageHeader";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { createApplication } from "@/lib/api";

const DOC_TYPES = [
  "RATION_CARD",
  "INCOME_DECLARATION",
  "IDENTITY_PROOF",
  "SEVEN_TWELVE",
  "SALARY_SLIP",
  "RESIDENCE_PROOF",
];

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export default function NewApplicationPage() {
  const router = useRouter();
  const { token, user } = useAuth();
  const { t } = useLanguage();

  const [form, setForm] = useState({
    applicantNameMr: "",
    applicantNameEn: "",
    villageMr: "",
    villageEn: "",
    taluka: user?.office?.taluka || "",
    district: user?.office?.district || "",
    purposeMr: "",
    incomePeriod: "FY 2025-26",
    annualIncome: "",
    incomeSourceMr: "",
    submittedDate: todayISO(),
    completeReceivedDate: todayISO(),
    remarksMr: "",
  });

  const [selectedDocs, setSelectedDocs] = useState([
    "RATION_CARD",
    "INCOME_DECLARATION",
  ]);
  const [isCompleteNow, setIsCompleteNow] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function toggleDoc(key) {
    setSelectedDocs((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (
      !form.applicantNameMr.trim() ||
      !form.villageMr.trim() ||
      !form.annualIncome ||
      !form.purposeMr.trim() ||
      !form.incomeSourceMr.trim()
    ) {
      setError(t("errors.requiredFields"));
      return;
    }

    setSubmitting(true);
    try {
      const result = await createApplication(token, {
        ...form,
        annualIncome: Number(form.annualIncome),
        completeReceivedDate: isCompleteNow ? form.completeReceivedDate : null,
        documentTypes: selectedDocs,
      });
      const createdId = result?.data?.id;
      router.push(createdId ? `/applications/${createdId}` : "/applications");
    } catch (_err) {
      setError(t("errors.generic"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ProtectedRoute allowedRoles={["JUNIOR", "CLERK"]}>
      <div className="space-y-5">
        <PageHeader
          title={t("newApp.title")}
          subtitle={t("newApp.subtitle")}
        />

        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-brand-cream px-4 py-3 text-sm font-medium text-amber-950">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <p>{t("newApp.privacyNote")}</p>
        </div>

        <Card>
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="applicantNameMr"
                label={`${t("newApp.applicantNameMr")} *`}
                value={form.applicantNameMr}
                onChange={(e) => updateField("applicantNameMr", e.target.value)}
                required
              />
              <Input
                id="applicantNameEn"
                label={t("newApp.applicantNameEn")}
                value={form.applicantNameEn}
                onChange={(e) => updateField("applicantNameEn", e.target.value)}
              />
              <Input
                id="villageMr"
                label={`${t("newApp.villageMr")} *`}
                value={form.villageMr}
                onChange={(e) => updateField("villageMr", e.target.value)}
                required
              />
              <Input
                id="villageEn"
                label={t("newApp.villageEn")}
                value={form.villageEn}
                onChange={(e) => updateField("villageEn", e.target.value)}
              />
              <Input
                id="taluka"
                label={t("newApp.taluka")}
                value={form.taluka}
                onChange={(e) => updateField("taluka", e.target.value)}
              />
              <Input
                id="district"
                label={t("newApp.district")}
                value={form.district}
                onChange={(e) => updateField("district", e.target.value)}
              />
              <Input
                id="purposeMr"
                label={`${t("newApp.purpose")} *`}
                placeholder={t("newApp.defaultPurpose")}
                value={form.purposeMr}
                onChange={(e) => updateField("purposeMr", e.target.value)}
                required
              />
              <Input
                id="incomePeriod"
                label={t("newApp.incomePeriod")}
                value={form.incomePeriod}
                onChange={(e) => updateField("incomePeriod", e.target.value)}
              />
              <Input
                id="annualIncome"
                type="number"
                min="0"
                step="100"
                label={`${t("newApp.annualIncome")} *`}
                value={form.annualIncome}
                onChange={(e) => updateField("annualIncome", e.target.value)}
                required
              />
              <Input
                id="incomeSourceMr"
                label={`${t("newApp.incomeSource")} *`}
                placeholder={t("newApp.defaultSource")}
                value={form.incomeSourceMr}
                onChange={(e) => updateField("incomeSourceMr", e.target.value)}
                required
              />
              <Input
                id="submittedDate"
                type="date"
                label={t("newApp.submittedDate")}
                value={form.submittedDate}
                onChange={(e) => updateField("submittedDate", e.target.value)}
              />
              <div className="space-y-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={isCompleteNow}
                    onChange={(e) => setIsCompleteNow(e.target.checked)}
                    className="h-4 w-4 accent-brand-teal"
                  />
                  {t("newApp.completeNow")}
                </label>
                {isCompleteNow && (
                  <Input
                    id="completeReceivedDate"
                    type="date"
                    label={t("newApp.completeDate")}
                    value={form.completeReceivedDate}
                    onChange={(e) =>
                      updateField("completeReceivedDate", e.target.value)
                    }
                  />
                )}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-bold text-slate-800">
                {t("newApp.documentsTitle")}
              </p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {DOC_TYPES.map((dt) => {
                  const active = selectedDocs.includes(dt);
                  return (
                    <button
                      key={dt}
                      type="button"
                      onClick={() => toggleDoc(dt)}
                      className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${
                        active
                          ? "border-brand-teal bg-teal-50 text-brand-teal"
                          : "border-slate-200 bg-white text-slate-700 hover:border-teal-300"
                      }`}
                    >
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-brand-teal" : "text-slate-300"
                        }`}
                      />
                      <span>{t(`docs.types.${dt}`)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <Input
              id="remarksMr"
              label={t("newApp.remarks")}
              value={form.remarksMr}
              onChange={(e) => updateField("remarksMr", e.target.value)}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  {t("newApp.submitting")}
                </>
              ) : (
                <>
                  <Save className="h-5 w-5" />
                  {t("newApp.submit")}
                </>
              )}
            </Button>
          </form>
        </Card>
      </div>
    </ProtectedRoute>
  );
}
