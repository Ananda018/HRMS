-- Keep metadata from the earlier file-backed task image schema, when present.
ALTER TABLE task_images ADD COLUMN IF NOT EXISTS image_data BYTEA;
ALTER TABLE task_images ADD COLUMN IF NOT EXISTS stored_name VARCHAR(255);
ALTER TABLE task_images ADD COLUMN IF NOT EXISTS file_size INTEGER NOT NULL DEFAULT 0;
ALTER TABLE task_images ADD COLUMN IF NOT EXISTS uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
