const express = require("express");
const { login, getMe } = require("../controllers/auth.controller");
const { verifyToken } = require("../middleware/auth.middleware");
const { createRateLimiter } = require("../middleware/rateLimit.middleware");

const router = express.Router();

// Rate-limit login attempts (max 15 attempts per 15 minutes per IP)
const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
});

// Public login endpoint (rate-limited)
router.post("/login", loginRateLimiter, login);

// Protected endpoint returning current authenticated officer profile
router.get("/me", verifyToken, getMe);

module.exports = router;
