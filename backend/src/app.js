const express = require("express");
const cors = require("cors");
const env = require("./config/env");
const apiRoutes = require("./routes");
const notFound = require("./middleware/notFound");
const errorHandler = require("./middleware/errorHandler");

const app = express();

// Configure CORS so only approved frontend origins can call this API
app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no origin (e.g., curl, Postman, server-to-server)
      if (!origin || env.frontendUrls.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Parse incoming JSON and URL-encoded bodies
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

// Root endpoint
app.get("/", (req, res) => {
  res.json({
    name: "लोकसेवा AI — LokSeva AI Backend",
    status: "running",
    health: "/api/health",
    disclaimer:
      "Independent demonstration application only. Not an official government portal.",
  });
});

// Mount API routes under /api
app.use("/api", apiRoutes);

// Handle 404 and global errors
app.use(notFound);
app.use(errorHandler);

module.exports = app;
