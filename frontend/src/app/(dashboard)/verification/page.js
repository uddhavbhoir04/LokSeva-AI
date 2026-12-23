"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  RotateCcw,
  Save,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import {
  fetchApplicationDocuments,
  fetchApplications,
  fetchDocumentBlob,
  saveDocumentVerification,
  uploadApplicationDocument,
} from "@/lib/api";
import { formatDateTimeShort } from "@/lib/formatters";

const STATUS_BADGE = {
  PENDING: { variant: "pending", mr: "प्रलंबित", en: "Pending" },
  VERIFIED: { variant: "approved", mr: "तपासले", en: "Verified" },
  NEEDS_CORRECTION: {
    variant: "rejected",
    mr: "दुरुस्ती आवश्यक",
    en: "Needs Correction",
  },
  ISSUE_FOUND: {
    variant: "rejected",
    mr: "दुरुस्ती आवश्यक",
    en: "Needs Correction",
  },
  MISSING: { variant: "info", mr: "गहाळ", en: "Missing" },
};

function VerificationContent() {
  const searchParams = useSearchParams();
  const initialAppId = searchParams.get("applicationId") || "";
  const { token } = useAuth();
  const { lang } = useLanguage();

  const [apps, setApps] = useState([]);
  const [selectedAppId, setSelectedAppId] = useState(initialAppId);
  const [docData, setDocData] = useState(null);
  const [selectedDocId, setSelectedDocId] = useState(null);

  const [loadingApps, setLoadingApps] = useState(true);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [error, setError] = useState("");

  // Preview state
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewType, setPreviewType] = useState("");
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [zoom, setZoom] = useState(100);

  // Verification form state
  const [reviewStatus, setReviewStatus] = useState("VERIFIED");
  const [reviewRemarks, setReviewRemarks] = useState("");
  const [savingReview, setSavingReview] = useState(false);
  const [reviewMsg, setReviewMsg] = useState("");
  const [reviewErr, setReviewErr] = useState("");

  // Upload form state
  const [uploadCategory, setUploadCategory] = useState("INCOME_EVIDENCE");
  const [uploadLabelMr, setUploadLabelMr] = useState("");
  const [uploadFile, setUploadFile] = useState(null);
  const [replaceSelected, setReplaceSelected] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Load office applications for selector
  useEffect(() => {
    if (!token) return;
    setLoadingApps(true);
    fetchApplications(token, { page: 1, limit: 50 })
      .then((res) => {
        const list = res.data || [];
        setApps(list);
        if (!initialAppId && list.length > 0) {
          setSelectedAppId(String(list[0].id));
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoadingApps(false));
  }, [token, initialAppId]);

  const loadDocuments = useCallback(async () => {
    if (!token || !selectedAppId) return;
    setLoadingDocs(true);
    setError("");
    try {
      const res = await fetchApplicationDocuments(token, selectedAppId);
      setDocData(res);
      const latest = (res.documents || []).filter((d) => d.isLatest !== false);
      if (latest.length > 0) {
        setSelectedDocId((prev) =>
          latest.some((d) => d.id === prev) ? prev : latest[0].id
        );
      } else {
        setSelectedDocId(null);
      }
    } catch (err) {
      setError(err.message || "Unable to load documents");
      setDocData(null);
    } finally {
      setLoadingDocs(false);
    }
  }, [token, selectedAppId]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const selectedDoc = (docData?.documents || []).find(
    (d) => d.id === selectedDocId
  );

  // Fetch protected document stream as Blob when selectedDoc changes
  useEffect(() => {
    let active = true;
    let objectUrl = "";

    async function loadPreview() {
      if (!token || !selectedDocId) {
        setPreviewUrl("");
        setPreviewType("");
        return;
      }
      setLoadingPreview(true);
      setZoom(100);
      try {
        const { blob, contentType } = await fetchDocumentBlob(
          token,
          selectedDocId
        );
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
        setPreviewType(contentType || "");
      } catch (_err) {
        if (active) {
          setPreviewUrl("");
          setPreviewType("");
        }
      } finally {
        if (active) setLoadingPreview(false);
      }
    }

    loadPreview();

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token, selectedDocId]);

  // Sync verification form with currently selected document
  useEffect(() => {
    if (selectedDoc) {
      setReviewStatus(
        selectedDoc.verificationStatus === "ISSUE_FOUND"
          ? "NEEDS_CORRECTION"
          : selectedDoc.verificationStatus || "PENDING"
      );
      setReviewRemarks(selectedDoc.reviewerRemarksMr || "");
      setReviewMsg("");
      setReviewErr("");
    }
  }, [selectedDoc]);

  async function handleSaveReview(event) {
    event.preventDefault();
    if (!selectedDoc) return;
    setReviewMsg("");
    setReviewErr("");

    if (reviewStatus === "NEEDS_CORRECTION" && reviewRemarks.trim().length < 8) {
      setReviewErr(
        lang === "mr"
          ? "दुरुस्ती आवश्यक म्हणून चिन्हांकित करण्यासाठी किमान ८ अक्षरांचा शेरा आवश्यक आहे."
          : "Remarks (at least 8 characters) are required for NEEDS_CORRECTION."
      );
      return;
    }

    setSavingReview(true);
    try {
      await saveDocumentVerification(token, selectedDoc.id, {
        verificationStatus: reviewStatus,
        remarks: reviewRemarks.trim(),
      });
      setReviewMsg(
        lang === "mr"
          ? "पडताळणी नोंद जतन झाली आणि इतिहास अद्ययावत झाला."
          : "Verification saved and added to audit history."
      );
      await loadDocuments();
    } catch (err) {
      setReviewErr(err.message);
    } finally {
      setSavingReview(false);
    }
  }

  async function handleUpload(event) {
    event.preventDefault();
    if (!uploadFile || !selectedAppId) return;
    setUploading(true);
    setReviewErr("");
    setReviewMsg("");
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("category", uploadCategory);
      if (uploadLabelMr.trim()) {
        formData.append("labelMr", uploadLabelMr.trim());
      }
      if (replaceSelected && selectedDoc) {
        formData.append("replacesDocumentId", String(selectedDoc.id));
      }
      await uploadApplicationDocument(token, selectedAppId, formData);
      setUploadFile(null);
      setUploadLabelMr("");
      setReplaceSelected(false);
      setReviewMsg(
        lang === "mr"
          ? "कागदपत्र खाजगी स्टोरेजमध्ये यशस्वीरीत्या अपलोड झाले."
          : "Document uploaded to private storage."
      );
      await loadDocuments();
    } catch (err) {
      setReviewErr(err.message);
    } finally {
      setUploading(false);
    }
  }

  const checklist = docData?.checklist;
  const documents = docData?.documents || [];
  const isPdf = previewType.includes("pdf");

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          lang === "mr"
            ? "कागदपत्र पडताळणी केंद्र"
            : "Document Verification Workspace"
        }
        subtitle={
          lang === "mr"
            ? "खाजगी स्टोरेजमधील PDF / JPG / PNG कागदपत्रांची मॅन्युअल तपासणी"
            : "Manual review of private PDF / JPG / PNG supporting documents"
        }
        action={
          <div className="min-w-[260px]">
            <select
              value={selectedAppId}
              onChange={(e) => setSelectedAppId(e.target.value)}
              disabled={loadingApps}
              className="min-h-[44px] w-full rounded-xl border border-teal-200 bg-white px-3.5 text-sm font-semibold text-slate-800 focus:border-brand-teal focus:outline-none"
            >
              {apps.length === 0 && (
                <option value="">
                  {lang === "mr" ? "अर्ज उपलब्ध नाहीत" : "No applications"}
                </option>
              )}
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.applicationNumber} —{" "}
                  {lang === "mr" ? a.applicantNameMr : a.applicantNameEn}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* Authenticity Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-brand-cream px-4 py-3 text-sm font-medium text-amber-950">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-saffron-dark" />
        <p>
          {lang === "mr"
            ? "सूचना: ही प्रणाली कागदपत्रांची सत्यता आपोआप तपासत नाही. सर्व पडताळणी अधिकाऱ्यांनी स्वतः करणे आवश्यक आहे. सार्वजनिक डेमोमध्ये केवळ काल्पनिक कागदपत्रे वापरा."
            : "Note: This system does NOT verify document authenticity automatically. Manual officer review is required. Use synthetic documents only."}
        </p>
      </div>

      {error && (
        <Card className="border-rose-200 bg-rose-50/70">
          <div className="flex items-center gap-2 text-sm font-semibold text-rose-800">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        </Card>
      )}

      {loadingDocs ? (
        <Card>
          <div className="flex flex-col items-center justify-center gap-3 py-14">
            <Loader2 className="h-8 w-8 animate-spin text-brand-teal" />
            <p className="text-sm font-semibold text-slate-600">
              {lang === "mr"
                ? "कागदपत्रे लोड होत आहेत..."
                : "Loading documents..."}
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* LEFT: Document Preview + Zoom Controls */}
          <div className="space-y-4 lg:col-span-7">
            <Card
              title={
                selectedDoc
                  ? `${selectedDoc.labelMr} (v${selectedDoc.docVersion || 1})`
                  : lang === "mr"
                  ? "कागदपत्र पूर्वावलोकन"
                  : "Document Preview"
              }
              subtitle={selectedDoc ? selectedDoc.fileName : undefined}
              action={
                !isPdf && previewUrl ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(50, z - 25))}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-teal-50"
                      aria-label="Zoom out"
                    >
                      <ZoomOut className="h-4 w-4" />
                    </button>
                    <span className="min-w-[44px] text-center text-xs font-bold text-slate-700">
                      {zoom}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(200, z + 25))}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-teal-50"
                      aria-label="Zoom in"
                    >
                      <ZoomIn className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoom(100)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-teal-50"
                      aria-label="Reset zoom"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  </div>
                ) : null
              }
            >
              {/* Document Selector Chips */}
              <div className="mb-4 flex flex-wrap gap-2">
                {documents.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    {lang === "mr"
                      ? "या अर्जासाठी अद्याप कागदपत्रे अपलोड केलेली नाहीत."
                      : "No documents uploaded yet."}
                  </p>
                ) : (
                  documents.map((doc) => {
                    const isSelected = doc.id === selectedDocId;
                    const badge =
                      STATUS_BADGE[doc.verificationStatus] ||
                      STATUS_BADGE.PENDING;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => setSelectedDocId(doc.id)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                          isSelected
                            ? "border-brand-teal bg-brand-teal text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-teal-300"
                        } ${doc.isLatest === false ? "opacity-65" : ""}`}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>
                          {doc.labelMr} (v{doc.docVersion || 1})
                          {doc.isLatest === false ? " [जुनी]" : ""}
                        </span>
                        {!isSelected && (
                          <Badge variant={badge.variant}>
                            {lang === "mr" ? badge.mr : badge.en}
                          </Badge>
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Preview Box */}
              <div className="flex min-h-[420px] items-center justify-center overflow-auto rounded-2xl border border-slate-200 bg-slate-50 p-3">
                {loadingPreview ? (
                  <Loader2 className="h-8 w-8 animate-spin text-brand-teal" />
                ) : !previewUrl ? (
                  <p className="text-sm font-medium text-slate-500">
                    {lang === "mr"
                      ? "पूर्वावलोकनासाठी वरीलपैकी एक कागदपत्र निवडा."
                      : "Select a document above to preview."}
                  </p>
                ) : isPdf ? (
                  <iframe
                    src={previewUrl}
                    title={selectedDoc?.fileName || "PDF Preview"}
                    className="h-[460px] w-full rounded-xl border-0 bg-white"
                  />
                ) : (
                  <img
                    src={previewUrl}
                    alt={selectedDoc?.labelMr || "Document preview"}
                    style={{ width: `${zoom}%`, maxWidth: "none" }}
                    className="rounded-xl shadow-sm transition-all"
                  />
                )}
              </div>
            </Card>
          </div>

          {/* RIGHT: Checklist + Verification Form + Upload */}
          <div className="space-y-4 lg:col-span-5">
            {/* Configurable Checklist */}
            <Card
              title={
                lang === "mr"
                  ? "कागदपत्र तपासणी यादी"
                  : "Configurable Checklist"
              }
              subtitle={
                checklist
                  ? lang === "mr"
                    ? `गहाळ: ${checklist.summary.missingCount} • प्रलंबित: ${checklist.summary.pendingCount} • तपासले: ${checklist.summary.verifiedCount} • दुरुस्ती: ${checklist.summary.needsCorrectionCount}`
                    : `Missing: ${checklist.summary.missingCount} • Pending: ${checklist.summary.pendingCount} • Verified: ${checklist.summary.verifiedCount} • Needs fix: ${checklist.summary.needsCorrectionCount}`
                  : undefined
              }
            >
              <ul className="space-y-2.5">
                {(checklist?.items || []).map((item) => {
                  const badge =
                    STATUS_BADGE[item.state] || STATUS_BADGE.MISSING;
                  return (
                    <li
                      key={item.category}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {lang === "mr" ? item.labelMr : item.labelEn}
                            {item.required && (
                              <span className="ml-1 text-rose-600">*</span>
                            )}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {item.alternativesMr.join(" / ")}
                          </p>
                        </div>
                        <Badge variant={badge.variant}>
                          {lang === "mr" ? badge.mr : badge.en}
                        </Badge>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>

            {/* Verification Save Form */}
            {selectedDoc && (
              <Card
                title={
                  lang === "mr"
                    ? "पडताळणी निर्णय जतन करा"
                    : "Save Verification Result"
                }
                subtitle={
                  selectedDoc.reviewedBy
                    ? `${lang === "mr" ? "शेवटची तपासणी:" : "Last reviewed:"} ${
                        lang === "mr"
                          ? selectedDoc.reviewedBy.fullNameMr
                          : selectedDoc.reviewedBy.fullNameEn
                      } (${formatDateTimeShort(selectedDoc.reviewedAt)})`
                    : lang === "mr"
                    ? "अद्याप कोणीही तपासणी केलेली नाही."
                    : "Not yet reviewed."
                }
              >
                {reviewMsg && (
                  <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{reviewMsg}</span>
                  </div>
                )}
                {reviewErr && (
                  <div className="mb-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{reviewErr}</span>
                  </div>
                )}

                <form onSubmit={handleSaveReview} className="space-y-3">
                  <select
                    value={reviewStatus}
                    onChange={(e) => setReviewStatus(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800"
                  >
                    <option value="VERIFIED">
                      {lang === "mr" ? "तपासले (VERIFIED)" : "VERIFIED"}
                    </option>
                    <option value="NEEDS_CORRECTION">
                      {lang === "mr"
                        ? "दुरुस्ती आवश्यक (NEEDS_CORRECTION)"
                        : "NEEDS_CORRECTION"}
                    </option>
                    <option value="PENDING">
                      {lang === "mr" ? "प्रलंबित (PENDING)" : "PENDING"}
                    </option>
                  </select>

                  <textarea
                    rows={3}
                    value={reviewRemarks}
                    onChange={(e) => setReviewRemarks(e.target.value)}
                    placeholder={
                      lang === "mr"
                        ? "अधिकारी शेरा (दुरुस्ती आवश्यक असल्यास कारण अनिवार्य)..."
                        : "Officer remarks (required for NEEDS_CORRECTION)..."
                    }
                    className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:border-brand-teal focus:outline-none"
                  />

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    fullWidth
                    disabled={savingReview}
                  >
                    {savingReview ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    {lang === "mr"
                      ? "पडताळणी जतन करा"
                      : "Save Verification"}
                  </Button>
                </form>
              </Card>
            )}

            {/* Simple Upload / New Version Form */}
            <Card
              title={
                lang === "mr"
                  ? "कागदपत्र अपलोड (PDF / JPG / PNG, कमाल 5 MB)"
                  : "Upload Document (PDF / JPG / PNG, max 5 MB)"
              }
            >
              <form onSubmit={handleUpload} className="space-y-3">
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800"
                >
                  {(docData?.categories || []).map((c) => (
                    <option key={c.key} value={c.key}>
                      {lang === "mr" ? c.labelMr : c.labelEn}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={uploadLabelMr}
                  onChange={(e) => setUploadLabelMr(e.target.value)}
                  placeholder={
                    lang === "mr"
                      ? "मराठी नाव (उदा. वेतन पत्रक नमुना)"
                      : "Label in Marathi (optional)"
                  }
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm"
                />

                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:font-semibold file:text-brand-teal"
                />

                {selectedDoc && (
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={replaceSelected}
                      onChange={(e) => setReplaceSelected(e.target.checked)}
                      className="h-4 w-4 accent-brand-teal"
                    />
                    {lang === "mr"
                      ? `"${selectedDoc.labelMr}" ची नवीन आवृत्ती म्हणून जतन करा (जुनी आवृत्ती सुरक्षित राहील)`
                      : `Upload as new version of "${selectedDoc.labelMr}" (keeps old version)`}
                  </label>
                )}

                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  disabled={!uploadFile || uploading}
                >
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {lang === "mr" ? "खाजगी स्टोरेजमध्ये अपलोड करा" : "Upload"}
                </Button>
              </form>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

export default function VerificationPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-brand-teal" />
        </div>
      }
    >
      <VerificationContent />
    </Suspense>
  );
}
