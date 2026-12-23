const slaConfig = require("../config/sla");

const STAGE_ORDER = [
  "CLERK_REVIEW",
  "DETAILED_VERIFICATION",
  "FINAL_REVIEW",
  "COMPLETED",
];

// Format a Date as YYYY-MM-DD in local time
function toDateOnly(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Compute whole calendar days between today and a YYYY-MM-DD due date
function getRemainingDays(dueDateString) {
  if (!dueDateString) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const due = new Date(`${dueDateString}T00:00:00`);
  if (Number.isNaN(due.getTime())) return null;

  const diffMs = due.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

// Compute due date using the 15-day service rule.
// IMPORTANT: Does NOT blindly start from an initial incomplete submission date.
function computeDueDate({
  completeReceivedDate = null,
  submittedDate = null,
  customDueDate = null,
  isCorrectedSubmission = false,
  serviceDays = slaConfig.defaultServiceDays,
}) {
  if (customDueDate) {
    return toDateOnly(customDueDate);
  }

  // Prefer the complete application received date (or corrected date) as clock start
  const baseDate = completeReceivedDate
    ? completeReceivedDate
    : isCorrectedSubmission && slaConfig.resetClockOnCorrection
    ? new Date()
    : submittedDate || new Date();

  const start = new Date(baseDate);
  if (Number.isNaN(start.getTime())) {
    return toDateOnly(new Date());
  }

  start.setDate(start.getDate() + Number(serviceDays));
  return toDateOnly(start);
}

// Pure rule-based priority calculation (NOT determined by AI)
function calculateRuleBasedPriority({ status, remainingDays }) {
  if (status === "APPROVED" || status === "REJECTED") {
    return {
      priority: "COMPLETED",
      priorityRank: 5,
      isActionable: false,
      isOverdue: false,
      isImmediateAttention: false,
    };
  }

  if (status === "RETURNED") {
    return {
      priority: "RETURNED",
      priorityRank: 4,
      isActionable: false,
      isOverdue: false,
      isImmediateAttention: false,
    };
  }

  if (remainingDays !== null && remainingDays < 0) {
    return {
      priority: "OVERDUE",
      priorityRank: 1,
      isActionable: true,
      isOverdue: true,
      isImmediateAttention: true,
    };
  }

  if (
    remainingDays !== null &&
    remainingDays <= slaConfig.immediateAttentionDays
  ) {
    return {
      priority: "URGENT",
      priorityRank: 2,
      isActionable: true,
      isOverdue: false,
      isImmediateAttention: true,
    };
  }

  return {
    priority: "NORMAL",
    priorityRank: 3,
    isActionable: true,
    isOverdue: false,
    isImmediateAttention: false,
  };
}

// Compute workflow progress percentage and step number for the UI progress bar
function getWorkflowProgress(currentStage, status) {
  if (status === "APPROVED" || status === "REJECTED" || currentStage === "COMPLETED") {
    return { step: 4, totalSteps: 4, percent: 100 };
  }
  const idx = STAGE_ORDER.indexOf(currentStage);
  const step = idx >= 0 ? idx + 1 : 1;
  return {
    step,
    totalSteps: 4,
    percent: Math.round((step / 4) * 100),
  };
}

// Attach computed SLA, priority, and workflow progress fields to a Sequelize application instance
function enrichApplication(appRecord) {
  const plain =
    typeof appRecord.toJSON === "function" ? appRecord.toJSON() : { ...appRecord };

  const remainingDays = getRemainingDays(plain.dueDate);
  const rule = calculateRuleBasedPriority({
    status: plain.status,
    remainingDays,
  });
  const workflowProgress = getWorkflowProgress(plain.currentStage, plain.status);

  // Explain which date started the 15-day clock (clear for officers & auditors)
  let deadlineBasis = "PROVISIONAL_SUBMITTED_DATE";
  if (plain.completeReceivedDate) {
    deadlineBasis = "COMPLETE_RECEIVED_DATE";
  }

  return {
    ...plain,
    remainingDays,
    priority: rule.priority,
    priorityRank: rule.priorityRank,
    isActionable: rule.isActionable,
    isOverdue: rule.isOverdue,
    isImmediateAttention: rule.isImmediateAttention,
    workflowProgress,
    deadlineBasis,
    serviceLimitDays: slaConfig.defaultServiceDays,
  };
}

module.exports = {
  STAGE_ORDER,
  toDateOnly,
  getRemainingDays,
  computeDueDate,
  calculateRuleBasedPriority,
  getWorkflowProgress,
  enrichApplication,
};
