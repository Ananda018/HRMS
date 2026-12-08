-- Multi-shift support: company work shifts and per-employee shift assignment

CREATE TABLE IF NOT EXISTS shifts (
  id BIGSERIAL PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  shift_name VARCHAR(120) NOT NULL,
  shift_in_time VARCHAR(16) NOT NULL DEFAULT '09:30',
  shift_out_time VARCHAR(16) NOT NULL DEFAULT '18:30',
  grace_minutes INTEGER NOT NULL DEFAULT 15,
  half_day_minutes INTEGER NOT NULL DEFAULT 240,
  full_day_minutes INTEGER NOT NULL DEFAULT 480,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shifts_company
  ON shifts (company_id, is_default, is_active);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS shift_id BIGINT REFERENCES shifts(id) ON DELETE SET NULL;

-- Seed one default shift per company from existing companies settings
INSERT INTO shifts (
  company_id, shift_name, shift_in_time, shift_out_time,
  grace_minutes, half_day_minutes, full_day_minutes,
  is_default, is_active
)
SELECT c.id, c.shift_name, c.shift_in_time, c.shift_out_time,
       c.grace_minutes, c.half_day_minutes, c.full_day_minutes,
       TRUE, TRUE
FROM companies c
WHERE NOT EXISTS (
  SELECT 1 FROM shifts s WHERE s.company_id = c.id
);
