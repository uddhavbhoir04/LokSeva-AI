# Database Setup (Phase 1)

This folder contains SQL setup files for **LokSeva AI** (independent demonstration project).

## Why `utf8mb4`?
Marathi uses Devanagari script. `utf8mb4` ensures names, villages, addresses, and AI notes are stored accurately without encoding issues.

## Setup Command
Run the following in MySQL Workbench, phpMyAdmin, or MySQL CLI:

```sql
SOURCE database/schema.sql;
```

Or via command line:

```bash
mysql -u root -p < database/schema.sql
```

Business tables (`users`, `applications`, `documents`, `audit_logs`) will be added in Phase 2.
