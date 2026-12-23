const assert = require("assert");
const { Writable } = require("stream");
const app = require("../app");
const models = require("../models");
const { streamDecisionSummaryPdf } = require("../services/pdfSummary.service");
const sla = require("../utils/slaPriority");
const checklist = require("../config/documentChecklist");

async function runTests() {
  console.log("=== LokSeva AI — Automated API & Security Tests ===");

  // 1. Model security scopes & immutability
  assert(
    models.User.options.defaultScope.attributes.exclude.includes("passwordHash"),
    "User.defaultScope must exclude passwordHash"
  );
  assert(
    models.Document.options.defaultScope.attributes.exclude.includes("storagePath"),
    "Document.defaultScope must exclude private storagePath"
  );
  const whHooks = Object.keys(models.WorkflowHistory.options.hooks);
  for (const h of ["beforeUpdate", "beforeBulkUpdate", "beforeDestroy", "beforeBulkDestroy"]) {
    assert(whHooks.includes(h), `WorkflowHistory missing immutability hook: ${h}`);
  }
  console.log("  PASS Model scopes hide passwordHash & storagePath; WorkflowHistory is immutable");

  // 2. SLA rule-based priority & configurable checklist
  assert.strictEqual(sla.computeDueDate({ completeReceivedDate: "2026-12-10" }), "2026-12-25");
  assert.strictEqual(sla.calculateRuleBasedPriority({ status: "IN_REVIEW", remainingDays: -2 }).priority, "OVERDUE");
  assert.strictEqual(sla.calculateRuleBasedPriority({ status: "PENDING", remainingDays: 1 }).priority, "URGENT");
  assert.strictEqual(sla.calculateRuleBasedPriority({ status: "PENDING", remainingDays: 8 }).priority, "NORMAL");
  const cl = checklist.buildApplicationChecklist({ application: { incomeSourceMr: "खाजगी वेतन" }, documents: [] });
  const incomeCat = cl.items.find((i) => i.category === "INCOME_EVIDENCE");
  assert(incomeCat.alternativesMr.some((a) => a.includes("वेतन")), "Checklist must adapt income evidence");
  console.log("  PASS Rule-based SLA priority & configurable income-source checklist");

  // 3. Demonstration PDF stream integrity
  const pdfBuf = await new Promise((resolve) => {
    const chunks = [];
    const res = new Writable({
      write(chunk, _enc, cb) {
        chunks.push(chunk);
        cb();
      },
    });
    res.setHeader = () => {};
    res.on("finish", () => resolve(Buffer.concat(chunks)));
    streamDecisionSummaryPdf({
      res,
      application: {
        applicationNumber: "LSA-TEST-0001",
        version: 4,
        applicantNameMr: "चाचणी अर्जदार",
        applicantNameEn: "Test Applicant",
        villageEn: "Shirur",
        taluka: "Shirur",
        district: "Pune",
        incomePeriod: "FY 2025-26",
        annualIncome: 80000,
        currentStage: "COMPLETED",
        status: "APPROVED",
        dueDate: "2026-12-25",
        documents: [],
      },
    });
  });
  assert.strictEqual(pdfBuf.slice(0, 5).toString(), "%PDF-");
  console.log(`  PASS Demo summary PDF generates valid %PDF- (${pdfBuf.length} bytes)`);

  // 4. Live HTTP tests against Express app
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // Health endpoint
    const healthRes = await fetch(`${baseUrl}/health`);
    const healthJson = await healthRes.json();
    assert.strictEqual(healthRes.status, 200);
    assert.strictEqual(healthJson.success, true);
    assert(!JSON.stringify(healthJson).includes("AIza"), "Health must never leak API key");
    console.log(`  PASS GET /api/health -> 200 (db.connected=${healthJson.database.connected})`);

    // Protected endpoints reject missing & invalid JWT tokens with 401
    const protectedEndpoints = [
      ["GET", "/auth/me"],
      ["GET", "/dashboard"],
      ["GET", "/applications"],
      ["POST", "/applications"],
      ["GET", "/applications/1"],
      ["POST", "/applications/1/action"],
      ["GET", "/applications/1/documents"],
      ["POST", "/applications/1/documents"],
      ["GET", "/documents/1/view"],
      ["PATCH", "/documents/1/verification"],
      ["POST", "/applications/1/ai-assist"],
      ["GET", "/applications/1/summary-pdf"],
      ["GET", "/metrics"],
    ];

    for (const [method, ep] of protectedEndpoints) {
      const rNoToken = await fetch(`${baseUrl}${ep}`, { method });
      assert.strictEqual(rNoToken.status, 401, `${method} ${ep} without token should be 401`);
      const rBadToken = await fetch(`${baseUrl}${ep}`, {
        method,
        headers: { Authorization: "Bearer invalid.jwt.token" },
      });
      assert.strictEqual(rBadToken.status, 401, `${method} ${ep} with bad token should be 401`);
    }
    console.log(`  PASS All ${protectedEndpoints.length} protected endpoints reject missing & invalid JWT (401)`);

    // CORS blocks unauthorized origin
    const corsRes = await fetch(`${baseUrl}/health`, {
      headers: { Origin: "https://evil.example.com" },
    });
    assert.strictEqual(corsRes.status, 500);
    const corsText = await corsRes.text();
    assert(corsText.includes("CORS blocked"));
    console.log("  PASS CORS blocks unauthorized origins");

    // Login empty validation (400) + rate limiting (429 after 15 attempts)
    let hitRateLimit = false;
    for (let i = 0; i < 17; i += 1) {
      const loginRes = await fetch(`${baseUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (i === 0) {
        assert.strictEqual(loginRes.status, 400, "Empty login must return 400");
      }
      if (loginRes.status === 429) {
        hitRateLimit = true;
        break;
      }
    }
    assert(hitRateLimit, "Login rate limiter must return HTTP 429 after limit");
    console.log("  PASS Login validates empty body (400) and rate limits bursts (429)");

    // Translation files JSON validity
    const mr = require("../../../frontend/src/locales/mr.json");
    const en = require("../../../frontend/src/locales/en.json");
    assert(mr.app && en.app && mr.roles && en.roles && mr.auth && en.auth);
    console.log("  PASS Marathi (mr.json) and English (en.json) translation files valid");
  } finally {
    server.close();
  }

  console.log("=== ALL AUTOMATED API & SECURITY TESTS PASSED ===");
}

runTests().catch((err) => {
  console.error("TEST FAILED:", err.message);
  process.exit(1);
});
