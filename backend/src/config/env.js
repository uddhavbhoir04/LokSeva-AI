const dotenv = require("dotenv");

// Load environment variables from backend/.env into process.env
dotenv.config();

// Centralized configuration object so every file reads env values from one place
const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5000,
  frontendUrls: (process.env.FRONTEND_URL || "http://localhost:3000")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean),
  db: {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT) || 3306,
    name: process.env.DB_NAME || "lokseva_ai",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    // Automatically enable TLS/SSL for TiDB Cloud (or when DB_SSL=true)
    ssl:
      String(process.env.DB_SSL || "").toLowerCase() === "true" ||
      String(process.env.DB_HOST || "").includes("tidbcloud.com"),
  },
  jwt: {
    secret: process.env.JWT_SECRET || "lokseva_ai_demo_dev_secret_change_me",
    expiresIn: process.env.JWT_EXPIRES_IN || "8h",
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || "",
    // Primary supported Gemini model (configurable via GEMINI_MODEL env var)
    model: process.env.GEMINI_MODEL || "gemini-4-hydrogen",
    // Ordered fallback models tried automatically if the primary model is unavailable
    fallbackModels: (
      process.env.GEMINI_FALLBACK_MODELS ||
      "gemini-3.5-flash-lite,gemini-3.1-flash-lite"
    )
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean),
    enabled:
      String(process.env.AI_ENABLED || "true").toLowerCase() !== "false",
    timeoutMs: Number(process.env.AI_TIMEOUT_MS) || 20000,
    maxRetries: Math.min(3, Math.max(0, Number(process.env.AI_MAX_RETRIES) || 2)),
  },
};

module.exports = env;
