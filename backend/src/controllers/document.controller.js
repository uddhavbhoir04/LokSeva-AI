const fs = require("fs");
const path = require("path");
const {
  sequelize,
  Application,
  Document,
  WorkflowHistory,
  User,
} = require("../models");
const { ensureSameOffice } = require("../middleware/auth.middleware");
const {
  DOCUMENT_CATEGORIES,
  DOC_TYPE_TO_CATEGORY,
  buildApplicationChecklist,
} = require("../config/documentChecklist");
const { PRIVATE_UPLOAD_DIR } = require("../middleware/upload.middleware");
const { buildSyntheticDemoSvg } = require("../utils/demoPreview");

const VALID_VERIFICATION_STATUSES = [
  "PENDING",
  "VERIFIED",
  "NEEDS_CORRECTION",
];

// Helper: safely remove uploaded temp file if a DB transaction fails
function cleanupFile(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (_error) {
    // Ignore cleanup errors
  }
}

// GET /api/applications/:id/documents
// Returns office-scoped documents (latest + history) and configurable checklist
async function listApplicationDocuments(req, res, next) {
  try {
    const appId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(appId) || appId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID",
      });
    }

    const application = await Application.findByPk(appId);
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

    const documents = await Document.findAll({
      where: { applicationId: application.id },
      include: [
        {
          model: User,
          as: "reviewedBy",
          attributes: ["id", "fullNameMr", "fullNameEn", "role"],
        },
      ],
      order: [
        ["category", "ASC"],
        ["isLatest", "DESC"],
        ["docVersion", "DESC"],
        ["id", "DESC"],
      ],
    });

    const checklist = buildApplicationChecklist({ application, documents });

    return res.status(200).json({
      success: true,
      application: {
        id: application.id,
        applicationNumber: application.applicationNumber,
        applicantNameMr: application.applicantNameMr,
        applicantNameEn: application.applicantNameEn,
        incomeSourceMr: application.incomeSourceMr,
        currentStage: application.currentStage,
        status: application.status,
      },
      documents,
      checklist,
      categories: Object.values(DOCUMENT_CATEGORIES),
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/applications/:id/documents
// Uploads a PDF/JPG/PNG document to private storage and preserves previous versions on replacement
async function uploadApplicationDocument(req, res, next) {
  const uploadedFile = req.file;
  const transaction = await sequelize.transaction();

  try {
    const appId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(appId) || appId <= 0) {
      cleanupFile(uploadedFile?.path);
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: "Invalid application ID",
      });
    }

    if (!uploadedFile) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: "Please attach a PDF, JPG, or PNG file (max 5 MB).",
      });
    }

    const application = await Application.findByPk(appId, { transaction });
    if (!application) {
      cleanupFile(uploadedFile.path);
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: "Application not found",
      });
    }

    if (!ensureSameOffice(application.officeId, req.user.officeId)) {
      cleanupFile(uploadedFile.path);
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        message:
          "Access denied. This application belongs to a different office.",
      });
    }

    const rawCategory = String(req.body.category || "").trim().toUpperCase();
    const rawDocType = String(req.body.docType || "OTHER").trim().toUpperCase();
    const category = DOCUMENT_CATEGORIES[rawCategory]
      ? rawCategory
      : DOC_TYPE_TO_CATEGORY[rawDocType] || "OTHER_SUPPORTING";
    const labelMr =
      String(req.body.labelMr || "").trim() ||
      DOCUMENT_CATEGORIES[category].labelMr;
    const notesMr = String(req.body.notesMr || "").trim() || null;

    // Handle document versioning if replacing an existing document
    let docVersion = 1;
    let replacesDocumentId = null;
    if (req.body.replacesDocumentId) {
      const prevId = Number.parseInt(req.body.replacesDocumentId, 10);
      const prevDoc = await Document.findOne({
        where: { id: prevId, applicationId: application.id },
        transaction,
      });
      if (!prevDoc) {
        cleanupFile(uploadedFile.path);
        await transaction.rollback();
        return res.status(404).json({
          success: false,
          message: "Previous document to replace was not found.",
        });
      }
      docVersion = Number(prevDoc.docVersion || 1) + 1;
      replacesDocumentId = prevDoc.id;

      // Mark previous version as historical (preserved, never deleted!)
      await prevDoc.update({ isLatest: false }, { transaction });
    }

    const createdDoc = await Document.create(
      {
        applicationId: application.id,
        category,
        docType: [
          "RATION_CARD",
          "SEVEN_TWELVE",
          "INCOME_DECLARATION",
          "IDENTITY_PROOF",
          "SALARY_SLIP",
          "RESIDENCE_PROOF",
          "OTHER",
        ].includes(rawDocType)
          ? rawDocType
          : "OTHER",
        labelMr,
        fileName: path.basename(uploadedFile.originalname || uploadedFile.filename),
        storagePath: uploadedFile.filename, // Store filename only (relative to PRIVATE_UPLOAD_DIR)
        mimeType: uploadedFile.mimetype,
        fileSizeKb: Math.max(1, Math.round(uploadedFile.size / 1024)),
        docVersion,
        replacesDocumentId,
        isLatest: true,
        verificationStatus: "PENDING",
        notesMr,
      },
      { transaction }
    );

    // Record immutable audit event in workflow_history
    await WorkflowHistory.create(
      {
        applicationId: application.id,
        actorUserId: req.user.id,
        actorRole: req.user.role,
        fromStage: application.currentStage,
        toStage: application.currentStage,
        fromStatus: application.status,
        toStatus: application.status,
        actionName: replacesDocumentId
          ? "DOCUMENT_VERSION_UPLOADED"
          : "DOCUMENT_UPLOADED",
        commentMr: `${labelMr} (आवृत्ती v${docVersion}) जोडले गेले.`,
      },
      { transaction }
    );

    await transaction.commit();

    // Return document without private storagePath
    const safeDoc = await Document.findByPk(createdDoc.id);

    return res.status(201).json({
      success: true,
      message: "Document uploaded to private storage successfully",
      data: safeDoc,
    });
  } catch (error) {
    cleanupFile(uploadedFile?.path);
    await transaction.rollback();
    return next(error);
  }
}

// GET /api/documents/:id/view
// Protected stream endpoint — never exposes private storage paths or public URLs
async function viewDocument(req, res, next) {
  try {
    const docId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(docId) || docId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid document ID",
      });
    }

    const doc = await Document.scope("withStoragePath").findByPk(docId, {
      include: [{ model: Application, as: "application" }],
    });

    if (!doc || !doc.application) {
      return res.status(404).json({
        success: false,
        message: "Document not found",
      });
    }

    // Strict office-level isolation check
    if (!ensureSameOffice(doc.application.officeId, req.user.officeId)) {
      return res.status(403).json({
        success: false,
        message: "Access denied. This document belongs to a different office.",
      });
    }

    // If a real uploaded file exists in private storage, stream it securely
    if (doc.storagePath) {
      const resolvedPath = path.resolve(
        PRIVATE_UPLOAD_DIR,
        path.basename(doc.storagePath)
      );
      if (
        resolvedPath.startsWith(PRIVATE_UPLOAD_DIR) &&
        fs.existsSync(resolvedPath)
      ) {
        res.setHeader("Content-Type", doc.mimeType || "application/octet-stream");
        res.setHeader("Content-Disposition", `inline; filename="${path.basename(doc.fileName)}"`);
        res.setHeader("X-Content-Type-Options", "nosniff");
        return fs.createReadStream(resolvedPath).pipe(res);
      }
    }

    // Seeded fictional metadata rows have no file on disk -> stream synthetic DEMO SVG preview
    const svg = buildSyntheticDemoSvg({
      doc,
      application: doc.application,
    });
    res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    res.setHeader("Content-Disposition", "inline; filename=\"demo_preview.svg\"");
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(svg);
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/documents/:id/verification
// Records manual officer verification result (PENDING / VERIFIED / NEEDS_CORRECTION)
async function updateDocumentVerification(req, res, next) {
  const transaction = await sequelize.transaction();
  try {
    const docId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(docId) || docId <= 0) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: "Invalid document ID",
      });
    }

    const verificationStatus = String(
      req.body.verificationStatus || ""
    )
      .trim()
      .toUpperCase();
    const remarks = String(req.body.remarks || "").trim();

    if (!VALID_VERIFICATION_STATUSES.includes(verificationStatus)) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message: `Invalid verification status. Allowed: ${VALID_VERIFICATION_STATUSES.join(", ")}`,
      });
    }

    if (verificationStatus === "NEEDS_CORRECTION" && remarks.length < 8) {
      await transaction.rollback();
      return res.status(400).json({
        success: false,
        message:
          "Officer remarks (at least 8 characters) are required when marking NEEDS_CORRECTION.",
      });
    }

    const doc = await Document.findByPk(docId, {
      include: [{ model: Application, as: "application" }],
      transaction,
    });

    if (!doc || !doc.application) {
      await transaction.rollback();
      return res.status(404).json({
        success: false,
        message: "Document not found",
      });
    }

    if (!ensureSameOffice(doc.application.officeId, req.user.officeId)) {
      await transaction.rollback();
      return res.status(403).json({
        success: false,
        message: "Access denied. This document belongs to a different office.",
      });
    }

    await doc.update(
      {
        verificationStatus,
        reviewedByUserId: req.user.id,
        reviewedAt: new Date(),
        reviewerRemarksMr: remarks || null,
      },
      { transaction }
    );

    // Record immutable audit event in workflow_history
    await WorkflowHistory.create(
      {
        applicationId: doc.application.id,
        actorUserId: req.user.id,
        actorRole: req.user.role,
        fromStage: doc.application.currentStage,
        toStage: doc.application.currentStage,
        fromStatus: doc.application.status,
        toStatus: doc.application.status,
        actionName:
          verificationStatus === "VERIFIED"
            ? "DOCUMENT_VERIFIED"
            : verificationStatus === "NEEDS_CORRECTION"
            ? "DOCUMENT_NEEDS_CORRECTION"
            : "DOCUMENT_STATUS_UPDATED",
        commentMr: `${doc.labelMr} (v${doc.docVersion}): ${verificationStatus}${
          remarks ? ` — ${remarks}` : ""
        }`,
      },
      { transaction }
    );

    await transaction.commit();

    const updated = await Document.findByPk(doc.id, {
      include: [
        {
          model: User,
          as: "reviewedBy",
          attributes: ["id", "fullNameMr", "fullNameEn", "role"],
        },
      ],
    });

    return res.status(200).json({
      success: true,
      message: "Document verification saved",
      data: updated,
    });
  } catch (error) {
    await transaction.rollback();
    return next(error);
  }
}

module.exports = {
  listApplicationDocuments,
  uploadApplicationDocument,
  viewDocument,
  updateDocumentVerification,
};
