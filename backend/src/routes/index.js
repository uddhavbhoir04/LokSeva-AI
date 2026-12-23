const express = require("express");
const healthRoutes = require("./health.routes");
const authRoutes = require("./auth.routes");
const dashboardRoutes = require("./dashboard.routes");
const applicationRoutes = require("./application.routes");
const documentRoutes = require("./document.routes");
const metricsRoutes = require("./metrics.routes");

const router = express.Router();

// API base route summary
router.get("/", (req, res) => {
  res.json({
    success: true,
    name: "LokSeva AI API",
    version: "1.0.0",
    note: "Demonstration-only API. Office-scoped dashboard and applications enabled.",
    endpoints: {
      health: "/api/health",
      login: "POST /api/auth/login",
      me: "GET /api/auth/me",
      dashboard: "GET /api/dashboard",
      applications: "GET /api/applications",
      createApplication: "POST /api/applications",
      applicationDetail: "GET /api/applications/:id",
    },
  });
});

// Mount feature routes
router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/applications", applicationRoutes);
router.use("/documents", documentRoutes);
router.use("/metrics", metricsRoutes);

module.exports = router;
