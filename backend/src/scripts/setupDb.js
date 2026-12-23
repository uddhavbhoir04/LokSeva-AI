const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const env = require("../config/env");

async function addColumnIfMissing(connection, dbName, tableName, colName, definition) {
  const [cols] = await connection.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [dbName, tableName, colName]
  );
  if (cols.length === 0) {
    await connection.query(
      `ALTER TABLE \`${dbName}\`.\`${tableName}\` ADD COLUMN ${definition}`
    );
    console.log(`[DB Setup] Added column: ${tableName}.${colName}`);
  }
}

// Reproducible, NON-DESTRUCTIVE database setup script.
async function setupDatabase() {
  const schemaPath = path.resolve(__dirname, "../../../database/schema.sql");
  if (!fs.existsSync(schemaPath)) {
    throw new Error(`Schema file not found at ${schemaPath}`);
  }

  const sql = fs.readFileSync(schemaPath, "utf8");
  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
    charset: "utf8mb4",
    ...(env.db.ssl
      ? { ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true } }
      : {}),
  });

  try {
    console.log(`[DB Setup] Applying non-destructive schema from ${schemaPath}`);
    await connection.query(sql);

    const dbName = env.db.name;

    // 1. Expand role ENUMs to support JUNIOR / SENIOR / MAIN alongside legacy values
    await connection.query(
      `ALTER TABLE \`${dbName}\`.users
       MODIFY COLUMN role ENUM('JUNIOR', 'SENIOR', 'MAIN', 'CLERK', 'SENIOR_CLERK', 'APPROVING_OFFICER') NOT NULL`
    );
    await connection.query(
      `ALTER TABLE \`${dbName}\`.workflow_history
       MODIFY COLUMN actor_role ENUM('JUNIOR', 'SENIOR', 'MAIN', 'CLERK', 'SENIOR_CLERK', 'APPROVING_OFFICER', 'SYSTEM') NOT NULL`
    );

    // 2. Officer hierarchy column on users
    await addColumnIfMissing(
      connection,
      dbName,
      "users",
      "supervisor_id",
      "supervisor_id INT UNSIGNED NULL AFTER role"
    );

    // 3. Application tracking columns
    await addColumnIfMissing(
      connection,
      dbName,
      "applications",
      "income_period",
      "income_period VARCHAR(32) NOT NULL DEFAULT 'FY 2025-26' AFTER district"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "applications",
      "complete_received_date",
      "complete_received_date DATE NULL AFTER submitted_at"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "applications",
      "created_by",
      "created_by INT UNSIGNED NULL AFTER office_id"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "applications",
      "returned_from_stage",
      "returned_from_stage VARCHAR(40) NULL AFTER assigned_to_user_id"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "applications",
      "decision_officer_id",
      "decision_officer_id INT UNSIGNED NULL AFTER remarks_mr"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "applications",
      "final_decision_remarks_mr",
      "final_decision_remarks_mr TEXT NULL AFTER decision_officer_id"
    );

    // 4. OCR & extraction columns on documents
    await addColumnIfMissing(
      connection,
      dbName,
      "documents",
      "ocr_status",
      "ocr_status ENUM('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED') NOT NULL DEFAULT 'PENDING'"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "documents",
      "extracted_text",
      "extracted_text LONGTEXT NULL"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "documents",
      "extracted_data",
      "extracted_data LONGTEXT NULL"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "documents",
      "extracted_at",
      "extracted_at DATETIME NULL"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "documents",
      "corrected_data",
      "corrected_data LONGTEXT NULL"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "documents",
      "confirmed_by_user_id",
      "confirmed_by_user_id INT UNSIGNED NULL"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "documents",
      "confirmed_at",
      "confirmed_at DATETIME NULL"
    );

    // 5. AI assistance cache columns
    await addColumnIfMissing(
      connection,
      dbName,
      "ai_assistance",
      "stage_context",
      "stage_context VARCHAR(40) NOT NULL DEFAULT 'PRIMARY_REVIEW'"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "ai_assistance",
      "structured_json",
      "structured_json LONGTEXT NULL"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "ai_assistance",
      "data_hash",
      "data_hash VARCHAR(64) NULL"
    );
    await addColumnIfMissing(
      connection,
      dbName,
      "ai_assistance",
      "is_fallback",
      "is_fallback BOOLEAN NOT NULL DEFAULT FALSE"
    );

    console.log(`[DB Setup] Database "${dbName}" is up to date.`);
  } finally {
    await connection.end();
  }
}

setupDatabase().catch((error) => {
  console.error("[DB Setup] Failed:", error.message);
  process.exit(1);
});
