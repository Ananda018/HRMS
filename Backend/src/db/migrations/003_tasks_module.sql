CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  details TEXT,
  assigned_to INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
  due_date DATE NOT NULL,
  due_time TIME,
  task_date DATE NOT NULL DEFAULT CURRENT_DATE,
  estimate_minutes INTEGER NOT NULL DEFAULT 0,
  priority SMALLINT NOT NULL DEFAULT 2,
  approval_mode VARCHAR(20) NOT NULL DEFAULT 'none',
  approval_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'pending',
  completed_at TIMESTAMPTZ,
  completed_note TEXT,
  actual_minutes INTEGER NOT NULL DEFAULT 0,
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  closed_at TIMESTAMPTZ,
  closed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  close_reason VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_company_status_due ON tasks(company_id, status, due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_company_assignee ON tasks(company_id, assigned_to, status);
CREATE INDEX IF NOT EXISTS idx_tasks_company_creator ON tasks(company_id, created_by);

CREATE TABLE IF NOT EXISTS task_comments (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_task_comments_lookup ON task_comments(company_id, task_id, id);
