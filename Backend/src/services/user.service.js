const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const { ROLE_NAMES } = require('../constants/roles');
const AppError = require('../utils/AppError');

async function ensureBelongsToCompany(table, id, companyId, label) {
  if (!id) return null;
  const res = await query(
    `SELECT id FROM ${table} WHERE id = $1 AND company_id = $2 LIMIT 1`,
    [id, companyId]
  );
  if (res.rows.length === 0) {
    throw new AppError(`Invalid ${label} for this company.`, 400, 'INVALID_REFERENCE');
  }
  return res.rows[0].id;
}

async function countActiveSuperAdmins(companyId) {
  const res = await query(
    `SELECT COUNT(*)::int AS total
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     WHERE u.company_id = $1 AND u.status = 'active' AND UPPER(r.name) = $2`,
    [companyId, ROLE_NAMES.SUPER_ADMIN]
  );
  return res.rows[0]?.total || 0;
}

async function listUsers(companyId) {
    const result = await query(
    `SELECT u.id, u.company_id, u.role_id, u.department_id, u.manager_1_id,
            u.employee_code, u.name, u.email,
            TO_CHAR(u.doj, 'YYYY-MM-DD') AS doj,
            u.status, u.is_screenshot_user, u.work_mode, u.is_mobile_attendance_enabled, u.shift_id, u.weekoff_policy_id, u.created_at,
            r.name AS role_name,
            d.name AS department_name,
            m.name AS manager_name,
            s.shift_name,
            wp.policy_name AS weekoff_policy_name
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     LEFT JOIN departments d ON d.id = u.department_id AND d.company_id = u.company_id
     LEFT JOIN users m ON m.id = u.manager_1_id AND m.company_id = u.company_id
     LEFT JOIN shifts s ON s.id = u.shift_id AND s.company_id = u.company_id
     LEFT JOIN weekoff_policies wp ON wp.id = u.weekoff_policy_id AND wp.company_id = u.company_id
     WHERE u.company_id = $1
     ORDER BY u.id ASC`,
    [companyId]
  );

  return result.rows.map((row) => ({
    id: row.id,
    companyId: row.company_id,
    roleId: row.role_id,
    roleName: row.role_name,
    departmentId: row.department_id,
    departmentName: row.department_name,
    managerId: row.manager_1_id,
    managerName: row.manager_name,
    employeeCode: row.employee_code,
    name: row.name,
    email: row.email,
    doj: row.doj,
    status: row.status,
    isScreenshotUser: Boolean(row.is_screenshot_user),
    workMode: row.work_mode || 'WFO',
    isMobileAttendanceEnabled: row.is_mobile_attendance_enabled !== false,
    shiftId: row.shift_id ? Number(row.shift_id) : null,
    shiftName: row.shift_name || null,
    weekoffPolicyId: row.weekoff_policy_id ? Number(row.weekoff_policy_id) : null,
    weekoffPolicyName: row.weekoff_policy_name || null,
    createdAt: row.created_at,
  }));
}

async function listRoles(companyId) {
  const result = await query(
    `SELECT id, name, is_system, permissions
     FROM roles
     WHERE company_id = $1
     ORDER BY id ASC`,
    [companyId]
  );
  return result.rows;
}

async function createUser(companyId, payload) {
  await ensureBelongsToCompany('roles', payload.roleId, companyId, 'role');
  await ensureBelongsToCompany('departments', payload.departmentId, companyId, 'department');
  await ensureBelongsToCompany('users', payload.managerId, companyId, 'reporting manager');
  await ensureBelongsToCompany('shifts', payload.shiftId, companyId, 'shift');
  await ensureBelongsToCompany('weekoff_policies', payload.weekoffPolicyId, companyId, 'week-off policy');

  const existing = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [
    payload.email,
  ]);
  if (existing.rows.length > 0) {
    throw new AppError('An employee with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(payload.password, 12);

  const inserted = await query(
    `INSERT INTO users (company_id, role_id, department_id, manager_1_id, employee_code, name, email, password_hash, doj, is_screenshot_user, work_mode, is_mobile_attendance_enabled, shift_id, weekoff_policy_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, COALESCE($9::date, CURRENT_DATE), COALESCE($10, FALSE), COALESCE($11, 'WFO'), COALESCE($12, TRUE), $13, $14)
     RETURNING id`,
    [
      companyId,
      payload.roleId,
      payload.departmentId || null,
      payload.managerId || null,
      payload.employeeCode || null,
      payload.name,
      payload.email,
      passwordHash,
      payload.doj || null,
      Boolean(payload.isScreenshotUser),
      payload.workMode || 'WFO',
      payload.isMobileAttendanceEnabled !== undefined ? Boolean(payload.isMobileAttendanceEnabled) : true,
      payload.shiftId || null,
      payload.weekoffPolicyId || null,
    ]
  );

  const users = await listUsers(companyId);
  return users.find((u) => u.id === inserted.rows[0].id);
}

async function updateUser(companyId, actorId, userId, payload) {
  const targetRes = await query(
    `SELECT u.id, u.email, u.role_id, u.status, r.name AS role_name
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     WHERE u.id = $1 AND u.company_id = $2
     LIMIT 1`,
    [userId, companyId]
  );
  const current = targetRes.rows[0];
  if (!current) {
    throw new AppError('Employee not found.', 404, 'NOT_FOUND');
  }

  if (Number(userId) === Number(actorId) && payload.status === 'inactive') {
    throw new AppError('You cannot deactivate your own account.', 400, 'SELF_DEACTIVATE');
  }

  if (payload.managerId && Number(payload.managerId) === Number(userId)) {
    throw new AppError('An employee cannot be their own reporting manager.', 400, 'SELF_MANAGER');
  }

  if (payload.email && payload.email.toLowerCase() !== String(current.email || '').toLowerCase()) {
    const dup = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND id <> $2 LIMIT 1', [
      payload.email,
      userId,
    ]);
    if (dup.rows.length > 0) {
      throw new AppError('Another employee already uses this email.', 409, 'EMAIL_EXISTS');
    }
  }

  if (payload.roleId !== undefined) {
    await ensureBelongsToCompany('roles', payload.roleId, companyId, 'role');
  }
  if (payload.departmentId !== undefined) {
    await ensureBelongsToCompany('departments', payload.departmentId, companyId, 'department');
  }
  if (payload.managerId !== undefined) {
    await ensureBelongsToCompany('users', payload.managerId, companyId, 'reporting manager');
  }
  if (payload.shiftId !== undefined) {
    await ensureBelongsToCompany('shifts', payload.shiftId, companyId, 'shift');
  }
  if (payload.weekoffPolicyId !== undefined) {
    await ensureBelongsToCompany('weekoff_policies', payload.weekoffPolicyId, companyId, 'week-off policy');
  }

  const isCurrentlyActiveAdmin =
    current.status === 'active' && current.role_name.toUpperCase() === ROLE_NAMES.SUPER_ADMIN;
  const removesAdminRole = payload.roleId !== undefined && Number(payload.roleId) !== Number(current.role_id);
  const deactivatesAdmin = payload.status === 'inactive';

  if (isCurrentlyActiveAdmin && (removesAdminRole || deactivatesAdmin)) {
    const adminCount = await countActiveSuperAdmins(companyId);
    if (adminCount <= 1) {
      throw new AppError('At least one active SUPER ADMIN is required in the company.', 400, 'LAST_SUPER_ADMIN');
    }
  }

  const fields = [];
  const values = [];
  const pushField = (column, value) => {
    values.push(value);
    fields.push(`${column} = $${values.length}`);
  };

  if (payload.name !== undefined) pushField('name', payload.name);
  if (payload.email !== undefined) pushField('email', payload.email);
  if (payload.password !== undefined) {
    const passwordHash = await bcrypt.hash(payload.password, 12);
    pushField('password_hash', passwordHash);
  }
  if (payload.employeeCode !== undefined) pushField('employee_code', payload.employeeCode);
  if (payload.roleId !== undefined) pushField('role_id', payload.roleId);
  if (payload.departmentId !== undefined) pushField('department_id', payload.departmentId);
  if (payload.managerId !== undefined) pushField('manager_1_id', payload.managerId);
  if (payload.doj !== undefined) pushField('doj', payload.doj);
  if (payload.status !== undefined) pushField('status', payload.status);
  if (payload.isScreenshotUser !== undefined) {
    pushField('is_screenshot_user', Boolean(payload.isScreenshotUser));
  }
  if (payload.workMode !== undefined) {
    pushField('work_mode', payload.workMode);
  }
  if (payload.isMobileAttendanceEnabled !== undefined) {
    pushField('is_mobile_attendance_enabled', Boolean(payload.isMobileAttendanceEnabled));
  }
  if (payload.shiftId !== undefined) {
    pushField('shift_id', payload.shiftId || null);
  }
  if (payload.weekoffPolicyId !== undefined) {
    pushField('weekoff_policy_id', payload.weekoffPolicyId || null);
  }

  if (fields.length > 0) {
    pushField('updated_at', new Date());
    values.push(userId, companyId);
    await query(
      `UPDATE users SET ${fields.join(', ')}
       WHERE id = $${values.length - 1} AND company_id = $${values.length}`,
      values
    );
  }

  const users = await listUsers(companyId);
  return users.find((u) => u.id === Number(userId));
}

async function deleteUser(companyId, actorId, userId) {
  if (Number(userId) === Number(actorId)) {
    throw new AppError('You cannot delete your own account.', 400, 'SELF_DELETE');
  }

  const targetRes = await query(
    `SELECT u.id, u.status, r.name AS role_name
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     WHERE u.id = $1 AND u.company_id = $2
     LIMIT 1`,
    [userId, companyId]
  );
  const target = targetRes.rows[0];
  if (!target) {
    throw new AppError('Employee not found.', 404, 'NOT_FOUND');
  }

  if (target.status === 'active' && target.role_name.toUpperCase() === ROLE_NAMES.SUPER_ADMIN) {
    const adminCount = await countActiveSuperAdmins(companyId);
    if (adminCount <= 1) {
      throw new AppError('Cannot delete the only active SUPER ADMIN in the company.', 400, 'LAST_SUPER_ADMIN');
    }
  }

  await query('DELETE FROM users WHERE id = $1 AND company_id = $2', [userId, companyId]);
  return { id: Number(userId) };
}

module.exports = {
  listUsers,
  listRoles,
  createUser,
  updateUser,
  deleteUser,
};
