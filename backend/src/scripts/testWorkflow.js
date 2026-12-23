const assert = require("assert");
const { evaluateTransition, WorkflowError } = require("../services/workflow.service");

const clerk = { id: 1, officeId: 1, role: "CLERK" };
const senior = { id: 2, officeId: 1, role: "SENIOR_CLERK" };
const officer = { id: 3, officeId: 1, role: "APPROVING_OFFICER" };
const otherOfficeClerk = { id: 4, officeId: 2, role: "CLERK" };

function expectError(fn, expectedStatus, label) {
  try {
    fn();
    assert.fail(`Expected ${expectedStatus} error for: ${label}`);
  } catch (err) {
    assert(err instanceof WorkflowError, `Expected WorkflowError for: ${label}`);
    assert.strictEqual(
      err.statusCode,
      expectedStatus,
      `Expected HTTP ${expectedStatus} but got ${err.statusCode} for: ${label}`
    );
    console.log(`  PASS [HTTP ${err.statusCode}] ${label}`);
  }
}

function makeApp(overrides = {}) {
  return {
    id: 101,
    officeId: 1,
    currentStage: "CLERK_REVIEW",
    status: "PENDING",
    version: 1,
    ...overrides,
  };
}

function apply(app, actorUser, action, remarks = "", expectedVersion = app.version) {
  const decision = evaluateTransition({
    application: app,
    actorUser,
    action,
    remarks,
    expectedVersion,
  });
  return {
    decision,
    nextApp: {
      ...app,
      currentStage: decision.toStage,
      status: decision.toStatus,
      version: app.version + 1,
    },
  };
}

console.log("=== LokSeva AI Workflow Rule Tests ===");

// 1. Full Approval Flow
let app = makeApp();
let res = apply(app, clerk, "FORWARD", "प्राथमिक छाननी पूर्ण.");
assert.strictEqual(res.nextApp.currentStage, "DETAILED_VERIFICATION");
assert.strictEqual(res.nextApp.status, "PENDING");
assert.strictEqual(res.nextApp.version, 2);
app = res.nextApp;

res = apply(app, senior, "FORWARD", "सविस्तर पडताळणी पूर्ण.");
assert.strictEqual(res.nextApp.currentStage, "FINAL_REVIEW");
assert.strictEqual(res.nextApp.status, "PENDING");
assert.strictEqual(res.nextApp.version, 3);
app = res.nextApp;

res = apply(app, officer, "APPROVE", "सर्व कागदपत्रे योग्य आहेत.");
assert.strictEqual(res.nextApp.currentStage, "COMPLETED");
assert.strictEqual(res.nextApp.status, "APPROVED");
assert.strictEqual(res.nextApp.version, 4);
app = res.nextApp;
console.log("  PASS Full approval flow (CLERK -> SENIOR_CLERK -> APPROVING_OFFICER APPROVE)");

// Cannot reopen approved case
expectError(
  () => apply(app, officer, "RETURN", "पुन्हा उघडण्याचा प्रयत्न करत आहे."),
  409,
  "Approved case cannot be reopened"
);

// 2. Rejection Flow
let rejApp = makeApp({
  currentStage: "FINAL_REVIEW",
  status: "IN_REVIEW",
  version: 3,
});
expectError(
  () => apply(rejApp, officer, "REJECT", "No"),
  400,
  "Reject requires meaningful reason"
);
res = apply(
  rejApp,
  officer,
  "REJECT",
  "कागदपत्रांनुसार उत्पन्न मर्यादेपेक्षा जास्त आहे."
);
assert.strictEqual(res.nextApp.status, "REJECTED");
assert.strictEqual(res.nextApp.currentStage, "COMPLETED");
console.log("  PASS Rejection flow with meaningful reason");

expectError(
  () => apply(res.nextApp, clerk, "RESUBMIT", "पुन्हा सादर करण्याचा प्रयत्न."),
  409,
  "Rejected case cannot be silently reopened"
);

// 3. Return & Resubmission Flow (retains stage!)
let retApp = makeApp({
  currentStage: "DETAILED_VERIFICATION",
  status: "IN_REVIEW",
  version: 2,
});
expectError(
  () => apply(retApp, senior, "RETURN", "bad"),
  400,
  "Return requires meaningful reason"
);
res = apply(
  retApp,
  senior,
  "RETURN",
  "शिधापत्रिकेची स्पष्ट प्रत पुन्हा अपलोड करणे आवश्यक आहे."
);
assert.strictEqual(res.nextApp.status, "RETURNED");
assert.strictEqual(res.nextApp.currentStage, "DETAILED_VERIFICATION"); // Retained!
console.log("  PASS Return retains previous review stage (DETAILED_VERIFICATION)");

// Cannot forward while returned
expectError(
  () => apply(res.nextApp, senior, "FORWARD", "Try forward while returned"),
  409,
  "Cannot forward while RETURNED"
);

// Only CLERK can resubmit
expectError(
  () => apply(res.nextApp, senior, "RESUBMIT", "Senior tries to resubmit"),
  403,
  "Only CLERK can resubmit returned application"
);

// Clerk resubmits -> returns to DETAILED_VERIFICATION (retained stage!)
res = apply(
  res.nextApp,
  clerk,
  "RESUBMIT",
  "स्पष्ट शिधापत्रिका प्रत जोडून पुन्हा सादर."
);
assert.strictEqual(res.nextApp.currentStage, "DETAILED_VERIFICATION");
assert.strictEqual(res.nextApp.status, "PENDING");
assert.strictEqual(res.nextApp.version, 4);
console.log("  PASS Resubmission returns case to DETAILED_VERIFICATION with incremented version");

// 4. Unauthorized Actions & Office Isolation
expectError(
  () => apply(makeApp(), senior, "FORWARD", "Wrong stage role"),
  403,
  "SENIOR_CLERK cannot forward stage 1"
);
expectError(
  () =>
    apply(
      makeApp({ currentStage: "FINAL_REVIEW", status: "IN_REVIEW", version: 3 }),
      clerk,
      "APPROVE",
      "Unauthorized approve"
    ),
  403,
  "CLERK cannot approve at stage 3"
);
expectError(
  () => apply(makeApp(), otherOfficeClerk, "FORWARD", "Cross-office attempt"),
  403,
  "Other office officer blocked"
);

// 5. Duplicate / Stale Submission (Optimistic Concurrency HTTP 409)
expectError(
  () =>
    apply(
      makeApp({ version: 2 }),
      clerk,
      "FORWARD",
      "Duplicate submit with stale version",
      1 // stale expected_version
    ),
  409,
  "Stale expected_version returns HTTP 409"
);

console.log("=== ALL WORKFLOW TESTS PASSED ===");
