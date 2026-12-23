// Configurable document checklist based on application type and income source.
// IMPORTANT: Does NOT hardcode Aadhaar or land ownership (7/12) as mandatory for every citizen.
// Automated software does NOT verify document authenticity — officers perform manual review.

const DOCUMENT_CATEGORIES = {
  IDENTITY_EVIDENCE: {
    key: "IDENTITY_EVIDENCE",
    labelMr: "ओळख पुरावा",
    labelEn: "Identity Evidence",
    required: true,
    alternativesMr: [
      "मतदार ओळखपत्र",
      "पॅन कार्ड",
      "वाहन चालक परवाना",
      "इतर शासकीय ओळख पुरावा (ऐच्छिक)",
    ],
  },
  ADDRESS_EVIDENCE: {
    key: "ADDRESS_EVIDENCE",
    labelMr: "पत्ता / रहिवासी पुरावा",
    labelEn: "Address Evidence",
    required: true,
    alternativesMr: [
      "शिधापत्रिका",
      "वीज बिल / पाणी बिल",
      "रहिवासी दाखला किंवा भाडेकरार",
    ],
  },
  INCOME_EVIDENCE: {
    key: "INCOME_EVIDENCE",
    labelMr: "उत्पन्न पुरावा",
    labelEn: "Income Evidence",
    required: true,
    alternativesMr: [
      "स्व-घोषणापत्र / उत्पन्न विवरण",
      "तलाठी उत्पन्न अहवाल",
      "लागू असल्यास इतर उत्पन्न पुरावा",
    ],
  },
  DECLARATION: {
    key: "DECLARATION",
    labelMr: "स्व-घोषणापत्र (लागू असल्यास)",
    labelEn: "Declaration (where applicable)",
    required: false,
    alternativesMr: ["अर्जदाराचे स्वाक्षरीकृत स्व-घोषणापत्र"],
  },
  OTHER_SUPPORTING: {
    key: "OTHER_SUPPORTING",
    labelMr: "इतर पूरक कागदपत्रे",
    labelEn: "Other Supporting Evidence",
    required: false,
    alternativesMr: ["आवश्यकतेनुसार इतर कोणताही पूरक पुरावा"],
  },
};

// Map legacy document types to their logical category
const DOC_TYPE_TO_CATEGORY = {
  IDENTITY_PROOF: "IDENTITY_EVIDENCE",
  RATION_CARD: "ADDRESS_EVIDENCE",
  RESIDENCE_PROOF: "ADDRESS_EVIDENCE",
  INCOME_DECLARATION: "DECLARATION",
  SALARY_SLIP: "INCOME_EVIDENCE",
  SEVEN_TWELVE: "INCOME_EVIDENCE",
};

// Configurable income-evidence alternatives based on the applicant's income source text
function getIncomeAlternatives(incomeSourceText = "") {
  const src = String(incomeSourceText).toLowerCase();

  if (src.includes("वेतन") || src.includes("नोकरी") || src.includes("salary")) {
    return [
      "मासिक वेतन पत्रक (Salary Slip)",
      "फॉर्म १६ (लागू असल्यास)",
      "नियोक्त्याचे उत्पन्न प्रमाणपत्र",
    ];
  }

  if (src.includes("शेत") || src.includes("द्राक्ष") || src.includes("दुग्ध") || src.includes("agri")) {
    return [
      "लागू असल्यास जमीन / पीक नोंद उतारा",
      "तलाठी किंवा ग्रामसेवक उत्पन्न अहवाल",
      "कृषी उत्पन्न स्व-घोषणापत्र",
    ];
  }

  if (src.includes("व्यापार") || src.includes("व्यवसाय") || src.includes("दुकान") || src.includes("business")) {
    return [
      "व्यावसायिक उत्पन्न विवरण / हिशेब सारांश",
      "आयकर विवरणपत्र (लागू असल्यास)",
      "स्व-घोषणापत्र",
    ];
  }

  return [
    "उत्पन्न स्व-घोषणापत्र",
    "स्थानिक उत्पन्न पडताळणी नोंद",
    "उपलब्ध असल्यास कोणताही पूरक उत्पन्न पुरावा",
  ];
}

// Compute live checklist state for an application from its latest documents
function buildApplicationChecklist({ application, documents }) {
  const latestDocs = (documents || []).filter((doc) => doc.isLatest !== false);

  const items = Object.values(DOCUMENT_CATEGORIES).map((cat) => {
    const matchingDocs = latestDocs.filter((doc) => {
      const docCat =
        doc.category || DOC_TYPE_TO_CATEGORY[doc.docType] || "OTHER_SUPPORTING";
      return docCat === cat.key;
    });

    const alternativesMr =
      cat.key === "INCOME_EVIDENCE"
        ? getIncomeAlternatives(application?.incomeSourceMr)
        : cat.alternativesMr;

    let state = "MISSING";
    if (matchingDocs.length > 0) {
      if (matchingDocs.some((d) => d.verificationStatus === "NEEDS_CORRECTION" || d.verificationStatus === "ISSUE_FOUND")) {
        state = "NEEDS_CORRECTION";
      } else if (matchingDocs.every((d) => d.verificationStatus === "VERIFIED")) {
        state = "VERIFIED";
      } else {
        state = "PENDING";
      }
    }

    return {
      category: cat.key,
      labelMr: cat.labelMr,
      labelEn: cat.labelEn,
      required: cat.required,
      alternativesMr,
      state,
      documentCount: matchingDocs.length,
    };
  });

  const summary = {
    missingCount: items.filter((i) => i.required && i.state === "MISSING").length,
    pendingCount: items.filter((i) => i.state === "PENDING").length,
    verifiedCount: items.filter((i) => i.state === "VERIFIED").length,
    needsCorrectionCount: items.filter((i) => i.state === "NEEDS_CORRECTION").length,
  };

  return {
    items,
    summary,
    disclaimerMr:
      "सूचना: ही प्रणाली कागदपत्रांची सत्यता आपोआप तपासत नाही. सर्व पडताळणी अधिकाऱ्यांनी स्वतः करणे आवश्यक आहे.",
  };
}

module.exports = {
  DOCUMENT_CATEGORIES,
  DOC_TYPE_TO_CATEGORY,
  getIncomeAlternatives,
  buildApplicationChecklist,
};
