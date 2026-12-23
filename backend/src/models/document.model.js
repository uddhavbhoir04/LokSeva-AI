const { DataTypes } = require("sequelize");

// Document model — private document metadata, version tracking, and manual officer verification
module.exports = (sequelize) => {
  const Document = sequelize.define(
    "Document",
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      applicationId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        field: "application_id",
      },
      category: {
        type: DataTypes.ENUM(
          "IDENTITY_EVIDENCE",
          "ADDRESS_EVIDENCE",
          "INCOME_EVIDENCE",
          "DECLARATION",
          "OTHER_SUPPORTING"
        ),
        allowNull: false,
        defaultValue: "OTHER_SUPPORTING",
      },
      docType: {
        type: DataTypes.ENUM(
          "RATION_CARD",
          "SEVEN_TWELVE",
          "INCOME_DECLARATION",
          "IDENTITY_PROOF",
          "SALARY_SLIP",
          "RESIDENCE_PROOF",
          "OTHER"
        ),
        allowNull: false,
        defaultValue: "OTHER",
        field: "doc_type",
      },
      labelMr: {
        type: DataTypes.STRING(160),
        allowNull: false,
        field: "label_mr",
      },
      fileName: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: "file_name",
      },
      // Private server-side path (excluded from default API responses!)
      storagePath: {
        type: DataTypes.STRING(500),
        allowNull: true,
        field: "storage_path",
      },
      mimeType: {
        type: DataTypes.STRING(100),
        allowNull: false,
        defaultValue: "application/pdf",
        field: "mime_type",
      },
      fileSizeKb: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 120,
        field: "file_size_kb",
      },
      docVersion: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 1,
        field: "doc_version",
      },
      replacesDocumentId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
        field: "replaces_document_id",
      },
      isLatest: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        field: "is_latest",
      },
      verificationStatus: {
        type: DataTypes.ENUM("PENDING", "VERIFIED", "NEEDS_CORRECTION"),
        allowNull: false,
        defaultValue: "PENDING",
        field: "verification_status",
      },
      notesMr: {
        type: DataTypes.STRING(255),
        allowNull: true,
        field: "notes_mr",
      },
      reviewedByUserId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
        field: "reviewed_by_user_id",
      },
      reviewedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "reviewed_at",
      },
      reviewerRemarksMr: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "reviewer_remarks_mr",
      },
      // OCR / document extraction fields (kept strictly separate from officer corrections)
      ocrStatus: {
        type: DataTypes.ENUM("PENDING", "PROCESSING", "COMPLETED", "FAILED"),
        allowNull: false,
        defaultValue: "PENDING",
        field: "ocr_status",
      },
      extractedText: {
        type: DataTypes.TEXT("long"),
        allowNull: true,
        field: "extracted_text",
      },
      extractedData: {
        type: DataTypes.TEXT("long"),
        allowNull: true,
        field: "extracted_data",
      },
      extractedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "extracted_at",
      },
      correctedData: {
        type: DataTypes.TEXT("long"),
        allowNull: true,
        field: "corrected_data",
      },
      confirmedByUserId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
        field: "confirmed_by_user_id",
      },
      confirmedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "confirmed_at",
      },
      uploadedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        field: "uploaded_at",
      },
    },
    {
      tableName: "documents",
      timestamps: true,
      underscored: true,
      // Never expose private disk storage paths in API responses by default
      defaultScope: {
        attributes: { exclude: ["storagePath"] },
      },
      scopes: {
        withStoragePath: {
          attributes: { include: ["storagePath"] },
        },
      },
    }
  );

  return Document;
};
