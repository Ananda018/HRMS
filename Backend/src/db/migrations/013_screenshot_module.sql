-- Screenshot monitoring module: user monitoring flag, company settings, captured screenshots, and app usage metrics

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_screenshot_user BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_users_company_screenshot_user
  ON users (company_id, is_screenshot_user, status);

CREATE TABLE IF NOT EXISTS screenshot_settings (
  id BIGSERIAL PRIMARY KEY,
  company_id BIGINT NOT NULL UNIQUE REFERENCES companies(id) ON DELETE CASCADE,
  screenshot_resolution VARCHAR(50) NOT NULL DEFAULT '1280x720',
  idle_time INTEGER NOT NULL DEFAULT 180 CHECK (idle_time >= 60 AND idle_time <= 7200),
  screenshot_time INTEGER NOT NULL DEFAULT 300 CHECK (screenshot_time >= 60 AND screenshot_time <= 3600),
  blur_screenshot BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_screenshots (
  id BIGSERIAL PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  active_app_name VARCHAR(255),
  active_app_url VARCHAR(555),
  image_name VARCHAR(500) NOT NULL,
  idle_status SMALLINT NOT NULL DEFAULT 1 CHECK (idle_status IN (0, 1)),
  is_idle_notification BOOLEAN NOT NULL DEFAULT FALSE,
  time_stamp TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_screenshots_company_user_ts
  ON user_screenshots (company_id, user_id, time_stamp DESC);

CREATE INDEX IF NOT EXISTS idx_user_screenshots_company_ts
  ON user_screenshots (company_id, time_stamp DESC);

CREATE TABLE IF NOT EXISTS screenshot_user_app_usage (
  id BIGSERIAL PRIMARY KEY,
  user_screenshot_id BIGINT NOT NULL REFERENCES user_screenshots(id) ON DELETE CASCADE,
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  app_name VARCHAR(255) NOT NULL DEFAULT 'Unknown',
  app_url VARCHAR(555),
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  key_press_count INTEGER NOT NULL DEFAULT 0,
  mouse_click_count INTEGER NOT NULL DEFAULT 0,
  mouse_move_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ss_app_usage_screenshot
  ON screenshot_user_app_usage (user_screenshot_id);

CREATE INDEX IF NOT EXISTS idx_ss_app_usage_company_user_created
  ON screenshot_user_app_usage (company_id, user_id, created_at DESC);

-- Backfill screenshot permissions onto existing roles so companies can use Screenshot Monitoring immediately
UPDATE roles
SET permissions = jsonb_set(
  COALESCE(permissions, '{}'::jsonb),
  '{screenshots}',
  '["view_own","view_team","view_report","manage_settings"]'::jsonb,
  true
)
WHERE UPPER(name) = 'SUPER ADMIN'
  AND NOT (COALESCE(permissions, '{}'::jsonb) ? 'screenshots');

UPDATE roles
SET permissions = jsonb_set(
  COALESCE(permissions, '{}'::jsonb),
  '{screenshots}',
  '["view_own","view_team","view_report"]'::jsonb,
  true
)
WHERE UPPER(name) = 'MANAGER'
  AND NOT (COALESCE(permissions, '{}'::jsonb) ? 'screenshots');

UPDATE roles
SET permissions = jsonb_set(
  COALESCE(permissions, '{}'::jsonb),
  '{screenshots}',
  '["view_own"]'::jsonb,
  true
)
WHERE UPPER(name) = 'EMPLOYEE'
  AND NOT (COALESCE(permissions, '{}'::jsonb) ? 'screenshots');
