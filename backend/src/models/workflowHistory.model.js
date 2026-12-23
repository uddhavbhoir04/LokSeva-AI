const { DataTypes } = require("sequelize");

// WorkflowHistory model — APPEND-ONLY immutable audit log.
// Updates and deletions are strictly blocked at the model layer via Sequelize hooks.
module.exports = (sequelize) => {
  const WorkflowHistory = sequelize.define(
    "WorkflowHistory",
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
      actorUserId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
        field: "actor_user_id",
      },
      actorRole: {
        type: DataTypes.ENUM(
          "JUNIOR",
          "SENIOR",
          "MAIN",
          "CLERK",
          "SENIOR_CLERK",
          "APPROVING_OFFICER",
          "SYSTEM"
        ),
        allowNull: false,
        field: "actor_role",
      },
      fromStage: {
        type: DataTypes.STRING(40),
        allowNull: true,
        field: "from_stage",
      },
      toStage: {
        type: DataTypes.STRING(40),
        allowNull: false,
        field: "to_stage",
      },
      fromStatus: {
        type: DataTypes.STRING(30),
        allowNull: true,
        field: "from_status",
      },
      toStatus: {
        type: DataTypes.STRING(30),
        allowNull: false,
        field: "to_status",
      },
      actionName: {
        type: DataTypes.STRING(80),
        allowNull: false,
        field: "action_name",
      },
      commentMr: {
        type: DataTypes.TEXT,
        allowNull: true,
        field: "comment_mr",
      },
    },
    {
      tableName: "workflow_history",
      timestamps: true,
      updatedAt: false, // Append-only table has no updated_at column
      underscored: true,
      hooks: {
        beforeUpdate() {
          throw new Error(
            "Workflow history is immutable and cannot be updated."
          );
        },
        beforeBulkUpdate() {
          throw new Error(
            "Workflow history is immutable and cannot be updated."
          );
        },
        beforeDestroy() {
          throw new Error(
            "Workflow history is immutable and cannot be deleted."
          );
        },
        beforeBulkDestroy() {
          throw new Error(
            "Workflow history is immutable and cannot be deleted."
          );
        },
      },
    }
  );

  return WorkflowHistory;
};
