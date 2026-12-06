-- Remove pre-seeded default masters & leave types when not yet referenced by user data
DELETE FROM project_statuses ps
WHERE ps.name IN ('Active', 'In Progress', 'On Hold', 'Maintenance', 'Completed', 'Closed')
  AND NOT EXISTS (
    SELECT 1 FROM projects p WHERE p.status_id = ps.id
  );

DELETE FROM effort_types et
WHERE et.name IN ('Development', 'Design', 'Testing / QA', 'Meeting / Discussion', 'Bug Fix', 'Support', 'Research & R&D', 'Documentation')
  AND NOT EXISTS (
    SELECT 1 FROM task_efforts te WHERE te.effort_type_id = et.id
  )
  AND NOT EXISTS (
    SELECT 1 FROM tasks t WHERE t.effort_type_id = et.id
  );

DELETE FROM work_statuses ws
WHERE ws.name IN ('Completed', 'In Progress', 'On Hold', 'Not Attended', 'Pending Review')
  AND NOT EXISTS (
    SELECT 1 FROM task_efforts te WHERE te.work_status_id = ws.id
  )
  AND NOT EXISTS (
    SELECT 1 FROM tasks t WHERE t.work_status_id = ws.id
  );

DELETE FROM leave_types lt
WHERE lt.leave_type_name IN ('Casual Leave', 'Sick Leave', 'Earned Leave', 'Loss of Pay')
  AND NOT EXISTS (
    SELECT 1 FROM leave_requests lr WHERE lr.leave_type_id = lt.id
  )
  AND NOT EXISTS (
    SELECT 1 FROM leave_balances lb WHERE lb.leave_type_id = lt.id
  );
