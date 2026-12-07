const bcrypt = require('bcryptjs');
const { query, withTransaction } = require('../config/db');
const { DEFAULT_ROLES, ROLE_NAMES } = require('../constants/roles');
const AppError = require('../utils/AppError');
const { signAccessToken } = require('../utils/jwt');

function toSlug(text) {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || 'company'}-${suffix}`;
}

function currentFinancialYear() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1..12
  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;
  return {
    name: `FY ${startYear}-${String(endYear).slice(-2)}`,
    startDate: `${startYear}-04-01`,
    endDate: `${endYear}-03-31`,
  };
}

function formatAuthUser(row) {
  return {
    id: row.id,
    companyId: row.company_id,
    companyName: row.company_name,
    companySlug: row.company_slug,
    roleId: row.role_id,
    roleName: row.role_name,
    permissions: row.permissions || {},
    departmentId: row.department_id,
    managerId: row.manager_1_id,
    employeeCode: row.employee_code,
    name: row.name,
    email: row.email,
    dob: row.dob || null,
    doj: row.doj,
    isScreenshotUser: Boolean(row.is_screenshot_user),
  };
}

async function registerCompany({ companyName, name, email, password, phone }) {
  const existing = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1', [email]);
  if (existing.rows.length > 0) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const fy = currentFinancialYear();

  const created = await withTransaction(async (client) => {
    const companyRes = await client.query(
      `INSERT INTO companies (name, slug, email, phone)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, slug`,
      [companyName, toSlug(companyName), email, phone || null]
    );
    const company = companyRes.rows[0];

    let superAdminRole = null;
    for (const roleDef of DEFAULT_ROLES) {
      const roleRes = await client.query(
        `INSERT INTO roles (company_id, name, is_system, permissions)
         VALUES ($1, $2, $3, $4::jsonb)
         RETURNING id, name, permissions`,
        [company.id, roleDef.name, roleDef.isSystem, JSON.stringify(roleDef.permissions)]
      );
      if (roleDef.name === ROLE_NAMES.SUPER_ADMIN) {
        superAdminRole = roleRes.rows[0];
      }
    }

    await client.query(
      `INSERT INTO departments (company_id, name) VALUES ($1, $2)`,
      [company.id, 'General']
    );

    await client.query(
      `INSERT INTO financial_years (company_id, name, start_date, end_date, is_active)
       VALUES ($1, $2, $3, $4, TRUE)`,
      [company.id, fy.name, fy.startDate, fy.endDate]
    );

    await client.query(
      `INSERT INTO leave_withdraw_settings (
         company_id, allow_user_withdraw, withdraw_mode, user_withdraw_before_days, admin_withdraw_past_days
       )
       VALUES ($1, TRUE, 'approval_required', 1, 30)
       ON CONFLICT (company_id) DO NOTHING`,
      [company.id]
    );

    const userRes = await client.query(
      `INSERT INTO users (company_id, role_id, employee_code, name, email, password_hash, is_screenshot_user)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE)
       RETURNING id, company_id, role_id, department_id, manager_1_id, employee_code, name, email, is_screenshot_user,
                 TO_CHAR(dob, 'YYYY-MM-DD') AS dob,
                 TO_CHAR(doj, 'YYYY-MM-DD') AS doj`,
      [company.id, superAdminRole.id, 'EMP-001', name, email, passwordHash]
    );

    const user = userRes.rows[0];
    return {
      ...user,
      role_name: superAdminRole.name,
      permissions: superAdminRole.permissions,
      company_name: company.name,
      company_slug: company.slug,
    };
  });

  const token = signAccessToken({
    userId: created.id,
    companyId: created.company_id,
    roleId: created.role_id,
  });

  return {
    token,
    user: formatAuthUser(created),
  };
}

async function login({ email, password }) {
  const result = await query(
    `SELECT u.id, u.company_id, u.role_id, u.department_id, u.manager_1_id,
            u.employee_code, u.name, u.email, u.password_hash,
            TO_CHAR(u.dob, 'YYYY-MM-DD') AS dob,
            TO_CHAR(u.doj, 'YYYY-MM-DD') AS doj,
            u.status, u.is_screenshot_user,
            r.name AS role_name, r.permissions,
            c.name AS company_name, c.slug AS company_slug, c.status AS company_status
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     JOIN companies c ON c.id = u.company_id
     WHERE LOWER(u.email) = LOWER($1)
     LIMIT 1`,
    [email]
  );

  const user = result.rows[0];
  if (!user) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status !== 'active' || user.company_status !== 'active') {
    throw new AppError('Your account or company is currently inactive.', 403, 'ACCOUNT_INACTIVE');
  }

  const token = signAccessToken({
    userId: user.id,
    companyId: user.company_id,
    roleId: user.role_id,
  });

  return {
    token,
    user: formatAuthUser(user),
  };
}

async function updateProfile(companyId, userId, { name, dob }) {
  const result = await query(
    `UPDATE users
     SET name = $1,
         dob = $2::date,
         updated_at = NOW()
     WHERE id = $3 AND company_id = $4 AND status = 'active'
     RETURNING id`,
    [name, dob ?? null, userId, companyId]
  );

  if (result.rows.length === 0) {
    throw new AppError('Account not found.', 404, 'NOT_FOUND');
  }

  const profile = await query(
    `SELECT u.id, u.company_id, u.role_id, u.department_id, u.manager_1_id,
            u.employee_code, u.name, u.email,
            TO_CHAR(u.dob, 'YYYY-MM-DD') AS dob,
            TO_CHAR(u.doj, 'YYYY-MM-DD') AS doj,
            u.is_screenshot_user,
            r.name AS role_name, r.permissions,
            c.name AS company_name, c.slug AS company_slug
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     JOIN companies c ON c.id = u.company_id
     WHERE u.id = $1 AND u.company_id = $2
     LIMIT 1`,
    [userId, companyId]
  );

  return formatAuthUser(profile.rows[0]);
}

module.exports = {
  registerCompany,
  login,
  updateProfile,
};
