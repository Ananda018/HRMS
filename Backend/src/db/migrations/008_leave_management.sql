ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS apply_sandwich_rule BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS weekly_off_days JSONB NOT NULL DEFAULT '[0]'::jsonb;

CREATE TABLE IF NOT EXISTS holidays (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  financial_year_id INTEGER REFERENCES financial_years(id) ON DELETE SET NULL,
  title VARCHAR(180) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  bg_color VARCHAR(20) NOT NULL DEFAULT '#fef3c7',
  text_color VARCHAR(20) NOT NULL DEFAULT '#92400e',
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_holidays_company_dates ON holidays(company_id, status, start_date, end_date);

CREATE TABLE IF NOT EXISTS leave_types (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  leave_type_name VARCHAR(100) NOT NULL,
  days_allowed INTEGER NOT NULL DEFAULT 0,
  is_paid BOOLEAN NOT NULL DEFAULT TRUE,
  description TEXT,
  colour VARCHAR(20) NOT NULL DEFAULT '#4154f1',
  icon VARCHAR(40) NOT NULL DEFAULT 'calendar',
  status SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leave_types_company_status ON leave_types(company_id, status);

CREATE TABLE IF NOT EXISTS fy_leave_policies (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  financial_year_id INTEGER NOT NULL REFERENCES financial_years(id) ON DELETE CASCADE,
  leave_type_id INTEGER NOT NULL REFERENCES leave_types(id) ON DELETE CASCADE,
  days_allowed INTEGER NOT NULL DEFAULT 0,
  accrual_type VARCHAR(20) NOT NULL DEFAULT 'upfront',
  prorate_for_new_joiners BOOLEAN NOT NULL DEFAULT TRUE,
  carry_forward_allowed BOOLEAN NOT NULL DEFAULT FALSE,
  max_carry_days INTEGER NOT NULL DEFAULT 0,
  lapse_unused BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (financial_year_id, leave_type_id)
);

CREATE TABLE IF NOT EXISTS leave_balances (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  financial_year_id INTEGER NOT NULL REFERENCES financial_years(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  leave_type_id INTEGER NOT NULL REFERENCES leave_types(id) ON DELETE CASCADE,
  total_days NUMERIC(6,2) NOT NULL DEFAULT 0,
  used_days NUMERIC(6,2) NOT NULL DEFAULT 0,
  manual_used_adjustment NUMERIC(6,2) NOT NULL DEFAULT 0,
  carry_forward_days NUMERIC(6,2) NOT NULL DEFAULT 0,
  accrued_days NUMERIC(6,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, financial_year_id, user_id, leave_type_id)
);

CREATE INDEX IF NOT EXISTS idx_leave_balances_lookup ON leave_balances(company_id, financial_year_id, user_id);

CREATE TABLE IF NOT EXISTS leave_balance_logs (
  id SERIAL PRIMARY KEY,
  leave_balance_id INTEGER NOT NULL REFERENCES leave_balances(id) ON DELETE CASCADE,
  financial_year_id INTEGER NOT NULL REFERENCES financial_years(id) ON DELETE CASCADE,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  leave_type_id INTEGER NOT NULL REFERENCES leave_types(id) ON DELETE CASCADE,
  change_type VARCHAR(30) NOT NULL,
  days_before NUMERIC(6,2) NOT NULL DEFAULT 0,
  days_after NUMERIC(6,2) NOT NULL DEFAULT 0,
  changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  note TEXT
);

CREATE INDEX IF NOT EXISTS idx_leave_balance_logs_user ON leave_balance_logs(company_id, user_id, financial_year_id);

CREATE TABLE IF NOT EXISTS leave_withdraw_settings (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE UNIQUE,
  allow_user_withdraw BOOLEAN NOT NULL DEFAULT TRUE,
  withdraw_mode VARCHAR(30) NOT NULL DEFAULT 'approval_required',
  user_withdraw_before_days INTEGER NOT NULL DEFAULT 1,
  admin_withdraw_past_days INTEGER NOT NULL DEFAULT 30,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  financial_year_id INTEGER REFERENCES financial_years(id) ON DELETE SET NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  leave_type_id INTEGER NOT NULL REFERENCES leave_types(id) ON DELETE CASCADE,
  day_type VARCHAR(10) NOT NULL DEFAULT 'full',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_days NUMERIC(6,2) NOT NULL DEFAULT 1.00,
  reason TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'pending',
  approved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  rejection_reason TEXT,
  withdraw_requested_at TIMESTAMPTZ,
  withdrawn_at TIMESTAMPTZ,
  withdrawn_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  withdraw_reason TEXT,
  withdraw_rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leave_requests_company_status ON leave_requests(company_id, status, start_date);
CREATE INDEX IF NOT EXISTS idx_leave_requests_user ON leave_requests(company_id, user_id, created_at);

-- Seed default withdraw settings for all existing companies
INSERT INTO leave_withdraw_settings (company_id, allow_user_withdraw, withdraw_mode, user_withdraw_before_days, admin_withdraw_past_days)
SELECT c.id, TRUE, 'approval_required', 1, 30
FROM companies c
ON CONFLICT (company_id) DO NOTHING;

-- Seed default leave types for existing companies that have none yet
INSERT INTO leave_types (company_id, leave_type_name, days_allowed, is_paid, description, colour, icon, status)
SELECT c.id, v.name, v.days_allowed, v.is_paid, v.description, v.colour, v.icon, 1
FROM companies c
CROSS JOIN (
  VALUES
    ('Casual Leave', 12, TRUE, 'For personal matters, errands, and short breaks', '#4154f1', 'calendar'),
    ('Sick Leave', 6, TRUE, 'Medical or health-related absence', '#ef4444', 'heart'),
    ('Earned Leave', 12, TRUE, 'Planned annual vacation leave (carry-forward eligible)', '#16a34a', 'umbrella'),
    ('Loss of Pay', -1, FALSE, 'Unpaid leave when paid leave balance is exhausted', '#64748b', 'clock')
) AS v(name, days_allowed, is_paid, description, colour, icon)
WHERE NOT EXISTS (
  SELECT 1 FROM leave_types lt WHERE lt.company_id = c.id AND lt.status <> 3
);

-- Seed default FY leave policies for active FYs of existing companies
INSERT INTO fy_leave_policies (
  company_id, financial_year_id, leave_type_id, days_allowed, accrual_type,
  prorate_for_new_joiners, carry_forward_allowed, max_carry_days, lapse_unused
)
SELECT lt.company_id, fy.id, lt.id, lt.days_allowed,
       CASE WHEN lt.leave_type_name = 'Earned Leave' THEN 'monthly' ELSE 'upfront' END,
       TRUE,
       CASE WHEN lt.leave_type_name = 'Earned Leave' THEN TRUE ELSE FALSE END,
       CASE WHEN lt.leave_type_name = 'Earned Leave' THEN 6 ELSE 0 END,
       CASE WHEN lt.leave_type_name = 'Earned Leave' THEN FALSE ELSE TRUE END
FROM leave_types lt
JOIN financial_years fy ON fy.company_id = lt.company_id AND fy.is_active = TRUE
WHERE lt.status = 1
ON CONFLICT (financial_year_id, leave_type_id) DO NOTHING;
