-- लोकसेवा AI — LokSeva AI (Independent Demonstration Project)
-- Reproducible, NON-DESTRUCTIVE MySQL schema (uses CREATE TABLE IF NOT EXISTS).
-- Encoding: utf8mb4 for accurate Marathi Devanagari text storage.

CREATE DATABASE IF NOT EXISTS lokseva_ai
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE lokseva_ai;

-- 1. Offices (Each officer and application belongs to one office)
CREATE TABLE IF NOT EXISTS offices (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name_mr VARCHAR(200) NOT NULL,
  name_en VARCHAR(200) NOT NULL,
  taluka VARCHAR(100) NOT NULL,
  district VARCHAR(100) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Users (Officers with role-based permissions scoped to one office)
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  office_id INT UNSIGNED NOT NULL,
  full_name_mr VARCHAR(150) NOT NULL,
  full_name_en VARCHAR(150) NOT NULL,
  email VARCHAR(180) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('CLERK', 'SENIOR_CLERK', 'APPROVING_OFFICER') NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_office_id (office_id),
  INDEX idx_users_role (role),
  CONSTRAINT fk_users_office FOREIGN KEY (office_id) REFERENCES offices(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Applications (Income certificate applications with optimistic concurrency version)
CREATE TABLE IF NOT EXISTS applications (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  application_number VARCHAR(40) NOT NULL UNIQUE,
  office_id INT UNSIGNED NOT NULL,
  assigned_to_user_id INT UNSIGNED NULL,
  applicant_name_mr VARCHAR(180) NOT NULL,
  applicant_name_en VARCHAR(180) NOT NULL,
  village_mr VARCHAR(120) NOT NULL,
  village_en VARCHAR(120) NOT NULL,
  taluka VARCHAR(100) NOT NULL,
  district VARCHAR(100) NOT NULL,
  income_period VARCHAR(32) NOT NULL DEFAULT 'FY 2025-26',
  annual_income DECIMAL(12, 2) NOT NULL,
  income_source_mr VARCHAR(180) NOT NULL,
  purpose_mr VARCHAR(200) NOT NULL,
  mobile_masked VARCHAR(20) NOT NULL,
  current_stage ENUM('CLERK_REVIEW', 'DETAILED_VERIFICATION', 'FINAL_REVIEW', 'COMPLETED') NOT NULL DEFAULT 'CLERK_REVIEW',
  status ENUM('PENDING', 'IN_REVIEW', 'RETURNED', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  complete_received_date DATE NULL,
  due_date DATE NOT NULL,
  remarks_mr TEXT NULL,
  decision_officer_id INT UNSIGNED NULL,
  final_decision_remarks_mr TEXT NULL,
  decided_at DATETIME NULL,
  -- Optimistic concurrency control: increment on every state update
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_applications_office_status (office_id, status),
  INDEX idx_applications_stage (current_stage),
  INDEX idx_applications_due_date (due_date),
  CONSTRAINT fk_applications_office FOREIGN KEY (office_id) REFERENCES offices(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_applications_assigned_user FOREIGN KEY (assigned_to_user_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_applications_decision_officer FOREIGN KEY (decision_officer_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Documents (Private storage metadata + versions + officer verification record)
CREATE TABLE IF NOT EXISTS documents (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  application_id INT UNSIGNED NOT NULL,
  category ENUM('IDENTITY_EVIDENCE', 'ADDRESS_EVIDENCE', 'INCOME_EVIDENCE', 'DECLARATION', 'OTHER_SUPPORTING') NOT NULL DEFAULT 'OTHER_SUPPORTING',
  doc_type ENUM('RATION_CARD', 'SEVEN_TWELVE', 'INCOME_DECLARATION', 'IDENTITY_PROOF', 'SALARY_SLIP', 'RESIDENCE_PROOF', 'OTHER') NOT NULL DEFAULT 'OTHER',
  label_mr VARCHAR(160) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  storage_path VARCHAR(500) NULL,
  mime_type VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
  file_size_kb INT UNSIGNED NOT NULL DEFAULT 120,
  doc_version INT UNSIGNED NOT NULL DEFAULT 1,
  replaces_document_id INT UNSIGNED NULL,
  is_latest BOOLEAN NOT NULL DEFAULT TRUE,
  verification_status ENUM('PENDING', 'VERIFIED', 'NEEDS_CORRECTION') NOT NULL DEFAULT 'PENDING',
  notes_mr VARCHAR(255) NULL,
  reviewed_by_user_id INT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  reviewer_remarks_mr TEXT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_documents_application_id (application_id),
  CONSTRAINT fk_documents_application FOREIGN KEY (application_id) REFERENCES applications(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_documents_reviewer FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Workflow History (APPEND-ONLY IMMUTABLE AUDIT LOG — no edits or deletes allowed)
CREATE TABLE IF NOT EXISTS workflow_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  application_id INT UNSIGNED NOT NULL,
  actor_user_id INT UNSIGNED NULL,
  actor_role ENUM('CLERK', 'SENIOR_CLERK', 'APPROVING_OFFICER', 'SYSTEM') NOT NULL,
  from_stage VARCHAR(40) NULL,
  to_stage VARCHAR(40) NOT NULL,
  from_status VARCHAR(30) NULL,
  to_status VARCHAR(30) NOT NULL,
  action_name VARCHAR(80) NOT NULL,
  comment_mr TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_workflow_history_application_id (application_id),
  INDEX idx_workflow_history_created_at (created_at),
  CONSTRAINT fk_workflow_history_application FOREIGN KEY (application_id) REFERENCES applications(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_workflow_history_actor FOREIGN KEY (actor_user_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. AI Assistance (Stores server-generated structured summaries and fallback cache)
CREATE TABLE IF NOT EXISTS ai_assistance (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  application_id INT UNSIGNED NOT NULL,
  requested_by_user_id INT UNSIGNED NULL,
  assistance_type ENUM('SUMMARY', 'DOCUMENT_CHECK', 'RISK_FLAG', 'DRAFT_REMARK') NOT NULL,
  stage_context VARCHAR(40) NOT NULL DEFAULT 'CLERK_REVIEW',
  prompt_summary VARCHAR(255) NOT NULL,
  response_mr TEXT NOT NULL,
  structured_json LONGTEXT NULL,
  data_hash VARCHAR(64) NULL,
  is_fallback BOOLEAN NOT NULL DEFAULT FALSE,
  confidence_label ENUM('LOW', 'MEDIUM', 'HIGH') NOT NULL DEFAULT 'MEDIUM',
  model_name VARCHAR(80) NOT NULL DEFAULT 'demo-seed',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_ai_assistance_application_id (application_id),
  INDEX idx_ai_assistance_cache (application_id, stage_context, data_hash),
  CONSTRAINT fk_ai_assistance_application FOREIGN KEY (application_id) REFERENCES applications(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_ai_assistance_user FOREIGN KEY (requested_by_user_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
