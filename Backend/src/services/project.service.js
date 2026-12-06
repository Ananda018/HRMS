const { query } = require('../config/db');
const AppError = require('../utils/AppError');

function formatMinutesHHMM(totalMinutes) {
  const safe = Math.max(0, Number(totalMinutes || 0));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

function resolveMonth(monthParam) {
  const today = new Date();
  const fallback = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const valid = /^\d{4}-\d{2}$/.test(monthParam || '') ? monthParam : fallback;
  const [year, month] = valid.split('-').map(Number);
  const startDt = new Date(Date.UTC(year, month - 1, 1));
  const endDt = new Date(Date.UTC(year, month, 0));
  const prevDt = new Date(Date.UTC(year, month - 2, 1));
  const nextDt = new Date(Date.UTC(year, month, 1));
  const monthStart = startDt.toISOString().slice(0, 10);
  const monthEnd = endDt.toISOString().slice(0, 10);
  const prevMonth = prevDt.toISOString().slice(0, 7);
  const nextMonth = nextDt.toISOString().slice(0, 7);
  const label = startDt.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return {
    month: valid,
    monthStart,
    monthEnd,
    prevMonth,
    nextMonth,
    isCurrent: valid === fallback,
    label,
  };
}

function formatProject(r) {
  return {
    id: r.id,
    companyId: r.company_id,
    name: r.name,
    description: r.description || '',
    assignedBy: r.assigned_by,
    assignedByName: r.assigned_by_name || '',
    statusId: r.status_id,
    statusName: r.status_name || 'Active',
    type: r.type || 'Own',
    clientId: r.client_id,
    clientName: r.client_name || '',
    clientCompany: r.client_company || '',
    projectTimeType: r.project_time_type || 'Onetime',
    estimatedHours: Number(r.estimated_hours || 0),
    hourMonth: Number(r.hour_month || 0),
    startDate: r.start_date ? String(r.start_date).slice(0, 10) : '',
    deadline: r.deadline ? String(r.deadline).slice(0, 10) : '',
    parentId: r.parent_id,
    parentName: r.parent_name || '',
    spocId: r.spoc_id,
    spocName: r.spoc_name || '',
    temporaryUrl: r.temporary_url || '',
    permanentUrl: r.permanent_url || '',
    billable: Number(r.billable || 2),
    active: Number(r.active || 0),
    currentMonthBooking: formatMinutesHHMM(r.month_booked_minutes || 0),
    totalBooked: formatMinutesHHMM(r.total_booked_minutes || 0),
    taskCount: Number(r.task_count || 0),
    completedTaskCount: Number(r.completed_task_count || 0),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function formatProjectTask(r) {
  return {
    id: r.id,
    companyId: r.company_id,
    projectId: r.project_id,
    title: r.title,
    description: r.description || '',
    startDate: r.start_date ? String(r.start_date).slice(0, 10) : null,
    dueDate: r.due_date ? String(r.due_date).slice(0, 10) : null,
    estimatedHour: r.estimated_hour !== null && r.estimated_hour !== undefined ? Number(r.estimated_hour) : null,
    estimatedMin: r.estimated_min !== null && r.estimated_min !== undefined ? Number(r.estimated_min) : null,
    assignedTo: r.assigned_to || null,
    assignedToName: r.assigned_to_name || null,
    isRecurring: Boolean(r.is_recurring),
    status: Number(r.status || 1),
    sortOrder: Number(r.sort_order || 0),
    isActive: Boolean(r.is_active),
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

async function listProjects(companyId, filters = {}) {
  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const monthEndDt = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 0));
  const monthEnd = monthEndDt.toISOString().slice(0, 10);

  const conditions = ['p.company_id = $1', 'p.active <> 3'];
  const params = [companyId];

  if (filters.statusId) {
    params.push(Number(filters.statusId));
    conditions.push(`p.status_id = $${params.length}`);
  }
  if (filters.type) {
    params.push(filters.type);
    conditions.push(`p.type = $${params.length}`);
  }
  if (filters.active !== undefined && filters.active !== '') {
    params.push(Number(filters.active));
    conditions.push(`p.active = $${params.length}`);
  }

  params.push(monthStart, monthEnd);
  const msIdx = params.length - 1;
  const meIdx = params.length;

  const res = await query(
    `SELECT p.*,
            ps.name AS status_name,
            c.name AS client_name,
            c.company_name AS client_company,
            sp.name AS spoc_name,
            ab.name AS assigned_by_name,
            par.name AS parent_name,
            COALESCE(eff.total_mins, 0) AS total_booked_minutes,
            COALESCE(eff.month_mins, 0) AS month_booked_minutes,
            COALESCE(pt.total_tasks, 0) AS task_count,
            COALESCE(pt.done_tasks, 0) AS completed_task_count
     FROM projects p
     LEFT JOIN project_statuses ps ON ps.id = p.status_id
     LEFT JOIN clients c ON c.id = p.client_id
     LEFT JOIN users sp ON sp.id = p.spoc_id
     LEFT JOIN users ab ON ab.id = p.assigned_by
     LEFT JOIN projects par ON par.id = p.parent_id
     LEFT JOIN (
       SELECT project_id,
              SUM((hour * 60) + min) AS total_mins,
              SUM(CASE WHEN date_added BETWEEN $${msIdx} AND $${meIdx} THEN (hour * 60) + min ELSE 0 END) AS month_mins
       FROM task_efforts
       WHERE company_id = $1
       GROUP BY project_id
     ) eff ON eff.project_id = p.id
     LEFT JOIN (
       SELECT project_id,
              COUNT(*) AS total_tasks,
              COUNT(*) FILTER (WHERE status = 3) AS done_tasks
       FROM project_tasks
       WHERE company_id = $1 AND is_active = TRUE
       GROUP BY project_id
     ) pt ON pt.project_id = p.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY p.active ASC, TRIM(p.name) ASC`,
    params
  );

  return res.rows.map(formatProject);
}

async function getProjectById(companyId, projectId) {
  const projects = await listProjects(companyId);
  const found = projects.find((p) => p.id === Number(projectId));
  if (!found) throw new AppError('Project not found.', 404, 'NOT_FOUND');
  return found;
}

async function getProjectBookingInfo(companyId, projectId) {
  const projRes = await query(
    `SELECT id, name, project_time_type, estimated_hours, hour_month, billable
     FROM projects
     WHERE id = $1 AND company_id = $2 AND active <> 3`,
    [projectId, companyId]
  );
  if (projRes.rows.length === 0) throw new AppError('Project not found.', 404, 'NOT_FOUND');
  const p = projRes.rows[0];

  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const monthEnd = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 0)).toISOString().slice(0, 10);

  const effRes = await query(
    `SELECT COALESCE(SUM((hour * 60) + min), 0) AS total_mins,
            COALESCE(SUM(CASE WHEN date_added BETWEEN $3 AND $4 THEN (hour * 60) + min ELSE 0 END), 0) AS month_mins
     FROM task_efforts
     WHERE company_id = $1 AND project_id = $2`,
    [companyId, projectId, monthStart, monthEnd]
  );
  const eff = effRes.rows[0];

  const assigned =
    p.project_time_type === 'Monthlytime' ? Number(p.hour_month || 0) : Number(p.estimated_hours || 0);

  return {
    projectId: p.id,
    projectName: p.name,
    projectTimeType: p.project_time_type,
    assigned,
    currentMonthBooking: formatMinutesHHMM(eff.month_mins),
    totalBooked: formatMinutesHHMM(eff.total_mins),
  };
}

async function createProject(companyId, userId, payload) {
  const res = await query(
    `INSERT INTO projects (
       company_id, name, description, assigned_by, status_id, type, client_id,
       project_time_type, estimated_hours, hour_month, start_date, deadline,
       parent_id, spoc_id, temporary_url, permanent_url, billable, active
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
     RETURNING id`,
    [
      companyId,
      payload.name,
      payload.description || null,
      userId,
      payload.statusId,
      payload.type || 'Own',
      payload.clientId || null,
      payload.projectTimeType || 'Onetime',
      payload.estimatedHours || 0,
      payload.hourMonth || 0,
      payload.startDate || null,
      payload.deadline || null,
      payload.parentId || null,
      payload.spocId || null,
      payload.temporaryUrl || null,
      payload.permanentUrl || null,
      payload.billable || 2,
      payload.active ?? 0,
    ]
  );
  return getProjectById(companyId, res.rows[0].id);
}

async function updateProject(companyId, projectId, payload) {
  const map = {
    name: 'name',
    description: 'description',
    statusId: 'status_id',
    type: 'type',
    clientId: 'client_id',
    projectTimeType: 'project_time_type',
    estimatedHours: 'estimated_hours',
    hourMonth: 'hour_month',
    startDate: 'start_date',
    deadline: 'deadline',
    parentId: 'parent_id',
    spocId: 'spoc_id',
    temporaryUrl: 'temporary_url',
    permanentUrl: 'permanent_url',
    billable: 'billable',
    active: 'active',
  };
  const fields = [];
  const params = [];
  for (const [k, col] of Object.entries(map)) {
    if (payload[k] !== undefined) {
      params.push(payload[k] === '' ? null : payload[k]);
      fields.push(`${col} = $${params.length}`);
    }
  }
  if (fields.length === 0) throw new AppError('No fields to update.', 400, 'EMPTY_UPDATE');

  fields.push('updated_at = NOW()');
  params.push(projectId, companyId);

  const res = await query(
    `UPDATE projects SET ${fields.join(', ')}
     WHERE id = $${params.length - 1} AND company_id = $${params.length} AND active <> 3
     RETURNING id`,
    params
  );
  if (res.rows.length === 0) throw new AppError('Project not found.', 404, 'NOT_FOUND');
  return getProjectById(companyId, projectId);
}

async function deleteProject(companyId, projectId) {
  const res = await query(
    `UPDATE projects SET active = 3, updated_at = NOW()
     WHERE id = $1 AND company_id = $2 AND active <> 3
     RETURNING id`,
    [projectId, companyId]
  );
  if (res.rows.length === 0) throw new AppError('Project not found.', 404, 'NOT_FOUND');
  return { deletedId: Number(projectId) };
}

// ── Project Task Backlog ────────────────────────────────────────────────────
async function listProjectTasks(companyId, projectId, monthParam) {
  const project = await getProjectById(companyId, projectId);
  const month = resolveMonth(monthParam);

  const tasksRes = await query(
    `SELECT pt.*, u.name AS assigned_to_name
     FROM project_tasks pt
     LEFT JOIN users u ON u.id = pt.assigned_to
     WHERE pt.company_id = $1 AND pt.project_id = $2 AND pt.is_active = TRUE
       AND (pt.start_date IS NULL OR pt.start_date BETWEEN $3 AND $4)
     ORDER BY pt.sort_order ASC, pt.id ASC`,
    [companyId, projectId, month.monthStart, month.monthEnd]
  );

  const tasks = tasksRes.rows.map(formatProjectTask);
  const taskActivityMap = {};

  if (tasks.length > 0) {
    const taskIds = tasks.map((t) => t.id);
    const rangeRes = await query(
      `SELECT project_task_id,
              TO_CHAR(MIN(log_date), 'YYYY-MM-DD') AS started_date,
              TO_CHAR(MAX(log_date), 'YYYY-MM-DD') AS last_date
       FROM project_task_logs
       WHERE company_id = $1 AND project_task_id = ANY($2::int[])
       GROUP BY project_task_id`,
      [companyId, taskIds]
    );
    for (const r of rangeRes.rows) {
      taskActivityMap[r.project_task_id] = {
        startedDate: r.started_date,
        lastDate: r.last_date,
        userName: '',
      };
    }

    const latestRes = await query(
      `SELECT DISTINCT ON (ptl.project_task_id) ptl.project_task_id, u.name AS user_name
       FROM project_task_logs ptl
       LEFT JOIN users u ON u.id = ptl.user_id
       WHERE ptl.company_id = $1 AND ptl.project_task_id = ANY($2::int[])
       ORDER BY ptl.project_task_id, ptl.id DESC`,
      [companyId, taskIds]
    );
    for (const r of latestRes.rows) {
      if (taskActivityMap[r.project_task_id]) {
        taskActivityMap[r.project_task_id].userName = r.user_name || '';
      }
    }
  }

  return {
    project,
    month,
    tasks,
    taskActivityMap,
  };
}

async function getProjectTasksForDropdown(companyId, projectId, opts = {}) {
  const pid = Number(projectId);
  if (!pid) return { available: [], claimed: [] };

  const rawAsOf = opts.asOf ?? opts.as_of ?? '';
  const asOf = /^\d{4}-\d{2}-\d{2}$/.test(rawAsOf)
    ? rawAsOf
    : new Date().toISOString().slice(0, 10);
  const rawExclude = opts.excludeClaimed ?? opts.exclude_claimed;
  const rawFuture = opts.includeFuture ?? opts.include_future;
  const excludeClaimed = rawExclude === true || rawExclude === '1' || rawExclude === 'true';
  const includeFuture = rawFuture === true || rawFuture === '1' || rawFuture === 'true';

  const params = [pid, companyId, asOf];
  const conditions = [
    'pt.project_id = $1',
    'pt.company_id = $2',
    'pt.is_active = TRUE',
  ];
  if (!includeFuture) {
    conditions.push('(pt.start_date IS NULL OR pt.start_date <= $3::date)');
  }
  if (excludeClaimed) {
    conditions.push('pt.status = 1');
  }

  const availRes = await query(
    `SELECT pt.id, pt.title, pt.description,
            TO_CHAR(pt.start_date, 'YYYY-MM-DD') AS start_date,
            TO_CHAR(pt.due_date, 'YYYY-MM-DD') AS due_date,
            pt.estimated_hour, pt.estimated_min, pt.status, pt.is_recurring,
            u.name AS assigned_to_name
     FROM project_tasks pt
     LEFT JOIN users u ON u.id = pt.assigned_to
     WHERE ${conditions.join(' AND ')}
     ORDER BY CASE WHEN pt.start_date IS NOT NULL AND pt.start_date > $3::date THEN 1 ELSE 0 END,
              pt.start_date ASC NULLS FIRST, pt.sort_order ASC, pt.id ASC`,
    params
  );

  const claimedRes = await query(
    `SELECT DISTINCT ON (pt.id) pt.id, pt.title, u.name AS claimed_by_name,
            TO_CHAR(ptl.log_date, 'YYYY-MM-DD') AS log_date
     FROM project_task_logs ptl
     INNER JOIN project_tasks pt ON pt.id = ptl.project_task_id
     LEFT JOIN users u ON u.id = ptl.user_id
     WHERE ptl.company_id = $1 AND ptl.log_date = $2::date
       AND pt.project_id = $3 AND pt.company_id = $1 AND pt.is_active = TRUE
     ORDER BY pt.id, ptl.id DESC`,
    [companyId, asOf, pid]
  );

  return {
    available: availRes.rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description || '',
      startDate: r.start_date,
      dueDate: r.due_date,
      estimatedHour: r.estimated_hour,
      estimatedMin: r.estimated_min,
      assignedToName: r.assigned_to_name || null,
      status: Number(r.status || 1),
      isRecurring: Boolean(r.is_recurring),
    })),
    claimed: claimedRes.rows.map((r) => ({
      id: r.id,
      title: r.title,
      claimedByName: r.claimed_by_name || 'Someone',
      logDate: r.log_date,
    })),
  };
}

async function createProjectTask(companyId, projectId, userId, payload) {
  await getProjectById(companyId, projectId);
  if (payload.startDate && payload.dueDate && payload.dueDate < payload.startDate) {
    throw new AppError('Due date cannot be before start date.', 400, 'INVALID_DATES');
  }

  const res = await query(
    `INSERT INTO project_tasks (
       company_id, project_id, title, description, start_date, due_date,
       estimated_hour, estimated_min, assigned_to, is_recurring, sort_order, created_by
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     RETURNING id`,
    [
      companyId,
      projectId,
      payload.title,
      payload.description || null,
      payload.startDate || null,
      payload.dueDate || null,
      payload.estimatedHour ?? null,
      payload.estimatedMin ?? null,
      payload.assignedTo || null,
      Boolean(payload.isRecurring),
      payload.sortOrder || 0,
      userId,
    ]
  );

  const rowRes = await query(
    `SELECT pt.*, u.name AS assigned_to_name
     FROM project_tasks pt LEFT JOIN users u ON u.id = pt.assigned_to
     WHERE pt.id = $1`,
    [res.rows[0].id]
  );
  return formatProjectTask(rowRes.rows[0]);
}

async function updateProjectTask(companyId, taskId, payload) {
  if (payload.startDate && payload.dueDate && payload.dueDate < payload.startDate) {
    throw new AppError('Due date cannot be before start date.', 400, 'INVALID_DATES');
  }

  const map = {
    title: 'title',
    description: 'description',
    startDate: 'start_date',
    dueDate: 'due_date',
    estimatedHour: 'estimated_hour',
    estimatedMin: 'estimated_min',
    assignedTo: 'assigned_to',
    isRecurring: 'is_recurring',
    status: 'status',
    sortOrder: 'sort_order',
  };
  const fields = [];
  const params = [];
  for (const [k, col] of Object.entries(map)) {
    if (payload[k] !== undefined) {
      params.push(payload[k] === '' ? null : payload[k]);
      fields.push(`${col} = $${params.length}`);
    }
  }
  if (fields.length === 0) throw new AppError('No fields to update.', 400, 'EMPTY_UPDATE');

  fields.push('updated_at = NOW()');
  params.push(taskId, companyId);

  const res = await query(
    `UPDATE project_tasks SET ${fields.join(', ')}
     WHERE id = $${params.length - 1} AND company_id = $${params.length} AND is_active = TRUE
     RETURNING id`,
    params
  );
  if (res.rows.length === 0) throw new AppError('Project task not found.', 404, 'NOT_FOUND');

  const rowRes = await query(
    `SELECT pt.*, u.name AS assigned_to_name
     FROM project_tasks pt LEFT JOIN users u ON u.id = pt.assigned_to
     WHERE pt.id = $1`,
    [taskId]
  );
  return formatProjectTask(rowRes.rows[0]);
}

async function deleteProjectTask(companyId, taskId) {
  const res = await query(
    `UPDATE project_tasks SET is_active = FALSE, updated_at = NOW()
     WHERE id = $1 AND company_id = $2 AND is_active = TRUE
     RETURNING id`,
    [taskId, companyId]
  );
  if (res.rows.length === 0) throw new AppError('Project task not found.', 404, 'NOT_FOUND');
  return { deletedId: Number(taskId) };
}

async function getProjectTaskBoard(companyId, { projectId, month: monthParam }) {
  const projRes = await query(
    `SELECT id, name
     FROM projects
     WHERE company_id = $1 AND active = 0
     ORDER BY TRIM(name) ASC`,
    [companyId]
  );
  const projects = projRes.rows;
  let selectedProjectId = Number(projectId || 0);
  if (!selectedProjectId && projects.length > 0) {
    selectedProjectId = projects[0].id;
  }

  const month = resolveMonth(monthParam);
  let tasks = [];
  const latestLogMap = {};

  if (selectedProjectId) {
    const tRes = await query(
      `SELECT pt.*, u.name AS assigned_to_name
       FROM project_tasks pt
       LEFT JOIN users u ON u.id = pt.assigned_to
       WHERE pt.company_id = $1 AND pt.project_id = $2 AND pt.is_active = TRUE
         AND (pt.start_date IS NULL OR pt.start_date BETWEEN $3 AND $4)
       ORDER BY pt.sort_order ASC, pt.id ASC`,
      [companyId, selectedProjectId, month.monthStart, month.monthEnd]
    );
    tasks = tRes.rows.map(formatProjectTask);

    if (tasks.length > 0) {
      const taskIds = tasks.map((t) => t.id);
      const lRes = await query(
        `SELECT DISTINCT ON (ptl.project_task_id)
                ptl.project_task_id, ptl.status, ptl.note,
                TO_CHAR(ptl.log_date, 'YYYY-MM-DD') AS log_date,
                ptl.created_at, u.name AS user_name
         FROM project_task_logs ptl
         LEFT JOIN users u ON u.id = ptl.user_id
         WHERE ptl.company_id = $1 AND ptl.project_task_id = ANY($2::int[])
         ORDER BY ptl.project_task_id, ptl.id DESC`,
        [companyId, taskIds]
      );
      for (const r of lRes.rows) {
        latestLogMap[r.project_task_id] = {
          status: Number(r.status),
          note: r.note || '',
          logDate: r.log_date,
          userName: r.user_name || '',
          createdAt: r.created_at,
        };
      }
    }
  }

  return {
    projects,
    selectedProjectId,
    month,
    tasks,
    latestLogMap,
  };
}

module.exports = {
  listProjects,
  getProjectById,
  getProjectBookingInfo,
  createProject,
  updateProject,
  deleteProject,
  listProjectTasks,
  getProjectTasksForDropdown,
  createProjectTask,
  updateProjectTask,
  deleteProjectTask,
  getProjectTaskBoard,
};
