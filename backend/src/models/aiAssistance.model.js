const { DataTypes } = require("sequelize");

// AiAssistance model — stores structured Gemini AI output (or rule-based fallback) with cache hash
module.exports = (sequelize) => {
  const AiAssistance = sequelize.define(
    "AiAssistance",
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
      requestedByUserId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
        field: "requested_by_user_id",
      },
      assistanceType: {
        type: DataTypes.ENUM(
          "SUMMARY",
          "DOCUMENT_CHECK",
          "RISK_FLAG",
          "DRAFT_REMARK"
        ),
        allowNull: false,
        field: "assistance_type",
      },
      stageContext: {
        type: DataTypes.STRING(40),
        allowNull: false,
        defaultValue: "CLERK_REVIEW",
        field: "stage_context",
      },
      promptSummary: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: "prompt_summary",
      },
      responseMr: {
        type: DataTypes.TEXT,
        allowNull: false,
        field: "response_mr",
      },
      structuredJson: {
        type: DataTypes.TEXT("long"),
        allowNull: true,
        field: "structured_json",
      },
      dataHash: {
        type: DataTypes.STRING(64),
        allowNull: true,
        field: "data_hash",
      },
      isFallback: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: "is_fallback",
      },
      confidenceLabel: {
        type: DataTypes.ENUM("LOW", "MEDIUM", "HIGH"),
        allowNull: false,
        defaultValue: "MEDIUM",
        field: "confidence_label",
      },
      modelName: {
        type: DataTypes.STRING(80),
        allowNull: false,
        defaultValue: "demo-seed",
        field: "model_name",
      },
    },
    {
      tableName: "ai_assistance",
      timestamps: true,
      underscored: true,
    }
  );

  return AiAssistance;
};
