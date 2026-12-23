# LokSeva AI — API Reference (Phase 1)

Base URL: `http://localhost:5000/api`

## `GET /api`
Returns basic API metadata and available endpoint paths.

## `GET /api/health`
Checks Express API status, MySQL connection via Sequelize, and whether `GEMINI_API_KEY` is configured on the server (without exposing the key).

### Example Response
```json
{
  "success": true,
  "service": "LokSeva AI Backend API",
  "disclaimer": "Independent demonstration application only. Not an official government portal.",
  "phase": "Phase 1 - Foundation",
  "status": "ok",
  "environment": "development",
  "timestamp": "2026-12-22T09:00:00.000Z",
  "uptimeSeconds": 12,
  "database": {
    "engine": "MySQL (Sequelize)",
    "connected": true,
    "message": "MySQL connection established"
  },
  "ai": {
    "provider": "Gemini API",
    "configured": false
  }
}
```
