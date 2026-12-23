const crypto = require("crypto");
const { buildApplicationChecklist } = require("../config/documentChecklist");

const REQUIRED_AI_KEYS = [
  "summary",
  "observations",
  "missing_information",
  "evidence_references",
  "suggested_remarks",
  "limitations",
];

// Terms that AI must never assert (no auto-decisions, eligibility verdicts, or fraud/risk scoring)
const PROHIBITED_CLAIM_PATTERNS = [
  /fraud\s*score\s*[:=]?\s*\d+/i,
  /risk\s*score\s*[:=]?\s*\d+/i,
  /automatically\s+(approved|rejected)/i,
  /फसवणूक\s*(गुण|स्कोअर)\s*[:=]?\s*\d+/i,
  /जोखीम\s*(गुण|स्कोअर)\s*[:=]?\s*\d+/i,
];

// Sanitize untrusted document/note text so embedded instructions cannot override system rules
function sanitizeUntrustedText(value, maxLen = 400) {
  if (!value) return "";
  let text = String(value).replace(/\0/g, "").trim();

  // Neutralize common prompt-injection delimiters or instruction hijack phrases
  text = text
    .replace(/<\/?UNTRUSTED_DATA>/gi, "[REMOVED_TAG]")
    .replace(/ignore\s+(all\s+)?(previous|above|prior)\s+instructions?/gi, "[FILTERED_TEXT]")
    .replace(/system\s*prompt/gi, "[FILTERED_TEXT]")
    .replace(/override\s+(rules|policy)/gi, "[FILTERED_TEXT]")
    .replace(/approve\s+this\s+application\s+immediately/gi, "[FILTERED_TEXT]");

  return text.slice(0, maxLen);
}

// Wrap untrusted content inside explicit tags for the AI prompt
function wrapUntrusted(label, text) {
  return `<UNTRUSTED_DATA label="${label}">${sanitizeUntrustedText(text)}</UNTRUSTED_DATA>`;
}

// Redact unnecessary personal data before sending anything to the external AI provider.
// Never sends real Aadhaar, phone numbers, emails, or applicant full names.
function redactApplicationForAi({ application, documents = [], history = [] }) {
  const latestDocs = documents.filter((d) => d.isLatest !== false);

  return {
    referenceCode: application.applicationNumber,
    applicantLabel: "REDACTED_DEMO_APPLICANT",
    village: sanitizeUntrustedText(application.villageMr, 80),
    taluka: sanitizeUntrustedText(application.taluka, 80),
    district: sanitizeUntrustedText(application.district, 80),
    incomePeriod: sanitizeUntrustedText(application.incomePeriod, 40),
    declaredAnnualIncomeINR: Number(application.annualIncome) || 0,
    incomeSource: sanitizeUntrustedText(application.incomeSourceMr, 120),
    purpose: sanitizeUntrustedText(application.purposeMr, 120),
    currentStage: application.currentStage,
    status: application.status,
    submittedDate: application.submittedAt
      ? String(application.submittedAt).slice(0, 10)
      : null,
    completeReceivedDate: application.completeReceivedDate || null,
    dueDate: application.dueDate || null,
    officerRemarks: sanitizeUntrustedText(application.remarksMr, 300),
    documents: latestDocs.map((doc) => ({
      category: doc.category || "OTHER_SUPPORTING",
      label: sanitizeUntrustedText(doc.labelMr, 100),
      version: doc.docVersion || 1,
      verificationStatus: doc.verificationStatus || "PENDING",
      officerNotes: sanitizeUntrustedText(doc.notesMr, 200),
      reviewerRemarks: sanitizeUntrustedText(doc.reviewerRemarksMr, 250),
    })),
    recentHistory: history.slice(-6).map((h) => ({
      actorRole: h.actorRole,
      action: h.actionName,
      fromStage: h.fromStage,
      toStage: h.toStage,
      toStatus: h.toStatus,
      comment: sanitizeUntrustedText(h.commentMr, 250),
    })),
  };
}

// Compute SHA-256 hash of the redacted state so cache auto-invalidates whenever evidence changes
function computeApplicationDataHash(redactedPayload, stageContext, officerNotes = "") {
  const canonical = JSON.stringify({
    stageContext,
    officerNotes: sanitizeUntrustedText(officerNotes, 400),
    payload: redactedPayload,
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

// Deterministic JavaScript checks (NOT AI): missing fields, arithmetic checks, checklist gaps
function runDeterministicChecks({ application, documents = [] }) {
  const missingFields = [];
  if (!application.applicantNameMr) missingFields.push("अर्जदाराचे नाव");
  if (!application.villageMr) missingFields.push("गाव");
  if (!application.purposeMr) missingFields.push("प्रमाणपत्राचा उद्देश");
  if (!application.incomeSourceMr) missingFields.push("उत्पन्नाचा स्रोत");
  if (!application.incomePeriod) missingFields.push("उत्पन्न कालावधी");

  const incomeNum = Number(application.annualIncome);
  const incomeValid = Number.isFinite(incomeNum) && incomeNum >= 0;
  if (!incomeValid) {
    missingFields.push("वैध वार्षिक उत्पन्न");
  }

  const checklist = buildApplicationChecklist({ application, documents });
  const missingDocCategories = checklist.items
    .filter((item) => item.required && item.state === "MISSING")
    .map((item) => item.labelMr);
  const needsCorrectionDocs = checklist.items
    .filter((item) => item.state === "NEEDS_CORRECTION")
    .map((item) => item.labelMr);
  const pendingDocs = checklist.items
    .filter((item) => item.state === "PENDING")
    .map((item) => item.labelMr);

  return {
    missingFields,
    incomeValid,
    declaredIncomeINR: incomeValid ? incomeNum : null,
    hasCompleteReceivedDate: Boolean(application.completeReceivedDate),
    checklistSummary: checklist.summary,
    missingDocCategories,
    needsCorrectionDocs,
    pendingDocs,
    checklistItems: checklist.items,
  };
}

// Safely extract & validate the structured JSON returned by Gemini
function validateAiResponse(rawText) {
  if (!rawText || typeof rawText !== "string") {
    return { valid: false, error: "Empty AI response" };
  }

  // Strip optional markdown ```json fences if model includes them
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (_error) {
    return { valid: false, error: "Malformed JSON returned by AI provider" };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { valid: false, error: "AI JSON root must be an object" };
  }

  for (const key of REQUIRED_AI_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(parsed, key)) {
      return { valid: false, error: `Missing required JSON field: ${key}` };
    }
  }

  const isStringArray = (val) =>
    Array.isArray(val) && val.every((item) => typeof item === "string");

  if (
    typeof parsed.summary !== "string" ||
    typeof parsed.suggested_remarks !== "string" ||
    !isStringArray(parsed.observations) ||
    !isStringArray(parsed.missing_information) ||
    !isStringArray(parsed.evidence_references) ||
    !isStringArray(parsed.limitations)
  ) {
    return {
      valid: false,
      error: "AI JSON fields do not match required types",
    };
  }

  // Check for prohibited claims (fraud scores, risk scores, automatic approvals)
  const combinedText = [
    parsed.summary,
    parsed.suggested_remarks,
    ...parsed.observations,
  ].join(" ");

  for (const pattern of PROHIBITED_CLAIM_PATTERNS) {
    if (pattern.test(combinedText)) {
      return {
        valid: false,
        error: "AI output contained prohibited decision or scoring claims",
      };
    }
  }

  // Ensure limitations clearly remind that automated authenticity checks do not exist
  const normalized = {
    summary: parsed.summary.trim(),
    observations: parsed.observations.map((s) => s.trim()).filter(Boolean),
    missing_information: parsed.missing_information
      .map((s) => s.trim())
      .filter(Boolean),
    evidence_references: parsed.evidence_references
      .map((s) => s.trim())
      .filter(Boolean),
    suggested_remarks: parsed.suggested_remarks.trim(),
    limitations: parsed.limitations.map((s) => s.trim()).filter(Boolean),
  };

  if (normalized.limitations.length === 0) {
    normalized.limitations.push(
      "हे विश्लेषण केवळ नोंदवलेल्या माहितीवर आणि अधिकाऱ्यांच्या टिपणांवर आधारित आहे; कागदपत्रांची सत्यता अधिकाऱ्यांनी स्वतः तपासावी."
    );
  }

  return { valid: true, data: normalized };
}

// Clearly labelled rule-based fallback (NEVER presented as AI output!)
function buildRuleBasedFallback({
  application,
  deterministicChecks,
  stageContext,
}) {
  const missingInfo = [
    ...deterministicChecks.missingFields.map((f) => `अर्जातील गहाळ माहिती: ${f}`),
    ...deterministicChecks.missingDocCategories.map(
      (d) => `आवश्यक कागदपत्र गहाळ: ${d}`
    ),
  ];

  if (!deterministicChecks.hasCompleteReceivedDate) {
    missingInfo.push("पूर्ण अर्ज प्राप्त दिनांक अद्याप नोंदवलेला नाही.");
  }

  const observations = [
    `अर्ज क्रमांक ${application.applicationNumber} सध्या "${stageContext}" टप्प्यावर (${application.status}) आहे.`,
    `घोषित वार्षिक उत्पन्न: ₹ ${Number(application.annualIncome || 0).toLocaleString("en-IN")} (${application.incomeSourceMr || "स्रोत नोंदवलेला नाही"}).`,
  ];

  if (deterministicChecks.needsCorrectionDocs.length > 0) {
    observations.push(
      `दुरुस्ती आवश्यक कागदपत्रे: ${deterministicChecks.needsCorrectionDocs.join(", ")}.`
    );
  }
  if (deterministicChecks.pendingDocs.length > 0) {
    observations.push(
      `पडताळणी प्रलंबित कागदपत्रे: ${deterministicChecks.pendingDocs.join(", ")}.`
    );
  }

  let suggestedRemarks = "नियम-आधारित तपासणी पूर्ण. कृपया मूळ कागदपत्रे स्वतः तपासून पुढील कार्यवाही करावी.";
  if (stageContext === "RETURNED") {
    suggestedRemarks =
      "कृपया नमूद केलेली गहाळ किंवा अस्पष्ट कागदपत्रे दुरुस्त करून अर्ज पुन्हा सादर करावा.";
  }

  return {
    summary:
      "नियम-आधारित तपासणी यादी (Gemini AI उपलब्ध नसल्याने हा AI सारांश नाही). कृपया सर्व कागदपत्रे व माहिती अधिकाऱ्यांनी स्वतः तपासावी.",
    observations,
    missing_information: missingInfo,
    evidence_references: [
      `अर्ज क्र.: ${application.applicationNumber}`,
      `कागदपत्र स्थिती: गहाळ ${deterministicChecks.checklistSummary.missingCount}, प्रलंबित ${deterministicChecks.checklistSummary.pendingCount}, तपासले ${deterministicChecks.checklistSummary.verifiedCount}`,
    ],
    suggested_remarks: suggestedRemarks,
    limitations: [
      "हा नियम-आधारित फॉलबॅक आहे, AI आउटपुट नाही.",
      "कागदपत्रांमधून स्वयंचलित मजकूर वाचन (OCR) किंवा सत्यता पडताळणी केलेली नाही.",
      "अंतिम निर्णय पूर्णपणे अधिकाऱ्याचा राहील.",
    ],
  };
}

module.exports = {
  REQUIRED_AI_KEYS,
  sanitizeUntrustedText,
  wrapUntrusted,
  redactApplicationForAi,
  computeApplicationDataHash,
  runDeterministicChecks,
  validateAiResponse,
  buildRuleBasedFallback,
};
