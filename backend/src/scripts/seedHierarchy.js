const bcrypt = require("bcryptjs");
const { sequelize, Office, User, Application, Document } = require("../models");

// Idempotent seed script creating the 1 MAIN -> 2 SENIOR -> 4 JUNIOR hierarchy in OFF-PNQ-001
// and distributing existing synthetic applications cleanly across both teams.
async function seedHierarchy() {
  try {
    await sequelize.authenticate();
    console.log("[Hierarchy Seed] Connected to database.");

    const office1 = await Office.findOne({ where: { code: "OFF-PNQ-001" } });
    if (!office1) {
      throw new Error("Office OFF-PNQ-001 not found. Run npm run db:init first.");
    }

    const passwordHash = await bcrypt.hash("Demo@123", 10);

    // 1. One MAIN officer (नायब तहसीलदार)
    const [mainOfficer] = await User.findOrCreate({
      where: { email: "main.shirur@lokseva.example" },
      defaults: {
        officeId: office1.id,
        fullNameMr: "विजय देशपांडे (नायब तहसीलदार)",
        fullNameEn: "Vijay Deshpande (Main Officer)",
        email: "main.shirur@lokseva.example",
        passwordHash,
        role: "MAIN",
        supervisorId: null,
        isActive: true,
      },
    });

    // 2. Two SENIOR officers (अव्वल कारकून) reporting to MAIN
    const [senior1] = await User.findOrCreate({
      where: { email: "senior1.shirur@lokseva.example" },
      defaults: {
        officeId: office1.id,
        fullNameMr: "स्नेहल जोशी (अव्वल कारकून १)",
        fullNameEn: "Snehal Joshi (Senior Officer 1)",
        email: "senior1.shirur@lokseva.example",
        passwordHash,
        role: "SENIOR",
        supervisorId: mainOfficer.id,
        isActive: true,
      },
    });

    const [senior2] = await User.findOrCreate({
      where: { email: "senior2.shirur@lokseva.example" },
      defaults: {
        officeId: office1.id,
        fullNameMr: "अनिल कुलकर्णी (अव्वल कारकून २)",
        fullNameEn: "Anil Kulkarni (Senior Officer 2)",
        email: "senior2.shirur@lokseva.example",
        passwordHash,
        role: "SENIOR",
        supervisorId: mainOfficer.id,
        isActive: true,
      },
    });

    // 3. Four JUNIOR officers (लिपिक) — two under each SENIOR
    const juniorsSpec = [
      { email: "junior1.shirur@lokseva.example", nameMr: "राहुल पवार (लिपिक १)", nameEn: "Rahul Pawar (Junior 1)", sup: senior1.id },
      { email: "junior2.shirur@lokseva.example", nameMr: "कविता मोरे (लिपिक २)", nameEn: "Kavita More (Junior 2)", sup: senior1.id },
      { email: "junior3.shirur@lokseva.example", nameMr: "सागर शिंदे (लिपिक ३)", nameEn: "Sagar Shinde (Junior 3)", sup: senior2.id },
      { email: "junior4.shirur@lokseva.example", nameMr: "पूजा जाधव (लिपिक ४)", nameEn: "Pooja Jadhav (Junior 4)", sup: senior2.id },
    ];

    const juniors = [];
    for (const spec of juniorsSpec) {
      const [u] = await User.findOrCreate({
        where: { email: spec.email },
        defaults: {
          officeId: office1.id,
          fullNameMr: spec.nameMr,
          fullNameEn: spec.nameEn,
          email: spec.email,
          passwordHash,
          role: "JUNIOR",
          supervisorId: spec.sup,
          isActive: true,
        },
      });
      juniors.push(u);
    }

    // 4. Distribute all OFF-PNQ-001 applications cleanly across the 4 juniors & their supervisors
    const apps = await Application.findAll({
      where: { officeId: office1.id },
      order: [["id", "ASC"]],
    });

    for (let i = 0; i < apps.length; i += 1) {
      const app = apps[i];
      const junior = juniors[i % juniors.length];
      const senior = junior.supervisorId === senior1.id ? senior1 : senior2;

      let assignedToUserId = junior.id;
      if (app.status === "RETURNED") {
        assignedToUserId = junior.id;
      } else if (app.currentStage === "DETAILED_VERIFICATION" || app.currentStage === "VERIFICATION") {
        assignedToUserId = senior.id;
      } else if (app.currentStage === "FINAL_REVIEW" || app.currentStage === "FINAL_APPROVAL" || app.currentStage === "COMPLETED") {
        assignedToUserId = mainOfficer.id;
      }

      await app.update({
        createdBy: junior.id,
        assignedToUserId,
        returnedFromStage: app.status === "RETURNED" ? app.currentStage : app.returnedFromStage,
      });

      // Add synthetic Marathi / English sample extracted text to first document of select apps
      if (i < 6) {
        const doc = await Document.findOne({ where: { applicationId: app.id } });
        if (doc && !doc.extractedText) {
          const isEnglish = i % 2 === 1;
          const sampleText = isEnglish
            ? `SYNTHETIC SALARY / INCOME CERTIFICATE (DEMO ONLY)\nName: ${app.applicantNameEn}\nAnnual Income: INR ${Number(app.annualIncome).toLocaleString("en-IN")}\nPeriod: ${app.incomePeriod}\nAuthority: Demo Employer Office\nNote: Sample synthetic document for OCR testing.`
            : `काल्पनिक उत्पन्न प्रमाणपत्र नमुना (केवळ डेमो)\nनाव: ${app.applicantNameMr}\nवार्षिक उत्पन्न: ₹ ${Number(app.annualIncome).toLocaleString("en-IN")}\nकालावधी: ${app.incomePeriod}\nकार्यालय: डेमो सुविधा केंद्र`;
          await doc.update({ extractedText: sampleText });
        }
      }
    }

    console.log("--------------------------------------------------");
    console.log("[Hierarchy Seed] Done! Password for all: Demo@123");
    console.log("  MAIN:    main.shirur@lokseva.example");
    console.log("  SENIOR1: senior1.shirur@lokseva.example");
    console.log("  SENIOR2: senior2.shirur@lokseva.example");
    console.log("  JUNIOR1: junior1.shirur@lokseva.example (Team 1)");
    console.log("  JUNIOR2: junior2.shirur@lokseva.example (Team 1)");
    console.log("  JUNIOR3: junior3.shirur@lokseva.example (Team 2)");
    console.log("  JUNIOR4: junior4.shirur@lokseva.example (Team 2)");
    console.log(`  Applications distributed across teams: ${apps.length}`);
    console.log("--------------------------------------------------");
  } finally {
    await sequelize.close();
  }
}

seedHierarchy().catch((err) => {
  console.error("[Hierarchy Seed] Failed:", err.message);
  process.exit(1);
});
