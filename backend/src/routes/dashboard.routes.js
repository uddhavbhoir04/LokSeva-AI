const express = require("express");
const { getDashboard } = require("../controllers/dashboard.controller");
const { verifyToken } = require("../middleware/auth.middleware");

const router = express.Router();

// Protected officer dashboard summary (office-scoped inside controller)
router.get("/", verifyToken, getDashboard);

module.exports = router;
