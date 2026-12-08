/**
 * Database schema definitions (DDL) for SQLite.
 * Multi-table architecture for RASSA 10 categories.
 */

export const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS onboarding_states (
  user_id TEXT PRIMARY KEY,
  state_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('young_single_employee', 'couple_with_kids', 'retired_father')),
  dependents INTEGER NOT NULL DEFAULT 0,
  country TEXT NOT NULL DEFAULT 'Tunisia',
  currency TEXT NOT NULL DEFAULT 'TND',
  household_size INTEGER NOT NULL DEFAULT 1,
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

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  intent TEXT,
  timestamp TEXT NOT NULL DEFAULT (datetime('now')),
  structured_data TEXT,
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS incomes (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  label TEXT NOT NULL,
  amount INTEGER NOT NULL,
  day_of_month INTEGER NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
  is_recurring INTEGER NOT NULL DEFAULT 1,
  income_type TEXT DEFAULT 'salary',
  reliability TEXT NOT NULL DEFAULT 'stable',
  payment_frequency TEXT DEFAULT 'monthly',
  next_payment_date TEXT,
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
  expense_group TEXT DEFAULT 'fixed',
  confidence TEXT NOT NULL CHECK (confidence IN ('known', 'estimated', 'unknown')),
  estimated_min INTEGER,
  estimated_max INTEGER,
  is_essential INTEGER NOT NULL DEFAULT 1,
  payment_frequency TEXT DEFAULT 'monthly',
  next_payment_date TEXT,
  start_date TEXT NOT NULL,
  end_date TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS debts (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  label TEXT NOT NULL,
  debt_type TEXT DEFAULT 'personal_loan',
  total_amount INTEGER NOT NULL,
  monthly_payment INTEGER NOT NULL,
  interest_rate REAL NOT NULL DEFAULT 0,
  remaining_months INTEGER NOT NULL DEFAULT 0,
  next_payment_date TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  start_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS savings (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  bank_balance INTEGER NOT NULL DEFAULT 0,
  cash_available INTEGER NOT NULL DEFAULT 0,
  savings_account INTEGER NOT NULL DEFAULT 0,
  emergency_savings INTEGER NOT NULL DEFAULT 0,
  other_funds INTEGER NOT NULL DEFAULT 0,
  reserved_for_future INTEGER NOT NULL DEFAULT 0,
  available INTEGER NOT NULL DEFAULT 0,
  last_balance_update TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS financial_events (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  name TEXT NOT NULL,
  amount INTEGER NOT NULL,
  expected_date TEXT NOT NULL,
  event_type TEXT DEFAULT 'other',
  is_essential INTEGER NOT NULL DEFAULT 1,
  confidence TEXT DEFAULT 'confirmed',
  is_recurring INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS financial_goals (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  title TEXT NOT NULL,
  target_amount INTEGER NOT NULL,
  current_saved_amount INTEGER NOT NULL DEFAULT 0,
  target_date TEXT NOT NULL,
  monthly_savings_target INTEGER NOT NULL DEFAULT 0,
  priority TEXT NOT NULL DEFAULT 'medium',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  income_total INTEGER NOT NULL DEFAULT 0,
  fixed_expenses_total INTEGER NOT NULL DEFAULT 0,
  variable_expenses_total INTEGER NOT NULL DEFAULT 0,
  unexpected_expenses_total INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS financial_plans (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  horizon_start TEXT NOT NULL,
  horizon_end TEXT NOT NULL,
  horizon_days INTEGER NOT NULL DEFAULT 90,
  rules_version TEXT NOT NULL,
  engine_version TEXT NOT NULL,
  input_hash TEXT NOT NULL,
  starting_balance INTEGER NOT NULL DEFAULT 0,
  lowest_balance INTEGER NOT NULL DEFAULT 0,
  lowest_balance_date TEXT,
  red_day TEXT,
  projected_balance_end_of_month INTEGER NOT NULL DEFAULT 0,
  essential_expenses_remaining INTEGER NOT NULL DEFAULT 0,
  next_income_date TEXT,
  next_income_amount INTEGER NOT NULL DEFAULT 0,
  monthly_income INTEGER NOT NULL DEFAULT 0,
  essential_expenses_monthly INTEGER NOT NULL DEFAULT 0,
  variable_expenses_monthly INTEGER NOT NULL DEFAULT 0,
  debt_payments_monthly INTEGER NOT NULL DEFAULT 0,
  net_cashflow_monthly INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS plan_days (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL,
  date TEXT NOT NULL,
  opening_balance INTEGER NOT NULL,
  income INTEGER NOT NULL DEFAULT 0,
  expenses INTEGER NOT NULL DEFAULT 0,
  events TEXT DEFAULT '[]',
  closing_balance INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'GREEN',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (plan_id) REFERENCES financial_plans(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS evaluations (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL,
  financial_status TEXT NOT NULL DEFAULT 'STABLE',
  financial_health TEXT NOT NULL,
  risk_level TEXT NOT NULL,
  debt_to_income_ratio REAL NOT NULL DEFAULT 0,
  risk_factors TEXT DEFAULT '[]',
  recommendations TEXT DEFAULT '[]',
  generated_by TEXT NOT NULL DEFAULT 'engine',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (plan_id) REFERENCES financial_plans(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS assumptions (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL,
  field TEXT NOT NULL,
  estimated_value INTEGER NOT NULL,
  unit TEXT NOT NULL DEFAULT 'TND/month',
  status TEXT NOT NULL DEFAULT 'unconfirmed' CHECK (status IN ('unconfirmed', 'confirmed', 'rejected')),
  source_message_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (plan_id) REFERENCES financial_plans(id) ON DELETE CASCADE,
  FOREIGN KEY (source_message_id) REFERENCES messages(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_session_id ON messages(session_id);
CREATE INDEX IF NOT EXISTS idx_incomes_profile_id ON incomes(profile_id);
CREATE INDEX IF NOT EXISTS idx_expenses_profile_id ON expenses(profile_id);
CREATE INDEX IF NOT EXISTS idx_debts_profile_id ON debts(profile_id);
CREATE INDEX IF NOT EXISTS idx_savings_profile_id ON savings(profile_id);
CREATE INDEX IF NOT EXISTS idx_events_profile_id ON financial_events(profile_id);
CREATE INDEX IF NOT EXISTS idx_goals_profile_id ON financial_goals(profile_id);
CREATE INDEX IF NOT EXISTS idx_transactions_profile_id ON transactions(profile_id);
CREATE INDEX IF NOT EXISTS idx_plan_days_plan_id ON plan_days(plan_id);
CREATE INDEX IF NOT EXISTS idx_evaluations_plan_id ON evaluations(plan_id);
CREATE INDEX IF NOT EXISTS idx_assumptions_plan_id ON assumptions(plan_id);
`;

export const MIGRATIONS = [
  {
    version: 1,
    description: "Initial 10-category schema",
    sql: SCHEMA,
  },
];
