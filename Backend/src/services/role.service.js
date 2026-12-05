const { query } = require('../config/db');
const { PERMISSION_CATALOG, ROLE_NAMES } = require('../constants/roles');
const AppError = require('../utils/AppError');

function formatRole(row) {
  return {
    id: row.id,
    companyId: row.company_id,
    name: row.name,
    isSystem: Boolean(row.is_system),
    permissions: row.permissions || {},
    assignedUsersCount: Number(row.assigned_users_count || 0),
    createdAt: row.created_at,
  };
}

async function listRoles(companyId) {
  const result = await query(
    `SELECT r.id, r.company_id, r.name, r.is_system, r.permissions, r.created_at,
            COUNT(u.id)::int AS assigned_users_count
     FROM roles r
     LEFT JOIN users u ON u.role_id = r.id AND u.company_id = r.company_id
     WHERE r.company_id = $1
     GROUP BY r.id
     ORDER BY r.is_system DESC, r.id ASC`,
    [companyId]
  );

  return {
    roles: result.rows.map(formatRole),
    catalog: PERMISSION_CATALOG,
  };
}

async function findRoleOrThrow(companyId, roleId) {
  const res = await query(
    `SELECT r.id, r.company_id, r.name, r.is_system, r.permissions, r.created_at,
            COUNT(u.id)::int AS assigned_users_count
     FROM roles r
     LEFT JOIN users u ON u.role_id = r.id AND u.company_id = r.company_id
     WHERE r.id = $1 AND r.company_id = $2
     GROUP BY r.id
     LIMIT 1`,
    [roleId, companyId]
  );

  if (res.rows.length === 0) {
    throw new AppError('Role not found.', 404, 'NOT_FOUND');
  }

  return res.rows[0];
}

async function createRole(companyId, { name, permissions }) {
  const duplicate = await query(
    'SELECT id FROM roles WHERE company_id = $1 AND LOWER(name) = LOWER($2) LIMIT 1',
    [companyId, name]
  );
  if (duplicate.rows.length > 0) {
    throw new AppError(`A role named "${name}" already exists.`, 409, 'DUPLICATE_ROLE');
  }

  const inserted = await query(
    `INSERT INTO roles (company_id, name, is_system, permissions)
     VALUES ($1, $2, FALSE, $3::jsonb)
     RETURNING id, company_id, name, is_system, permissions, created_at`,
    [companyId, name, JSON.stringify(permissions || {})]
  );

  return formatRole({ ...inserted.rows[0], assigned_users_count: 0 });
}

async function updateRole(companyId, roleId, payload) {
  const existing = await findRoleOrThrow(companyId, roleId);

  if (existing.name.toUpperCase() === ROLE_NAMES.SUPER_ADMIN) {
    throw new AppError('The SUPER ADMIN role cannot be modified.', 400, 'SYSTEM_ROLE_LOCKED');
  }

  if (existing.is_system && payload.name && payload.name !== existing.name) {
    throw new AppError('Default system role names cannot be renamed.', 400, 'SYSTEM_ROLE_LOCKED');
  }

  if (payload.name && payload.name.toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = await query(
      'SELECT id FROM roles WHERE company_id = $1 AND LOWER(name) = LOWER($2) AND id <> $3 LIMIT 1',
      [companyId, payload.name, roleId]
    );
    if (duplicate.rows.length > 0) {
      throw new AppError(`A role named "${payload.name}" already exists.`, 409, 'DUPLICATE_ROLE');
    }
  }

  const nextName = payload.name !== undefined ? payload.name : existing.name;
  const nextPermissions = payload.permissions !== undefined ? payload.permissions : existing.permissions;

  const updated = await query(
    `UPDATE roles
     SET name = $1, permissions = $2::jsonb
     WHERE id = $3 AND company_id = $4
     RETURNING id, company_id, name, is_system, permissions, created_at`,
    [nextName, JSON.stringify(nextPermissions || {}), roleId, companyId]
  );

  return formatRole({
    ...updated.rows[0],
    assigned_users_count: existing.assigned_users_count,
  });
}

async function deleteRole(companyId, roleId) {
  const existing = await findRoleOrThrow(companyId, roleId);

  if (existing.name.toUpperCase() === ROLE_NAMES.SUPER_ADMIN) {
    throw new AppError('The SUPER ADMIN role cannot be deleted.', 400, 'SYSTEM_ROLE_LOCKED');
  }

  if (Number(existing.assigned_users_count) > 0) {
    throw new AppError(
      `Cannot delete: ${existing.assigned_users_count} employee(s) are assigned this role. Reassign them first.`,
      409,
      'ROLE_IN_USE'
    );
  }

  await query('DELETE FROM roles WHERE id = $1 AND company_id = $2', [roleId, companyId]);
  return { id: Number(roleId) };
}

module.exports = {
  listRoles,
  createRole,
  updateRole,
  deleteRole,
};
