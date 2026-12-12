-- BudgetQuest tables. Run with: npm run db:setup
-- All money is stored in cents (4.50 dollars = 450), the same as the app.

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) NOT NULL PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (email)
);

-- One row per signed-in device
CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  expires_at BIGINT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- The budget each user picks during onboarding
CREATE TABLE IF NOT EXISTS settings (
  user_id CHAR(36) NOT NULL PRIMARY KEY,
  period_type VARCHAR(10) NOT NULL,
  budget_cents INT NOT NULL,
  currency CHAR(3) NOT NULL,
  week_start_day INT NOT NULL,
  tracking_start DATE NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- One row per user, per day, per category
CREATE TABLE IF NOT EXISTS spending (
  user_id CHAR(36) NOT NULL,
  spent_on DATE NOT NULL,
  category VARCHAR(20) NOT NULL,
  amount_cents INT NOT NULL,
  PRIMARY KEY (user_id, spent_on, category),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS savings_goals (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  title VARCHAR(100) NOT NULL,
  target_cents INT NOT NULL,
  saved_cents INT NOT NULL DEFAULT 0,
  target_date DATE NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- Subscriptions and bills. due_day remembers the original day, so a bill
-- due on the 31st goes Jan 31, Feb 28, Mar 31.
CREATE TABLE IF NOT EXISTS bills (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  title VARCHAR(100) NOT NULL,
  category VARCHAR(20) NOT NULL,
  amount_cents INT NOT NULL,
  frequency VARCHAR(10) NOT NULL,
  next_due DATE NOT NULL,
  due_day INT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- One row each time a bill is marked as paid. bill_id has no link to bills,
-- so the history stays after a bill is deleted.
CREATE TABLE IF NOT EXISTS bill_payments (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  bill_id CHAR(36) NOT NULL,
  title VARCHAR(100) NOT NULL,
  category VARCHAR(20) NOT NULL,
  amount_cents INT NOT NULL,
  due_date DATE NOT NULL,
  paid_on DATE NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- Each user's avatar and color theme. No row means the defaults.
CREATE TABLE IF NOT EXISTS profiles (
  user_id CHAR(36) NOT NULL PRIMARY KEY,
  avatar_icon VARCHAR(30) NULL,
  avatar_color CHAR(7) NULL,
  theme VARCHAR(20) NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- Each user's points and unused spins. Changed with one UPDATE at a time,
-- so two clicks can never spend the same spin or points twice.
CREATE TABLE IF NOT EXISTS reward_balances (
  user_id CHAR(36) NOT NULL PRIMARY KEY,
  points INT NOT NULL,
  spins_available INT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- One row per spin earned. The key stops the same spin being given twice.
CREATE TABLE IF NOT EXISTS reward_spin_awards (
  user_id CHAR(36) NOT NULL,
  epoch_start DATE NOT NULL,
  streak_length INT NOT NULL,
  awarded_at VARCHAR(30) NOT NULL,
  PRIMARY KEY (user_id, epoch_start, streak_length),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- Every spin and every claimed reward.
CREATE TABLE IF NOT EXISTS reward_history (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  kind VARCHAR(10) NOT NULL,
  reward_id VARCHAR(40) NULL,
  title VARCHAR(100) NULL,
  points INT NOT NULL,
  created_at VARCHAR(30) NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- When each user gets paid. pay_day keeps the original day (like the 31st)
-- for monthly pay. No row means no payday is set.
CREATE TABLE IF NOT EXISTS paydays (
  user_id CHAR(36) NOT NULL PRIMARY KEY,
  next_payday DATE NOT NULL,
  frequency VARCHAR(10) NOT NULL,
  pay_day INT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- A spending limit for one category, per week or per month.
CREATE TABLE IF NOT EXISTS category_limits (
  user_id CHAR(36) NOT NULL,
  category VARCHAR(20) NOT NULL,
  limit_cents INT NOT NULL,
  period VARCHAR(10) NOT NULL,
  PRIMARY KEY (user_id, category),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
