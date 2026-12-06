const { query } = require('../config/db');
const AppError = require('../utils/AppError');

const formatProjectStatus = (r) => ({
  id: r.id,
  companyId: r.company_id,
  name: r.name,
  sortOrder: r.sort_order,
  status: r.status,
  createdAt: r.created_at,
});

const formatEffortType = (r) => ({
  id: r.id,
  companyId: r.company_id,
  name: r.name,
  status: r.status,
  createdAt: r.created_at,
});

const formatWorkStatus = (r) => ({
  id: r.id,
  companyId: r.company_id,
  name: r.name,
  backgroundColor: r.background_color,
  borderColor: r.border_color,
  isSchedule: Boolean(r.is_schedule),
  isReassign: Boolean(r.is_reassign),
  status: r.status,
  createdAt: r.created_at,
});

async function getAllDropdownMasters(companyId) {
  const [psRes, etRes, wsRes, clientsRes, projectsRes] = await Promise.all([
    query(
      `SELECT id, company_id, name, sort_order, status, created_at
       FROM project_statuses
       WHERE company_id = $1 AND status = 'active'
       ORDER BY sort_order ASC, name ASC`,
      [companyId]
    ),
    query(
      `SELECT id, company_id, name, status, created_at
       FROM effort_types
       WHERE company_id = $1 AND status = 'active'
       ORDER BY name ASC`,
      [companyId]
    ),
    query(
      `SELECT id, company_id, name, background_color, border_color, is_schedule, is_reassign, status, created_at
       FROM work_statuses
       WHERE company_id = $1 AND status = 'active'
       ORDER BY id ASC`,
      [companyId]
    ),
    query(
      `SELECT id, name, company_name
       FROM clients
       WHERE company_id = $1 AND status = 'active'
       ORDER BY name ASC`,
      [companyId]
    ),
    query(
      `SELECT p.id, p.name, p.project_time_type, p.estimated_hours, p.hour_month, p.billable,
              ps.name AS status_name,
              c.name AS client_name,
              c.company_name AS client_company
       FROM projects p
       LEFT JOIN project_statuses ps ON ps.id = p.status_id
       LEFT JOIN clients c ON c.id = p.client_id
       WHERE p.company_id = $1 AND p.active = 0
         AND COALESCE(LOWER(TRIM(ps.name)), '') <> 'closed'
       ORDER BY TRIM(p.name) ASC`,
      [companyId]
    ),
  ]);

  return {
    projectStatuses: psRes.rows.map(formatProjectStatus),
    effortTypes: etRes.rows.map(formatEffortType),
    workStatuses: wsRes.rows.map(formatWorkStatus),
    clients: clientsRes.rows.map((c) => ({
      id: c.id,
      name: c.name,
      companyName: c.company_name || '',
    })),
    projects: projectsRes.rows.map((p) => ({
      id: p.id,
      name: p.name,
      projectTimeType: p.project_time_type,
      estimatedHours: Number(p.estimated_hours || 0),
      hourMonth: Number(p.hour_month || 0),
      billable: p.billable,
      statusName: p.status_name || 'Active',
      clientName: p.client_name || '',
      clientCompany: p.client_company || '',
    })),
  };
}

// ── Project Statuses ────────────────────────────────────────────────────────
async function listProjectStatuses(companyId) {
  const res = await query(
    `SELECT id, company_id, name, sort_order, status, created_at
     FROM project_statuses
     WHERE company_id = $1
     ORDER BY sort_order ASC, name ASC`,
    [companyId]
  );
  return res.rows.map(formatProjectStatus);
}

async function createProjectStatus(companyId, { name, sortOrder = 0, status = 'active' }) {
  try {
    const res = await query(
      `INSERT INTO project_statuses (company_id, name, sort_order, status)
       VALUES ($1, $2, $3, $4)
       RETURNING id, company_id, name, sort_order, status, created_at`,
      [companyId, name, sortOrder, status]
    );
    return formatProjectStatus(res.rows[0]);
  } catch (err) {
    if (err.code === '23505') throw new AppError('Project status already exists.', 409, 'DUPLICATE');
    throw err;
  }
}

async function updateProjectStatus(companyId, id, payload) {
  const fields = [];
  const params = [];
  if (payload.name !== undefined) {
    params.push(payload.name);
    fields.push(`name = $${params.length}`);
  }
  if (payload.sortOrder !== undefined) {
    params.push(payload.sortOrder);
    fields.push(`sort_order = $${params.length}`);
  }
  if (payload.status !== undefined) {
    params.push(payload.status);
    fields.push(`status = $${params.length}`);
  }
  if (fields.length === 0) throw new AppError('No fields to update.', 400, 'EMPTY_UPDATE');

  params.push(id, companyId);
  try {
    const res = await query(
      `UPDATE project_statuses SET ${fields.join(', ')}
       WHERE id = $${params.length - 1} AND company_id = $${params.length}
       RETURNING id, company_id, name, sort_order, status, created_at`,
      params
    );
    if (res.rows.length === 0) throw new AppError('Project status not found.', 404, 'NOT_FOUND');
    return formatProjectStatus(res.rows[0]);
  } catch (err) {
    if (err.code === '23505') throw new AppError('Project status already exists.', 409, 'DUPLICATE');
    throw err;
  }
}

async function deleteProjectStatus(companyId, id) {
  const res = await query(
    `DELETE FROM project_statuses WHERE id = $1 AND company_id = $2 RETURNING id`,
    [id, companyId]
  );
  if (res.rows.length === 0) throw new AppError('Project status not found.', 404, 'NOT_FOUND');
  return { deletedId: Number(id) };
}

// ── Effort Types ────────────────────────────────────────────────────────────
async function listEffortTypes(companyId) {
  const res = await query(
    `SELECT id, company_id, name, status, created_at
     FROM effort_types
     WHERE company_id = $1
     ORDER BY name ASC`,
    [companyId]
  );
  return res.rows.map(formatEffortType);
}

async function createEffortType(companyId, { name, status = 'active' }) {
  try {
    const res = await query(
      `INSERT INTO effort_types (company_id, name, status)
       VALUES ($1, $2, $3)
       RETURNING id, company_id, name, status, created_at`,
      [companyId, name, status]
    );
    return formatEffortType(res.rows[0]);
  } catch (err) {
    if (err.code === '23505') throw new AppError('Effort type already exists.', 409, 'DUPLICATE');
    throw err;
  }
}

async function updateEffortType(companyId, id, payload) {
  const fields = [];
  const params = [];
  if (payload.name !== undefined) {
    params.push(payload.name);
    fields.push(`name = $${params.length}`);
  }
  if (payload.status !== undefined) {
    params.push(payload.status);
    fields.push(`status = $${params.length}`);
  }
  if (fields.length === 0) throw new AppError('No fields to update.', 400, 'EMPTY_UPDATE');

  params.push(id, companyId);
  try {
    const res = await query(
      `UPDATE effort_types SET ${fields.join(', ')}
       WHERE id = $${params.length - 1} AND company_id = $${params.length}
       RETURNING id, company_id, name, status, created_at`,
      params
    );
    if (res.rows.length === 0) throw new AppError('Effort type not found.', 404, 'NOT_FOUND');
    return formatEffortType(res.rows[0]);
  } catch (err) {
    if (err.code === '23505') throw new AppError('Effort type already exists.', 409, 'DUPLICATE');
    throw err;
  }
}

async function deleteEffortType(companyId, id) {
  const res = await query(
    `DELETE FROM effort_types WHERE id = $1 AND company_id = $2 RETURNING id`,
    [id, companyId]
  );
  if (res.rows.length === 0) throw new AppError('Effort type not found.', 404, 'NOT_FOUND');
  return { deletedId: Number(id) };
}

// ── Work Statuses ───────────────────────────────────────────────────────────
async function listWorkStatuses(companyId) {
  const res = await query(
    `SELECT id, company_id, name, background_color, border_color, is_schedule, is_reassign, status, created_at
     FROM work_statuses
     WHERE company_id = $1
     ORDER BY id ASC`,
    [companyId]
  );
  return res.rows.map(formatWorkStatus);
}

async function createWorkStatus(companyId, payload) {
  try {
    const res = await query(
      `INSERT INTO work_statuses (company_id, name, background_color, border_color, is_schedule, is_reassign, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, company_id, name, background_color, border_color, is_schedule, is_reassign, status, created_at`,
      [
        companyId,
        payload.name,
        payload.backgroundColor || '#ffffff',
        payload.borderColor || '#dfe3ee',
        payload.isSchedule ?? true,
        payload.isReassign ?? false,
        payload.status || 'active',
      ]
    );
    return formatWorkStatus(res.rows[0]);
  } catch (err) {
    if (err.code === '23505') throw new AppError('Work status already exists.', 409, 'DUPLICATE');
    throw err;
  }
}

async function updateWorkStatus(companyId, id, payload) {
  const fields = [];
  const params = [];
  const map = {
    name: 'name',
    backgroundColor: 'background_color',
    borderColor: 'border_color',
    isSchedule: 'is_schedule',
    isReassign: 'is_reassign',
    status: 'status',
  };
  for (const [key, col] of Object.entries(map)) {
    if (payload[key] !== undefined) {
      params.push(payload[key]);
      fields.push(`${col} = $${params.length}`);
    }
  }
  if (fields.length === 0) throw new AppError('No fields to update.', 400, 'EMPTY_UPDATE');

  params.push(id, companyId);
  try {
    const res = await query(
      `UPDATE work_statuses SET ${fields.join(', ')}
       WHERE id = $${params.length - 1} AND company_id = $${params.length}
       RETURNING id, company_id, name, background_color, border_color, is_schedule, is_reassign, status, created_at`,
      params
    );
    if (res.rows.length === 0) throw new AppError('Work status not found.', 404, 'NOT_FOUND');
    return formatWorkStatus(res.rows[0]);
  } catch (err) {
    if (err.code === '23505') throw new AppError('Work status already exists.', 409, 'DUPLICATE');
    throw err;
  }
}

async function deleteWorkStatus(companyId, id) {
  const res = await query(
    `DELETE FROM work_statuses WHERE id = $1 AND company_id = $2 RETURNING id`,
    [id, companyId]
  );
  if (res.rows.length === 0) throw new AppError('Work status not found.', 404, 'NOT_FOUND');
  return { deletedId: Number(id) };
}

module.exports = {
  getAllDropdownMasters,
  listProjectStatuses,
  createProjectStatus,
  updateProjectStatus,
  deleteProjectStatus,
  listEffortTypes,
  createEffortType,
  updateEffortType,
  deleteEffortType,
  listWorkStatuses,
  createWorkStatus,
  updateWorkStatus,
  deleteWorkStatus,
};
