CREATE TABLE IF NOT EXISTS clients (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(160) NOT NULL,
  company_name VARCHAR(180),
  email VARCHAR(160),
  phone VARCHAR(40),
  address VARCHAR(255),
  city VARCHAR(100),
  state VARCHAR(100),
  country VARCHAR(100),
  pin VARCHAR(30),
  reference VARCHAR(160),
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clients_company_status ON clients(company_id, status);

CREATE TABLE IF NOT EXISTS project_statuses (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, name)
);

CREATE TABLE IF NOT EXISTS effort_types (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, name)
);

CREATE TABLE IF NOT EXISTS work_statuses (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  background_color VARCHAR(20) NOT NULL DEFAULT '#ffffff',
  border_color VARCHAR(20) NOT NULL DEFAULT '#dfe3ee',
  is_schedule BOOLEAN NOT NULL DEFAULT TRUE,
  is_reassign BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, name)
);

CREATE TABLE IF NOT EXISTS projects (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(200) NOT NULL,
  description TEXT,
  assigned_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status_id INTEGER REFERENCES project_statuses(id) ON DELETE SET NULL,
  type VARCHAR(30) NOT NULL DEFAULT 'Own',
  client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  project_time_type VARCHAR(30) NOT NULL DEFAULT 'Onetime',
  estimated_hours NUMERIC(8,2) NOT NULL DEFAULT 0,
  hour_month NUMERIC(8,2) NOT NULL DEFAULT 0,
  start_date DATE,
  deadline DATE,
  parent_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  spoc_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  temporary_url VARCHAR(500),
  permanent_url VARCHAR(500),
  billable SMALLINT NOT NULL DEFAULT 2,
  active SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_company_active ON projects(company_id, active);

CREATE TABLE IF NOT EXISTS project_tasks (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  description TEXT,
  start_date DATE,
  due_date DATE,
  estimated_hour INTEGER,
  estimated_min INTEGER,
  assigned_to INTEGER REFERENCES users(id) ON DELETE SET NULL,
  is_recurring BOOLEAN NOT NULL DEFAULT FALSE,
  status SMALLINT NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_tasks_project ON project_tasks(company_id, project_id, is_active);

CREATE TABLE IF NOT EXISTS project_task_logs (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  project_task_id INTEGER NOT NULL REFERENCES project_tasks(id) ON DELETE CASCADE,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status SMALLINT NOT NULL DEFAULT 1,
  note TEXT,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pt_logs_lookup ON project_task_logs(company_id, project_task_id, log_date);

CREATE TABLE IF NOT EXISTS task_efforts (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  project_task_id INTEGER REFERENCES project_tasks(id) ON DELETE SET NULL,
  task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  hour INTEGER NOT NULL DEFAULT 0,
  min INTEGER NOT NULL DEFAULT 0,
  effort_type_id INTEGER REFERENCES effort_types(id) ON DELETE SET NULL,
  work_status_id INTEGER REFERENCES work_statuses(id) ON DELETE SET NULL,
  date_added DATE NOT NULL DEFAULT CURRENT_DATE,
  billable SMALLINT NOT NULL DEFAULT 2,
  next_day_task_action SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_task_efforts_company_user_date ON task_efforts(company_id, user_id, date_added);
CREATE INDEX IF NOT EXISTS idx_task_efforts_company_project ON task_efforts(company_id, project_id, date_added);

ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS project_task_id INTEGER REFERENCES project_tasks(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS effort_type_id INTEGER REFERENCES effort_types(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS work_status_id INTEGER REFERENCES work_statuses(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS effort_id INTEGER REFERENCES task_efforts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS billable SMALLINT NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS work_home BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_leave SMALLINT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_tasks_company_taskdate ON tasks(company_id, task_date, assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_project_task ON tasks(company_id, project_task_id);

-- Seed default Project Statuses for all existing companies
INSERT INTO project_statuses (company_id, name, sort_order)
SELECT c.id, v.name, v.sort_order
FROM companies c
CROSS JOIN (
  VALUES
    ('Active', 1),
    ('In Progress', 2),
    ('On Hold', 3),
    ('Maintenance', 4),
    ('Completed', 5),
    ('Closed', 6)
) AS v(name, sort_order)
ON CONFLICT (company_id, name) DO NOTHING;

-- Seed default Effort Types for all existing companies
INSERT INTO effort_types (company_id, name)
SELECT c.id, v.name
FROM companies c
CROSS JOIN (
  VALUES
    ('Development'),
    ('Design'),
    ('Testing / QA'),
    ('Meeting / Discussion'),
    ('Bug Fix'),
    ('Support'),
    ('Research & R&D'),
    ('Documentation')
) AS v(name)
ON CONFLICT (company_id, name) DO NOTHING;

-- Seed default Work Statuses for all existing companies
INSERT INTO work_statuses (company_id, name, background_color, border_color, is_schedule, is_reassign)
SELECT c.id, v.name, v.bg, v.bd, v.is_schedule, v.is_reassign
FROM companies c
CROSS JOIN (
  VALUES
    ('Completed', '#ecfdf5', '#86efac', TRUE, FALSE),
    ('In Progress', '#fff8e1', '#fcd34d', TRUE, TRUE),
    ('On Hold', '#fef2f2', '#fca5a5', TRUE, FALSE),
    ('Not Attended', '#f1f5f9', '#cbd5e1', TRUE, FALSE),
    ('Pending Review', '#eef2ff', '#a5b4fc', TRUE, FALSE)
) AS v(name, bg, bd, is_schedule, is_reassign)
ON CONFLICT (company_id, name) DO NOTHING;

-- Backfill new module permissions onto existing system roles so existing companies get immediate access
UPDATE roles
SET permissions = permissions || '{
  "projects": ["view", "create", "edit", "delete"],
  "project_tasks": ["view", "create", "edit", "delete"],
  "clients": ["view", "create", "edit", "delete"],
  "masters": ["view", "manage"],
  "tasks": ["view", "create", "assign_others", "add_my_effort", "approve", "close"]
}'::jsonb
WHERE UPPER(name) = 'SUPER ADMIN';

UPDATE roles
SET permissions = permissions || '{
  "projects": ["view", "create", "edit"],
  "project_tasks": ["view", "create", "edit"],
  "clients": ["view", "create", "edit"],
  "masters": ["view"],
  "tasks": ["view", "create", "assign_others", "add_my_effort", "approve", "close"]
}'::jsonb
WHERE UPPER(name) = 'MANAGER';

UPDATE roles
SET permissions = permissions || '{
  "projects": ["view"],
  "project_tasks": ["view"],
  "clients": ["view"],
  "masters": ["view"],
  "tasks": ["view", "create", "add_my_effort"]
}'::jsonb
WHERE UPPER(name) = 'EMPLOYEE';
