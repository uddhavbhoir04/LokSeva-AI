const { Op } = require("sequelize");
const { Application, WorkflowHistory, AiAssistance } = require("../models");
const { getRemainingDays } = require("../utils/slaPriority");

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(2));
  }
  return Number(sorted[mid].toFixed(2));
}

function average(values) {
  if (!values.length) return null;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return Number((sum / values.length).toFixed(2));
}

// GET /api/metrics?days=30|90|all
// Computes REAL impact metrics strictly from MySQL records in the officer's office.
// Never fabricates time savings or baseline numbers.
async function getImpactMetrics(req, res, next) {
  try {
    const officeId = req.user.officeId;
    const rawDays = String(req.query.days || "all").trim().toLowerCase();
    const where = { officeId };

    let fromDate = null;
    if (rawDays !== "all") {
      const days = Number.parseInt(rawDays, 10);
      if (Number.isInteger(days) && days > 0) {
        fromDate = new Date();
        fromDate.setDate(fromDate.getDate() - days);
        where.submittedAt = { [Op.gte]: fromDate };
      }
    }

    const applications = await Application.findAll({
      where,
      include: [
        { model: WorkflowHistory, as: "workflowHistory" },
        { model: AiAssistance, as: "aiAssistanceLogs" },
      ],
      order: [
        ["submittedAt", "ASC"],
        [{ model: WorkflowHistory, as: "workflowHistory" }, "createdAt", "ASC"],
      ],
    });

    const totalCount = applications.length;
    const completedDurationsHrs = [];
    const stageDurationsHrs = {
      CLERK_REVIEW: [],
      DETAILED_VERIFICATION: [],
      FINAL_REVIEW: [],
    };

    let pendingCount = 0;
    let overdueCount = 0;
    let actionableCount = 0;
    let returnedCount = 0;
    let aiTotalCount = 0;
    let aiGeminiCount = 0;
    let aiFallbackCount = 0;

    for (const app of applications) {
      if (app.status === "PENDING" || app.status === "IN_REVIEW") {
        pendingCount += 1;
        actionableCount += 1;
        const rem = getRemainingDays(app.dueDate);
        if (rem !== null && rem < 0) overdueCount += 1;
      }

      if (app.status === "RETURNED") {
        returnedCount += 1;
      }

      // Completed processing duration (submitted_at -> decided_at)
      if (
        (app.status === "APPROVED" || app.status === "REJECTED") &&
        app.submittedAt &&
        app.decidedAt
      ) {
        const hrs =
          (new Date(app.decidedAt).getTime() -
            new Date(app.submittedAt).getTime()) /
          (1000 * 60 * 60);
        if (Number.isFinite(hrs) && hrs >= 0) {
          completedDurationsHrs.push(hrs);
        }
      }

      // Stage durations derived from consecutive immutable workflow_history rows
      const history = app.workflowHistory || [];
      for (let i = 0; i < history.length - 1; i += 1) {
        const curr = history[i];
        const nextEvt = history[i + 1];
        const stageKey =
          curr.toStage === "INITIAL_SCRUTINY"
            ? "CLERK_REVIEW"
            : curr.toStage === "FINAL_APPROVAL"
            ? "FINAL_REVIEW"
            : curr.toStage;

        if (Object.prototype.hasOwnProperty.call(stageDurationsHrs, stageKey)) {
          const hrs =
            (new Date(nextEvt.createdAt).getTime() -
              new Date(curr.createdAt).getTime()) /
            (1000 * 60 * 60);
          if (Number.isFinite(hrs) && hrs >= 0) {
            stageDurationsHrs[stageKey].push(hrs);
          }
        }
      }

      // AI usage count (split into real Gemini vs fallback)
      const aiLogs = app.aiAssistanceLogs || [];
      aiTotalCount += aiLogs.length;
      for (const note of aiLogs) {
        if (note.isFallback) aiFallbackCount += 1;
        else aiGeminiCount += 1;
      }
    }

    const earliest = applications[0]?.submittedAt || null;
    const overduePercentage =
      actionableCount > 0
        ? Number(((overdueCount / actionableCount) * 100).toFixed(1))
        : 0;
    const returnedRate =
      totalCount > 0
        ? Number(((returnedCount / totalCount) * 100).toFixed(1))
        : 0;

    return res.status(200).json({
      success: true,
      office: req.user.office,
      dateRange: {
        filter: rawDays,
        from: fromDate
          ? fromDate.toISOString().slice(0, 10)
          : earliest
          ? new Date(earliest).toISOString().slice(0, 10)
          : null,
        to: new Date().toISOString().slice(0, 10),
      },
      metrics: {
        totalApplications: totalCount,
        completedCount: completedDurationsHrs.length,
        averageProcessingHours: average(completedDurationsHrs),
        medianProcessingHours: median(completedDurationsHrs),
        pendingCount,
        actionableCount,
        overdueCount,
        overduePercentage,
        returnedCount,
        returnedRate,
        averageStageHours: {
          CLERK_REVIEW: average(stageDurationsHrs.CLERK_REVIEW),
          DETAILED_VERIFICATION: average(stageDurationsHrs.DETAILED_VERIFICATION),
          FINAL_REVIEW: average(stageDurationsHrs.FINAL_REVIEW),
        },
        aiUsage: {
          total: aiTotalCount,
          gemini: aiGeminiCount,
          ruleBasedFallback: aiFallbackCount,
        },
      },
      formulas: {
        averageProcessingTime:
          "Mean of (decided_at - submitted_at) in hours for APPROVED and REJECTED applications.",
        medianProcessingTime:
          "Middle value (50th percentile) of completed application durations in hours.",
        overduePercentage:
          "(Overdue actionable applications / Total PENDING or IN_REVIEW applications) × 100.",
        returnedRate:
          "(RETURNED applications / Total applications in date range) × 100.",
        stageDuration:
          "Mean hours between consecutive immutable workflow_history events entering and leaving each stage.",
        aiUsageCount:
          "Actual count of ai_assistance records linked to applications in this office (split by Gemini vs Fallback).",
      },
      disclaimerMr:
        "कोणतीही काल्पनिक वेळ बचत दाखवलेली नाही. सर्व आकडेवारी प्रत्यक्ष डेटाबेस नोंदींवर आधारित आहे.",
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getImpactMetrics,
};
