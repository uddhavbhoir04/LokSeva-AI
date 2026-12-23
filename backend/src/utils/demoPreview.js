// Generates a lightweight synthetic SVG preview for seeded metadata rows
// that do not have a physical file uploaded yet.
// Clearly marked DEMO ONLY — never claims authenticity.
function buildSyntheticDemoSvg({ doc, application }) {
  const safeLabel = String(doc.labelMr || doc.docType || "Document")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const safeFile = String(doc.fileName || "demo_document.pdf")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const safeAppNo = String(application?.applicationNumber || "DEMO")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const safeApplicant = String(application?.applicantNameEn || "Fictional Citizen")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560" viewBox="0 0 800 560">
  <rect width="800" height="560" fill="#F0FDFA"/>
  <rect x="36" y="36" width="728" height="488" rx="20" fill="#FFFFFF" stroke="#0F766E" stroke-width="2" stroke-dasharray="10 6"/>
  <rect x="36" y="36" width="728" height="72" rx="20" fill="#0F766E"/>
  <text x="68" y="80" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#FFFFFF">LokSeva AI — SYNTHETIC DEMO PREVIEW</text>
  <rect x="68" y="138" width="240" height="34" rx="17" fill="#FFFBEB" stroke="#F59E0B" stroke-width="1.5"/>
  <text x="86" y="160" font-family="Arial, sans-serif" font-size="13" font-weight="bold" fill="#92400E">DEMO ONLY • NOT OFFICIAL</text>
  <text x="68" y="218" font-family="Arial, sans-serif" font-size="15" fill="#64748B">Application Number</text>
  <text x="68" y="244" font-family="Arial, sans-serif" font-size="22" font-weight="bold" fill="#0F172A">${safeAppNo}</text>
  <text x="68" y="294" font-family="Arial, sans-serif" font-size="15" fill="#64748B">Fictional Applicant</text>
  <text x="68" y="320" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#0F172A">${safeApplicant}</text>
  <text x="68" y="370" font-family="Arial, sans-serif" font-size="15" fill="#64748B">Document Type / Label (Version v${doc.docVersion || 1})</text>
  <text x="68" y="396" font-family="Arial, sans-serif" font-size="20" font-weight="bold" fill="#0F766E">${safeLabel}</text>
  <text x="68" y="438" font-family="Arial, sans-serif" font-size="13" fill="#475569">Sample filename: ${safeFile}</text>
  <line x1="68" y1="466" x2="732" y2="466" stroke="#E2E8F0" stroke-width="1.5"/>
  <text x="68" y="496" font-family="Arial, sans-serif" font-size="13" fill="#64748B">Note: This system does not verify document authenticity automatically. Manual officer review required.</text>
</svg>`;
}

module.exports = {
  buildSyntheticDemoSvg,
};
