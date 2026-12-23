const express = require("express");
const { getImpactMetrics } = require("../controllers/metrics.controller");
const { verifyToken, requireRole } = require("../middleware/auth.middleware");

const router = express.Router();

// Protected real-data impact metrics (SENIOR_CLERK & APPROVING_OFFICER)
router.get(
  "/",
  verifyToken,
  requireRole("SENIOR_CLERK", "APPROVING_OFFICER"),
  getImpactMetrics
);

module.exports = router;
