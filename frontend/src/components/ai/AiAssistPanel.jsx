"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardCopy,
  Info,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { requestAiAssist } from "@/lib/api";
import { formatDateTimeShort } from "@/lib/formatters";

// Soft teal-to-lavender AI assistance panel.
// Never presents rule-based fallback output as AI output.
// Officers retain full human control to accept, edit, or ignore suggested remarks.
export default function AiAssistPanel({
  applicationId,
  onApplyRemarks = null,
}) {
  const { token } = useAuth();
  const { lang } = useLanguage();

  const [officerNotes, setOfficerNotes] = useState("");
  const [result, setResult] = useState(null);
  const [editableRemarks, setEditableRemarks] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function runAnalysis(forceRegenerate = false) {
    if (!token || !applicationId) return;
    setLoading(true);
    setError("");
    setCopied(false);

    try {
      const response = await requestAiAssist(token, applicationId, {
        forceRegenerate,
        officerNotes: officerNotes.trim(),
      });
      setResult(response);
      setEditableRemarks(response?.data?.suggested_remarks || "");
    } catch (err) {
      setError(
        err.message ||
          (lang === "mr"
            ? "विश्लेषण तयार करताना त्रुटी आली."
            : "Failed to generate analysis.")
      );
    } finally {
      setLoading(false);
    }
  }

  function handleApplyRemarks() {
    if (!editableRemarks.trim()) return;
    if (onApplyRemarks) {
      onApplyRemarks(editableRemarks.trim());
    }
    try {
      navigator.clipboard?.writeText(editableRemarks.trim());
    } catch (_err) {
      // Ignore clipboard permission errors
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  const aiData = result?.data;
  const isFallback = Boolean(result?.isFallback);

  return (
    <section className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50/90 via-white to-violet-50/80 p-5 shadow-card sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-teal to-violet-600 text-white shadow-sm">
            <Bot className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {lang === "mr"
                ? "AI सहाय्य पॅनेल (Gemini)"
                : "AI Assistance Panel (Gemini)"}
            </h2>
            <p className="text-xs text-slate-600 sm:text-sm">
              {lang === "mr"
                ? "नोंदवलेली माहिती आणि अधिकाऱ्यांच्या कागदपत्र टिपणांवर आधारित विश्लेषण."
                : "Analysis of entered structured data and officer-provided document notes."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {result && (
            <Badge variant={isFallback ? "pending" : "teal"}>
              {isFallback
                ? lang === "mr"
                  ? "नियम-आधारित फॉलबॅक (AI नाही)"
                  : "Rule-Based Fallback (Not AI)"
                : lang === "mr"
                ? "Gemini AI आउटपुट"
                : "Gemini AI Output"}
            </Badge>
          )}
          {result?.cached && (
            <Badge variant="info">
              {lang === "mr" ? "कॅश केलेले" : "Cached"}
            </Badge>
          )}
        </div>
      </div>

      {/* Mandatory Human-Decision Disclaimer */}
      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200/90 bg-brand-cream/90 px-3.5 py-2.5 text-xs font-medium text-amber-950 sm:text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-saffron-dark" />
        <p>
          {lang === "mr"
            ? "महत्त्वाची सूचना: अंतिम निर्णय पूर्णपणे अधिकाऱ्याचा आहे. AI कोणताही अर्ज मंजूर, नामंजूर, पुढे किंवा परत पाठवू शकत नाही आणि फसवणूक/जोखीम गुण ठरवत नाही."
            : "Human Decision Disclaimer: Final decisions belong solely to the authorized officer. AI never approves, rejects, forwards, returns, or scores applications."}
        </p>
      </div>

      {/* Optional officer finding input */}
      <div className="mt-4 space-y-2">
        <label
          htmlFor={`ai-notes-${applicationId}`}
          className="block text-xs font-bold text-slate-700 sm:text-sm"
        >
          {lang === "mr"
            ? "अतिरिक्त अधिकारी निरीक्षण / टिपण (ऐच्छिक)"
            : "Additional Officer Observation / Notes (optional)"}
        </label>
        <textarea
          id={`ai-notes-${applicationId}`}
          rows={2}
          value={officerNotes}
          onChange={(e) => setOfficerNotes(e.target.value)}
          placeholder={
            lang === "mr"
              ? "उदा. वेतन पत्रक व स्व-घोषणापत्रातील रकमेची तुलना करा..."
              : "e.g. Compare declared income with officer notes..."
          }
          className="w-full rounded-xl border border-slate-200 bg-white/90 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-teal focus:outline-none focus:ring-2 focus:ring-brand-teal/20"
        />
      </div>

      {/* Action Buttons */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <Button
          variant="primary"
          size="md"
          disabled={loading || !applicationId}
          onClick={() => runAnalysis(false)}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {lang === "mr" ? "विश्लेषण तयार करा" : "Generate Analysis"}
        </Button>

        {result && (
          <Button
            variant="outline"
            size="md"
            disabled={loading}
            onClick={() => runAnalysis(true)}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {lang === "mr" ? "पुन्हा तयार करा" : "Regenerate"}
          </Button>
        )}
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Result Body */}
      {aiData && (
        <div className="mt-5 space-y-4">
          {isFallback && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-brand-saffron-dark" />
              <span>
                {lang === "mr"
                  ? `Gemini AI सध्या उपलब्ध नाही (${result.fallbackReason || "FALLBACK"}). खालील यादी नियम-आधारित फॉलबॅक आहे — AI आउटपुट नाही.`
                  : `Gemini AI unavailable (${result.fallbackReason || "FALLBACK"}). Showing clearly labelled rule-based checklist instead of AI output.`}
              </span>
            </div>
          )}

          {/* Summary */}
          <div className="rounded-xl border border-teal-100 bg-white p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-brand-teal">
              {lang === "mr" ? "मराठी सारांश" : "Marathi Summary"}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
              {aiData.summary}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Observations */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                {lang === "mr"
                  ? "पुराव्यावर आधारित निरीक्षणे"
                  : "Evidence-Linked Observations"}
              </h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-slate-700">
                {(aiData.observations || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            {/* Missing Information */}
            <div className="rounded-xl border border-amber-200/70 bg-white p-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-amber-800">
                {lang === "mr" ? "गहाळ माहिती / कागदपत्रे" : "Missing Information"}
              </h3>
              {(aiData.missing_information || []).length === 0 ? (
                <p className="mt-2 text-sm text-emerald-700">
                  {lang === "mr"
                    ? "कोणतीही आवश्यक माहिती गहाळ आढळली नाही."
                    : "No missing required items detected."}
                </p>
              ) : (
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm text-amber-950">
                  {aiData.missing_information.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Evidence References & Limitations */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200/80 bg-white p-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                {lang === "mr" ? "संदर्भित पुरावे" : "Evidence References"}
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600 sm:text-sm">
                {(aiData.evidence_references || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-violet-200/80 bg-violet-50/40 p-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-violet-900">
                {lang === "mr" ? "मर्यादा (Limitations)" : "Limitations"}
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-violet-950 sm:text-sm">
                {(aiData.limitations || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Editable Suggested Remarks */}
          <div className="rounded-xl border border-teal-200 bg-white p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={`suggested-remarks-${applicationId}`}
                className="text-xs font-bold uppercase tracking-wide text-brand-teal"
              >
                {lang === "mr"
                  ? "सुचवलेला मराठी शेरा (संपादनयोग्य)"
                  : "Suggested Remarks (Editable)"}
              </label>
              <Button variant="secondary" size="sm" onClick={handleApplyRemarks}>
                {copied ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <ClipboardCopy className="h-4 w-4" />
                )}
                {onApplyRemarks
                  ? lang === "mr"
                    ? "शेरा कार्यवाही बॉक्समध्ये भरा"
                    : "Use in Remarks"
                  : lang === "mr"
                  ? "कॉपी करा"
                  : "Copy"}
              </Button>
            </div>
            <textarea
              id={`suggested-remarks-${applicationId}`}
              rows={3}
              value={editableRemarks}
              onChange={(e) => setEditableRemarks(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-sm text-slate-900 focus:border-brand-teal focus:bg-white focus:outline-none"
            />
          </div>

          {/* Model & Timestamp Metadata */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-500">
            <span>
              {lang === "mr" ? "मॉडेल / स्रोत:" : "Model / Source:"}{" "}
              <strong className="text-slate-700">{result.modelName}</strong> •{" "}
              {lang === "mr" ? "टप्पा:" : "Stage:"} {result.stageContext}
            </span>
            <span>
              {lang === "mr" ? "वेळ:" : "Generated:"}{" "}
              {formatDateTimeShort(result.generatedAt)}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
