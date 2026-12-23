const fs = require("fs");
const PDFDocument = require("pdfkit");

const DEVANAGARI_FONT_CANDIDATES = [
  "C:\\Windows\\Fonts\\Nirmala.ttc",
  "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf",
];

// Generate a plain, clearly watermarked demonstration decision summary PDF.
// Contains NO official government seals, NO digital signatures, and NO legal validity claims.
function streamDecisionSummaryPdf({ res, application }) {
  const doc = new PDFDocument({ size: "A4", margin: 48 });

  // Attempt to register a Devanagari-capable font when available on the host OS
  let devanagariFont = null;
  for (const fontPath of DEVANAGARI_FONT_CANDIDATES) {
    if (fs.existsSync(fontPath)) {
      try {
        if (fontPath.toLowerCase().endsWith(".ttc")) {
          doc.registerFont("Devanagari", fontPath, "NirmalaUI");
        } else {
          doc.registerFont("Devanagari", fontPath);
        }
        devanagariFont = "Devanagari";
        break;
      } catch (_err) {
        devanagariFont = null;
      }
    }
  }

  const useTextFont = (preferred = "Helvetica") =>
    devanagariFont ? "Devanagari" : preferred;

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="lokseva_demo_summary_${application.applicationNumber}.pdf"`
  );
  res.setHeader("X-Content-Type-Options", "nosniff");

  doc.pipe(res);

  // Prominent top demonstration disclaimer banner
  doc
    .rect(48, 42, 499, 54)
    .fillAndStroke("#FFFBEB", "#F59E0B");

  doc
    .fillColor("#92400E")
    .font(useTextFont("Helvetica-Bold"))
    .fontSize(13)
    .text(
      devanagariFont
        ? "प्रात्यक्षिक प्रत — अधिकृत शासकीय प्रमाणपत्र नाही."
        : "DEMONSTRATION COPY — NOT AN OFFICIAL GOVERNMENT CERTIFICATE.",
      58,
      53,
      { align: "center", width: 479 }
    );

  doc
    .font("Helvetica-Bold")
    .fontSize(9.5)
    .fillColor("#78350F")
    .text(
      "DEMONSTRATION COPY — NOT AN OFFICIAL GOVERNMENT CERTIFICATE (NO SEAL / NO DIGITAL SIGNATURE)",
      58,
      74,
      { align: "center", width: 479 }
    );

  doc.moveDown(3);

  // Title
  doc
    .fillColor("#0F766E")
    .font("Helvetica-Bold")
    .fontSize(18)
    .text("LokSeva AI — Decision Summary (Demo)", { align: "left" });

  doc
    .fillColor("#475569")
    .font("Helvetica")
    .fontSize(10)
    .text("Independent Technical Interview Demonstration Application");

  doc
    .moveTo(48, doc.y + 8)
    .lineTo(547, doc.y + 8)
    .strokeColor("#CBD5E1")
    .stroke();
  doc.moveDown(1.5);

  // Key Application Metadata Table
  const addRow = (label, value) => {
    const startY = doc.y;
    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor("#334155")
      .text(label, 52, startY, { width: 170 });
    doc
      .font(useTextFont("Helvetica"))
      .fontSize(10)
      .fillColor("#0F172A")
      .text(String(value || "—"), 230, startY, { width: 310 });
    doc.moveDown(0.55);
  };

  addRow("Application Number:", application.applicationNumber);
  addRow("Application Version:", `v${application.version || 1}`);
  addRow(
    "Applicant (Fictional):",
    devanagariFont
      ? `${application.applicantNameMr} (${application.applicantNameEn})`
      : application.applicantNameEn
  );
  addRow(
    "Village / Taluka / District:",
    `${application.villageEn}, ${application.taluka}, ${application.district}`
  );
  addRow("Income Period:", application.incomePeriod || "FY 2025-26");
  addRow(
    "Declared Annual Income:",
    `INR ${Number(application.annualIncome || 0).toLocaleString("en-IN")}`
  );
  addRow("Current Stage:", application.currentStage);
  addRow("Final Status:", application.status);
  addRow("Configured Due Date:", application.dueDate || "—");
  addRow(
    "Office:",
    application.office
      ? `${application.office.code} — ${application.office.nameEn}`
      : `Office #${application.officeId}`
  );
  addRow(
    "Decision Officer:",
    application.decisionOfficer
      ? `${application.decisionOfficer.fullNameEn} (${application.decisionOfficer.role})`
      : "Pending / Not Recorded"
  );
  addRow(
    "Decision Timestamp:",
    application.decidedAt
      ? new Date(application.decidedAt).toISOString()
      : "Not Decided Yet"
  );

  doc.moveDown(0.6);
  doc
    .font("Helvetica-Bold")
    .fontSize(11)
    .fillColor("#0F766E")
    .text("Final Human-Reviewed Decision Remarks:", 52);
  doc
    .font(useTextFont("Helvetica"))
    .fontSize(10)
    .fillColor("#0F172A")
    .text(
      application.finalDecisionRemarksMr ||
        application.remarksMr ||
        "No remarks recorded.",
      52,
      doc.y + 4,
      { width: 490 }
    );

  // Verified documents summary
  doc.moveDown(1.2);
  doc
    .font("Helvetica-Bold")
    .fontSize(11)
    .fillColor("#0F766E")
    .text("Documents Summary (Manual Review):", 52);
  doc.moveDown(0.3);

  const docs = (application.documents || []).filter((d) => d.isLatest !== false);
  if (docs.length === 0) {
    doc.font("Helvetica").fontSize(10).fillColor("#64748B").text("No documents recorded.", 52);
  } else {
    docs.forEach((d, idx) => {
      doc
        .font(useTextFont("Helvetica"))
        .fontSize(9.5)
        .fillColor("#1E293B")
        .text(
          `${idx + 1}. ${devanagariFont ? d.labelMr : d.docType} (v${d.docVersion || 1}) — Status: ${d.verificationStatus}`,
          56,
          doc.y,
          { width: 486 }
        );
    });
  }

  // Footer disclaimer (no seal, no signature block)
  doc.moveDown(2.2);
  doc
    .rect(48, doc.y, 499, 52)
    .fillAndStroke("#F1F5F9", "#CBD5E1");
  const footerY = doc.y + 10;
  doc
    .font(useTextFont("Helvetica-Bold"))
    .fontSize(9.5)
    .fillColor("#334155")
    .text(
      devanagariFont
        ? "प्रात्यक्षिक प्रत — अधिकृत शासकीय प्रमाणपत्र नाही. कोणतीही डिजिटल स्वाक्षरी किंवा शासकीय मुद्रा नाही."
        : "Demonstration summary only. No official government seal, signature, or legal validity.",
      58,
      footerY,
      { align: "center", width: 479 }
    );
  doc
    .font("Helvetica")
    .fontSize(8.5)
    .fillColor("#64748B")
    .text(
      `Generated on ${new Date().toISOString()} • LokSeva AI Demo System`,
      58,
      footerY + 20,
      { align: "center", width: 479 }
    );

  doc.end();
}

module.exports = {
  streamDecisionSummaryPdf,
};
