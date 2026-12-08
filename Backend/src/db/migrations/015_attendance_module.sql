-- Attendance module: company shift & geofence policy, user work mode, and daily attendance punches

ALTER TABLE companies
  ADD COLUMN IF NOT EXISTS office_latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS office_longitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS geofence_radius_m INTEGER NOT NULL DEFAULT 150,
  ADD COLUMN IF NOT EXISTS geofence_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS shift_name VARCHAR(120) NOT NULL DEFAULT 'General Shift',
  ADD COLUMN IF NOT EXISTS shift_in_time VARCHAR(16) NOT NULL DEFAULT '09:30',
  ADD COLUMN IF NOT EXISTS shift_out_time VARCHAR(16) NOT NULL DEFAULT '18:30',
  ADD COLUMN IF NOT EXISTS grace_minutes INTEGER NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS full_day_minutes INTEGER NOT NULL DEFAULT 480,
  ADD COLUMN IF NOT EXISTS half_day_minutes INTEGER NOT NULL DEFAULT 240;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS work_mode VARCHAR(20) NOT NULL DEFAULT 'WFO',
  ADD COLUMN IF NOT EXISTS is_mobile_attendance_enabled BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS attendances (
  id BIGSERIAL PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  punch_date DATE NOT NULL,
  punch_in_time TIME,
  punch_in_lat DOUBLE PRECISION,
  punch_in_lng DOUBLE PRECISION,
  punch_in_address TEXT NOT NULL DEFAULT '',
  punch_in_image VARCHAR(500) NOT NULL DEFAULT '',
  punch_out_time TIME,
  punch_out_lat DOUBLE PRECISION,
  punch_out_lng DOUBLE PRECISION,
  punch_out_address TEXT NOT NULL DEFAULT '',
  punch_out_image VARCHAR(500) NOT NULL DEFAULT '',
  attendance_time NUMERIC(8,2) NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  status SMALLINT NOT NULL DEFAULT 1 CHECK (status IN (1, 2)),
  source VARCHAR(30) NOT NULL DEFAULT 'mobile',
  is_active SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attendances_lookup
  ON attendances (company_id, user_id, punch_date, is_active);

-- Backfill attendance permissions onto existing roles
UPDATE roles
SET permissions = jsonb_set(
  COALESCE(permissions, '{}'::jsonb),
  '{attendance}',
  '["view_own","mark","view_team","manage_settings"]'::jsonb,
  true
)
WHERE UPPER(name) = 'SUPER ADMIN'
  AND NOT (COALESCE(permissions, '{}'::jsonb) ? 'attendance');

UPDATE roles
SET permissions = jsonb_set(
  COALESCE(permissions, '{}'::jsonb),
  '{attendance}',
  '["view_own","mark","view_team"]'::jsonb,
  true
)
WHERE UPPER(name) = 'MANAGER'
  AND NOT (COALESCE(permissions, '{}'::jsonb) ? 'attendance');

UPDATE roles
SET permissions = jsonb_set(
  COALESCE(permissions, '{}'::jsonb),
  '{attendance}',
  '["view_own","mark"]'::jsonb,
  true
)
WHERE UPPER(name) = 'EMPLOYEE'
  AND NOT (COALESCE(permissions, '{}'::jsonb) ? 'attendance');
