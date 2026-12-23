"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  ClipboardCopy,
  FileText,
  History,
  Info,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  XCircle,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmModal from "@/components/ui/ConfirmModal";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import {
  extractDocumentApi,
  fetchApplicationById,
  performWorkflowAction,
  requestAiAssist,
  saveCorrectedExtractionApi,
  saveDocumentVerification,
} from "@/lib/api";
import {
  formatCurrencyINR,
  formatDateShort,
  formatDateTimeShort,
} from "@/lib/formatters";

const THREE_STAGES = [
  { key: "PRIMARY_REVIEW", dbKeys: ["CLERK_REVIEW", "INITIAL_SCRUTINY", "PRIMARY_REVIEW"], role: "JUNIOR", step: 1 },
  { key: "VERIFICATION", dbKeys: ["DETAILED_VERIFICATION", "VERIFICATION"], role: "SENIOR", step: 2 },
  { key: "FINAL_REVIEW", dbKeys: ["FINAL_REVIEW", "FINAL_APPROVAL"], role: "MAIN", step: 3 },
];

function normalizeClientRole(role) {
  if (role === "CLERK" || role === "JUNIOR") return "JUNIOR";
  if (role === "SENIOR_CLERK" || role === "SENIOR") return "SENIOR";
  if (role === "APPROVING_OFFICER" || role === "MAIN") return "MAIN";
  return role;
}

const STATUS_VARIANT = {
  PENDING: "pending",
  IN_REVIEW: "pending",
  RETURNED: "info",
  APPROVED: "approved",
  REJECTED: "rejected",
};

function InfoRow({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm font-bold text-slate-900">{value || "—"}</p>
    </div>
  );
}

export default function ApplicationDetailsPage() {
  const params = useParams();
  const appId = params?.id;
  const { token, user } = useAuth();
  const { lang, t } = useLanguage();

  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Workflow remarks & action state
  const [remarks, setRemarks] = useState("");
  const [pendingAction, setPendingAction] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  // Document inline review & OCR state
  const [docSavingId, setDocSavingId] = useState(null);
  const [ocrLoadingId, setOcrLoadingId] = useState(null);
  const [docMessage, setDocMessage] = useState("");

  // Simplified AI assistance state — cleared whenever language switches!
  const [aiResult, setAiResult] = useState(null);
  const [aiLang, setAiLang] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [copiedAi, setCopiedAi] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!token || !appId) return;
    setLoading(true);
    setError("");
    try {
      const result = await fetchApplicationById(token, appId);
      setApp(result.data);
    } catch (_err) {
      setError(t("errors.generic"));
    } finally {
      setLoading(false);
    }
  }, [token, appId, t]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  // IMPORTANT: Never show an old AI response from the previous language
  useEffect(() => {
    if (aiLang && aiLang !== lang) {
      setAiResult(null);
      setAiError("");
      setAiLang(null);
    }
  }, [lang, aiLang]);

  async function handleGetAi() {
    if (!token || !app) return;
    setAiLoading(true);
    setAiError("");
    setCopiedAi(false);
    try {
      const res = await requestAiAssist(token, app.id, { language: lang });
      setAiResult(res);
      setAiLang(lang);
    } catch (_err) {
      setAiError(t("ai.error"));
    } finally {
      setAiLoading(false);
    }
  }

  function handleCopySuggested() {
    if (!aiResult?.suggestedRemarks) return;
    setRemarks(aiResult.suggestedRemarks);
    setCopiedAi(true);
    setTimeout(() => setCopiedAi(false), 2000);
  }

  async function handleReadDocument(docId, force = false) {
    if (!token) return;
    setOcrLoadingId(docId);
    setDocMessage("");
    setActionError("");
    try {
      await extractDocumentApi(token, docId, force);
      setDocMessage(lang === "mr" ? "कागदपत्र वाचन (OCR) पूर्ण झाले." : "Document extraction completed.");
      await loadDetail();
    } catch (_err) {
      setActionError(lang === "mr" ? "कागदपत्र वाचन अयशस्वी. कृपया पुन्हा प्रयत्न करा." : "Document extraction failed. Please retry.");
    } finally {
      setOcrLoadingId(null);
    }
  }

  async function handleConfirmExtracted(doc) {
    if (!token) return;
    const base = doc.correctedData
      ? JSON.parse(doc.correctedData)
      : doc.extractedData
      ? JSON.parse(doc.extractedData)
      : {};
    const editedIncome = window.prompt(
      lang === "mr" ? "निश्चित वार्षिक उत्पन्न (₹):" : "Confirm Annual Income (INR):",
      base.annualIncome ?? app?.annualIncome ?? ""
    );
    if (editedIncome === null) return;
    setDocSavingId(doc.id);
    try {
      await saveCorrectedExtractionApi(token, doc.id, {
        ...base,
        annualIncome: editedIncome === "" ? null : Number(editedIncome),
      });
      setDocMessage(lang === "mr" ? "दुरुस्त माहिती निश्चित झाली." : "Officer-corrected details confirmed.");
      await loadDetail();
    } catch (_err) {
      setActionError(t("errors.generic"));
    } finally {
      setDocSavingId(null);
    }
  }

  async function handleDocumentStatus(docId, nextStatus) {
    if (!token) return;
    let docRemarks = "";
    if (nextStatus === "NEEDS_CORRECTION") {
      docRemarks = window.prompt(t("docs.correctionNotePrompt")) || "";
      if (docRemarks.trim().length < 8) {
        setActionError(t("errors.docRemarksRequired"));
        return;
      }
    }
    setDocSavingId(docId);
    setDocMessage("");
    setActionError("");
    try {
      await saveDocumentVerification(token, docId, {
        verificationStatus: nextStatus,
        remarks: docRemarks.trim(),
      });
      setDocMessage(t("docs.updated"));
      await loadDetail();
    } catch (_err) {
      setActionError(t("errors.generic"));
    } finally {
      setDocSavingId(null);
    }
  }

  function openConfirm(actionType) {
    setActionError("");
    setActionSuccess("");
    if (
      (actionType === "REJECT" || actionType === "RETURN") &&
      remarks.trim().length < 10
    ) {
      setActionError(t("errors.remarksRequired"));
      return;
    }
    setPendingAction(actionType);
  }

  async function submitAction() {
    if (!pendingAction || !app) return;
    setSubmitting(true);
    setActionError("");
    setActionSuccess("");
    try {
      await performWorkflowAction(token, app.id, {
        action: pendingAction,
        remarks: remarks.trim(),
        expected_version: app.version,
      });
      setPendingAction(null);
      setRemarks("");
      setActionSuccess(t("details.actionSuccess"));
      await loadDetail();
    } catch (err) {
      setPendingAction(null);
      setActionError(
        err.status === 409 ? t("errors.versionConflict") : t("errors.generic")
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <Card>
        <div className="flex flex-col items-center gap-2 py-14">
          <Loader2 className="h-8 w-8 animate-spin text-brand-teal" />
          <p className="text-sm font-semibold text-slate-600">
            {t("common.loading")}
          </p>
        </div>
      </Card>
    );
  }

  if (error || !app) {
    return (
      <Card className="border-rose-200 bg-rose-50/70">
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <AlertCircle className="h-7 w-7 text-rose-600" />
          <p className="text-sm font-bold text-rose-900">
            {error || t("common.noData")}
          </p>
          <div className="flex gap-2">
            <Link href="/applications">
              <Button variant="secondary" size="sm">
                <ArrowLeft className="h-4 w-4" />
                {t("common.back")}
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={loadDetail}>
              <RefreshCw className="h-4 w-4" />
              {t("common.retry")}
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  const stageMeta =
    THREE_STAGES.find((s) => s.dbKeys.includes(app.currentStage)) || null;
  const isTerminal = app.status === "APPROVED" || app.status === "REJECTED";
  const isReturned = app.status === "RETURNED";
  const activeStep = isTerminal ? 4 : stageMeta?.step || 1;
  const userRoleNorm = normalizeClientRole(user?.role);
  const ownerRole = isReturned ? "JUNIOR" : stageMeta?.role || null;
  const canAct = !isTerminal && userRoleNorm && userRoleNorm === ownerRole;
  const latestDocs = (app.documents || []).filter((d) => d.isLatest !== false);

  let unavailableMessage = "";
  if (isTerminal) {
    unavailableMessage = t("details.unavailableTerminal");
  } else if (isReturned && userRoleNorm !== "JUNIOR") {
    unavailableMessage = t("details.unavailableReturned");
  } else if (!canAct && ownerRole) {
    unavailableMessage = t("details.unavailableRole", {
      role: t(`roles.${ownerRole}`),
    });
  }

  return (
    <div className="space-y-5">
      {/* TOP SECTION: Header + 3-Stage Progress */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <Badge variant={STATUS_VARIANT[app.status] || "info"}>
              {t(`statuses.${app.status}`)}
            </Badge>
            <Badge variant="info">
              {t("common.version")} {app.version}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {app.applicationNumber} —{" "}
            {lang === "mr" ? app.applicantNameMr : app.applicantNameEn}
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">
            {t("details.submittedDate")}: {formatDateShort(app.submittedAt)} •{" "}
            {t("details.dueDate")}: {formatDateShort(app.dueDate)}
          </p>
        </div>

        <Link href="/applications">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            {t("common.back")}
          </Button>
        </Link>
      </div>

      {/* Three-Stage Progress Indicator */}
      <Card title={t("details.progressTitle")}>
        <div className="grid gap-3 md:grid-cols-3">
          {THREE_STAGES.map((stage) => {
            const done = activeStep > stage.step;
            const active = !isTerminal && activeStep === stage.step;
            return (
              <div
                key={stage.key}
                className={`rounded-2xl border p-3.5 ${
                  done
                    ? "border-emerald-200 bg-emerald-50/70"
                    : active
                    ? "border-brand-teal bg-teal-50/70 ring-1 ring-brand-teal/20"
                    : "border-slate-200 bg-slate-50/60"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                      done
                        ? "bg-emerald-600 text-white"
                        : active
                        ? "bg-brand-teal text-white"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {done ? "✓" : stage.step}
                  </span>
                  <Badge
                    variant={
                      done
                        ? "approved"
                        : active
                        ? isReturned
                          ? "pending"
                          : "teal"
                        : "info"
                    }
                  >
                    {done
                      ? t("details.stageDone")
                      : active
                      ? isReturned
                        ? t("details.stageReturned")
                        : t("details.stageActive")
                      : t("details.stagePending")}
                  </Badge>
                </div>
                <p className="mt-2.5 text-sm font-bold text-slate-900">
                  {t(`stages.${stage.key}`)}
                </p>
                <p className="text-xs font-medium text-slate-600">
                  {t(`roles.${stage.role}`)}
                </p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* TWO-COLUMN MAIN AREA */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN: Applicant, Income, Documents, Remarks */}
        <div className="space-y-5 lg:col-span-7">
          <Card title={t("details.applicantInfo")}>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <InfoRow
                label={t("details.appNumber")}
                value={app.applicationNumber}
              />
              <InfoRow
                label={t("details.applicant")}
                value={
                  lang === "mr" ? app.applicantNameMr : app.applicantNameEn
                }
              />
              <InfoRow
                label={t("details.village")}
                value={lang === "mr" ? app.villageMr : app.villageEn}
              />
              <InfoRow label={t("details.taluka")} value={app.taluka} />
              <InfoRow label={t("details.district")} value={app.district} />
              <InfoRow label={t("details.purpose")} value={app.purposeMr} />
            </div>
          </Card>

          <Card title={t("details.incomeInfo")}>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <InfoRow
                label={t("details.incomePeriod")}
                value={app.incomePeriod}
              />
              <InfoRow
                label={t("details.annualIncome")}
                value={formatCurrencyINR(app.annualIncome)}
              />
              <InfoRow
                label={t("details.incomeSource")}
                value={app.incomeSourceMr}
              />
            </div>
            {app.remarksMr && (
              <div className="mt-3 rounded-xl border border-teal-100 bg-teal-50/50 p-3 text-sm text-slate-800">
                <span className="font-bold text-brand-teal">
                  {t("details.latestRemarks")}:{" "}
                </span>
                {app.remarksMr}
              </div>
            )}
          </Card>

          {/* Supporting Documents with simple Reviewed / Needs Correction toggle */}
          <Card title={t("docs.title")}>
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-brand-cream/80 p-2.5 text-xs font-medium text-amber-950">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{t("docs.disclaimer")}</span>
            </div>

            {docMessage && (
              <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                {docMessage}
              </div>
            )}

            {latestDocs.length === 0 ? (
              <p className="text-sm text-slate-500">{t("docs.none")}</p>
            ) : (
              <ul className="space-y-2.5">
                {latestDocs.map((doc) => {
                  const statusKey =
                    doc.verificationStatus === "ISSUE_FOUND"
                      ? "NEEDS_CORRECTION"
                      : doc.verificationStatus || "PENDING";
                  const docBadgeVariant =
                    statusKey === "VERIFIED"
                      ? "approved"
                      : statusKey === "NEEDS_CORRECTION"
                      ? "rejected"
                      : "pending";
                  return (
                    <li
                      key={doc.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal" />
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {t(`docs.types.${doc.docType}`)}
                            </p>
                            {doc.reviewerRemarksMr && (
                              <p className="mt-0.5 text-xs text-slate-600">
                                {doc.reviewerRemarksMr}
                              </p>
                            )}
                          </div>
                        </div>
                        <Badge variant={docBadgeVariant}>
                          {t(`docs.statuses.${statusKey}`)}
                        </Badge>
                      </div>

                      {doc.extractedText && (
                        <pre className="mt-2 max-h-28 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-2 text-[11px] text-slate-700">
                          {doc.extractedText}
                        </pre>
                      )}

                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={ocrLoadingId === doc.id}
                          onClick={() =>
                            handleReadDocument(doc.id, doc.ocrStatus === "COMPLETED")
                          }
                        >
                          {ocrLoadingId === doc.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          {doc.ocrStatus === "COMPLETED"
                            ? lang === "mr"
                              ? "पुन्हा वाचा (OCR)"
                              : "Re-read (OCR)"
                            : lang === "mr"
                            ? "कागदपत्र वाचा (OCR)"
                            : "Read Document"}
                        </Button>
                        {doc.ocrStatus === "COMPLETED" && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={docSavingId === doc.id}
                            onClick={() => handleConfirmExtracted(doc)}
                          >
                            {lang === "mr" ? "माहिती दुरुस्त / निश्चित करा" : "Confirm Values"}
                          </Button>
                        )}
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={docSavingId === doc.id}
                          onClick={() =>
                            handleDocumentStatus(doc.id, "VERIFIED")
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {t("docs.markReviewed")}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={docSavingId === doc.id}
                          onClick={() =>
                            handleDocumentStatus(doc.id, "NEEDS_CORRECTION")
                          }
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          {t("docs.markNeedsCorrection")}
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        {/* RIGHT COLUMN: Simplified Language-Aware AI Assistance Panel */}
        <div className="lg:col-span-5">
          <section className="sticky top-20 rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50/90 via-blue-50/40 to-violet-50/80 p-5 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-teal to-violet-600 text-white shadow-sm">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {t("ai.title")}
                  </h2>
                  <p className="text-xs text-slate-600">{t("ai.subtitle")}</p>
                </div>
              </div>
              {aiResult && (
                <Badge variant={aiResult.isFallback ? "pending" : "teal"}>
                  {aiResult.isFallback
                    ? t("ai.fallbackBadge")
                    : t("ai.aiBadge")}
                </Badge>
              )}
            </div>

            <div className="mt-3.5 rounded-xl border border-amber-200 bg-brand-cream/90 p-3 text-xs leading-relaxed text-amber-950">
              {t("ai.disclaimer")}
            </div>

            <div className="mt-4">
              <Button
                variant="primary"
                size="md"
                fullWidth
                disabled={aiLoading}
                onClick={handleGetAi}
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("ai.generating")}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {t("ai.getButton")}
                  </>
                )}
              </Button>
            </div>

            {aiError && (
              <div className="mt-3 space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                <p>{aiError}</p>
                <Button variant="outline" size="sm" onClick={handleGetAi}>
                  <RefreshCw className="h-3.5 w-3.5" />
                  {t("ai.retryButton")}
                </Button>
              </div>
            )}

            {aiResult && (
              <div className="mt-4 space-y-3">
                {aiResult.isFallback && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs font-semibold text-amber-950">
                    {t("ai.fallbackNotice")}
                  </div>
                )}

                <div className="rounded-xl border border-teal-100 bg-white p-3.5">
                  <h3 className="text-xs font-bold text-brand-teal">
                    {t("ai.summary")}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-800">
                    {aiResult.summary}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <h3 className="text-xs font-bold text-slate-700">
                    {t("ai.observations")}
                  </h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-slate-700">
                    {(aiResult.observations || []).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-violet-200 bg-white p-3.5">
                  <h3 className="text-xs font-bold text-violet-900">
                    {t("ai.suggestedRemarks")}
                  </h3>
                  <p className="mt-1 text-sm text-slate-800">
                    {aiResult.suggestedRemarks}
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-2.5"
                    onClick={handleCopySuggested}
                  >
                    {copiedAi ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <ClipboardCopy className="h-3.5 w-3.5" />
                    )}
                    {copiedAi ? t("ai.copied") : t("ai.copyRemarks")}
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* BOTTOM SECTION: Officer Actions + Vertical Read-Only History */}
      <Card
        title={t("details.actionPanelTitle")}
        subtitle={
          ownerRole ? `${t("details.ownerLabel")}: ${t(`roles.${ownerRole}`)}` : undefined
        }
      >
        {actionSuccess && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {actionError && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {unavailableMessage ? (
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
            <div>
              <p className="font-bold text-slate-900">
                {t("details.unavailableTitle")}
              </p>
              <p className="mt-0.5">{unavailableMessage}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="workflowRemarks"
                className="block text-sm font-bold text-slate-800"
              >
                {t("details.remarksLabel")}
              </label>
              <textarea
                id="workflowRemarks"
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={t("details.remarksPlaceholder")}
                className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-teal focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              {isReturned && userRoleNorm === "JUNIOR" && (
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => openConfirm("RESUBMIT")}
                >
                  <Send className="h-5 w-5" />
                  {t("actions.RESUBMIT")}
                </Button>
              )}

              {!isReturned &&
                (stageMeta?.key === "PRIMARY_REVIEW" ||
                  stageMeta?.key === "VERIFICATION") && (
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() => openConfirm("FORWARD")}
                  >
                    <ArrowRight className="h-5 w-5" />
                    {t("actions.FORWARD")}
                  </Button>
                )}

              {!isReturned &&
                stageMeta?.key === "FINAL_REVIEW" &&
                userRoleNorm === "MAIN" && (
                  <>
                    <Button
                      variant="primary"
                      size="lg"
                      onClick={() => openConfirm("APPROVE")}
                    >
                      <CheckCircle2 className="h-5 w-5" />
                      {t("actions.APPROVE")}
                    </Button>
                    <Button
                      variant="outline"
                      size="lg"
                      className="border-rose-300 text-rose-700 hover:bg-rose-50"
                      onClick={() => openConfirm("REJECT")}
                    >
                      <XCircle className="h-5 w-5" />
                      {t("actions.REJECT")}
                    </Button>
                  </>
                )}

              {!isReturned && (
                <Button
                  variant="saffron"
                  size="lg"
                  onClick={() => openConfirm("RETURN")}
                >
                  <RotateCcw className="h-5 w-5" />
                  {t("actions.RETURN")}
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>

      {/* Read-Only Vertical Application History Timeline */}
      <Card title={t("details.historyTitle")}>
        {(app.workflowHistory || []).length === 0 ? (
          <p className="text-sm text-slate-500">{t("details.historyEmpty")}</p>
        ) : (
          <ol className="relative space-y-3 border-l-2 border-teal-200 pl-5">
            {app.workflowHistory.map((h) => {
              const actorName = h.actor
                ? lang === "mr"
                  ? h.actor.fullNameMr
                  : h.actor.fullNameEn
                : t("roles.SYSTEM");
              return (
                <li
                  key={h.id}
                  className="relative rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                >
                  <span className="absolute -left-[27px] top-4 h-3 w-3 rounded-full border-2 border-white bg-brand-teal" />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 font-bold text-brand-teal">
                      <History className="h-3.5 w-3.5" />
                      {t(`historyActions.${h.actionName}`)}
                    </span>
                    <span className="text-slate-500">
                      {formatDateTimeShort(h.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-700">
                    {actorName} ({t(`roles.${h.actorRole}`)}) •{" "}
                    {h.fromStage ? t(`stages.${h.fromStage}`) : "—"} →{" "}
                    {t(`stages.${h.toStage}`)} •{" "}
                    {h.fromStatus ? t(`statuses.${h.fromStatus}`) : "—"} →{" "}
                    {t(`statuses.${h.toStatus}`)}
                  </p>
                  {h.commentMr && (
                    <p className="mt-1.5 text-sm text-slate-800">
                      {h.commentMr}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      <ConfirmModal
        open={Boolean(pendingAction)}
        title={t("details.confirmTitle")}
        description={t("details.confirmDesc")}
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
        variant={pendingAction === "RETURN" ? "saffron" : "primary"}
        loading={submitting}
        onConfirm={submitAction}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
