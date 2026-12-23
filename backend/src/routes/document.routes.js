const express = require("express");
const {
  viewDocument,
  updateDocumentVerification,
} = require("../controllers/document.controller");
const {
  handleExtractDocument,
  handleSaveExtracted,
} = require("../controllers/documentController");
const { verifyToken } = require("../middleware/auth.middleware");

const router = express.Router();

// All document endpoints require a valid JWT and enforce hierarchy/office scope
router.use(verifyToken);

// GET /api/documents/:id/view — Protected stream from private storage
router.get("/:id/view", viewDocument);

// POST /api/documents/:id/extract — OCR & structured field extraction
router.post("/:id/extract", handleExtractDocument);

// PATCH /api/documents/:id/extracted — Save officer-corrected values separately
router.patch("/:id/extracted", handleSaveExtracted);

// PATCH /api/documents/:id/verification — Save manual verification result
router.patch("/:id/verification", updateDocumentVerification);

module.exports = router;
