const { query } = require('../config/db');
const { ROLE_NAMES } = require('../constants/roles');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/jwt');

const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  }

  const token = header.slice(7).trim();
  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch {
    throw new AppError('Invalid or expired session token.', 401, 'INVALID_TOKEN');
  }

  const result = await query(
    `SELECT u.id, u.company_id, u.role_id, u.department_id, u.manager_1_id,
            u.employee_code, u.name, u.email,
            TO_CHAR(u.dob, 'YYYY-MM-DD') AS dob,
            TO_CHAR(u.doj, 'YYYY-MM-DD') AS doj,
            u.status, u.is_screenshot_user,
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
    dob: user.dob,
    doj: user.doj,
    isScreenshotUser: Boolean(user.is_screenshot_user),
    companyName: user.company_name,
    companySlug: user.company_slug,
  };

  next();
});

/**
 * Checks whether the authenticated user holds a specific module+action grant.
 * SUPER ADMIN always has full access within their company.
 */
const authorize = (moduleKey, actionKey) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
  }

  if (req.user.roleName === ROLE_NAMES.SUPER_ADMIN) {
    return next();
  }

  const moduleActions = req.user.permissions?.[moduleKey];
  if (Array.isArray(moduleActions) && moduleActions.includes(actionKey)) {
    return next();
  }

  return next(new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN'));
};

const authorizeAny = (moduleKey, actionKeys = []) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
  }

  if (req.user.roleName === ROLE_NAMES.SUPER_ADMIN) {
    return next();
  }

  const moduleActions = req.user.permissions?.[moduleKey];
  if (Array.isArray(moduleActions) && actionKeys.some((k) => moduleActions.includes(k))) {
    return next();
  }

  return next(new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN'));
};

module.exports = {
  authenticate,
  authorize,
  authorizeAny,
};
