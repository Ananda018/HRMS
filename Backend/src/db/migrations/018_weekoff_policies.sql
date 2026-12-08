-- Custom Week-off Policies (EfforTrak-style 7 days x 5 monthly occurrences matrix)

CREATE TABLE IF NOT EXISTS weekoff_policies (
  id BIGSERIAL PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  policy_name VARCHAR(120) NOT NULL,
  rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weekoff_policies_company
  ON weekoff_policies (company_id, is_default, is_active);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS weekoff_policy_id BIGINT REFERENCES weekoff_policies(id) ON DELETE SET NULL;

-- Seed one default week-off policy per existing company from companies.weekly_off_days
INSERT INTO weekoff_policies (company_id, policy_name, rules, is_default, is_active)
SELECT
  c.id,
  'Default Week-off Policy',
  COALESCE(
    (
      SELECT jsonb_object_agg(
        elem::text,
        '{"1":"full","2":"full","3":"full","4":"full","5":"full"}'::jsonb
      )
      FROM jsonb_array_elements_text(COALESCE(c.weekly_off_days, '[0]'::jsonb)) AS elem
    ),
    '{"0":{"1":"full","2":"full","3":"full","4":"full","5":"full"}}'::jsonb
  ),
  TRUE,
  TRUE
FROM companies c
WHERE NOT EXISTS (
  SELECT 1 FROM weekoff_policies wp WHERE wp.company_id = c.id
);
