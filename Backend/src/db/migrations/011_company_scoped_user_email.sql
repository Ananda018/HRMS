-- Scope users email uniqueness to (company_id, LOWER(email)) instead of global email
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key;
DROP INDEX IF EXISTS users_email_key;

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_company_email_lower
  ON users (company_id, LOWER(email));
