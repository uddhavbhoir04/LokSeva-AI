const express = require("express");
const {
  listApplications,
  getApplicationById,
  createApplication,
  performWorkflowAction,
  downloadSummaryPdf,
} = require("../controllers/application.controller");
const {
  listApplicationDocuments,
  uploadApplicationDocument,
} = require("../controllers/document.controller");
const { assistApplication } = require("../controllers/aiController");
const { createRateLimiter } = require("../middleware/rateLimit.middleware");
const { uploadDocument } = require("../middleware/upload.middleware");
const { verifyToken, requireRole } = require("../middleware/auth.middleware");

const aiRateLimiter = createRateLimiter({ windowMs: 60000, maxRequests: 10 });

const router = express.Router();

// All application routes require a valid JWT and are office-scoped
router.use(verifyToken);

// GET /api/applications — Search, filter, paginate (all roles within own office)
router.get("/", listApplications);

// POST /api/applications — Register demonstration fictional case (JUNIOR / CLERK only)
router.post("/", requireRole("JUNIOR", "CLERK"), createApplication);

// GET /api/applications/:id — Single application detail (office-scoped)
router.get("/:id", getApplicationById);

// POST /api/applications/:id/action — Execute workflow transition (FORWARD, RETURN, APPROVE, REJECT, RESUBMIT)
// Role, office scope, stage, status, and optimistic version are validated in workflow.service.js
router.post("/:id/action", performWorkflowAction);

// Document management routes scoped to an application
router.get("/:id/documents", listApplicationDocuments);
router.post(
  "/:id/documents",
  uploadDocument.single("file"),
  uploadApplicationDocument
);

// POST /api/applications/:id/ai-assist — Rate-limited, language-aware AI assistance
router.post("/:id/ai-assist", aiRateLimiter, assistApplication);

// GET /api/applications/:id/summary-pdf — Download demonstration decision summary PDF
router.get("/:id/summary-pdf", downloadSummaryPdf);

module.exports = router;
