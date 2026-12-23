const { sequelize } = require("../config/database");
const defineOffice = require("./office.model");
const defineUser = require("./user.model");
const defineApplication = require("./application.model");
const defineDocument = require("./document.model");
const defineWorkflowHistory = require("./workflowHistory.model");
const defineAiAssistance = require("./aiAssistance.model");

// Initialize all Sequelize models
const Office = defineOffice(sequelize);
const User = defineUser(sequelize);
const Application = defineApplication(sequelize);
const Document = defineDocument(sequelize);
const WorkflowHistory = defineWorkflowHistory(sequelize);
const AiAssistance = defineAiAssistance(sequelize);

// Define relationships (foreign keys match database/schema.sql)

// 1. Office <-> User (One office has many officers)
Office.hasMany(User, { foreignKey: "officeId", as: "officers" });
User.belongsTo(Office, { foreignKey: "officeId", as: "office" });

// 1b. Officer Hierarchy (JUNIOR -> SENIOR -> MAIN via supervisorId)
User.belongsTo(User, { foreignKey: "supervisorId", as: "supervisor" });
User.hasMany(User, { foreignKey: "supervisorId", as: "subordinates" });

// 2. Office <-> Application (One office handles many applications)
Office.hasMany(Application, { foreignKey: "officeId", as: "applications" });
Application.belongsTo(Office, { foreignKey: "officeId", as: "office" });

// 3. User <-> Application (Optional officer assignment)
User.hasMany(Application, {
  foreignKey: "assignedToUserId",
  as: "assignedApplications",
});
Application.belongsTo(User, {
  foreignKey: "assignedToUserId",
  as: "assignedOfficer",
});

// 3b. Decision Officer <-> Application
User.hasMany(Application, {
  foreignKey: "decisionOfficerId",
  as: "decidedApplications",
});
Application.belongsTo(User, {
  foreignKey: "decisionOfficerId",
  as: "decisionOfficer",
});

// 4. Application <-> Document (One application has many documents)
Application.hasMany(Document, { foreignKey: "applicationId", as: "documents" });
Document.belongsTo(Application, {
  foreignKey: "applicationId",
  as: "application",
});

// 4b. User <-> Document (Officer who manually reviewed a document)
User.hasMany(Document, {
  foreignKey: "reviewedByUserId",
  as: "reviewedDocuments",
});
Document.belongsTo(User, {
  foreignKey: "reviewedByUserId",
  as: "reviewedBy",
});

// 5. Application <-> WorkflowHistory (One application has immutable history logs)
Application.hasMany(WorkflowHistory, {
  foreignKey: "applicationId",
  as: "workflowHistory",
});
WorkflowHistory.belongsTo(Application, {
  foreignKey: "applicationId",
  as: "application",
});

// 6. User <-> WorkflowHistory (Who performed each workflow action)
User.hasMany(WorkflowHistory, {
  foreignKey: "actorUserId",
  as: "actionsPerformed",
});
WorkflowHistory.belongsTo(User, {
  foreignKey: "actorUserId",
  as: "actor",
});

// 7. Application <-> AiAssistance (AI notes linked to an application)
Application.hasMany(AiAssistance, {
  foreignKey: "applicationId",
  as: "aiAssistanceLogs",
});
AiAssistance.belongsTo(Application, {
  foreignKey: "applicationId",
  as: "application",
});

// 8. User <-> AiAssistance (Officer who requested AI assistance)
User.hasMany(AiAssistance, {
  foreignKey: "requestedByUserId",
  as: "aiRequests",
});
AiAssistance.belongsTo(User, {
  foreignKey: "requestedByUserId",
  as: "requestedBy",
});

module.exports = {
  sequelize,
  Office,
  User,
  Application,
  Document,
  WorkflowHistory,
  AiAssistance,
};
