const app = require("./app");
const env = require("./config/env");
const { testDatabaseConnection } = require("./config/database");

async function startServer() {
  // Check MySQL connectivity on startup without crashing Phase 1 health checks
  const dbStatus = await testDatabaseConnection();
  if (dbStatus.connected) {
    console.log(`[Database] ${dbStatus.message}`);
  } else {
    console.warn(`[Database] Not connected yet: ${dbStatus.message}`);
    console.warn(
      "[Database] Start MySQL and update backend/.env to enable full database connectivity."
    );
  }

  app.listen(env.port, () => {
    console.log("--------------------------------------------------");
    console.log("  लोकसेवा AI — LokSeva AI Backend (Phase 1)");
    console.log(`  Server running at: http://localhost:${env.port}`);
    console.log(`  Health endpoint:   http://localhost:${env.port}/api/health`);
    console.log(`  Allowed CORS:      ${env.frontendUrls.join(", ")}`);
    console.log("--------------------------------------------------");
  });
}

startServer();
