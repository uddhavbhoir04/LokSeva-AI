const { Op } = require("sequelize");
const {
  sequelize,
  Application,
  Document,
  WorkflowHistory,
  AiAssistance,
  Office,
  User,
} = require("../models");
const {
  normalizeRole,
  buildApplicationScopeWhere,
  canViewApplication,
  getTeamJuniorIds,
} = require("../utils/accessScope");
const { executeWorkflowAction } = require("../services/workflow.service");
const { streamDecisionSummaryPdf } = require("../services/pdfSummary.service");
const {
  computeDueDate,
  enrichApplication,
  toDateOnly,
} = require("../utils/slaPriority");

const VALID_STAGES = [
  "CLERK_REVIEW",
  "DETAILED_VERIFICATION",
  "FINAL_REVIEW",
  "COMPLETED",
];
const VALID_STATUSES = [
  "PENDING",
  "IN_REVIEW",
  "RETURNED",
  "APPROVED",
  "REJECTED",
];
const VALID_PRIORITIES = [
  "OVERDUE",
  "URGENT",
  "NORMAL",
  "RETURNED",
  "COMPLETED",
];

// Generate a sequential demo application number per office
async function generateApplicationNumber(office, transaction) {
  const shortCode = (office.code || "OFF").split("-")[1] || "GEN";
  const year = new Date().getFullYear();
  const prefix = `LSA-${shortCode}-${year}-`;

  const count = await Application.count({
    where: {
      officeId: office.id,
      applicationNumber: { [Op.like]: `${prefix}%` },
    },
    transaction,
  });

  const nextSeq = String(count + 1).padStart(4, "0");
  return `${prefix}${nextSeq}`;
}

// GET /api/applications
// Office-scoped list with search, stage/status/village/priority filters, and server-side pagination
async function listApplications(req, res, next) {
  try {
    const scopeWhere = await buildApplicationScopeWhere(req.user, User);
    const search = String(req.query.search || "").trim();
    const stage = String(req.query.stage || "").trim().toUpperCase();
    const status = String(req.query.status || "").trim().toUpperCase();
    const village = String(req.query.village || "").trim();
    const priority = String(req.query.priority || "").trim().toUpperCase();
    const view = String(req.query.view || "").trim().toLowerCase();

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 10)
    );

    const where = { [Op.and]: [scopeWhere] };

    if (search) {
      where[Op.and].push({
        [Op.or]: [
          { applicationNumber: { [Op.like]: `%${search}%` } },
          { applicantNameMr: { [Op.like]: `%${search}%` } },
          { applicantNameEn: { [Op.like]: `%${search}%` } },
        ],
      });
    }

    if (stage && VALID_STAGES.includes(stage)) {
      where[Op.and].push({ currentStage: stage });
    }

    if (status && VALID_STATUSES.includes(status)) {
      where[Op.and].push({ status });
    }

    if (village) {
      where[Op.and].push({
        [Op.or]: [{ villageMr: village }, { villageEn: village }],
      });
    }

    const role = normalizeRole(req.user.role);
    let juniorIds = [];
    if (role === "SENIOR") {
      juniorIds = await getTeamJuniorIds(User, req.user.id);
    }

    if (view === "mine") {
      where[Op.and].push({
        [Op.or]: [
          { assignedToUserId: req.user.id },
          { createdBy: req.user.id },
        ],
      });
    } else if (view === "junior" && role === "SENIOR") {
      where[Op.and].push({ createdBy: { [Op.in]: juniorIds.length ? juniorIds : [-1] } });
    } else if (view === "forwarded" && role === "JUNIOR") {
      where[Op.and].push({
        createdBy: req.user.id,
        assignedToUserId: { [Op.ne]: req.user.id },
      });
    } else if (view === "forwarded" && role === "SENIOR") {
      where[Op.and].push({ currentStage: "FINAL_REVIEW" });
    }

    // Fetch distinct villages in this office for the filter dropdown
    const allOfficeVillages = await Application.findAll({
      where: scopeWhere,
      attributes: ["villageMr", "villageEn"],
      group: ["villageMr", "villageEn"],
      order: [["villageMr", "ASC"]],
      raw: true,
    });

    const records = await Application.findAll({
      where,
      include: [
        {
          model: User,
          as: "assignedOfficer",
          attributes: ["id", "fullNameMr", "fullNameEn", "role"],
        },
      ],
      order: [
        ["dueDate", "ASC"],
        ["id", "ASC"],
      ],
    });

    // Enrich with rule-based priority, remaining days, and workflow progress
    let enriched = records.map(enrichApplication);

    // Filter by rule-based priority if requested
    if (priority && VALID_PRIORITIES.includes(priority)) {
      enriched = enriched.filter((app) => app.priority === priority);
    }

    // Sort: actionable overdue/urgent cases first, then by earliest due date
    enriched.sort((a, b) => {
      if (a.isActionable !== b.isActionable) {
        return a.isActionable ? -1 : 1;
      }
      if (a.isActionable && b.isActionable && a.dueDate !== b.dueDate) {
        return String(a.dueDate).localeCompare(String(b.dueDate));
      }
      return b.id - a.id;
    });

    const total = enriched.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * limit;
    const data = enriched.slice(startIdx, startIdx + limit);

    return res.status(200).json({
      success: true,
      data,
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages,
      },
      filters: {
        villages: allOfficeVillages.map((v) => ({
          mr: v.villageMr,
          en: v.villageEn,
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/applications/:id
// Office-scoped single application detail with documents, immutable history, and AI logs
async function getApplicationById(req, res, next) {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID",
      });
    }

    const application = await Application.findByPk(id, {
      include: [
        { model: Office, as: "office" },
        {
          model: User,
          as: "assignedOfficer",
          attributes: ["id", "fullNameMr", "fullNameEn", "role", "email"],
        },
        {
          model: User,
          as: "decisionOfficer",
          attributes: ["id", "fullNameMr", "fullNameEn", "role", "email"],
        },
        { model: Document, as: "documents" },
        {
          model: WorkflowHistory,
          as: "workflowHistory",
          include: [
            {
              model: User,
              as: "actor",
              attributes: ["id", "fullNameMr", "fullNameEn", "role"],
            },
          ],
        },
        { model: AiAssistance, as: "aiAssistanceLogs" },
      ],
      order: [
        [{ model: Document, as: "documents" }, "id", "ASC"],
        [{ model: WorkflowHistory, as: "workflowHistory" }, "createdAt", "ASC"],
        [{ model: AiAssistance, as: "aiAssistanceLogs" }, "createdAt", "DESC"],
      ],
    });

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    // Strict hierarchy & office-level isolation check
    const allowed = await canViewApplication(req.user, application, User);
    if (!allowed) {
      return res.status(403).json({
        success: false,
        errorCode: "FORBIDDEN",
        message: "Access denied. You do not have permission to view this application.",
      });
    }

    return res.status(200).json({
      success: true,
      data: enrichApplication(application),
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/applications
// Registers a demonstration-only fictional application in the authenticated officer's office.
// Does NOT collect Aadhaar or unnecessary personal data.
async function createApplication(req, res, next) {
  const transaction = await sequelize.transaction();
  try {
    const office = await Office.findByPk(req.user.officeId, { transaction });
    if (!office) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: "Officer office not found",
      });
    }

    const applicantNameMr = String(req.body.applicantNameMr || "").trim();
    const applicantNameEn = String(
      req.body.applicantNameEn || applicantNameMr
    ).trim();
    const villageMr = String(req.body.villageMr || "").trim();
    const villageEn = String(req.body.villageEn || villageMr).trim();
    const taluka = String(req.body.taluka || office.taluka).trim();
    const district = String(req.body.district || office.district).trim();
    const purposeMr = String(req.body.purposeMr || "").trim();
    const incomePeriod = String(req.body.incomePeriod || "FY 2025-26").trim();
    const annualIncome = Number(req.body.annualIncome);
    const incomeSourceMr = String(req.body.incomeSourceMr || "").trim();
    const remarksMr = String(req.body.remarksMr || "").trim() || null;

    if (
      !applicantNameMr ||
      !villageMr ||
      !purposeMr ||
      !incomeSourceMr ||
      !Number.isFinite(annualIncome) ||
      annualIncome < 0
    ) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message:
          "Please fill applicant name, village, purpose, income source, and a valid annual income.",
      });
    }

    const submittedAt = req.body.submittedDate
      ? new Date(`${req.body.submittedDate}T09:00:00`)
      : new Date();
    const completeReceivedDate = req.body.completeReceivedDate
      ? toDateOnly(req.body.completeReceivedDate)
      : null;
    const isCorrectedSubmission = Boolean(req.body.isCorrectedSubmission);

    // Compute due date using the 15-day rule (prefers completeReceivedDate when supplied)
    const dueDate = computeDueDate({
      completeReceivedDate,
      submittedDate: submittedAt,
      customDueDate: req.body.dueDate || null,
      isCorrectedSubmission,
    });

    const applicationNumber = await generateApplicationNumber(
      office,
      transaction
    );

    const created = await Application.create(
      {
        applicationNumber,
        officeId: office.id,
        createdBy: req.user.id,
        assignedToUserId: req.user.id,
        applicantNameMr,
        applicantNameEn,
        villageMr,
        villageEn,
        taluka,
        district,
        incomePeriod,
        annualIncome,
        incomeSourceMr,
        purposeMr,
        mobileMasked: "DEMO-ONLY", // Never store real personal phone/Aadhaar
        currentStage: "CLERK_REVIEW",
        status: "PENDING",
        submittedAt,
        completeReceivedDate,
        dueDate,
        remarksMr:
          remarksMr ||
          (completeReceivedDate
            ? "पूर्ण अर्ज प्राप्त; १५ दिवसांची सेवा मुदत सुरू."
            : "प्रारंभिक डेमो अर्ज नोंदणीकृत (पूर्ण कागदपत्र दिनांक बाकी)."),
        version: 1,
      },
      { transaction }
    );

    // Append immutable initial workflow history entry
    await WorkflowHistory.create(
      {
        applicationId: created.id,
        actorUserId: req.user.id,
        actorRole: req.user.role,
        fromStage: null,
        toStage: "CLERK_REVIEW",
        fromStatus: null,
        toStatus: "PENDING",
        actionName: isCorrectedSubmission
          ? "CORRECTED_APPLICATION_SUBMITTED"
          : "APPLICATION_SUBMITTED",
        commentMr: completeReceivedDate
          ? `नवीन डेमो अर्ज नोंदणीकृत. पूर्ण अर्ज दिनांक: ${completeReceivedDate}, देय दिनांक: ${dueDate}.`
          : `नवीन डेमो अर्ज नोंदणीकृत (प्राथमिक नोंद; तात्पुरता देय दिनांक: ${dueDate}).`,
      },
      { transaction }
    );

    // Optional fictional document metadata selected on the demo form
    const docTypes = Array.isArray(req.body.documentTypes)
      ? req.body.documentTypes
      : [];
    const docLabels = {
      RATION_CARD: "शिधापत्रिका (नमुना)",
      SEVEN_TWELVE: "७/१२ उतारा (नमुना)",
      INCOME_DECLARATION: "उत्पन्न स्व-घोषणापत्र (नमुना)",
      IDENTITY_PROOF: "ओळखपत्र (नमुना)",
      SALARY_SLIP: "वेतन पत्रक (नमुना)",
      RESIDENCE_PROOF: "रहिवासी पुरावा (नमुना)",
    };

    const docsToInsert = docTypes
      .filter((dt) => Object.prototype.hasOwnProperty.call(docLabels, dt))
      .map((dt) => ({
        applicationId: created.id,
        docType: dt,
        labelMr: docLabels[dt],
        fileName: `${applicationNumber.toLowerCase()}_${dt.toLowerCase()}_demo.pdf`,
        mimeType: "application/pdf",
        fileSizeKb: 150,
        verificationStatus: "PENDING",
        notesMr: "काल्पनिक प्रात्यक्षिक कागदपत्र मेटाडेटा.",
      }));

    if (docsToInsert.length > 0) {
      await Document.bulkCreate(docsToInsert, { transaction });
    }

    await transaction.commit();

    return res.status(201).json({
      success: true,
      message: "Application registered successfully",
      data: enrichApplication(created),
    });
  } catch (error) {
    await transaction.rollback();
    return next(error);
  }
}

// POST /api/applications/:id/action
// Executes a transactional, row-locked workflow action using workflow.service.js.
// Never trusts role, currentStage, status, or officerId from request body.
async function performWorkflowAction(req, res, next) {
  try {
    const result = await executeWorkflowAction({
      applicationId: req.params.id,
      actorUser: req.user,
      action: req.body.action,
      remarks: req.body.remarks,
      expectedVersion:
        req.body.expected_version !== undefined
          ? req.body.expected_version
          : req.body.expectedVersion,
      corrections: {
        applicantNameMr: req.body.correctedApplicantNameMr,
        annualIncome: req.body.correctedAnnualIncome,
        incomeSourceMr: req.body.correctedIncomeSourceMr,
        completeReceivedDate: req.body.completeReceivedDate,
      },
    });

    return res.status(200).json({
      success: true,
      message: `Action ${result.transition.action} completed successfully`,
      data: result.application,
      transition: result.transition,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        code: error.code || "WORKFLOW_ERROR",
        message: error.message,
      });
    }
    return next(error);
  }
}

// GET /api/applications/:id/summary-pdf
// Streams a clearly watermarked demonstration decision summary PDF (office-scoped)
async function downloadSummaryPdf(req, res, next) {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID",
      });
    }

    const application = await Application.findByPk(id, {
      include: [
        { model: Office, as: "office" },
        {
          model: User,
          as: "decisionOfficer",
          attributes: ["id", "fullNameMr", "fullNameEn", "role"],
        },
        { model: Document, as: "documents" },
      ],
    });

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    if (!ensureSameOffice(application.officeId, req.user.officeId)) {
      return res.status(403).json({
        success: false,
        message:
          "Access denied. This application belongs to a different office.",
      });
    }

    return streamDecisionSummaryPdf({ res, application });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listApplications,
  getApplicationById,
  createApplication,
  performWorkflowAction,
  downloadSummaryPdf,
};
