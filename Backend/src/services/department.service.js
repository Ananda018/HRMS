const { query } = require('../config/db');

async function listDepartments(companyId) {
  const result = await query(
    `SELECT id, name, status, created_at
     FROM departments
     WHERE company_id = $1
     ORDER BY name ASC`,
    [companyId]
  );
  return result.rows;
}

async function createDepartment(companyId, { name }) {
  const result = await query(
    `INSERT INTO departments (company_id, name)
     VALUES ($1, $2)
     RETURNING id, name, status, created_at`,
    [companyId, name]
  );
  return result.rows[0];
}

module.exports = {
  listDepartments,
  createDepartment,
};
