const { DataTypes } = require("sequelize");

// Application model — income certificate application with optimistic concurrency version
module.exports = (sequelize) => {
  const Application = sequelize.define(
    "Application",
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      applicationNumber: {
        type: DataTypes.STRING(40),
        allowNull: false,
        unique: true,
        field: "application_number",
      },
      officeId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        field: "office_id",
      },
      createdBy: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
        field: "created_by",
      },
      assignedToUserId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
        field: "assigned_to_user_id",
      },
      returnedFromStage: {
        type: DataTypes.STRING(40),
        allowNull: true,
        field: "returned_from_stage",
      },
      applicantNameMr: {
        type: DataTypes.STRING(180),
        allowNull: false,
        field: "applicant_name_mr",
      },
      applicantNameEn: {
        type: DataTypes.STRING(180),
        allowNull: false,
        field: "applicant_name_en",
      },
      villageMr: {
        type: DataTypes.STRING(120),
        allowNull: false,
        field: "village_mr",
      },
      villageEn: {
        type: DataTypes.STRING(120),
        allowNull: false,
        field: "village_en",
      },
      taluka: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      district: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      incomePeriod: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: "FY 2025-26",
        field: "income_period",
      },
      annualIncome: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        field: "annual_income",
      },
      incomeSourceMr: {
        type: DataTypes.STRING(180),
        allowNull: false,
        field: "income_source_mr",
      },
      purposeMr: {
        type: DataTypes.STRING(200),
        allowNull: false,
        field: "purpose_mr",
      },
      mobileMasked: {
        type: DataTypes.STRING(20),
        allowNull: false,
        field: "mobile_masked",
      },
      currentStage: {
        type: DataTypes.ENUM(
          "CLERK_REVIEW",
          "DETAILED_VERIFICATION",
          "FINAL_REVIEW",
          "COMPLETED"
        ),
        allowNull: false,
        defaultValue: "CLERK_REVIEW",
        field: "current_stage",
      },
      status: {
        type: DataTypes.ENUM(
          "PENDING",
          "IN_REVIEW",
          "RETURNED",
          "APPROVED",
          "REJECTED"
        ),
        allowNull: false,
        defaultValue: "PENDING",
      },
      completeReceivedDate: {
        type: DataTypes.DATEONLY,
        allowNull: true,
        field: "complete_received_date",
      },
      dueDate: {
        type: DataTypes.DATEONLY,
        allowNull: false,
        field: "due_date",
      },
      remarksMr: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "remarks_mr",
      },
      decisionOfficerId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
        field: "decision_officer_id",
      },
      finalDecisionRemarksMr: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "final_decision_remarks_mr",
      },
      submittedAt: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
        field: "submitted_at",
      },
      decidedAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "decided_at",
      },
      // Explicit integer version column for optimistic concurrency control
      version: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 1,
      },
    },
    {
      tableName: "applications",
      timestamps: true,
      underscored: true,
      version: true, // Sequelize auto-checks and increments version on updates
    }
  );

  return Application;
};
