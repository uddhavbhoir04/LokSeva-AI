// Simple formatting helpers for Marathi-first application UI

export const STAGE_LABELS = {
  CLERK_REVIEW: { mr: "प्राथमिक छाननी", en: "Clerk Review" },
  INITIAL_SCRUTINY: { mr: "प्राथमिक छाननी", en: "Clerk Review" },
  DETAILED_VERIFICATION: { mr: "सविस्तर पडताळणी", en: "Detailed Verification" },
  FINAL_REVIEW: { mr: "अंतिम निर्णय", en: "Final Review" },
  FINAL_APPROVAL: { mr: "अंतिम निर्णय", en: "Final Review" },
  COMPLETED: { mr: "पूर्ण", en: "Completed" },
};

export const ROLE_LABELS = {
  CLERK: { mr: "लिपिक", en: "Clerk" },
  SENIOR_CLERK: { mr: "वरिष्ठ लिपिक", en: "Senior Clerk" },
  APPROVING_OFFICER: { mr: "मंजुरी अधिकारी", en: "Approving Officer" },
  SYSTEM: { mr: "प्रणाली", en: "System" },
};

export const ACTION_LABELS = {
  APPLICATION_SUBMITTED: { mr: "नवीन अर्ज सादर", en: "Application Submitted" },
  CORRECTED_APPLICATION_SUBMITTED: { mr: "दुरुस्त अर्ज सादर", en: "Corrected Submission" },
  FORWARDED_TO_VERIFICATION: { mr: "पडताळणीसाठी पुढे पाठवले", en: "Forwarded to Verification" },
  FORWARDED_TO_FINAL_REVIEW: { mr: "अंतिम निर्णयासाठी सादर", en: "Forwarded to Final Review" },
  RETURNED_FOR_CORRECTION: { mr: "दुरुस्तीसाठी परत पाठवले", en: "Returned for Correction" },
  APPLICATION_RESUBMITTED: { mr: "पुन्हा सादर केले", en: "Resubmitted" },
  APPLICATION_APPROVED: { mr: "अर्ज मंजूर", en: "Approved" },
  APPLICATION_REJECTED: { mr: "अर्ज नामंजूर", en: "Rejected" },
};

export function formatDateTimeShort(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const STATUS_LABELS = {
  PENDING: { mr: "प्रलंबित", en: "Pending", variant: "pending" },
  IN_REVIEW: { mr: "पडताळणीत", en: "In Review", variant: "review" },
  RETURNED: { mr: "परत पाठवले", en: "Returned", variant: "pending" },
  APPROVED: { mr: "मंजूर", en: "Approved", variant: "approved" },
  REJECTED: { mr: "नामंजूर", en: "Rejected", variant: "rejected" },
};

export const PRIORITY_LABELS = {
  OVERDUE: { mr: "मुदत उलटली", en: "Overdue", variant: "rejected" },
  URGENT: { mr: "तातडीचे लक्ष", en: "Immediate Attention", variant: "pending" },
  NORMAL: { mr: "सामान्य", en: "Normal", variant: "teal" },
  RETURNED: { mr: "परत पाठवले", en: "Returned", variant: "info" },
  COMPLETED: { mr: "पूर्ण", en: "Completed", variant: "approved" },
};

export function formatCurrencyINR(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return "₹ 0";
  return `₹ ${num.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

export function formatDateShort(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatRemainingDays(days, status, lang = "mr") {
  if (status === "APPROVED" || status === "REJECTED") {
    return lang === "mr" ? "निर्णय पूर्ण" : "Completed";
  }
  if (status === "RETURNED") {
    return lang === "mr" ? "दुरुस्ती बाकी" : "Awaiting fix";
  }
  if (days === null || days === undefined) {
    return "—";
  }
  if (days < 0) {
    const abs = Math.abs(days);
    return lang === "mr" ? `${abs} दिवस उशीर` : `${abs}d overdue`;
  }
  if (days === 0) {
    return lang === "mr" ? "आज अंतिम दिवस" : "Due today";
  }
  return lang === "mr" ? `${days} दिवस बाकी` : `${days}d left`;
}
