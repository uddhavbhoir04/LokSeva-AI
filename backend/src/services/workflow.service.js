const {
  sequelize,
  Application,
  WorkflowHistory,
  Office,
  User,
} = require("../models");
const { normalizeRole, ensureSameOffice } = {
  ...require("../utils/accessScope"),
  ...require("../middleware/auth.middleware"),
};
const { computeDueDate, enrichApplication, toDateOnly } = require("../utils/slaPriority");

const STAGES = {
  PRIMARY_REVIEW: "CLERK_REVIEW",
  CLERK_REVIEW: "CLERK_REVIEW",
  VERIFICATION: "DETAILED_VERIFICATION",
  DETAILED_VERIFICATION: "DETAILED_VERIFICATION",
  FINAL_REVIEW: "FINAL_REVIEW",
  COMPLETED: "COMPLETED",
};

const ACTIONS = {
  FORWARD: "FORWARD",
  RETURN: "RETURN",
  APPROVE: "APPROVE",
  REJECT: "REJECT",
  RESUBMIT: "RESUBMIT",
};

function canonicalStage(stage) {
  if (stage === "INITIAL_SCRUTINY" || stage === "CLERK_REVIEW" || stage === "PRIMARY_REVIEW") {
    return "CLERK_REVIEW";
  }
  if (stage === "DETAILED_VERIFICATION" || stage === "VERIFICATION") {
    return "DETAILED_VERIFICATION";
  }
  if (stage === "FINAL_APPROVAL" || stage === "FINAL_REVIEW") {
    return "FINAL_REVIEW";
  }
  return stage;
}

const STAGE_RESPONSIBLE_ROLE = {
  CLERK_REVIEW: "JUNIOR",
  DETAILED_VERIFICATION: "SENIOR",
  FINAL_REVIEW: "MAIN",
};

class WorkflowError extends Error {
  constructor(statusCode, message, code = "WORKFLOW_ERROR") {
    super(message);
    this.name = "WorkflowError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

function evaluateTransition({ application, actorUser, action, remarks, expectedVersion }) {
  const normalizedAction = String(action || "").trim().toUpperCase();
  const cleanRemarks = String(remarks || "").trim();
  const actorRole = normalizeRole(actorUser.role);
  const currentStage = canonicalStage(application.currentStage);
  const currentStatus = application.status;

  if (!Object.values(ACTIONS).includes(normalizedAction)) {
    throw new WorkflowError(400, `Invalid workflow action: ${normalizedAction}`, "INVALID_ACTION");
  }

  if (!ensureSameOffice(application.officeId, actorUser.officeId)) {
    throw new WorkflowError(403, "Access denied. Different office.", "OFFICE_MISMATCH");
  }

  const parsedExpected = Number(expectedVersion);
  if (!Number.isInteger(parsedExpected) || parsedExpected <= 0) {
    throw new WorkflowError(400, "expected_version must be a positive integer.", "INVALID_VERSION");
  }
  if (Number(application.version) !== parsedExpected) {
    throw new WorkflowError(
      409,
      `Stale version. Expected ${parsedExpected}, current is ${application.version}.`,
      "VERSION_CONFLICT"
    );
  }

  if (currentStatus === "APPROVED" || currentStatus === "REJECTED") {
    throw new WorkflowError(409, `Application is already ${currentStatus}.`, "TERMINAL_STATE");
  }

  if (
    (normalizedAction === ACTIONS.RETURN || normalizedAction === ACTIONS.REJECT) &&
    cleanRemarks.length < 10
  ) {
    throw new WorkflowError(
      400,
      "A meaningful reason (at least 10 characters) is required.",
      "REMARKS_REQUIRED"
    );
  }

  if (normalizedAction === ACTIONS.RESUBMIT) {
    if (currentStatus !== "RETURNED") {
      throw new WorkflowError(409, "Only RETURNED applications can be resubmitted.", "INVALID_STATE_FOR_RESUBMIT");
    }
    if (actorRole !== "JUNIOR") {
      throw new WorkflowError(403, "Only a JUNIOR officer can resubmit a returned application.", "ROLE_NOT_ALLOWED");
    }

    const targetStage = canonicalStage(application.returnedFromStage || currentStage);
    return {
      action: normalizedAction,
      fromStage: currentStage,
      toStage: targetStage,
      fromStatus: currentStatus,
      toStatus: "PENDING",
      remarks: cleanRemarks || "दुरुस्त माहितीसह अर्ज पुन्हा सादर केला आहे.",
      actionName: "APPLICATION_RESUBMITTED",
      isFinalDecision: false,
      assignRole: STAGE_RESPONSIBLE_ROLE[targetStage] || "JUNIOR",
    };
  }

  if (currentStatus === "RETURNED") {
    throw new WorkflowError(409, "Application is RETURNED and awaiting resubmission.", "AWAITING_RESUBMIT");
  }

  const requiredRole = STAGE_RESPONSIBLE_ROLE[currentStage];
  if (!requiredRole || actorRole !== requiredRole) {
    throw new WorkflowError(
      403,
      `Role ${actorRole} is not allowed to act at ${currentStage}. Required: ${requiredRole}.`,
      "ROLE_NOT_ALLOWED"
    );
  }

  if (normalizedAction === ACTIONS.RETURN) {
    return {
      action: normalizedAction,
      fromStage: currentStage,
      toStage: currentStage,
      fromStatus: currentStatus,
      toStatus: "RETURNED",
      remarks: cleanRemarks,
      actionName: "RETURNED_FOR_CORRECTION",
      isFinalDecision: false,
      returnedFromStage: currentStage,
      assignBackToCreator: true,
    };
  }

  if (normalizedAction === ACTIONS.FORWARD) {
    if (currentStage === "CLERK_REVIEW") {
      return {
        action: normalizedAction,
        fromStage: currentStage,
        toStage: "DETAILED_VERIFICATION",
        fromStatus: currentStatus,
        toStatus: "PENDING",
        remarks: cleanRemarks || "प्राथमिक छाननी पूर्ण; सविस्तर पडताळणीसाठी पाठवले.",
        actionName: "FORWARDED_TO_VERIFICATION",
        isFinalDecision: false,
        assignToSupervisor: true,
      };
    }
    if (currentStage === "DETAILED_VERIFICATION") {
      return {
        action: normalizedAction,
        fromStage: currentStage,
        toStage: "FINAL_REVIEW",
        fromStatus: currentStatus,
        toStatus: "PENDING",
        remarks: cleanRemarks || "सविस्तर पडताळणी पूर्ण; अंतिम निर्णयासाठी सादर.",
        actionName: "FORWARDED_TO_FINAL_REVIEW",
        isFinalDecision: false,
        assignToSupervisor: true,
      };
    }
    throw new WorkflowError(400, "Cannot FORWARD from FINAL_REVIEW.", "CANNOT_FORWARD_FINAL_STAGE");
  }

  if (normalizedAction === ACTIONS.APPROVE || normalizedAction === ACTIONS.REJECT) {
    if (currentStage !== "FINAL_REVIEW") {
      throw new WorkflowError(400, "Approve/Reject is only allowed at FINAL_REVIEW.", "INVALID_STAGE_FOR_DECISION");
    }
    if (actorRole !== "MAIN") {
      throw new WorkflowError(403, "Only MAIN officer can approve or reject.", "ROLE_NOT_ALLOWED");
    }
    const isApprove = normalizedAction === ACTIONS.APPROVE;
    return {
      action: normalizedAction,
      fromStage: currentStage,
      toStage: "COMPLETED",
      fromStatus: currentStatus,
      toStatus: isApprove ? "APPROVED" : "REJECTED",
      remarks: cleanRemarks || (isApprove ? "तपासणीअंती मंजूर." : ""),
      actionName: isApprove ? "APPLICATION_APPROVED" : "APPLICATION_REJECTED",
      isFinalDecision: true,
    };
  }

  throw new WorkflowError(400, "Unsupported action.", "UNSUPPORTED_ACTION");
}

async function executeWorkflowAction({
  applicationId,
  actorUser,
  action,
  remarks,
  expectedVersion,
  corrections = {},
}) {
  const id = Number.parseInt(applicationId, 10);
  if (!Number.isInteger(id) || id <= 0) {
    throw new WorkflowError(400, "Invalid application ID.", "INVALID_ID");
  }

  const transaction = await sequelize.transaction();
  try {
    const lockedApp = await Application.findByPk(id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!lockedApp) {
      throw new WorkflowError(404, "Application not found.", "NOT_FOUND");
    }

    const decision = evaluateTransition({
      application: lockedApp,
      actorUser,
      action,
      remarks,
      expectedVersion,
    });

    const updatePayload = {
      currentStage: decision.toStage,
      status: decision.toStatus,
      remarksMr: decision.remarks,
      version: Number(lockedApp.version) + 1,
    };

    // Route assignment automatically along the hierarchy!
    if (decision.assignToSupervisor && actorUser.supervisorId) {
      updatePayload.assignedToUserId = actorUser.supervisorId;
    } else if (decision.assignBackToCreator) {
      updatePayload.returnedFromStage = decision.returnedFromStage;
      if (lockedApp.createdBy) {
        updatePayload.assignedToUserId = lockedApp.createdBy;
      }
    } else if (decision.action === ACTIONS.RESUBMIT) {
      updatePayload.returnedFromStage = null;
      if (decision.toStage === "DETAILED_VERIFICATION" && actorUser.supervisorId) {
        updatePayload.assignedToUserId = actorUser.supervisorId;
      } else if (decision.toStage === "FINAL_REVIEW" && actorUser.supervisorId) {
        const senior = await User.findByPk(actorUser.supervisorId, { transaction });
        updatePayload.assignedToUserId = senior?.supervisorId || lockedApp.assignedToUserId;
      } else {
        updatePayload.assignedToUserId = lockedApp.createdBy || actorUser.id;
      }
    }

    if (decision.isFinalDecision) {
      updatePayload.decidedAt = new Date();
      updatePayload.decisionOfficerId = actorUser.id;
      updatePayload.finalDecisionRemarksMr = decision.remarks;
    }

    if (decision.action === ACTIONS.RESUBMIT && corrections?.completeReceivedDate) {
      const cleanDate = toDateOnly(corrections.completeReceivedDate);
      updatePayload.completeReceivedDate = cleanDate;
      updatePayload.dueDate = computeDueDate({
        completeReceivedDate: cleanDate,
        isCorrectedSubmission: true,
      });
    }

    const [updatedRows] = await Application.update(updatePayload, {
      where: { id: lockedApp.id, version: Number(expectedVersion) },
      transaction,
    });
    if (updatedRows !== 1) {
      throw new WorkflowError(409, "Concurrent update detected.", "VERSION_CONFLICT");
    }

    await WorkflowHistory.create(
      {
        applicationId: lockedApp.id,
        actorUserId: actorUser.id,
        actorRole: normalizeRole(actorUser.role),
        fromStage: decision.fromStage,
        toStage: decision.toStage,
        fromStatus: decision.fromStatus,
        toStatus: decision.toStatus,
        actionName: decision.actionName,
        commentMr: decision.remarks,
      },
      { transaction }
    );

    await transaction.commit();

    const refreshed = await Application.findByPk(id, {
      include: [
        { model: Office, as: "office" },
        { model: User, as: "assignedOfficer", attributes: ["id", "fullNameMr", "fullNameEn", "role"] },
        { model: User, as: "decisionOfficer", attributes: ["id", "fullNameMr", "fullNameEn", "role"] },
        {
          model: WorkflowHistory,
          as: "workflowHistory",
          include: [{ model: User, as: "actor", attributes: ["id", "fullNameMr", "fullNameEn", "role"] }],
        },
      ],
      order: [[{ model: WorkflowHistory, as: "workflowHistory" }, "createdAt", "ASC"]],
    });

    return {
      application: enrichApplication(refreshed),
      transition: decision,
    };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

module.exports = {
  STAGES,
  ACTIONS,
  STAGE_RESPONSIBLE_ROLE,
  WorkflowError,
  evaluateTransition,
  executeWorkflowAction,
};
