const { generateApplicationAiAssist } = require("../services/aiAssist.service");

// POST /api/applications/:id/ai-assist
// Stage-aware AI analysis using redacted data + Gemini API with graceful rule-based fallback.
// Cannot modify application status or invoke workflow actions.
async function requestAiAssist(req, res, next) {
  try {
    const forceRegenerate = Boolean(req.body?.forceRegenerate);
    const officerNotes = String(req.body?.officerNotes || "").trim();

    const result = await generateApplicationAiAssist({
      applicationId: req.params.id,
      actorUser: req.user,
      forceRegenerate,
      officerNotes,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    return next(error);
  }
}

module.exports = {
  requestAiAssist,
};
