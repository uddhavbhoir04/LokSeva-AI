# LokSeva AI — Architecture Overview (Phase 1)

> **Disclaimer:** Independent demonstration application only. Not an official government portal.

## High-Level Structure
- **frontend/**: Next.js (App Router), JavaScript only, Tailwind CSS, Lucide React icons.
- **backend/**: Node.js, Express.js REST API, Sequelize ORM, MySQL, JWT utilities, server-side Gemini API config.
- **database/**: MySQL schema initialization script (`utf8mb4` for Marathi Devanagari text).
- **docs/**: Project documentation.

## Design Principles
1. **Simple & readable code**: Functional React components, basic hooks (`useState`, `useEffect`, `useContext`), and plain Express routes/controllers/models/middleware.
2. **Marathi-first UX**: Default language is Marathi (`mr`), with instant switching to English (`en`) via simple JSON files in `frontend/src/locales/`.
3. **Security boundary**: `GEMINI_API_KEY`, `JWT_SECRET`, and MySQL credentials exist strictly in `backend/.env` and are never exposed to the browser.
4. **No over-engineering**: No Redux, Redis, Docker, or microservices.
