const { testDatabaseConnection } = require("../config/database");
const env = require("../config/env");

// GET /api/health
// Returns server status and MySQL connectivity so frontend or monitoring tools can verify the API
async function getHealth(req, res, next) {
  try {
    const dbStatus = await testDatabaseConnection();

    res.status(200).json({
      success: true,
      service: "LokSeva AI Backend API",
      disclaimer:
        "Independent demonstration application only. Not an official government portal.",
      phase: "Phase 1 - Foundation",
      status: "ok",
      environment: env.nodeEnv,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      database: {
        engine: "MySQL (Sequelize)",
        connected: dbStatus.connected,
        message: dbStatus.message,
      },
      ai: {
        provider: "Gemini API",
        configured: Boolean(env.gemini.apiKey),
      },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getHealth,
};
