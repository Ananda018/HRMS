const { query } = require('../config/db');
const AppError = require('../utils/AppError');

async function listDepartments(companyId) {
  const result = await query(
    `SELECT d.id, d.name, d.status, d.created_at,
            COUNT(u.id)::int AS employee_count
     FROM departments d
     LEFT JOIN users u ON u.department_id = d.id AND u.company_id = d.company_id
     WHERE d.company_id = $1
     GROUP BY d.id
     ORDER BY d.name ASC`,
    [companyId]
  );
  return result.rows.map((r) => ({
    id: Number(r.id),
    name: r.name,
    status: r.status || 'active',
    employeeCount: Number(r.employee_count) || 0,
    created_at: r.created_at,
  }));
}

async function createDepartment(companyId, { name }) {
  const dup = await query(
    'SELECT id FROM departments WHERE company_id = $1 AND LOWER(name) = LOWER($2) LIMIT 1',
    [companyId, name]
  );
  if (dup.rows.length > 0) {
    throw new AppError('A department with this name already exists.', 409, 'DEPARTMENT_EXISTS');
  }

  const result = await query(
    `INSERT INTO departments (company_id, name)
     VALUES ($1, $2)
     RETURNING id`,
    [companyId, name]
  );

  const list = await listDepartments(companyId);
  return list.find((d) => d.id === Number(result.rows[0].id));
}

async function updateDepartment(companyId, id, payload) {
  const currentRes = await query(
    'SELECT id, name, status FROM departments WHERE id = $1 AND company_id = $2 LIMIT 1',
    [id, companyId]
  );
  if (currentRes.rows.length === 0) {
    throw new AppError('Department not found.', 404, 'NOT_FOUND');
  }

  if (payload.name) {
    const dup = await query(
      'SELECT id FROM departments WHERE company_id = $1 AND LOWER(name) = LOWER($2) AND id <> $3 LIMIT 1',
      [companyId, payload.name, id]
    );
    if (dup.rows.length > 0) {
      throw new AppError('Another department already uses this name.', 409, 'DEPARTMENT_EXISTS');
    }
  }

  const fields = [];
  const values = [];
  const push = (col, val) => {
    values.push(val);
    fields.push(`${col} = $${values.length}`);
  };

  if (payload.name !== undefined) push('name', payload.name);
  if (payload.status !== undefined) push('status', payload.status);

  if (fields.length > 0) {
    values.push(id, companyId);
    await query(
      `UPDATE departments SET ${fields.join(', ')}
       WHERE id = $${values.length - 1} AND company_id = $${values.length}`,
      values
    );
  }

  const list = await listDepartments(companyId);
  return list.find((d) => d.id === Number(id));
}

async function deleteDepartment(companyId, id) {
  const currentRes = await query(
    'SELECT id FROM departments WHERE id = $1 AND company_id = $2 LIMIT 1',
    [id, companyId]
  );
  if (currentRes.rows.length === 0) {
    throw new AppError('Department not found.', 404, 'NOT_FOUND');
  }

  await query(
    'UPDATE users SET department_id = NULL WHERE company_id = $1 AND department_id = $2',
    [companyId, id]
  );
  await query('DELETE FROM departments WHERE id = $1 AND company_id = $2', [id, companyId]);
  return { id: Number(id) };
}

module.exports = {
  listDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
};
