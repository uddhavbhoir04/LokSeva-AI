"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileText,
  History,
  Info,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmModal from "@/components/ui/ConfirmModal";
import PageHeader from "@/components/ui/PageHeader";
import PriorityBadge from "@/components/ui/PriorityBadge";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import {
  downloadSummaryPdfBlob,
  fetchApplicationById,
  performWorkflowAction,
} from "@/lib/api";
import {
  ACTION_LABELS,
  ROLE_LABELS,
  STAGE_LABELS,
  STATUS_LABELS,
  formatCurrencyINR,
  formatDateShort,
  formatDateTimeShort,
  formatRemainingDays,
} from "@/lib/formatters";

function FinalReviewContent() {
  const params = useParams();
  const appId = params?.id;
  const { token } = useAuth();
  const { lang } = useLanguage();

  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Human-authored / human-reviewed decision remarks (NEVER auto-filled by AI!)
  const [decisionRemarks, setDecisionRemarks] = useState("");
  const [pendingAction, setPendingAction] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const loadDetail = useCallback(async () => {
    if (!token || !appId) return;
    setLoading(true);
    setError("");
    try {
      const result = await fetchApplicationById(token, appId);
      setApp(result.data);
    } catch (err) {
      setError(err.message || "Unable to load application");
    } finally {
      setLoading(false);
    }
  }, [token, appId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  function openConfirm(actionType) {
    setActionError("");
    setActionSuccess("");
    if (
      (actionType === "REJECT" || actionType === "RETURN") &&
      decisionRemarks.trim().length < 10
    ) {
      setActionError(
        lang === "mr"
          ? "नामंजूर किंवा परत पाठवण्यासाठी किमान १० अक्षरांचे स्पष्ट कारण लिहिणे आवश्यक आहे."
          : "A meaningful reason (at least 10 characters) is required for Reject or Return."
      );
      return;
    }
    setPendingAction(actionType);
  }

  async function submitDecision() {
    if (!pendingAction || !app) return;
    setSubmitting(true);
    setActionError("");
    try {
      await performWorkflowAction(token, app.id, {
        action: pendingAction,
        remarks: decisionRemarks.trim(),
        expected_version: app.version,
      });
      setPendingAction(null);
      setDecisionRemarks("");
      setActionSuccess(
        lang === "mr"
          ? "अंतिम निर्णय जतन झाला आहे आणि डॅशबोर्ड संख्या अद्ययावत झाल्या आहेत."
          : "Final decision recorded and dashboard counts updated."
      );
      await loadDetail();
    } catch (err) {
      setPendingAction(null);
      setActionError(err.message || "Decision failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDownloadPdf() {
    if (!token || !app) return;
    setDownloadingPdf(true);
    try {
      const blob = await downloadSummaryPdfBlob(token, app.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `lokseva_demo_summary_${app.applicationNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err.message || "PDF download failed");
    } finally {
      setDownloadingPdf(false);
    }
  }

  if (loading) {
    return (
      <Card>
        <div className="flex justify-center py-14">
          <Loader2 className="h-8 w-8 animate-spin text-brand-teal" />
        </div>
      </Card>
    );
  }

  if (error || !app) {
    return (
      <Card className="border-rose-200 bg-rose-50/70">
        <p className="text-sm font-semibold text-rose-800">
          {error || "Application not found"}
        </p>
      </Card>
    );
  }

  const latestDocs = (app.documents || []).filter((d) => d.isLatest !== false);
  const verifiedDocs = latestDocs.filter((d) => d.verificationStatus === "VERIFIED");
  const unresolvedDocs = latestDocs.filter(
    (d) => d.verificationStatus !== "VERIFIED"
  );
  const latestAi = (app.aiAssistanceLogs || [])[0] || null;

  const isFinalStage =
    app.currentStage === "FINAL_REVIEW" ||
    app.currentStage === "FINAL_APPROVAL";
  const isTerminal = app.status === "APPROVED" || app.status === "REJECTED";
  const canDecide = isFinalStage && !isTerminal && app.status !== "RETURNED";

  const statusMeta = STATUS_LABELS[app.status] || STATUS_LABELS.PENDING;
  const stageMeta = STAGE_LABELS[app.currentStage] || STAGE_LABELS.FINAL_REVIEW;

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          lang === "mr"
            ? `अंतिम निर्णय पृष्ठ — ${app.applicationNumber}`
            : `Final Review — ${app.applicationNumber}`
        }
        subtitle={
          lang === "mr"
            ? `${app.applicantNameMr} • आवृत्ती v${app.version} • ${formatRemainingDays(
                app.remainingDays,
                app.status,
                lang
              )}`
            : `${app.applicantNameEn} • Version v${app.version} • ${formatRemainingDays(
                app.remainingDays,
                app.status,
                lang
              )}`
        }
        badge={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusMeta.variant}>
              {lang === "mr" ? statusMeta.mr : statusMeta.en}
            </Badge>
            <PriorityBadge priority={app.priority} />
            <Badge variant="info">v{app.version}</Badge>
          </div>
        }
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
            >
              {downloadingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {lang === "mr" ? "सारांश PDF डाउनलोड" : "Download Demo PDF"}
            </Button>
            <Link href={`/applications/${app.id}/history`}>
              <Button variant="outline" size="sm">
                <History className="h-4 w-4" />
                {lang === "mr" ? "संपूर्ण इतिहास" : "Full History"}
              </Button>
            </Link>
            <Link href={`/applications/${app.id}`}>
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4" />
                {lang === "mr" ? "अर्ज तपशील" : "Back"}
              </Button>
            </Link>
          </div>
        }
      />

      {actionSuccess && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {actionError && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Applicant Details + Deadline Summary */}
      <Card
        title={lang === "mr" ? "अर्जदार व अर्ज तपशील" : "Applicant & Deadline"}
      >
        <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">
              {lang === "mr" ? "अर्जदार" : "Applicant"}
            </p>
            <p className="font-bold text-slate-900">
              {lang === "mr" ? app.applicantNameMr : app.applicantNameEn}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">
              {lang === "mr" ? "घोषित उत्पन्न" : "Annual Income"}
            </p>
            <p className="font-bold text-slate-900">
              {formatCurrencyINR(app.annualIncome)} ({app.incomePeriod})
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">
              {lang === "mr" ? "सध्याचा टप्पा" : "Current Stage"}
            </p>
            <p className="font-bold text-brand-teal">
              {lang === "mr" ? stageMeta.mr : stageMeta.en}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs text-slate-500">
              {lang === "mr" ? "सेवा मुदत (देय दिनांक)" : "Deadline"}
            </p>
            <p className="font-bold text-slate-900">
              {formatDateShort(app.dueDate)}
            </p>
          </div>
        </div>
      </Card>

      {/* Verified Documents & Unresolved Observations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title={
            lang === "mr"
              ? `तपासलेली कागदपत्रे (${verifiedDocs.length})`
              : `Verified Documents (${verifiedDocs.length})`
          }
        >
          {verifiedDocs.length === 0 ? (
            <p className="text-sm text-slate-500">
              {lang === "mr"
                ? "अद्याप कोणतेही कागदपत्र तपासले (VERIFIED) म्हणून नोंदवलेले नाही."
                : "No documents marked VERIFIED yet."}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {verifiedDocs.map((d) => (
                <li
                  key={d.id}
                  className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-sm"
                >
                  <span className="flex items-center gap-2 font-semibold text-emerald-950">
                    <FileText className="h-4 w-4 text-emerald-700" />
                    {d.labelMr} (v{d.docVersion || 1})
                  </span>
                  <Badge variant="approved">VERIFIED</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title={
            lang === "mr"
              ? "न सुटलेली निरीक्षणे"
              : "Unresolved Observations"
          }
        >
          <ul className="space-y-2.5 text-sm">
            {unresolvedDocs.map((d) => (
              <li
                key={d.id}
                className="flex items-start gap-2 rounded-xl border border-amber-200 bg-brand-cream/80 p-3 text-amber-950"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-brand-saffron-dark" />
                <span>
                  <strong>{d.labelMr}</strong> — {d.verificationStatus}
                  {d.reviewerRemarksMr ? `: ${d.reviewerRemarksMr}` : ""}
                </span>
              </li>
            ))}
            {!app.completeReceivedDate && (
              <li className="flex items-start gap-2 rounded-xl border border-amber-200 bg-brand-cream/80 p-3 text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-brand-saffron-dark" />
                <span>
                  {lang === "mr"
                    ? "पूर्ण अर्ज प्राप्त दिनांक अद्याप नोंदवलेला नाही."
                    : "Complete received date is not recorded yet."}
                </span>
              </li>
            )}
            {unresolvedDocs.length === 0 && app.completeReceivedDate && (
              <li className="text-emerald-700 font-medium">
                {lang === "mr"
                  ? "कोणतीही प्रलंबित निरीक्षणे आढळली नाहीत."
                  : "No unresolved observations."}
              </li>
            )}
          </ul>
        </Card>
      </div>

      {/* Previous Officer Remarks */}
      <Card
        title={
          lang === "mr"
            ? "मागील अधिकाऱ्यांचे शेरे"
            : "Previous Officer Remarks"
        }
      >
        <ul className="space-y-2.5">
          {(app.workflowHistory || []).map((h) => (
            <li
              key={h.id}
              className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-sm"
            >
              <p className="text-xs font-bold text-brand-teal">
                {ACTION_LABELS[h.actionName]?.[lang] || h.actionName} •{" "}
                {ROLE_LABELS[h.actorRole]?.[lang] || h.actorRole} •{" "}
                {formatDateTimeShort(h.createdAt)}
              </p>
              {h.commentMr && (
                <p className="mt-1 text-slate-800">{h.commentMr}</p>
              )}
            </li>
          ))}
        </ul>
      </Card>

      {/* AI-Generated Summary (Clearly Marked as Assistance — NEVER auto-copied!) */}
      {latestAi && (
        <div className="rounded-2xl border-2 border-dashed border-violet-300 bg-gradient-to-br from-violet-50/70 via-white to-teal-50/60 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-violet-900">
              <Bot className="h-5 w-5" />
              <h3 className="text-sm font-bold">
                {lang === "mr"
                  ? "AI सारांश (केवळ सहाय्य — अधिकृत निर्णय नाही)"
                  : "AI Summary (Assistance Only — Not Official Decision)"}
              </h3>
            </div>
            <Badge variant="info">
              {latestAi.isFallback ? "RULE-BASED FALLBACK" : latestAi.modelName}
            </Badge>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-800">
            {latestAi.responseMr}
          </p>
          <div className="mt-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDecisionRemarks(latestAi.responseMr)}
            >
              <ClipboardCopy className="h-4 w-4" />
              {lang === "mr"
                ? "संपादनासाठी खालील बॉक्समध्ये कॉपी करा (स्वयंचलित नाही)"
                : "Copy to Remarks for Manual Editing"}
            </Button>
          </div>
        </div>
      )}

      {/* Official Human Decision Form */}
      <Card
        title={
          lang === "mr"
            ? "मंजुरी अधिकाऱ्याचा अंतिम निर्णय"
            : "Approving Officer Final Decision"
        }
      >
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-brand-cream px-3.5 py-2.5 text-xs font-medium text-amber-950 sm:text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-saffron-dark" />
          <p>
            {lang === "mr"
              ? "प्रात्यक्षिक प्रत — अधिकृत शासकीय प्रमाणपत्र नाही. AI चे शेरे स्वयंचलितपणे निर्णयात घेतले जात नाहीत."
              : "Demonstration only — not an official government certificate. AI remarks are never auto-copied into the final decision."}
          </p>
        </div>

        {!canDecide ? (
          <p className="rounded-xl bg-slate-50 p-4 text-sm font-medium text-slate-700">
            {isTerminal
              ? lang === "mr"
                ? `अंतिम निर्णय पूर्ण झाला आहे (${statusMeta.mr}). आपण वरून प्रात्यक्षिक निर्णय सारांश PDF डाउनलोड करू शकता.`
                : `Final decision already completed (${app.status}). You can download the demonstration summary PDF above.`
              : lang === "mr"
              ? "हा अर्ज अद्याप अंतिम निर्णय टप्प्यावर (FINAL_REVIEW) नाही किंवा परत पाठवलेला आहे."
              : "This application is not currently eligible for final decision at FINAL_REVIEW."}
          </p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="officialDecisionRemarks"
                className="block text-sm font-bold text-slate-800"
              >
                {lang === "mr"
                  ? "अधिकाऱ्याचा अंतिम शेरा (नामंजूर / परत पाठवण्यासाठी कारण अनिवार्य)"
                  : "Official Human-Reviewed Remarks (mandatory for Reject / Return)"}
              </label>
              <textarea
                id="officialDecisionRemarks"
                rows={4}
                value={decisionRemarks}
                onChange={(e) => setDecisionRemarks(e.target.value)}
                placeholder={
                  lang === "mr"
                    ? "आपला निर्णय व त्याचे स्पष्ट कारण मराठीत लिहा..."
                    : "Enter your final decision remarks..."
                }
                className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 focus:border-brand-teal focus:outline-none focus:ring-2 focus:ring-brand-teal/20"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                size="lg"
                onClick={() => openConfirm("APPROVE")}
              >
                <CheckCircle2 className="h-5 w-5" />
                मंजूर करा — Approve
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="border-rose-300 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                onClick={() => openConfirm("REJECT")}
              >
                <XCircle className="h-5 w-5" />
                नामंजूर करा — Reject
              </Button>
              <Button
                variant="saffron"
                size="lg"
                onClick={() => openConfirm("RETURN")}
              >
                <RotateCcw className="h-5 w-5" />
                दुरुस्तीसाठी परत पाठवा — Return
              </Button>
            </div>
          </div>
        )}
      </Card>

      <ConfirmModal
        open={Boolean(pendingAction)}
        title={
          lang === "mr"
            ? "अंतिम निर्णयाची पुष्टी करा"
            : "Confirm Official Decision"
        }
        description={
          lang === "mr"
            ? `आपण "${pendingAction}" हा निर्णय आवृत्ती v${app.version} वर कायमस्वरूपी नोंदवणार आहात. खात्री आहे का?`
            : `Are you sure you want to permanently record "${pendingAction}" on version v${app.version}?`
        }
        confirmLabel={lang === "mr" ? "होय, निर्णय नोंदवा" : "Yes, Confirm"}
        cancelLabel={lang === "mr" ? "रद्द करा" : "Cancel"}
        variant={pendingAction === "RETURN" ? "saffron" : "primary"}
        loading={submitting}
        onConfirm={submitDecision}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}

export default function FinalReviewPage() {
  return (
    <ProtectedRoute allowedRoles={["APPROVING_OFFICER"]}>
      <FinalReviewContent />
    </ProtectedRoute>
  );
}
