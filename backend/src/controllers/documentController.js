const {
  extractDocument,
  saveOfficerCorrectedExtraction,
} = require("../services/documentService");

// POST /api/documents/:id/extract
async function handleExtractDocument(req, res, next) {
  try {
    const force = Boolean(req.body?.force);
    const result = await extractDocument({
      documentId: req.params.id,
      actorUser: req.user,
      force,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        errorCode: error.errorCode || "OCR_ERROR",
        message: error.message,
      });
    }
    return next(error);
  }
}

// PATCH /api/documents/:id/extracted
async function handleSaveExtracted(req, res, next) {
  try {
    const result = await saveOfficerCorrectedExtraction({
      documentId: req.params.id,
      actorUser: req.user,
      correctedData: req.body?.correctedData || {},
    });
    return res.status(200).json({ success: true, data: result });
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
  handleExtractDocument,
  handleSaveExtracted,
};
