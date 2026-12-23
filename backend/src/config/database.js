const { Sequelize } = require("sequelize");
const env = require("./env");

// Create the Sequelize instance connected to MySQL / TiDB Cloud
const dialectOptions = env.db.ssl
  ? {
      ssl: {
        minVersion: "TLSv1.2",
        rejectUnauthorized: true,
      },
    }
  : {};

const sequelize = new Sequelize(env.db.name, env.db.user, env.db.password, {
  host: env.db.host,
  port: env.db.port,
  dialect: "mysql",
  dialectOptions,
  logging: false, // Keep console output clean
  pool: {
    max: 5,
    min: 0,
    acquire: 15000,
    idle: 10000,
  },
});

// Helper used at startup and by the /api/health endpoint to verify MySQL connectivity
async function testDatabaseConnection() {
  try {
    await sequelize.authenticate();
    return { connected: true, message: "MySQL connection established" };
  } catch (error) {
    return {
      connected: false,
      message: error.message || "Unable to connect to MySQL",
    };
  }
}

module.exports = {
  sequelize,
  testDatabaseConnection,
};
