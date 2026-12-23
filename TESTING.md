# LokSeva AI — Testing & Security Verification Report

> **Disclaimer:** Independent demonstration application only. Not an official government portal.  
> **Honesty Rule:** Only tests actually executed in this environment are marked `PASS`. Tests requiring a running MySQL server or a live `GEMINI_API_KEY` are explicitly marked `NOT RUN`.

---

## 1. Test Environment
- **Date:** 2026-12-22
- **OS:** Windows (PowerShell 5.1)
- **Node.js:** `v26.13.1`
- **MySQL (`127.0.0.1:3306`):** Not running (`ECONNREFUSED`)
- **`GEMINI_API_KEY`:** Not configured (empty in `backend/.env`)

---

## 2. Automated Test Suites Executed

Run command:
```bash
cd backend
npm test
```

### A. Workflow Engine Rules (`backend/src/scripts/testWorkflow.js`) — **14 / 14 PASS**
- [x] `PASS` Full approval flow (`CLERK` → `SENIOR_CLERK` → `APPROVING_OFFICER` `APPROVE`, version `1 → 2 → 3 → 4`)
- [x] `PASS` Approved case cannot be reopened (`HTTP 409`)
- [x] `PASS` Reject requires meaningful reason (`HTTP 400`)
- [x] `PASS` Rejection flow with meaningful reason (`status=REJECTED`, `stage=COMPLETED`)
- [x] `PASS` Rejected case cannot be silently reopened (`HTTP 409`)
- [x] `PASS` Return requires meaningful reason (`HTTP 400`)
- [x] `PASS` Return retains previous review stage (`DETAILED_VERIFICATION`)
- [x] `PASS` Cannot forward while `RETURNED` (`HTTP 409`)
- [x] `PASS` Only `CLERK` can resubmit returned application (`HTTP 403`)
- [x] `PASS` Resubmission returns case to retained stage with incremented version
- [x] `PASS` `SENIOR_CLERK` cannot forward Stage 1 (`HTTP 403`)
- [x] `PASS` `CLERK` cannot approve Stage 3 (`HTTP 403`)
- [x] `PASS` Cross-office action blocked (`HTTP 403`)
- [x] `PASS` Stale `expected_version` / duplicate submission rejected (`HTTP 409`)

### B. AI Safety & Validation (`backend/src/scripts/testAiAssist.js`) — **9 / 9 PASS**
- [x] `PASS` Missing evidence detected deterministically (3 required categories)
- [x] `PASS` Malformed JSON rejected
- [x] `PASS` Incomplete JSON schema rejected (missing `observations`)
- [x] `PASS` Prohibited fraud score / auto-approve claims blocked
- [x] `PASS` Valid structured JSON accepted
- [x] `PASS` Prompt injection sanitized & delimited inside `<UNTRUSTED_DATA>`
- [x] `PASS` Applicant PII redacted (`REDACTED_DEMO_APPLICANT`)
- [x] `PASS` SHA-256 cache hash invalidates automatically when application data changes
- [x] `PASS` Rule-based fallback explicitly marked as NOT AI output

### C. API, Auth & Security (`backend/src/scripts/testApiSecurity.js`) — **8 / 8 PASS**
- [x] `PASS` `User.defaultScope` excludes `passwordHash`; `Document.defaultScope` excludes `storagePath`; `WorkflowHistory` enforces all 4 immutability hooks
- [x] `PASS` Rule-based 15-day SLA priority (`OVERDUE`, `URGENT`, `NORMAL`) & configurable income-source checklist
- [x] `PASS` Demo decision summary PDF generates valid `%PDF-` stream (`21,507` bytes)
- [x] `PASS` `GET /api/health` returns `200 OK` without leaking API keys (`db.connected=false`)
- [x] `PASS` All 13 protected endpoints reject missing & invalid JWT tokens with `401`
- [x] `PASS` CORS blocks unauthorized origin (`https://evil.example.com`)
- [x] `PASS` `POST /api/auth/login` validates empty body (`400`) and rate limits bursts (`429`)
- [x] `PASS` Marathi (`mr.json`) and English (`en.json`) translation files parse cleanly

### D. Frontend Production Build
- Command: `npm --prefix frontend run build`
- Status: **`PASS`** (compiled in 4.4s, total 46s, all 14 routes generated with 0 errors).

---

## 3. Live Integration Tests (Require Running MySQL / Live API Key) — **NOT RUN**
These tests could **not** be executed because MySQL is not running locally (`127.0.0.1:3306`) and `GEMINI_API_KEY` is empty:
- [ ] `NOT RUN` Live login for Clerk, Senior Clerk, Approving Officer, and Niphad Office 2 Clerk (`POST /api/auth/login`)
- [ ] `NOT RUN` Live database office-level access isolation on seeded rows
- [ ] `NOT RUN` Live `POST /api/applications`, search/filter/pagination against MySQL
- [ ] `NOT RUN` Live multipart upload/preview/verification persisted to MySQL & `backend/storage/private/`
- [ ] `NOT RUN` Live SQL transaction rollback under concurrent DB writers
- [ ] `NOT RUN` Live Gemini API call (`GEMINI_API_KEY`) & caching round-trip in MySQL
- [ ] `NOT RUN` Interactive browser testing for mobile responsiveness

Use the included Postman collection ([lokseva_ai.postman_collection.json](docs/lokseva_ai.postman_collection.json)) after starting MySQL and running:
```bash
cd backend
npm run db:init
npm run dev
```

---

## 4. Security Checklist
- [x] Parameterized database queries via Sequelize ORM (no string-interpolated SQL)
- [x] Bcrypt password hashing (`bcryptjs`, cost 10)
- [x] Signed expiring JWT authentication (`JWT_SECRET`, `JWT_EXPIRES_IN`)
- [x] Server-side authorization (`verifyToken`, `requireRole`, `ensureSameOffice`)
- [x] Restricted CORS allowlist via `FRONTEND_URL`
- [x] Rate-limited login (`15 req / 15 min / IP`) and AI (`10 req / min / user`) endpoints
- [x] Environment secrets excluded from Git via `.gitignore`
- [x] Private document storage (`backend/storage/private/`, not served via `express.static`)
- [x] Fictional synthetic data only; no Aadhaar numbers collected
- [x] No secrets logged or returned in `/api/health`
- [x] No automated government decisions (AI never mutates workflow state)

---

## 5. Known Limitations
1. **In-memory rate limiter:** Resets on server restart and is single-process only (no Redis by design for this demo).
2. **No automatic OCR / document text extraction:** AI analyzes entered structured fields and officer-provided document notes only.
3. **No automatic document authenticity verification:** Officers must manually verify every document.
4. **No full offline mode:** Only unfinished non-sensitive remark drafts are saved locally in `localStorage`.
5. **Devanagari PDF font:** Uses `C:\Windows\Fonts\Nirmala.ttc` when available; Linux/macOS hosts without a Devanagari TTF fall back to English summary labels.
6. **MySQL & Gemini live execution:** Requires local MySQL instance (`npm run db:init`) and a valid `GEMINI_API_KEY` in `backend/.env`.
