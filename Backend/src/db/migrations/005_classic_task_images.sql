ALTER TABLE tasks ADD COLUMN IF NOT EXISTS completion_image_required BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS rescheduled_from INTEGER REFERENCES tasks(id) ON DELETE SET NULL;
CREATE TABLE IF NOT EXISTS task_images (
  id SERIAL PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  image_type VARCHAR(20) NOT NULL CHECK (image_type IN ('reference', 'completion')),
  mime_type VARCHAR(30) NOT NULL,
  image_data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_task_images_lookup ON task_images(company_id, task_id);
