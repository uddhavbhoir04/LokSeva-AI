const { getAiAssistance } = require("../services/aiService");

// POST /api/applications/:id/ai-assist
// Request body: { language: "en" | "mr" }
async function assistApplication(req, res, next) {
  try {
    const language = req.body?.language === "en" ? "en" : "mr";
    const result = await getAiAssistance({
      applicationId: req.params.id,
      actorUser: req.user,
      language,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        errorCode: error.errorCode || "AI_ERROR",
        message: error.message,
      });
    }
    return next(error);
  }
}

module.exports = {
  assistApplication,
};
