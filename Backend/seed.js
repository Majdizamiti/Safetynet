/**
 * Seed script: creates a demo user with pre-filled financial data.
 * Run with: node seed.js
 */

const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");

const dbPath = path.join(__dirname, "data", "rassa.sqlite");
const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Enable foreign keys
db.exec(`
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('young_single_employee', 'couple_with_kids', 'retired_father')),
  currency TEXT NOT NULL DEFAULT 'TND',
  horizon_days INTEGER NOT NULL DEFAULT 90,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_activity_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS incomes (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  label TEXT NOT NULL,
  amount INTEGER NOT NULL,
  day_of_month INTEGER NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
  is_recurring INTEGER NOT NULL DEFAULT 1,
  start_date TEXT NOT NULL,
  end_date TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  label TEXT NOT NULL,
  amount INTEGER NOT NULL,
  day_of_month INTEGER NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
  is_recurring INTEGER NOT NULL DEFAULT 1,
  category TEXT NOT NULL CHECK (category IN ('essential', 'discretionary')),
  confidence TEXT NOT NULL CHECK (confidence IN ('known', 'estimated', 'unknown')),
  estimated_min INTEGER,
  estimated_max INTEGER,
  start_date TEXT NOT NULL,
  end_date TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS savings (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  reserved_for_future INTEGER NOT NULL DEFAULT 0,
  available INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);
`);

const now = new Date().toISOString();
const id = () => uuidv4();

// Create demo user
const userId = id();
db.prepare(`INSERT INTO users (id, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`).run(
  userId,
  "demo@rassa.tn",
  "$2b$10$23QQC30fnhQq099Ht/dlXulZHd6tzw5umqIyOeJNj7wNf.18hH7tW",
  now,
  now
);

// Create profile: Young Single Employee
const profileId = id();
db.prepare(`INSERT INTO profiles (id, user_id, type, currency, horizon_days, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
  profileId,
  userId,
  "young_single_employee",
  "TND",
  90,
  now,
  now
);

// Create session
const sessionId = id();
db.prepare(`INSERT INTO sessions (id, user_id, created_at, last_activity_at) VALUES (?, ?, ?, ?)`).run(
  sessionId,
  userId,
  now,
  now
);

// Income: Salary 1800 TND on day 20
db.prepare(`INSERT INTO incomes (id, profile_id, label, amount, day_of_month, is_recurring, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(
  id(),
  profileId,
  "Salaire mensuel",
  1800000,
  20,
  1,
  new Date().toISOString().split("T")[0],
  null
);

// Expenses
db.prepare(`INSERT INTO expenses (id, profile_id, label, amount, day_of_month, is_recurring, category, confidence, estimated_min, estimated_max, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
  id(),
  profileId,
  "Loyer",
  800000,
  1,
  1,
  "essential",
  "known",
  null,
  null,
  new Date().toISOString().split("T")[0],
  null
);

db.prepare(`INSERT INTO expenses (id, profile_id, label, amount, day_of_month, is_recurring, category, confidence, estimated_min, estimated_max, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
  id(),
  profileId,
  "Crédit voiture",
  350000,
  5,
  1,
  "essential",
  "known",
  null,
  null,
  new Date().toISOString().split("T")[0],
  null
);

db.prepare(`INSERT INTO expenses (id, profile_id, label, amount, day_of_month, is_recurring, category, confidence, estimated_min, estimated_max, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
  id(),
  profileId,
  "Alimentation",
  400000,
  10,
  1,
  "essential",
  "estimated",
  350000,
  450000,
  new Date().toISOString().split("T")[0],
  null
);

db.prepare(`INSERT INTO expenses (id, profile_id, label, amount, day_of_month, is_recurring, category, confidence, estimated_min, estimated_max, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
  id(),
  profileId,
  "Transport",
  150000,
  15,
  1,
  "essential",
  "known",
  null,
  null,
  new Date().toISOString().split("T")[0],
  null
);

db.prepare(`INSERT INTO expenses (id, profile_id, label, amount, day_of_month, is_recurring, category, confidence, estimated_min, estimated_max, start_date, end_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
  id(),
  profileId,
  "Loisirs",
  200000,
  25,
  1,
  "discretionary",
  "known",
  null,
  null,
  new Date().toISOString().split("T")[0],
  null
);

// Savings: 3000 TND available
db.prepare(`INSERT INTO savings (id, profile_id, amount, reserved_for_future, available, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
  id(),
  profileId,
  3000000,
  0,
  3000000,
  now,
  now
);

db.close();

console.log("✅ Seed completed:");
console.log(`   User ID: ${userId}`);
console.log(`   Profile ID: ${profileId}`);
console.log(`   Session ID: ${sessionId}`);
console.log("");
console.log("Demo account credentials:");
console.log("   Email:    demo@rassa.tn");
console.log("   Password: demo1234");
console.log("");
console.log("Obtain a JWT with: POST /api/auth/login  { \"email\": \"demo@rassa.tn\", \"password\": \"demo1234\" }");
console.log("");
console.log("Use the returned accessToken as: Authorization: Bearer <token>");
console.log("");
console.log("Use these IDs in your POST /api/chat requests:");
console.log(`   {"userId": "${userId}", "sessionId": "${sessionId}", "message": "..."}`);