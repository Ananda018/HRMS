-- Enable desktop screenshot capture by default for SUPER ADMIN accounts so company owners/admins can sign in immediately
UPDATE users u
SET is_screenshot_user = TRUE,
    updated_at = NOW()
FROM roles r
WHERE r.id = u.role_id
  AND r.company_id = u.company_id
  AND UPPER(r.name) = 'SUPER ADMIN'
  AND u.is_screenshot_user = FALSE;
