const bcrypt = require("bcryptjs");
const {
  sequelize,
  Office,
  User,
  Application,
  Document,
  WorkflowHistory,
  AiAssistance,
} = require("../models");

// Helper: return YYYY-MM-DD relative to today (negative = overdue, small positive = approaching deadline)
function dateOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

// Helper: return Date object relative to today
function dateTimeOffset(daysAgo) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date;
}

// 28 fictional Marathi income certificate applications (24 in Office 1, 4 in Office 2)
const SYNTHETIC_APPLICATIONS = [
  // ---- Office 1: PENDING (comfortable deadline) ----
  { num: "LSA-PNQ-2026-0001", office: "OFF-PNQ-001", nameMr: "रमेश तुकाराम पाटील", nameEn: "Ramesh Tukaram Patil", villageMr: "रांजणगाव", villageEn: "Ranjangaon", income: 78000, sourceMr: "शेती व मजुरी", purposeMr: "महाविद्यालयीन शिष्यवृत्ती", stage: "CLERK_REVIEW", status: "PENDING", dueOffset: 10, submittedDaysAgo: 2, version: 1, remarks: "नवीन अर्ज प्राप्त. प्राथमिक छाननी बाकी आहे." },
  { num: "LSA-PNQ-2026-0002", office: "OFF-PNQ-001", nameMr: "सुनीता बाळू देशमुख", nameEn: "Sunita Balu Deshmukh", villageMr: "शिक्रापूर", villageEn: "Shikrapur", income: 92000, sourceMr: "किरकोळ व्यापार", purposeMr: "शैक्षणिक शुल्क सवलत", stage: "CLERK_REVIEW", status: "PENDING", dueOffset: 9, submittedDaysAgo: 3, version: 1, remarks: "सर्व प्राथमिक कागदपत्रे जोडली आहेत." },
  { num: "LSA-PNQ-2026-0003", office: "OFF-PNQ-001", nameMr: "महेश शिवाजी शिंदे", nameEn: "Mahesh Shivaji Shinde", villageMr: "तळेगाव ढमढेरे", villageEn: "Talegaon Dhamdhere", income: 64000, sourceMr: "शेतमजुरी", purposeMr: "शिधापत्रिका नूतनीकरण", stage: "CLERK_REVIEW", status: "PENDING", dueOffset: 12, submittedDaysAgo: 1, version: 1, remarks: "अर्जदार स्वतः कार्यालयात उपस्थित होते." },
  { num: "LSA-PNQ-2026-0004", office: "OFF-PNQ-001", nameMr: "अनिता प्रकाश जाधव", nameEn: "Anita Prakash Jadhav", villageMr: "न्हावरे", villageEn: "Nhavare", income: 115000, sourceMr: "खाजगी नोकरी", purposeMr: "घरकुल योजना", stage: "CLERK_REVIEW", status: "PENDING", dueOffset: 8, submittedDaysAgo: 2, version: 1, remarks: "उत्पन्न घोषणापत्र तपासणे आवश्यक." },

  // ---- Office 1: APPROACHING DEADLINE (due in 1-2 days) ----
  { num: "LSA-PNQ-2026-0005", office: "OFF-PNQ-001", nameMr: "गणेश नानासाहेब पवार", nameEn: "Ganesh Nanasaheb Pawar", villageMr: "कोरेगाव भीमा", villageEn: "Koregaon Bhima", income: 85000, sourceMr: "शेती", purposeMr: "अभियांत्रिकी शिष्यवृत्ती", stage: "DETAILED_VERIFICATION", status: "IN_REVIEW", dueOffset: 1, submittedDaysAgo: 11, version: 2, remarks: "अंतिम मुदत उद्या आहे. ७/१२ उतारा पडताळणीत." },
  { num: "LSA-PNQ-2026-0006", office: "OFF-PNQ-001", nameMr: "कविता संतोष मोरे", nameEn: "Kavita Santosh More", villageMr: "सणसवाडी", villageEn: "Sanaswadi", income: 130000, sourceMr: "खाजगी कंपनी वेतन", purposeMr: "मुलींच्या शिक्षणासाठी सवलत", stage: "DETAILED_VERIFICATION", status: "IN_REVIEW", dueOffset: 2, submittedDaysAgo: 10, version: 2, remarks: "वेतन पत्रक पडताळणी सुरू आहे." },
  { num: "LSA-PNQ-2026-0007", office: "OFF-PNQ-001", nameMr: "संदिप दत्तात्रय चव्हाण", nameEn: "Sandip Dattatray Chavan", villageMr: "पाबळ", villageEn: "Pabal", income: 72000, sourceMr: "दुग्धव्यवसाय व शेती", purposeMr: "शासकीय योजना लाभ", stage: "FINAL_REVIEW", status: "IN_REVIEW", dueOffset: 1, submittedDaysAgo: 12, version: 3, remarks: "मंजुरी अधिकाऱ्यांच्या अंतिम निर्णयासाठी सादर." },
  { num: "LSA-PNQ-2026-0008", office: "OFF-PNQ-001", nameMr: "प्रियंका अशोक कदम", nameEn: "Priyanka Ashok Kadam", villageMr: "मांडवगण फराटा", villageEn: "Mandavgan Farata", income: 98000, sourceMr: "छोटा व्यवसाय", purposeMr: "वसतिगृह प्रवेश", stage: "FINAL_REVIEW", status: "IN_REVIEW", dueOffset: 2, submittedDaysAgo: 9, version: 3, remarks: "सर्व पडताळण्या पूर्ण, स्वाक्षरी बाकी." },

  // ---- Office 1: OVERDUE (due date in the past) ----
  { num: "LSA-PNQ-2026-0009", office: "OFF-PNQ-001", nameMr: "विलास बबन भोसले", nameEn: "Vilas Baban Bhosale", villageMr: "शिरूर शहर", villageEn: "Shirur City", income: 145000, sourceMr: "कंत्राटी कामगार", purposeMr: "वैद्यकीय सहाय्य योजना", stage: "DETAILED_VERIFICATION", status: "IN_REVIEW", dueOffset: -3, submittedDaysAgo: 17, version: 2, remarks: "मुदत उलटली आहे. तातडीने पडताळणी करा." },
  { num: "LSA-PNQ-2026-0010", office: "OFF-PNQ-001", nameMr: "उषा मोहन गायकवाड", nameEn: "Usha Mohan Gaikwad", villageMr: "टाकळी हाजी", villageEn: "Takli Haji", income: 58000, sourceMr: "मजुरी", purposeMr: "विधवा पेन्शन सहाय्य", stage: "CLERK_REVIEW", status: "PENDING", dueOffset: -5, submittedDaysAgo: 19, version: 1, remarks: "प्राथमिक छाननी प्रलंबित — अतितातडीचा अर्ज." },
  { num: "LSA-PNQ-2026-0011", office: "OFF-PNQ-001", nameMr: "दिलीप राघोबा सावंत", nameEn: "Dilip Raghoba Sawant", villageMr: "केंदूर", villageEn: "Kendur", income: 110000, sourceMr: "शेती", purposeMr: "शैक्षणिक कर्ज व्याज सवलत", stage: "FINAL_REVIEW", status: "IN_REVIEW", dueOffset: -2, submittedDaysAgo: 16, version: 3, remarks: "दोन दिवसांपूर्वी मुदत संपली. त्वरित निर्णय अपेक्षित." },
  { num: "LSA-PNQ-2026-0012", office: "OFF-PNQ-001", nameMr: "मीना हरिश्चंद्र कांबळे", nameEn: "Meena Harishchandra Kamble", villageMr: "अंबेगाव खुर्द", villageEn: "Ambegaon Khurd", income: 67000, sourceMr: "घरकाम व मजुरी", purposeMr: "शिष्यवृत्ती नूतनीकरण", stage: "DETAILED_VERIFICATION", status: "IN_REVIEW", dueOffset: -4, submittedDaysAgo: 18, version: 2, remarks: "शिधापत्रिका प्रत अस्पष्ट असल्याने विलंब." },

  // ---- Office 1: RETURNED ----
  { num: "LSA-PNQ-2026-0013", office: "OFF-PNQ-001", nameMr: "अजय लक्ष्मण थोरात", nameEn: "Ajay Laxman Thorat", villageMr: "मळगंगा", villageEn: "Malganga", income: 160000, sourceMr: "खाजगी व्यवसाय", purposeMr: "व्यावसायिक प्रशिक्षण अनुदान", stage: "CLERK_REVIEW", status: "RETURNED", dueOffset: 5, submittedDaysAgo: 7, version: 2, remarks: "स्व-घोषणापत्रावर स्वाक्षरी नसल्याने परत पाठवले." },
  { num: "LSA-PNQ-2026-0014", office: "OFF-PNQ-001", nameMr: "संध्या राजेंद्र कुलकर्णी", nameEn: "Sandhya Rajendra Kulkarni", villageMr: "मलठण", villageEn: "Malthan", income: 190000, sourceMr: "सल्लागार सेवा", purposeMr: "शैक्षणिक शुल्क परतावा", stage: "DETAILED_VERIFICATION", status: "RETURNED", dueOffset: 4, submittedDaysAgo: 8, version: 3, remarks: "मागील वर्षाचे उत्पन्न विवरण जोडण्यासाठी परत." },
  { num: "LSA-PNQ-2026-0015", office: "OFF-PNQ-001", nameMr: "योगेश सुभाष वाघ", nameEn: "Yogesh Subhash Wagh", villageMr: "करडे", villageEn: "Karde", income: 88000, sourceMr: "शेती", purposeMr: "वसतिगृह प्रवेश", stage: "CLERK_REVIEW", status: "RETURNED", dueOffset: 6, submittedDaysAgo: 6, version: 2, remarks: "ओळखपत्राची स्पष्ट प्रत पुन्हा अपलोड करावी." },

  // ---- Office 1: APPROVED ----
  { num: "LSA-PNQ-2026-0016", office: "OFF-PNQ-001", nameMr: "नितीन गोविंद महाजन", nameEn: "Nitin Govind Mahajan", villageMr: "वाघोली", villageEn: "Wagholi", income: 82000, sourceMr: "शेती व भाजीपाला विक्री", purposeMr: "शिष्यवृत्ती", stage: "COMPLETED", status: "APPROVED", dueOffset: -1, submittedDaysAgo: 15, version: 4, remarks: "सर्व कागदपत्रे योग्य आढळल्याने मंजूर." },
  { num: "LSA-PNQ-2026-0017", office: "OFF-PNQ-001", nameMr: "रेखा किसन जगताप", nameEn: "Rekha Kisan Jagtap", villageMr: "लोणीकंद", villageEn: "Lonikand", income: 74000, sourceMr: "मजुरी", purposeMr: "रास्त भाव धान्य योजना", stage: "COMPLETED", status: "APPROVED", dueOffset: -4, submittedDaysAgo: 18, version: 4, remarks: "तपासणीअंती उत्पन्न प्रमाणपत्र मंजूर." },
  { num: "LSA-PNQ-2026-0018", office: "OFF-PNQ-001", nameMr: "सचिन रामचंद्र नलावडे", nameEn: "Sachin Ramchandra Nalawade", villageMr: "रांजणगाव", villageEn: "Ranjangaon", income: 125000, sourceMr: "खाजगी नोकरी", purposeMr: "शैक्षणिक शुल्क सवलत", stage: "COMPLETED", status: "APPROVED", dueOffset: -7, submittedDaysAgo: 20, version: 4, remarks: "वेतन पत्रक आणि ओळखपत्र पडताळले. मंजूर." },
  { num: "LSA-PNQ-2026-0019", office: "OFF-PNQ-001", nameMr: "भारती दिनकर सोनावणे", nameEn: "Bharti Dinkar Sonawane", villageMr: "शिक्रापूर", villageEn: "Shikrapur", income: 96000, sourceMr: "शिलाई व्यवसाय", purposeMr: "मुलींसाठी शिष्यवृत्ती", stage: "COMPLETED", status: "APPROVED", dueOffset: -2, submittedDaysAgo: 14, version: 4, remarks: "अर्ज मंजूर केला आहे." },
  { num: "LSA-PNQ-2026-0020", office: "OFF-PNQ-001", nameMr: "अमोल विठ्ठल फडके", nameEn: "Amol Vitthal Phadke", villageMr: "पाबळ", villageEn: "Pabal", income: 68000, sourceMr: "शेती", purposeMr: "घरकुल योजना", stage: "COMPLETED", status: "APPROVED", dueOffset: -5, submittedDaysAgo: 19, version: 4, remarks: "तलाठी व वरिष्ठ लिपिक पडताळणी पूर्ण. मंजूर." },

  // ---- Office 1: REJECTED ----
  { num: "LSA-PNQ-2026-0021", office: "OFF-PNQ-001", nameMr: "किरण भास्कर राऊत", nameEn: "Kiran Bhaskar Raut", villageMr: "सणसवाडी", villageEn: "Sanaswadi", income: 420000, sourceMr: "वाहतूक व्यवसाय", purposeMr: "आर्थिक दुर्बल घटक सवलत", stage: "COMPLETED", status: "REJECTED", dueOffset: -3, submittedDaysAgo: 16, version: 4, remarks: "कागदपत्रांनुसार उत्पन्न मर्यादेपेक्षा जास्त असल्याने नामंजूर." },
  { num: "LSA-PNQ-2026-0022", office: "OFF-PNQ-001", nameMr: "शिल्पा नरेश माने", nameEn: "Shilpa Naresh Mane", villageMr: "कोरेगाव भीमा", villageEn: "Koregaon Bhima", income: 105000, sourceMr: "खाजगी नोकरी", purposeMr: "शिष्यवृत्ती", stage: "COMPLETED", status: "REJECTED", dueOffset: -6, submittedDaysAgo: 21, version: 4, remarks: "अर्जातील नावात व कागदपत्रांत मोठी तफावत; दुरुस्तीनंतर नवीन अर्ज करावा." },
  { num: "LSA-PNQ-2026-0023", office: "OFF-PNQ-001", nameMr: "प्रशांत श्रीकांत गोरे", nameEn: "Prashant Shrikant Gore", villageMr: "शिरूर शहर", villageEn: "Shirur City", income: 310000, sourceMr: "किराणा दुकान", purposeMr: "शैक्षणिक सवलत", stage: "COMPLETED", status: "REJECTED", dueOffset: -2, submittedDaysAgo: 15, version: 4, remarks: "पडताळणीदरम्यान चुकीची उत्पन्न माहिती आढळली." },
  { num: "LSA-PNQ-2026-0024", office: "OFF-PNQ-001", nameMr: "आरती सुधाकर साळुंखे", nameEn: "Aarti Sudhakar Salunkhe", villageMr: "केंदूर", villageEn: "Kendur", income: 91000, sourceMr: "शेती", purposeMr: "वैद्यकीय सहाय्य", stage: "CLERK_REVIEW", status: "PENDING", dueOffset: 11, submittedDaysAgo: 1, version: 1, remarks: "नवीन अर्ज नोंदणी पूर्ण." },

  // ---- Office 2 (Niphad, Nashik) — For Office Access-Control Testing ----
  { num: "LSA-NSK-2026-0001", office: "OFF-NSK-002", nameMr: "सुरेश पांडुरंग निंबाळकर", nameEn: "Suresh Pandurang Nimbalkar", villageMr: "लासलगाव", villageEn: "Lasalgaon", income: 86000, sourceMr: "द्राक्ष शेती", purposeMr: "शिष्यवृत्ती", stage: "CLERK_REVIEW", status: "PENDING", dueOffset: 9, submittedDaysAgo: 2, version: 1, remarks: "निफाड कार्यालयातील नमुना अर्ज." },
  { num: "LSA-NSK-2026-0002", office: "OFF-NSK-002", nameMr: "वैशाली विजय आहेर", nameEn: "Vaishali Vijay Aher", villageMr: "पिंपळगाव बसवंत", villageEn: "Pimpalgaon Baswant", income: 112000, sourceMr: "कांदा व्यापार सहाय्य", purposeMr: "शैक्षणिक शुल्क सवलत", stage: "DETAILED_VERIFICATION", status: "IN_REVIEW", dueOffset: 1, submittedDaysAgo: 10, version: 2, remarks: "अंतिम मुदत जवळ आली आहे." },
  { num: "LSA-NSK-2026-0003", office: "OFF-NSK-002", nameMr: "तुषार दामोदर खैरे", nameEn: "Tushar Damodar Khaire", villageMr: "ओझर", villageEn: "Ozar", income: 77000, sourceMr: "मजुरी", purposeMr: "घरकुल योजना", stage: "CLERK_REVIEW", status: "RETURNED", dueOffset: 4, submittedDaysAgo: 6, version: 2, remarks: "रहिवासी पुरावा अपुरा असल्याने परत पाठवले." },
  { num: "LSA-NSK-2026-0004", office: "OFF-NSK-002", nameMr: "मंदा प्रभाकर बोरसे", nameEn: "Manda Prabhakar Borse", villageMr: "निफाड", villageEn: "Niphad", income: 69000, sourceMr: "शेतमजुरी", purposeMr: "शासकीय योजना", stage: "COMPLETED", status: "APPROVED", dueOffset: -2, submittedDaysAgo: 15, version: 4, remarks: "निफाड कार्यालय डेमो — मंजूर अर्ज." },
];

async function seedDatabase() {
  try {
    await sequelize.authenticate();
    console.log("[Seed] Connected to MySQL.");

    // 1. Seed two fictional offices (idempotent)
    const [office1] = await Office.findOrCreate({
      where: { code: "OFF-PNQ-001" },
      defaults: {
        code: "OFF-PNQ-001",
        nameMr: "शिरूर नागरिक सुविधा कार्यालय (डेमो)",
        nameEn: "Shirur Citizen Facilitation Office (Demo)",
        taluka: "शिरूर (Shirur)",
        district: "पुणे (Pune)",
        isActive: true,
      },
    });

    const [office2] = await Office.findOrCreate({
      where: { code: "OFF-NSK-002" },
      defaults: {
        code: "OFF-NSK-002",
        nameMr: "निफाड नागरिक सुविधा कार्यालय (डेमो)",
        nameEn: "Niphad Citizen Facilitation Office (Demo)",
        taluka: "निफाड (Niphad)",
        district: "नाशिक (Nashik)",
        isActive: true,
      },
    });

    const officeMap = {
      "OFF-PNQ-001": office1,
      "OFF-NSK-002": office2,
    };

    // 2. Seed demo officer accounts with bcrypt-hashed passwords (Demo@123)
    const demoPasswordHash = await bcrypt.hash("Demo@123", 10);

    const officersSeed = [
      {
        officeId: office1.id,
        fullNameMr: "राहुल कुलकर्णी (डेमो)",
        fullNameEn: "Rahul Kulkarni (Demo)",
        email: "clerk.shirur@lokseva.example",
        role: "CLERK",
      },
      {
        officeId: office1.id,
        fullNameMr: "स्नेहल जोशी (डेमो)",
        fullNameEn: "Snehal Joshi (Demo)",
        email: "senior.shirur@lokseva.example",
        role: "SENIOR_CLERK",
      },
      {
        officeId: office1.id,
        fullNameMr: "विजय देशपांडे (डेमो)",
        fullNameEn: "Vijay Deshpande (Demo)",
        email: "officer.shirur@lokseva.example",
        role: "APPROVING_OFFICER",
      },
      // Second office officer for access-control testing
      {
        officeId: office2.id,
        fullNameMr: "प्रिया पवार (डेमो)",
        fullNameEn: "Priya Pawar (Demo)",
        email: "clerk.niphad@lokseva.example",
        role: "CLERK",
      },
    ];

    const createdUsers = {};
    for (const officer of officersSeed) {
      const [user] = await User.findOrCreate({
        where: { email: officer.email },
        defaults: {
          ...officer,
          passwordHash: demoPasswordHash,
          isActive: true,
        },
      });
      createdUsers[officer.email] = user;
    }

    const shirurClerk = createdUsers["clerk.shirur@lokseva.example"];
    const shirurSenior = createdUsers["senior.shirur@lokseva.example"];
    const shirurOfficer = createdUsers["officer.shirur@lokseva.example"];
    const niphadClerk = createdUsers["clerk.niphad@lokseva.example"];

    // 3. Seed 28 synthetic Marathi applications + documents + immutable workflow history + AI notes
    let insertedApps = 0;
    for (const item of SYNTHETIC_APPLICATIONS) {
      const office = officeMap[item.office];
      const isOffice2 = item.office === "OFF-NSK-002";

      let assignedUser = isOffice2 ? niphadClerk : shirurClerk;
      if (!isOffice2 && item.stage === "DETAILED_VERIFICATION") {
        assignedUser = shirurSenior;
      } else if (
        !isOffice2 &&
        (item.stage === "FINAL_REVIEW" || item.stage === "COMPLETED")
      ) {
        assignedUser = shirurOfficer;
      }

      const [app, created] = await Application.findOrCreate({
        where: { applicationNumber: item.num },
        defaults: {
          applicationNumber: item.num,
          officeId: office.id,
          assignedToUserId: assignedUser.id,
          applicantNameMr: item.nameMr,
          applicantNameEn: item.nameEn,
          villageMr: item.villageMr,
          villageEn: item.villageEn,
          taluka: office.taluka,
          district: office.district,
          incomePeriod: "FY 2025-26",
          annualIncome: item.income,
          incomeSourceMr: item.sourceMr,
          purposeMr: item.purposeMr,
          mobileMasked: "DEMO-" + item.num.slice(-4),
          currentStage: item.stage,
          status: item.status,
          submittedAt: dateTimeOffset(item.submittedDaysAgo),
          // Demonstrate that incomplete/returned cases may not yet have a complete received date
          completeReceivedDate:
            item.status === "RETURNED" || item.stage === "CLERK_REVIEW"
              ? null
              : dateOffset(item.dueOffset - 15),
          dueDate: dateOffset(item.dueOffset),
          remarksMr: item.remarks,
          decidedAt:
            item.status === "APPROVED" || item.status === "REJECTED"
              ? dateTimeOffset(1)
              : null,
          version: item.version,
        },
      });

      const existingDocCount = await Document.count({
        where: { applicationId: app.id },
      });
      if (!created && existingDocCount > 0) continue;
      if (created) insertedApps += 1;

      // Sample fictional document metadata (no real personal IDs or files)
      const docStatus =
        item.status === "APPROVED"
          ? "VERIFIED"
          : item.status === "RETURNED"
          ? "NEEDS_CORRECTION"
          : "PENDING";

      await Document.bulkCreate([
        {
          applicationId: app.id,
          category: "ADDRESS_EVIDENCE",
          docType: "RATION_CARD",
          labelMr: "शिधापत्रिका (नमुना)",
          fileName: `${item.num.toLowerCase()}_ration_card_demo.pdf`,
          mimeType: "application/pdf",
          fileSizeKb: 245,
          verificationStatus: docStatus,
          notesMr:
            docStatus === "NEEDS_CORRECTION"
              ? "प्रत अस्पष्ट आहे किंवा दुरुस्ती आवश्यक आहे."
              : "प्रात्यक्षिक नमुना कागदपत्र.",
        },
        {
          applicationId: app.id,
          category: "DECLARATION",
          docType: "INCOME_DECLARATION",
          labelMr: "उत्पन्न स्व-घोषणापत्र (नमुना)",
          fileName: `${item.num.toLowerCase()}_income_decl_demo.pdf`,
          mimeType: "application/pdf",
          fileSizeKb: 180,
          verificationStatus: docStatus,
          notesMr: "काल्पनिक प्रात्यक्षिक फाइल.",
        },
        {
          applicationId: app.id,
          category: "IDENTITY_EVIDENCE",
          docType: "IDENTITY_PROOF",
          labelMr: "ओळखपत्र (नमुना)",
          fileName: `${item.num.toLowerCase()}_id_proof_demo.pdf`,
          mimeType: "application/pdf",
          fileSizeKb: 156,
          verificationStatus: item.status === "APPROVED" ? "VERIFIED" : "PENDING",
          notesMr: "डेमो पडताळणीसाठी नमुना.",
        },
      ]);

      // Immutable workflow history entries matching the application's stage/status
      const historyRows = [
        {
          applicationId: app.id,
          actorUserId: isOffice2 ? niphadClerk.id : shirurClerk.id,
          actorRole: "CLERK",
          fromStage: null,
          toStage: "CLERK_REVIEW",
          fromStatus: null,
          toStatus: "PENDING",
          actionName: "APPLICATION_SUBMITTED",
          commentMr: "नवीन उत्पन्न प्रमाणपत्र अर्ज नोंदणीकृत (डेमो).",
        },
      ];

      if (item.status === "RETURNED" && item.stage === "CLERK_REVIEW") {
        historyRows.push({
          applicationId: app.id,
          actorUserId: isOffice2 ? niphadClerk.id : shirurClerk.id,
          actorRole: "CLERK",
          fromStage: "CLERK_REVIEW",
          toStage: "CLERK_REVIEW",
          fromStatus: "PENDING",
          toStatus: "RETURNED",
          actionName: "RETURNED_FOR_CORRECTION",
          commentMr: item.remarks,
        });
      }

      if (
        item.stage === "DETAILED_VERIFICATION" ||
        item.stage === "FINAL_REVIEW" ||
        item.stage === "COMPLETED"
      ) {
        historyRows.push({
          applicationId: app.id,
          actorUserId: isOffice2 ? niphadClerk.id : shirurClerk.id,
          actorRole: "CLERK",
          fromStage: "CLERK_REVIEW",
          toStage: "DETAILED_VERIFICATION",
          fromStatus: "PENDING",
          toStatus: "IN_REVIEW",
          actionName: "CLERK_REVIEW_COMPLETED",
          commentMr: "प्राथमिक छाननी पूर्ण; सविस्तर पडताळणीसाठी पाठवले.",
        });
      }

      if (item.stage === "FINAL_REVIEW" || item.stage === "COMPLETED") {
        historyRows.push({
          applicationId: app.id,
          actorUserId: isOffice2 ? niphadClerk.id : shirurSenior.id,
          actorRole: isOffice2 ? "CLERK" : "SENIOR_CLERK",
          fromStage: "DETAILED_VERIFICATION",
          toStage: "FINAL_REVIEW",
          fromStatus: "IN_REVIEW",
          toStatus: "IN_REVIEW",
          actionName: "VERIFICATION_COMPLETED",
          commentMr: "कागदपत्र पडताळणी पूर्ण; अंतिम निर्णयासाठी सादर.",
        });
      }

      if (item.stage === "COMPLETED") {
        historyRows.push({
          applicationId: app.id,
          actorUserId: isOffice2 ? niphadClerk.id : shirurOfficer.id,
          actorRole: isOffice2 ? "CLERK" : "APPROVING_OFFICER",
          fromStage: "FINAL_REVIEW",
          toStage: "COMPLETED",
          fromStatus: "IN_REVIEW",
          toStatus: item.status,
          actionName:
            item.status === "APPROVED"
              ? "APPLICATION_APPROVED"
              : "APPLICATION_REJECTED",
          commentMr: item.remarks,
        });
      }

      await WorkflowHistory.bulkCreate(historyRows);

      // Add sample AI assistance record for select applications
      if (insertedApps <= 12 || item.status === "REJECTED" || item.status === "RETURNED") {
        await AiAssistance.create({
          applicationId: app.id,
          requestedByUserId: assignedUser.id,
          assistanceType:
            item.status === "RETURNED"
              ? "DOCUMENT_CHECK"
              : item.status === "REJECTED"
              ? "RISK_FLAG"
              : "SUMMARY",
          promptSummary: `Auto summary for ${item.num}`,
          responseMr:
            item.status === "RETURNED"
              ? `AI सूचना (नमुना): अर्जातील कागदपत्रांमध्ये दुरुस्ती आवश्यक असल्याचे दिसते. कारण: ${item.remarks}`
              : item.status === "REJECTED"
              ? `AI तपासणी नोंद (नमुना): वार्षिक उत्पन्न ₹${item.income} किंवा कागदपत्रांतील तफावत तपासावी.`
              : `AI सारांश (नमुना): ${item.nameMr} (${item.villageMr}) यांचा ₹${item.income} वार्षिक उत्पन्नाचा "${item.purposeMr}" साठीचा अर्ज आहे.`,
          confidenceLabel: item.status === "APPROVED" ? "HIGH" : "MEDIUM",
          modelName: "demo-seed",
        });
      }
    }

    console.log("--------------------------------------------------");
    console.log("[Seed] Completed successfully (idempotent).");
    console.log("  Offices: 2 (OFF-PNQ-001, OFF-NSK-002)");
    console.log("  Demo officers: 4 (Password for all: Demo@123)");
    console.log("    - clerk.shirur@lokseva.example (CLERK, OFF-PNQ-001)");
    console.log("    - senior.shirur@lokseva.example (SENIOR_CLERK, OFF-PNQ-001)");
    console.log("    - officer.shirur@lokseva.example (APPROVING_OFFICER, OFF-PNQ-001)");
    console.log("    - clerk.niphad@lokseva.example (CLERK, OFF-NSK-002)");
    console.log(`  New applications inserted this run: ${insertedApps}`);
    console.log("--------------------------------------------------");
  } finally {
    await sequelize.close();
  }
}

seedDatabase().catch((error) => {
  console.error("[Seed] Failed:", error.message);
  process.exit(1);
});
