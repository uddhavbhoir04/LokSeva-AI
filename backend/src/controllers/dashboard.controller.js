const { Application, User } = require("../models");
const slaConfig = require("../config/sla");
const { enrichApplication } = require("../utils/slaPriority");
const {
  normalizeRole,
  buildApplicationScopeWhere,
  getTeamJuniorIds,
} = require("../utils/accessScope");

// GET /api/dashboard
// Returns strictly role-scoped metrics for JUNIOR, SENIOR, or MAIN officer.
async function getDashboard(req, res, next) {
  try {
    const role = normalizeRole(req.user.role);
    const scopeWhere = await buildApplicationScopeWhere(req.user, User);

    const records = await Application.findAll({
      where: scopeWhere,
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

    const enriched = records.map(enrichApplication);

    let juniorIds = [];
    if (role === "SENIOR") {
      juniorIds = await getTeamJuniorIds(User, req.user.id);
    }

    let pendingApplications = 0;
    let pendingPrimaryReview = 0;
    let pendingVerification = 0;
    let pendingFinalDecisions = 0;
    let juniorApplicationsCount = 0;
    let forwardedCount = 0;
    let approvedCount = 0;
    let rejectedCount = 0;
    let returnedCount = 0;
    let overdueCount = 0;
    let immediateAttentionCount = 0;

    const actionable = [];

    for (const app of enriched) {
      const isPending = app.status === "PENDING" || app.status === "IN_REVIEW";
      if (isPending) {
        pendingApplications += 1;
        actionable.push(app);
        if (
          app.currentStage === "CLERK_REVIEW" ||
          app.currentStage === "INITIAL_SCRUTINY" ||
          app.currentStage === "PRIMARY_REVIEW"
        ) {
          pendingPrimaryReview += 1;
        } else if (
          app.currentStage === "DETAILED_VERIFICATION" ||
          app.currentStage === "VERIFICATION"
        ) {
          pendingVerification += 1;
        } else if (
          app.currentStage === "FINAL_REVIEW" ||
          app.currentStage === "FINAL_APPROVAL"
        ) {
          pendingFinalDecisions += 1;
        }
      } else if (app.status === "APPROVED") {
        approvedCount += 1;
      } else if (app.status === "REJECTED") {
        rejectedCount += 1;
      } else if (app.status === "RETURNED") {
        returnedCount += 1;
      }

      if (app.isOverdue) overdueCount += 1;
      if (app.isImmediateAttention) immediateAttentionCount += 1;

      if (
        role === "JUNIOR" &&
        Number(app.createdBy) === Number(req.user.id) &&
        Number(app.assignedToUserId) !== Number(req.user.id)
      ) {
        forwardedCount += 1;
      }

      if (role === "SENIOR") {
        if (
          juniorIds.includes(Number(app.createdBy)) &&
          isPending &&
          Number(app.assignedToUserId) !== Number(req.user.id)
        ) {
          juniorApplicationsCount += 1;
        }
        if (
          (app.currentStage === "FINAL_REVIEW" ||
            app.currentStage === "FINAL_APPROVAL") &&
          isPending
        ) {
          forwardedCount += 1;
        }
      }
    }

    actionable.sort((a, b) => {
      if (a.dueDate !== b.dueDate) {
        return String(a.dueDate).localeCompare(String(b.dueDate));
      }
      return a.priorityRank - b.priorityRank;
    });

    // Simple officer-wise pending workload table for MAIN officer
    let officerWorkload = [];
    if (role === "MAIN") {
      const officeUsers = await User.findAll({
        where: { officeId: req.user.officeId, isActive: true },
        attributes: ["id", "fullNameMr", "fullNameEn", "role"],
        order: [["role", "ASC"], ["id", "ASC"]],
      });
      officerWorkload = officeUsers.map((u) => {
        const assigned = enriched.filter(
          (a) =>
            Number(a.assignedToUserId) === Number(u.id) &&
            (a.status === "PENDING" || a.status === "IN_REVIEW")
        );
        return {
          id: u.id,
          fullNameMr: u.fullNameMr,
          fullNameEn: u.fullNameEn,
          role: normalizeRole(u.role),
          pendingCount: assigned.length,
          overdueCount: assigned.filter((a) => a.isOverdue).length,
        };
      });
    }

    return res.status(200).json({
      success: true,
      role,
      office: req.user.office,
      slaConfig,
      metrics: {
        totalApplications: enriched.length,
        pendingApplications,
        pendingPrimaryReview,
        pendingVerification,
        pendingFinalDecisions,
        juniorApplicationsCount,
        forwardedCount,
        approvedCount,
        rejectedCount,
        returnedCount,
        overdueCount,
        immediateAttentionCount,
      },
      officerWorkload,
      actionableApplications: actionable.slice(0, 12),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getDashboard,
};
