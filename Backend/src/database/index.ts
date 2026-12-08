/**
 * Database connection and initialization.
 */

import Database from "better-sqlite3";
import path from "path";
import { SCHEMA } from "./models";
import { DATABASE_PATH } from "../shared/constants";

let dbInstance: Database.Database | null = null;

export function getDatabase(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath =
    process.env.DATABASE_PATH || process.env.DATABASE_URL || "./data/rassa.sqlite";
  const dbDir = path.dirname(dbPath);

  // Ensure data directory exists
  const fs = require("fs");
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  dbInstance = new Database(dbPath);
  dbInstance.pragma("journal_mode = WAL");
  dbInstance.pragma("foreign_keys = ON");

  // Drop all tables on startup in development to guarantee schema sync.
  // In production (Docker), keep data across restarts.
  if (process.env.NODE_ENV !== "production") {
    try {
      dbInstance.exec(`
        DROP TABLE IF EXISTS assumptions;
        DROP TABLE IF EXISTS evaluations;
        DROP TABLE IF EXISTS plan_days;
        DROP TABLE IF EXISTS financial_plans;
        DROP TABLE IF EXISTS plans;
        DROP TABLE IF EXISTS transactions;
        DROP TABLE IF EXISTS financial_goals;
        DROP TABLE IF EXISTS financial_events;
        DROP TABLE IF EXISTS savings;
        DROP TABLE IF EXISTS debts;
        DROP TABLE IF EXISTS expenses;
        DROP TABLE IF EXISTS incomes;
        DROP TABLE IF EXISTS messages;
        DROP TABLE IF EXISTS sessions;
        DROP TABLE IF EXISTS profiles;
        DROP TABLE IF EXISTS onboarding_states;
        DROP TABLE IF EXISTS users;
      `);
    } catch (e) {
      // Ignore
    }
  }

  // Initialize schema
  dbInstance.exec(SCHEMA);

  return dbInstance;
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
