const { query } = require('../config/db');
const env = require('../config/env');
const { ROLE_NAMES } = require('../constants/roles');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/jwt');

function extractProjectKey(req) {
  return String(req.headers.key || req.headers.Key || '').trim();
}

function extractRawOrBearerToken(req) {
  const header = String(req.headers.authorization || '').trim();
  if (header.toLowerCase().startsWith('bearer ')) {
    return header.slice(7).trim();
  }
  if (header) {
    return header;
  }
  return '';
}

const verifyDesktopKey = (req, _res, next) => {
  const key = extractProjectKey(req);
  if (!key || key !== env.projectKey) {
    return next(new AppError('Invalid project key.', 401, 'INVALID_PROJECT_KEY'));
  }
  return next();
};

/**
 * Authenticates desktop agent requests that pass raw JWT or Bearer JWT in Authorization.
 */
const authenticateDesktop = asyncHandler(async (req, _res, next) => {
  const key = extractProjectKey(req);
  if (!key || key !== env.projectKey) {
    throw new AppError('Invalid project key.', 401, 'INVALID_PROJECT_KEY');
  }

  const token = extractRawOrBearerToken(req);
  if (!token) {
    throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    throw new AppError('Invalid or expired session token.', 401, 'INVALID_TOKEN');
  }

  const result = await query(
    `SELECT u.id, u.company_id, u.role_id, u.department_id, u.manager_1_id,
            u.employee_code, u.name, u.email, u.status, u.is_screenshot_user,
            r.name AS role_name, r.permissions,
            c.name AS company_name, c.slug AS company_slug, c.status AS company_status
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     JOIN companies c ON c.id = u.company_id
     WHERE u.id = $1 AND u.company_id = $2
     LIMIT 1`,
    [decoded.userId, decoded.companyId]
  );

  const user = result.rows[0];
  if (!user || user.status !== 'active' || user.company_status !== 'active') {
    throw new AppError('Account is inactive or not found.', 401, 'ACCOUNT_INACTIVE');
  }

  req.user = {
    id: user.id,
    companyId: user.company_id,
    roleId: user.role_id,
    roleName: user.role_name,
    permissions: user.permissions || {},
    departmentId: user.department_id,
    managerId: user.manager_1_id,
    employeeCode: user.employee_code,
    name: user.name,
    email: user.email,
    isScreenshotUser: Boolean(user.is_screenshot_user),
    companyName: user.company_name,
    companySlug: user.company_slug,
  };

  next();
});

/**
 * Authenticates web portal requests via Bearer header or ?token= query param for <img> image loading.
 */
const authenticateImageStream = asyncHandler(async (req, _res, next) => {
  const token =
    extractRawOrBearerToken(req) || String(req.query.token || '').trim();

  if (!token) {
    throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    throw new AppError('Invalid or expired session token.', 401, 'INVALID_TOKEN');
  }

  const result = await query(
    `SELECT u.id, u.company_id, u.role_id, u.status, u.is_screenshot_user,
            r.name AS role_name, r.permissions,
            c.status AS company_status
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     JOIN companies c ON c.id = u.company_id
     WHERE u.id = $1 AND u.company_id = $2
     LIMIT 1`,
    [decoded.userId, decoded.companyId]
  );

  const user = result.rows[0];
  if (!user || user.status !== 'active' || user.company_status !== 'active') {
    throw new AppError('Account is inactive or not found.', 401, 'ACCOUNT_INACTIVE');
  }

  req.user = {
    id: user.id,
    companyId: user.company_id,
    roleId: user.role_id,
    roleName: user.role_name,
    permissions: user.permissions || {},
    isScreenshotUser: Boolean(user.is_screenshot_user),
    isSuperAdmin: user.role_name === ROLE_NAMES.SUPER_ADMIN,
  };

  next();
});

module.exports = {
  verifyDesktopKey,
  authenticateDesktop,
  authenticateImageStream,
};
