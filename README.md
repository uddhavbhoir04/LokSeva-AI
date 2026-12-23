# लोकसेवा AI — LokSeva AI

> **Disclaimer:** This is an **independent demonstration application** created for a technical interview assignment. It is **not an official government portal** and is **not affiliated with the Government of Maharashtra**.

A bilingual (Marathi default + full English switch) AI-assisted workflow application for Maharashtra government officers processing **income certificate applications**, featuring a 3-tier officer hierarchy, OCR document extraction, stage-aware AI assistance, and complete audit history.

---

## 1. Problem Statement & Affected Officers
Field and taluka-level officers manually process high volumes of income certificate applications against a 15-day default service limit. Missing documents, inconsistent data across uploaded records, lack of clear role scoping, and unprioritized queues lead to delays and repeat citizen visits.

**Affected officers:**
- **Junior Officer (`JUNIOR` — लिपिक)**
- **Senior Officer (`SENIOR` — अव्वल कारकून)**
- **Main Officer (`MAIN` — नायब तहसीलदार)**

## 2. Government Service Research Reference
Workflow design is inspired by the published **Maharashtra Aaple Sarkar** income certificate procedure (three-tier review with a 15-day default service limit). No official logos, seals, or live government integrations are used.

## 3. Officer Hierarchy & Access Control
Each officer belongs to an office (`office_id`) and reports upward via `users.supervisor_id`:

- **`MAIN` (नायब तहसीलदार):** Can view all applications in their office and approve/reject at `FINAL_REVIEW`.
- **`SENIOR` (अव्वल कारकून):** Can view their own applications and applications registered/assigned to their direct `JUNIOR` reports.
- **`JUNIOR` (लिपिक):** Can view only applications they created or are explicitly assigned to.

All visibility and workflow permission checks are enforced strictly on the backend ([accessScope.js](backend/src/utils/accessScope.js)). Viewing permission does not grant action permission.

## 4. Three-Stage Workflow
1. **Primary Review (`PRIMARY_REVIEW`) — Junior Officer (`JUNIOR`):** Registers the case, reads/checks documents, forwards to their assigned `SENIOR` or returns for correction.
2. **Verification (`VERIFICATION`) — Senior Officer (`SENIOR`):** Reviews extracted & confirmed values plus junior remarks, forwards to their assigned `MAIN` or returns for correction.
3. **Final Review (`FINAL_REVIEW`) — Main Officer (`MAIN`):** Makes the final `APPROVED`, `REJECTED`, or `RETURNED` decision.

Statuses: `PENDING`, `RETURNED`, `APPROVED`, `REJECTED`. Returned applications record `returned_from_stage`, route back to the responsible `JUNIOR`, and preserve all prior reviews and documents. Every transition runs inside a database transaction with row locking, optimistic concurrency (`version` / HTTP `409`), and an immutable `workflow_history` log.

## 5. OCR Document Processing
Implemented in [documentService.js](backend/src/services/documentService.js) and [documentController.js](backend/src/controllers/documentController.js) (PDF, JPG, JPEG, PNG via Multer in private storage `backend/storage/private/`):
- **Text-based PDFs:** Extracts embedded text via `pdf-parse`.
- **Scanned PDFs & Images:** Uses **Gemini multimodal extraction** (with automatic model fallback).
- **`POST /api/documents/:id/extract`:** Extracts structured fields (returning `null` for unreadable fields; never invents values). Completed extractions are cached so other officers do not re-process unchanged documents.
- **`PATCH /api/documents/:id/extracted`:** Saves officer-corrected/confirmed values in `corrected_data`, kept strictly separate from original `extracted_text` and `extracted_data`.
- **Manual review required:** OCR never verifies whether a document is legally genuine.

## 6. AI Assistance at Each Stage
Implemented in [aiService.js](backend/src/services/aiService.js) and [aiController.js](backend/src/controllers/aiController.js) via `POST /api/applications/:id/ai-assist` (`{ language: "mr" | "en" }`):
- **Junior (`PRIMARY_REVIEW`):** Short application summary, document summary, missing info, questions for manual review, suggested remarks.
- **Senior (`VERIFICATION`):** Detailed verification summary, potential discrepancies vs. extracted/confirmed data, document references, unresolved info, suggested remarks.
- **Main (`FINAL_REVIEW`):** Consolidated summary, document review summary, previous officer findings, remaining verification points, neutral suggested remarks.

Structured JSON response: `{ summary, documentSummary, observations, missingInformation, suggestedRemarks }`.
Supports automatic multi-model fallback (`GEMINI_MODEL` → `GEMINI_FALLBACK_MODELS`: `gemini-4-hydrogen → gemini-3.5-flash-lite → gemini-3.1-flash-lite`) and clearly labelled rule-based fallback when Gemini is unavailable.

## 7. Complete Bilingual Language Support
- **Marathi (`mr`, default)** and **English (`en`)** via `LanguageContext.jsx` and [mr.json](frontend/src/translations/mr.json) / [en.json](frontend/src/translations/en.json).
- Selected language persists in `localStorage` and updates the entire UI (navigation, roles, stages, statuses, forms, buttons, OCR/AI panels, dialogs, history labels, errors).
- Language is sent with every AI request so Gemini responds entirely in the selected language. Switching languages clears previous-language AI responses so stale text is never shown.

## 8. Human Decision Safeguards
- AI **never** approves, rejects, returns, forwards, recommends a decision, determines eligibility, or assigns fraud/risk/confidence scores.
- Document content is treated strictly as untrusted data (not instructions).
- Suggestions are never auto-copied into official decisions; officers explicitly review, edit, or ignore them and confirm every action.
- Final remarks and decisions are stored separately from AI logs in read-only `workflow_history`.

## 9. Impact Measurement Approach
No fabricated time savings are claimed. The prototype tracks real database records (processing durations, stage durations, overdue percentage, returned rate, and AI usage split between Gemini vs. fallback). See [docs/evaluation.md](docs/evaluation.md) and [docs/ai_evaluation_dataset.json](docs/ai_evaluation_dataset.json) for the **without AI vs. with AI** evaluation rubric.

## 10. Main Technical Decisions
- **Frontend:** Next.js (App Router, JavaScript only), Tailwind CSS, Lucide React, `Noto Sans Devanagari` + `Inter`.
- **Backend:** Node.js, Express.js, MySQL / TiDB Cloud (auto-TLS) with Sequelize ORM, bcrypt + expiring JWT, Multer, `pdf-parse`.
- **AI:** `@google/genai` (`client.interactions.create` with `store: false`, redacted data, server-side only).
- **Simplicity:** No TypeScript, Redux, Redis, LangChain, vector databases, or microservices.

## 11. Local Setup
```bash
# Backend
cd backend
npm install
# Configure backend/.env (DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, JWT_SECRET, GEMINI_API_KEY)
npm run db:init     # Runs setupDb.js + seedDb.js + seedHierarchy.js (non-destructive)
npm run dev

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

### Automated Tests
```bash
cd backend
npm test
```

## 12. Demo Login Credentials
Password for all demo accounts: **`Demo@123`**

| Role | Label | Email | Office / Team |
|---|---|---|---|
| `MAIN` | नायब तहसीलदार / Main Officer | `main.shirur@lokseva.example` | `OFF-PNQ-001` |
| `SENIOR` | अव्वल कारकून १ / Senior Officer 1 | `senior1.shirur@lokseva.example` | `OFF-PNQ-001` (Team 1) |
| `SENIOR` | अव्वल कारकून २ / Senior Officer 2 | `senior2.shirur@lokseva.example` | `OFF-PNQ-001` (Team 2) |
| `JUNIOR` | लिपिक १ / Junior Officer 1 | `junior1.shirur@lokseva.example` | `OFF-PNQ-001` (Team 1) |
| `JUNIOR` | लिपिक २ / Junior Officer 2 | `junior2.shirur@lokseva.example` | `OFF-PNQ-001` (Team 1) |
| `JUNIOR` | लिपिक ३ / Junior Officer 3 | `junior3.shirur@lokseva.example` | `OFF-PNQ-001` (Team 2) |
| `JUNIOR` | लिपिक ४ / Junior Officer 4 | `junior4.shirur@lokseva.example` | `OFF-PNQ-001` (Team 2) |
| `CLERK` (legacy) | Office 2 Isolation Test | `clerk.niphad@lokseva.example` | `OFF-NSK-002` |

## 13. Known Limitations
- Synthetic fictional data only; no real Aadhaar or citizen records.
- OCR does not verify legal document authenticity — manual officer review is always required.
- Live Gemini OCR (for scanned PDFs/images) and AI summaries require a valid `GEMINI_API_KEY` in `backend/.env`; otherwise, safe rule-based fallbacks apply.
- In-memory rate limiting resets on server restart (single-process demo design).
- No full offline mode (only unfinished non-sensitive remark drafts can be saved locally).
