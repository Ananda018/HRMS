const { query, withTransaction } = require('../config/db');
const { ROLE_NAMES } = require('../constants/roles');
const AppError = require('../utils/AppError');

const UPCOMING_WINDOW_DAYS = 15;
const DELETE_WINDOW_MS = 30 * 60 * 1000;

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysIso(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function isoWeekday(dt) {
  const day = dt.getUTCDay();
  return day === 0 ? 7 : day; // 1=Mon..7=Sun
}

function generateRecurrenceDates(payload) {
  const { dueDate, repeatType, repeatUntil, repeatWeekday, repeatWeekdays, repeatMonthDay } =
    payload;
  if (!repeatType || repeatType === 'none') {
    return [dueDate];
  }

  if (!repeatUntil || repeatUntil < dueDate) {
    throw new AppError(
      'Choose a repeat end date on or after the first due date.',
      400,
      'INVALID_REPEAT'
    );
  }

  if (repeatType === 'weekdays' && (!repeatWeekdays || repeatWeekdays.length === 0)) {
    throw new AppError('Choose at least one weekday to repeat on.', 400, 'INVALID_REPEAT');
  }

  const [sy, sm, sd] = dueDate.split('-').map(Number);
  const [ey, em, ed] = repeatUntil.split('-').map(Number);
  let cursor = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));

  const monthDay = repeatMonthDay || sd;
  const clampMonthDay = (year, monthIndex, targetDay) => {
    const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, monthIndex, Math.min(targetDay, lastDay)));
  };

  if (repeatType === 'biweekly') {
    while (isoWeekday(cursor) !== repeatWeekday) {
      cursor = new Date(cursor.getTime() + 86400000);
    }
  } else if (repeatType === 'weekdays') {
    const allowed = new Set(repeatWeekdays);
    while (!allowed.has(isoWeekday(cursor))) {
      cursor = new Date(cursor.getTime() + 86400000);
    }
  } else if (repeatType === 'monthly') {
    let candidate = clampMonthDay(cursor.getUTCFullYear(), cursor.getUTCMonth(), monthDay);
    if (candidate < cursor) {
      candidate = clampMonthDay(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, monthDay);
    }
    cursor = candidate;
  }

  const dates = [];
  if (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
  }

  while (cursor < end && dates.length < 500) {
    if (repeatType === 'daily') {
      cursor = new Date(cursor.getTime() + 86400000);
    } else if (repeatType === 'weekdays') {
      const allowed = new Set(repeatWeekdays);
      do {
        cursor = new Date(cursor.getTime() + 86400000);
      } while (!allowed.has(isoWeekday(cursor)));
    } else if (repeatType === 'biweekly') {
      cursor = new Date(cursor.getTime() + 14 * 86400000);
    } else if (repeatType === 'monthly') {
      cursor = clampMonthDay(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, monthDay);
    } else if (repeatType === 'quarterly') {
      cursor = new Date(
        Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 3, cursor.getUTCDate())
      );
    } else if (repeatType === 'yearly') {
      cursor = new Date(
        Date.UTC(cursor.getUTCFullYear() + 1, cursor.getUTCMonth(), cursor.getUTCDate())
      );
    }

    if (cursor <= end) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
  }

  if (cursor < end) {
    throw new AppError(
      'This repeat range creates too many tasks. Choose an earlier end date.',
      400,
      'REPEAT_LIMIT'
    );
  }
  if (dates.length === 0) {
    throw new AppError(
      'The repeat schedule has no dates before its end date.',
      400,
      'INVALID_REPEAT'
    );
  }

  return [...new Set(dates)];
}

function actorCapabilities(actor) {
  const isSuperAdmin = actor.roleName === ROLE_NAMES.SUPER_ADMIN;
  const taskPerms = actor.permissions?.tasks || [];
  return {
    isSuperAdmin,
    canCreate: isSuperAdmin || taskPerms.includes('create'),
    canAssignOthers: isSuperAdmin || taskPerms.includes('assign_others'),
    canAddMyEffort:
      isSuperAdmin || taskPerms.includes('add_my_effort') || taskPerms.includes('create'),
    canApprove: isSuperAdmin || taskPerms.includes('approve'),
    canClose: isSuperAdmin || taskPerms.includes('close'),
  };
}

async function getVisibleEmployees(companyId, actor) {
  const caps = actorCapabilities(actor);
  if (caps.isSuperAdmin || caps.canAssignOthers || caps.canApprove) {
    const res = await query(
      `SELECT u.id, u.name, u.email, u.department_id, u.manager_1_id,
              r.name AS role_name, d.name AS department_name
       FROM users u
       JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
       LEFT JOIN departments d ON d.id = u.department_id AND d.company_id = u.company_id
       WHERE u.company_id = $1 AND u.status = 'active'
       ORDER BY u.name ASC`,
      [companyId]
    );
    return res.rows;
  }

  // Standard employee sees self + direct reports if any
  const res = await query(
    `SELECT u.id, u.name, u.email, u.department_id, u.manager_1_id,
            r.name AS role_name, d.name AS department_name
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     LEFT JOIN departments d ON d.id = u.department_id AND d.company_id = u.company_id
     WHERE u.company_id = $1 AND u.status = 'active' AND (u.id = $2 OR u.manager_1_id = $2)
     ORDER BY u.name ASC`,
    [companyId, actor.id]
  );
  return res.rows;
}

function canReviewTaskRow(actor, row) {
  if (row.status !== 'waiting_approval') return false;
  if (actor.roleName === ROLE_NAMES.SUPER_ADMIN) return true;
  if (row.approval_mode === 'specific') {
    return Number(row.approval_user_id) === Number(actor.id);
  }
  if (row.approval_mode === 'any') {
    return Number(row.assignee_manager_id) === Number(actor.id);
  }
  return false;
}

function canDeleteTaskRow(actor, row) {
  if (row.status === 'closed' || row.closed_at) return false;
  if (actor.roleName === ROLE_NAMES.SUPER_ADMIN) return true;
  if (Number(row.created_by) !== Number(actor.id)) return false;
  if (row.status !== 'pending') return false;
  const ageMs = Date.now() - new Date(row.created_at).getTime();
  return ageMs <= DELETE_WINDOW_MS;
}

function formatTaskRow(row, actor, caps) {
  const today = todayIso();
  const isOverdue = row.status === 'pending' && row.due_date < today;
  const canComplete = row.status === 'pending' && Number(row.assigned_to) === Number(actor.id);
  const canReview = canReviewTaskRow(actor, row);
  const canClose =
    row.status === 'pending' &&
    (Number(row.assigned_to) === Number(actor.id) ||
      Number(row.created_by) === Number(actor.id) ||
      caps.canClose ||
      caps.canAssignOthers);
  const canDelete = canDeleteTaskRow(actor, row);

  return {
    completionImageRequired: !!row.completion_image_required,
    referenceImageCount: Number(row.reference_image_count || 0),
    completionImageCount: Number(row.completion_image_count || 0),
    companyName: actor.companyName || '',
    id: row.id,
    title: row.title,
    details: row.details || '',
    assignedTo: row.assigned_to,
    assigneeName: row.assignee_name,
    assigneeEmail: row.assignee_email,
    createdBy: row.created_by,
    creatorName: row.creator_name,
    departmentId: row.department_id,
    departmentName: row.department_name,
    projectId: row.project_id || null,
    projectName: row.project_name || '',
    clientName: row.client_name || '',
    projectTaskId: row.project_task_id || null,
    projectTaskTitle: row.project_task_title || '',
    effortId: row.effort_id || null,
    effortTypeId: row.effort_type_id || null,
    effortTypeName: row.effort_type_name || '',
    workStatusId: row.work_status_id || null,
    workStatusName: row.work_status_name || '',
    workStatusBg: row.work_status_bg || '#ffffff',
    workStatusBorder: row.work_status_border || '#dfe3ee',
    bookedDescription: row.booked_description || '',
    bookedHour: Number(row.booked_hour || 0),
    bookedMin: Number(row.booked_min || 0),
    billable: Number(row.billable || 2),
    isLeave: Number(row.is_leave || 0),
    dueDate: row.due_date,
    dueTime: row.due_time ? String(row.due_time).slice(0, 5) : null,
    taskDate: row.task_date,
    estimateMinutes: row.estimate_minutes || 0,
    priority: row.priority,
    isUrgent: row.priority === 3,
    approvalMode: row.approval_mode,
    approvalUserId: row.approval_user_id,
    approverName: row.approver_name || null,
    status: row.status,
    isOverdue,
    completedAt: row.completed_at,
    completedNote: row.completed_note || '',
    actualMinutes: row.actual_minutes || 0,
    reviewedBy: row.reviewed_by,
    reviewerName: row.reviewer_name || null,
    reviewedAt: row.reviewed_at,
    reviewNote: row.review_note || '',
    closedAt: row.closed_at,
    closedBy: row.closed_by,
    closerName: row.closer_name || null,
    closeReason: row.close_reason || '',
    commentsCount: Number(row.comments_count || 0),
    createdAt: row.created_at,
    canComplete,
    canBookEffort:
      !row.effort_id &&
      !row.closed_at &&
      row.status === 'pending' &&
      Number(row.assigned_to) === Number(actor.id) &&
      caps.canAddMyEffort,
    canEdit:
      !row.effort_id &&
      !row.closed_at &&
      row.status === 'pending' &&
      (caps.isSuperAdmin || Number(row.created_by) === Number(actor.id) || Number(row.assigned_to) === Number(actor.id)),
    canReview,
    canClose,
    canDelete,
  };
}

function buildVisibilityWhere(actor, caps, visibleIds, params) {
  if (caps.isSuperAdmin) {
    return 'TRUE';
  }
  params.push(actor.id);
  const actorParam = `$${params.length}`;
  if (visibleIds.length > 0) {
    params.push(visibleIds);
    const idsParam = `$${params.length}`;
    return `(
      t.assigned_to = ANY(${idsParam}::int[])
      OR t.created_by = ${actorParam}
      OR (t.approval_mode = 'specific' AND t.approval_user_id = ${actorParam})
      OR (t.approval_mode = 'any' AND assignee.manager_1_id = ${actorParam})
    )`;
  }
  return `(t.assigned_to = ${actorParam} OR t.created_by = ${actorParam} OR (t.approval_mode = 'specific' AND t.approval_user_id = ${actorParam}))`;
}

async function queryTasks(companyId, actor, filters = {}) {
  const caps = actorCapabilities(actor);
  const employees = await getVisibleEmployees(companyId, actor);
  const visibleIds = employees.map((e) => e.id);
  const today = todayIso();
  const upcomingLimit = addDaysIso(today, UPCOMING_WINDOW_DAYS);

  const params = [companyId];
  const conditions = ['t.company_id = $1'];
  conditions.push(buildVisibilityWhere(actor, caps, visibleIds, params));

  const scope = filters.scope || 'all';
  if (scope === 'mine') {
    params.push(actor.id);
    conditions.push(`t.assigned_to = $${params.length}`);
  } else if (scope === 'byme') {
    params.push(actor.id);
    conditions.push(`t.created_by = $${params.length}`);
  }

  const userId = Number(filters.userId || 0);
  if (userId > 0) {
    params.push(userId);
    conditions.push(`t.assigned_to = $${params.length}`);
  }

  const search = String(filters.search || '').trim();
  if (search) {
    params.push(`%${search}%`);
    const s = `$${params.length}`;
    conditions.push(
      `(t.title ILIKE ${s} OR COALESCE(t.details, '') ILIKE ${s} OR assignee.name ILIKE ${s})`
    );
  }

  if (filters.dateFrom) {
    params.push(filters.dateFrom);
    conditions.push(`t.due_date >= $${params.length}::date`);
  }
  if (filters.dateTo) {
    params.push(filters.dateTo);
    conditions.push(`t.due_date <= $${params.length}::date`);
  }

  const filter = filters.filter || 'ongoing';
  if (filter === 'ongoing') {
    params.push(today);
    conditions.push(
      `t.status = 'pending' AND (t.due_date <= $${params.length}::date OR t.task_date <= $${params.length}::date)`
    );
  } else if (filter === 'approval') {
    conditions.push(`t.status = 'waiting_approval'`);
    if (!caps.isSuperAdmin) {
      params.push(actor.id);
      const a = `$${params.length}`;
      conditions.push(
        `(t.assigned_to = ${a} OR (t.approval_mode = 'specific' AND t.approval_user_id = ${a}) OR (t.approval_mode = 'any' AND assignee.manager_1_id = ${a}))`
      );
    }
  } else if (filter === 'overdue') {
    params.push(today);
    conditions.push(`t.status = 'pending' AND t.due_date < $${params.length}::date`);
  } else if (filter === 'today') {
    params.push(today);
    conditions.push(
      `t.status = 'pending' AND (t.due_date = $${params.length}::date OR t.task_date = $${params.length}::date)`
    );
  } else if (filter === 'upcoming') {
    params.push(today, upcomingLimit);
    conditions.push(
      `t.status = 'pending' AND t.due_date > $${params.length - 1}::date AND t.due_date <= $${params.length}::date`
    );
  } else if (filter === 'completed') {
    conditions.push(`t.status = 'completed'`);
  } else if (filter === 'notdone') {
    conditions.push(`t.status = 'not_done'`);
  } else if (filter === 'closed') {
    conditions.push(`t.status = 'closed'`);
  }

  const limit = Math.max(1, Math.min(1000, Number(filters.limit || 300)));
  params.push(limit);
  const limitParam = `$${params.length}`;

  const orderClause =
    filter === 'upcoming'
      ? 't.due_date ASC, t.id DESC'
      : 'LEAST(t.due_date, t.task_date) DESC, t.id DESC';

  const sql = `
    SELECT t.id, t.company_id, t.title, t.details, t.assigned_to, t.created_by,
           t.department_id, t.completion_image_required,
           t.project_id, t.project_task_id, t.effort_id, t.effort_type_id, t.work_status_id,
           t.billable, t.is_leave,
           TO_CHAR(t.due_date, 'YYYY-MM-DD') AS due_date,
           TO_CHAR(t.due_time, 'HH24:MI') AS due_time,
           TO_CHAR(t.task_date, 'YYYY-MM-DD') AS task_date,
           t.estimate_minutes, t.priority, t.approval_mode, t.approval_user_id,
           t.status, t.completed_at, t.completed_note, t.actual_minutes,
           t.reviewed_by, t.reviewed_at, t.review_note,
           t.closed_at, t.closed_by, t.close_reason, t.created_at,
           assignee.name AS assignee_name, assignee.email AS assignee_email,
           assignee.manager_1_id AS assignee_manager_id,
           creator.name AS creator_name,
           approver.name AS approver_name,
           reviewer.name AS reviewer_name,
           closer.name AS closer_name,
           dept.name AS department_name,
           proj.name AS project_name,
           cli.name AS client_name,
           pt.title AS project_task_title,
           et.name AS effort_type_name,
           ws.name AS work_status_name,
           ws.background_color AS work_status_bg,
           ws.border_color AS work_status_border,
           eff.description AS booked_description,
           eff.hour AS booked_hour,
           eff.min AS booked_min,
           (SELECT COUNT(*)::int FROM task_images ti WHERE ti.company_id = t.company_id AND ti.task_id = t.id AND ti.image_type = 'reference') AS reference_image_count,
           (SELECT COUNT(*)::int FROM task_images ti WHERE ti.company_id = t.company_id AND ti.task_id = t.id AND ti.image_type = 'completion') AS completion_image_count,
           (SELECT COUNT(*)::int FROM task_comments tc WHERE tc.company_id = t.company_id AND tc.task_id = t.id) AS comments_count
    FROM tasks t
    JOIN users assignee ON assignee.id = t.assigned_to AND assignee.company_id = t.company_id
    LEFT JOIN users creator ON creator.id = t.created_by AND creator.company_id = t.company_id
    LEFT JOIN users approver ON approver.id = t.approval_user_id AND approver.company_id = t.company_id
    LEFT JOIN users reviewer ON reviewer.id = t.reviewed_by AND reviewer.company_id = t.company_id
    LEFT JOIN users closer ON closer.id = t.closed_by AND closer.company_id = t.company_id
    LEFT JOIN departments dept ON dept.id = t.department_id AND dept.company_id = t.company_id
    LEFT JOIN projects proj ON proj.id = t.project_id AND proj.company_id = t.company_id
    LEFT JOIN clients cli ON cli.id = proj.client_id AND cli.company_id = t.company_id
    LEFT JOIN project_tasks pt ON pt.id = t.project_task_id AND pt.company_id = t.company_id
    LEFT JOIN effort_types et ON et.id = t.effort_type_id AND et.company_id = t.company_id
    LEFT JOIN work_statuses ws ON ws.id = t.work_status_id AND ws.company_id = t.company_id
    LEFT JOIN task_efforts eff ON eff.id = t.effort_id AND eff.company_id = t.company_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY ${orderClause}
    LIMIT ${limitParam}
  `;

  const res = await query(sql, params);
  return {
    tasks: res.rows.map((row) => formatTaskRow(row, actor, caps)),
    employees,
    caps,
  };
}

async function getFilterCounts(companyId, actor, filters = {}) {
  const caps = actorCapabilities(actor);
  const employees = await getVisibleEmployees(companyId, actor);
  const visibleIds = employees.map((e) => e.id);
  const today = todayIso();
  const upcomingLimit = addDaysIso(today, UPCOMING_WINDOW_DAYS);

  const params = [companyId, today, upcomingLimit];
  const conditions = ['t.company_id = $1'];
  conditions.push(buildVisibilityWhere(actor, caps, visibleIds, params));

  const scope = filters.scope || 'all';
  if (scope === 'mine') {
    params.push(actor.id);
    conditions.push(`t.assigned_to = $${params.length}`);
  } else if (scope === 'byme') {
    params.push(actor.id);
    conditions.push(`t.created_by = $${params.length}`);
  }

  const userId = Number(filters.userId || 0);
  if (userId > 0) {
    params.push(userId);
    conditions.push(`t.assigned_to = $${params.length}`);
  }

  const search = String(filters.search || '').trim();
  if (search) {
    params.push(`%${search}%`);
    const s = `$${params.length}`;
    conditions.push(
      `(t.title ILIKE ${s} OR COALESCE(t.details, '') ILIKE ${s} OR assignee.name ILIKE ${s})`
    );
  }

  params.push(actor.id);
  const reviewer = caps.isSuperAdmin
    ? 'TRUE'
    : `(t.assigned_to = $${params.length} OR (t.approval_mode = 'specific' AND t.approval_user_id = $${params.length}) OR (t.approval_mode = 'any' AND assignee.manager_1_id = $${params.length}))`;
  if (caps.isSuperAdmin) params.pop();
  const res = await query(
    `SELECT
       COUNT(*) FILTER (WHERE t.status = 'pending' AND (t.due_date <= $2::date OR t.task_date <= $2::date))::int AS ongoing,
       COUNT(*) FILTER (WHERE t.status = 'waiting_approval' AND ${reviewer})::int AS approval,
       COUNT(*) FILTER (WHERE t.status = 'pending' AND t.due_date < $2::date)::int AS overdue,
       COUNT(*) FILTER (WHERE t.status = 'pending' AND (t.due_date = $2::date OR t.task_date = $2::date))::int AS today,
       COUNT(*) FILTER (WHERE t.status = 'pending' AND t.due_date > $2::date AND t.due_date <= $3::date)::int AS upcoming,
       COUNT(*) FILTER (WHERE t.status = 'completed')::int AS completed,
       COUNT(*) FILTER (WHERE t.status = 'not_done')::int AS notdone,
       COUNT(*) FILTER (WHERE t.status = 'closed')::int AS closed
     FROM tasks t
     JOIN users assignee ON assignee.id = t.assigned_to AND assignee.company_id = t.company_id
     WHERE ${conditions.join(' AND ')}`,
    params
  );

  return (
    res.rows[0] || {
      ongoing: 0,
      approval: 0,
      overdue: 0,
      today: 0,
      upcoming: 0,
      completed: 0,
      notdone: 0,
      closed: 0,
    }
  );
}

async function listWorkspace(companyId, actor, filters = {}) {
  const [{ tasks, employees, caps }, counts] = await Promise.all([
    queryTasks(companyId, actor, filters),
    getFilterCounts(companyId, actor, filters),
  ]);

  return {
    tasks,
    counts,
    assignees: employees.map((e) => ({
      id: e.id,
      name: e.name,
      email: e.email,
      roleName: e.role_name,
      departmentId: e.department_id,
      departmentName: e.department_name,
    })),
    permissions: caps,
  };
}

async function getBoardData(companyId, actor, filters = {}) {
  const [todo, upcoming, approval, done] = await Promise.all([
    queryTasks(companyId, actor, { ...filters, filter: 'ongoing', limit: 200 }),
    queryTasks(companyId, actor, { ...filters, filter: 'upcoming', limit: 200 }),
    queryTasks(companyId, actor, { ...filters, filter: 'approval', limit: 200 }),
    queryTasks(companyId, actor, { ...filters, filter: 'completed', limit: 50 }),
  ]);

  return {
    todo: todo.tasks,
    upcoming: upcoming.tasks,
    approval: approval.tasks,
    done: done.tasks,
  };
}

async function getCalendarData(companyId, actor, monthInput, filters = {}) {
  let year;
  let month;
  if (/^\d{4}-\d{2}$/.test(String(monthInput || ''))) {
    [year, month] = monthInput.split('-').map(Number);
  } else {
    const now = new Date();
    year = now.getFullYear();
    month = now.getMonth() + 1;
  }

  if (month < 1 || month > 12) throw new AppError('Choose a valid month.', 400, 'INVALID_MONTH');
  const dateFrom = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dateTo = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  const result = await queryTasks(companyId, actor, {
    ...filters,
    filter: 'all',
    dateFrom,
    dateTo,
    limit: 1000,
  });

  return {
    month: `${year}-${String(month).padStart(2, '0')}`,
    tasks: result.tasks,
  };
}

async function logProjectTaskScheduled(client, companyId, projectTaskId, projectId, userId, logDate, startEarly = false) {
  if (!projectTaskId) return;
  const ptRes = await client.query(
    `SELECT id, start_date, due_date, status
     FROM project_tasks
     WHERE id = $1 AND project_id = $2 AND company_id = $3 AND is_active = TRUE
     LIMIT 1`,
    [projectTaskId, projectId, companyId]
  );
  if (ptRes.rows.length === 0) return;
  const pt = ptRes.rows[0];
  let note = 'Scheduled';
  if (pt.start_date) {
    const startStr = String(pt.start_date).slice(0, 10);
    const dueStr = pt.due_date ? String(pt.due_date).slice(0, 10) : null;
    if (startStr > logDate) {
      if (!startEarly || (dueStr && dueStr < logDate)) return;
      await client.query(
        `UPDATE project_tasks SET start_date = $1::date, updated_at = NOW() WHERE id = $2`,
        [logDate, projectTaskId]
      );
      note = `Started early; start moved from ${startStr} to ${logDate}`;
    }
  }
  const nextStatus = Number(pt.status) <= 1 ? 2 : Number(pt.status);
  if (Number(pt.status) !== nextStatus) {
    await client.query(`UPDATE project_tasks SET status = $1, updated_at = NOW() WHERE id = $2`, [
      nextStatus,
      projectTaskId,
    ]);
  }
  await client.query(
    `INSERT INTO project_task_logs (company_id, project_task_id, project_id, user_id, status, note, log_date)
     VALUES ($1,$2,$3,$4,$5,$6,$7::date)`,
    [companyId, projectTaskId, projectId, userId, nextStatus, note, logDate]
  );
}

async function createTasks(companyId, actor, payload, images = []) {
  const caps = actorCapabilities(actor);
  if (!caps.canCreate) {
    throw new AppError('You do not have permission to create tasks.', 403, 'FORBIDDEN');
  }

  const assigneeIds = [...new Set(payload.assigneeIds.map(Number))];
  const assignsOthers = assigneeIds.some((id) => id !== Number(actor.id));
  if (assignsOthers && !caps.canAssignOthers) {
    throw new AppError(
      'You do not have permission to assign tasks to other employees.',
      403,
      'FORBIDDEN'
    );
  }

  const employees = await getVisibleEmployees(companyId, actor);
  const byId = new Map(employees.map((e) => [e.id, e]));
  for (const id of assigneeIds) {
    const person = byId.get(id);
    if (!person) {
      throw new AppError(
        'One of the selected employees is not available to you.',
        400,
        'INVALID_ASSIGNEE'
      );
    }
    if (
      id !== Number(actor.id) &&
      !caps.isSuperAdmin &&
      String(person.role_name || '').toUpperCase() === ROLE_NAMES.SUPER_ADMIN
    ) {
      throw new AppError('You cannot assign tasks to a Super Admin.', 403, 'FORBIDDEN');
    }
  }

  let approvalUserId = null;
  if (payload.approvalMode === 'specific') {
    const targetApprover = Number(payload.approvalUserId || 0);
    if (!targetApprover) {
      throw new AppError('Choose a specific approver for this task.', 400, 'INVALID_APPROVER');
    }
    const approverRes = await query(
      `SELECT id FROM users WHERE id = $1 AND company_id = $2 AND status = 'active' LIMIT 1`,
      [targetApprover, companyId]
    );
    if (approverRes.rows.length === 0) {
      throw new AppError('Selected task approver is invalid.', 400, 'INVALID_APPROVER');
    }
    approvalUserId = targetApprover;
  }

  const projectId = payload.projectId ? Number(payload.projectId) : null;
  const projectTaskId = payload.projectTaskId ? Number(payload.projectTaskId) : null;
  let billable = 2;
  if (projectId) {
    const pRes = await query(`SELECT id, billable FROM projects WHERE id = $1 AND company_id = $2`, [
      projectId,
      companyId,
    ]);
    if (pRes.rows.length === 0) throw new AppError('Selected project not found.', 400, 'INVALID_PROJECT');
    billable = Number(pRes.rows[0].billable || 2);
  }

  let occurrenceDates;
  if (payload.repeatDays && Number(payload.repeatDays) >= 1 && (!payload.repeatType || payload.repeatType === 'none')) {
    const count = Math.min(10, Number(payload.repeatDays));
    occurrenceDates = [];
    for (let i = 0; i < count; i += 1) {
      occurrenceDates.push(addDaysIso(payload.dueDate, i));
    }
  } else {
    occurrenceDates = generateRecurrenceDates(payload);
  }

  if (occurrenceDates.length * assigneeIds.length > 500) {
    throw new AppError(
      'This repeat schedule would create too many tasks. Reduce occurrences or assignees.',
      400,
      'REPEAT_LIMIT'
    );
  }

  const isRepeat =
    (payload.repeatType && payload.repeatType !== 'none') ||
    (payload.repeatDays && Number(payload.repeatDays) > 1);
  const baseTaskDate = payload.taskDate || todayIso();

  const createdIds = await withTransaction(async (client) => {
    const ids = [];
    for (const occurrenceDate of occurrenceDates) {
      const taskDate = isRepeat ? occurrenceDate : payload.taskDate ? occurrenceDate : baseTaskDate;
      for (const assigneeId of assigneeIds) {
        const person = byId.get(assigneeId);
        const inserted = await client.query(
          `INSERT INTO tasks (
             company_id, title, details, assigned_to, created_by, department_id,
             due_date, due_time, task_date, estimate_minutes, priority,
             approval_mode, approval_user_id, completion_image_required, status,
             project_id, project_task_id, billable
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8::time, $9::date, $10, $11, $12, $13, $14, 'pending', $15, $16, $17)
           RETURNING id`,
          [
            companyId,
            payload.title,
            payload.details || null,
            assigneeId,
            actor.id,
            person?.department_id || null,
            occurrenceDate,
            payload.dueTime || null,
            taskDate,
            payload.estimateMinutes || 0,
            payload.priority || 2,
            payload.approvalMode || 'none',
            approvalUserId,
            !!payload.completionImageRequired,
            projectId,
            projectTaskId,
            billable,
          ]
        );
        await saveImages(client, companyId, inserted.rows[0].id, 'reference', images, actor.id);
        if (projectTaskId && projectId) {
          await logProjectTaskScheduled(
            client,
            companyId,
            projectTaskId,
            projectId,
            assigneeId,
            taskDate,
            Boolean(payload.startEarly)
          );
        }
        ids.push(inserted.rows[0].id);
      }
    }
    return ids;
  });

  return { count: createdIds.length, taskIds: createdIds };
}

async function fetchSingleTask(companyId, actor, taskId) {
  const caps = actorCapabilities(actor);
  const res = await query(
    `SELECT t.*,
            TO_CHAR(t.due_date, 'YYYY-MM-DD') AS due_date,
            TO_CHAR(t.due_time, 'HH24:MI') AS due_time,
            TO_CHAR(t.task_date, 'YYYY-MM-DD') AS task_date,
            assignee.name AS assignee_name, assignee.email AS assignee_email,
            assignee.manager_1_id AS assignee_manager_id,
            creator.name AS creator_name,
            approver.name AS approver_name,
            reviewer.name AS reviewer_name,
            closer.name AS closer_name,
            dept.name AS department_name,
            proj.name AS project_name,
            cli.name AS client_name,
            pt.title AS project_task_title,
            et.name AS effort_type_name,
            ws.name AS work_status_name,
            ws.background_color AS work_status_bg,
            ws.border_color AS work_status_border,
            eff.description AS booked_description,
            eff.hour AS booked_hour,
            eff.min AS booked_min,
            (SELECT COUNT(*)::int FROM task_images ti WHERE ti.company_id = t.company_id AND ti.task_id = t.id AND ti.image_type = 'reference') AS reference_image_count,
           (SELECT COUNT(*)::int FROM task_images ti WHERE ti.company_id = t.company_id AND ti.task_id = t.id AND ti.image_type = 'completion') AS completion_image_count,
           (SELECT COUNT(*)::int FROM task_comments tc WHERE tc.company_id = t.company_id AND tc.task_id = t.id) AS comments_count
     FROM tasks t
     JOIN users assignee ON assignee.id = t.assigned_to AND assignee.company_id = t.company_id
     LEFT JOIN users creator ON creator.id = t.created_by AND creator.company_id = t.company_id
     LEFT JOIN users approver ON approver.id = t.approval_user_id AND approver.company_id = t.company_id
     LEFT JOIN users reviewer ON reviewer.id = t.reviewed_by AND reviewer.company_id = t.company_id
     LEFT JOIN users closer ON closer.id = t.closed_by AND closer.company_id = t.company_id
     LEFT JOIN departments dept ON dept.id = t.department_id AND dept.company_id = t.company_id
     LEFT JOIN projects proj ON proj.id = t.project_id AND proj.company_id = t.company_id
     LEFT JOIN clients cli ON cli.id = proj.client_id AND cli.company_id = t.company_id
     LEFT JOIN project_tasks pt ON pt.id = t.project_task_id AND pt.company_id = t.company_id
     LEFT JOIN effort_types et ON et.id = t.effort_type_id AND et.company_id = t.company_id
     LEFT JOIN work_statuses ws ON ws.id = t.work_status_id AND ws.company_id = t.company_id
     LEFT JOIN task_efforts eff ON eff.id = t.effort_id AND eff.company_id = t.company_id
     WHERE t.id = $1 AND t.company_id = $2
     LIMIT 1`,
    [taskId, companyId]
  );

  if (res.rows.length === 0) {
    throw new AppError('Task not found.', 404, 'NOT_FOUND');
  }

  const row = res.rows[0];
  if (!caps.isSuperAdmin) {
    const visible = await getVisibleEmployees(companyId, actor);
    if (
      !visible.some((person) => Number(person.id) === Number(row.assigned_to)) &&
      Number(row.created_by) !== Number(actor.id) &&
      !(row.approval_mode === 'specific' && Number(row.approval_user_id) === Number(actor.id)) &&
      !(row.approval_mode === 'any' && Number(row.assignee_manager_id) === Number(actor.id))
    ) {
      throw new AppError('Task not found.', 404, 'NOT_FOUND');
    }
  }
  return { row, caps };
}

async function saveImages(client, companyId, taskId, type, images, actorId) {
  for (const image of images) {
    await client.query(
      'INSERT INTO task_images (company_id, task_id, image_type, mime_type, image_data, stored_name, file_size, uploaded_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [
        companyId,
        taskId,
        type,
        image.mimetype,
        image.buffer,
        `database-${taskId}-${require('crypto').randomUUID()}`,
        image.buffer.length,
        actorId,
      ]
    );
  }
}

async function listImages(companyId, actor, taskId) {
  await fetchSingleTask(companyId, actor, taskId);
  const result = await query(
    'SELECT id, image_type, mime_type, image_data FROM task_images WHERE company_id = $1 AND task_id = $2 ORDER BY id',
    [companyId, taskId]
  );
  return result.rows.map((image) => ({
    id: image.id,
    type: image.image_type,
    url: `data:${image.mime_type};base64,${image.image_data.toString('base64')}`,
  }));
}

async function completeTask(companyId, actor, taskId, { note, actualMinutes }, images = []) {
  const { row, caps } = await fetchSingleTask(companyId, actor, taskId);
  if (Number(row.assigned_to) !== Number(actor.id))
    throw new AppError('Only the assigned employee can complete this task.', 403, 'FORBIDDEN');
  if (row.status !== 'pending')
    throw new AppError('Only pending tasks can be marked complete.', 409, 'INVALID_STATUS');
  if (row.completion_image_required && images.length === 0)
    throw new AppError('Add at least one completion photo.', 400, 'PROOF_REQUIRED');
  const status = row.approval_mode !== 'none' ? 'waiting_approval' : 'completed';
  await withTransaction(async (client) => {
    const updated = await client.query(
      `UPDATE tasks SET status=$1, completed_at=NOW(), completed_note=$2, actual_minutes=$3, updated_at=NOW() WHERE id=$4 AND company_id=$5 AND status='pending' RETURNING id`,
      [status, note || null, actualMinutes || 0, taskId, companyId]
    );
    if (!updated.rowCount)
      throw new AppError('Task was already updated. Refresh and try again.', 409, 'INVALID_STATUS');
    await saveImages(client, companyId, taskId, 'completion', images, actor.id);
  });
  return formatTaskRow((await fetchSingleTask(companyId, actor, taskId)).row, actor, caps);
}

async function reviewTask(companyId, actor, taskId, { decision, note, rescheduleDate }) {
  const { row, caps } = await fetchSingleTask(companyId, actor, taskId);
  if (row.status !== 'waiting_approval')
    throw new AppError('This task is not awaiting approval.', 409, 'INVALID_STATUS');
  if (!canReviewTaskRow(actor, row))
    throw new AppError('You do not have permission to review this task.', 403, 'FORBIDDEN');
  if (decision === 'reject' && (!rescheduleDate || rescheduleDate < todayIso()))
    throw new AppError('Choose a reschedule date today or later.', 400, 'INVALID_DATE');
  await withTransaction(async (client) => {
    const result = await client.query(
      `UPDATE tasks SET status=$1, reviewed_by=$2, reviewed_at=NOW(), review_note=$3, updated_at=NOW() WHERE id=$4 AND company_id=$5 AND status='waiting_approval' RETURNING id`,
      [decision === 'approve' ? 'completed' : 'not_done', actor.id, note || null, taskId, companyId]
    );
    if (!result.rowCount)
      throw new AppError(
        'Task was already reviewed. Refresh and try again.',
        409,
        'INVALID_STATUS'
      );
    if (decision === 'reject') {
      const copy = await client.query(
        `INSERT INTO tasks (company_id,title,details,assigned_to,created_by,department_id,due_date,due_time,task_date,estimate_minutes,priority,approval_mode,approval_user_id,completion_image_required,rescheduled_from)
        SELECT company_id,title,details,assigned_to,created_by,department_id,$3::date,due_time,$3::date,estimate_minutes,priority,approval_mode,approval_user_id,completion_image_required,id FROM tasks WHERE id=$1 AND company_id=$2 RETURNING id`,
        [taskId, companyId, rescheduleDate]
      );
      await client.query(
        `INSERT INTO task_images (company_id,task_id,image_type,mime_type,image_data,stored_name,file_size,uploaded_by) SELECT company_id,$3,image_type,mime_type,image_data,stored_name,file_size,uploaded_by FROM task_images WHERE company_id=$1 AND task_id=$2 AND image_type='reference'`,
        [companyId, taskId, copy.rows[0].id]
      );
    }
  });
  return formatTaskRow((await fetchSingleTask(companyId, actor, taskId)).row, actor, caps);
}

async function closeTask(companyId, actor, taskId, { reason }) {
  const { row, caps } = await fetchSingleTask(companyId, actor, taskId);

  if (row.status === 'closed' || row.closed_at) {
    throw new AppError('This task is already closed.', 409, 'TASK_CLOSED');
  }
  if (row.status !== 'pending') {
    throw new AppError('Only active pending tasks can be closed.', 409, 'INVALID_STATUS');
  }

  const allowed =
    Number(row.assigned_to) === Number(actor.id) ||
    Number(row.created_by) === Number(actor.id) ||
    caps.canClose ||
    caps.canAssignOthers;

  if (!allowed) {
    throw new AppError('You do not have permission to close this task.', 403, 'FORBIDDEN');
  }

  const result = await query(
    `UPDATE tasks
     SET status = 'closed',
         closed_at = NOW(),
         closed_by = $1,
         close_reason = $2,
         updated_at = NOW()
     WHERE id = $3 AND company_id = $4 AND status = 'pending' RETURNING id`,
    [actor.id, reason, taskId, companyId]
  );

  if (!result.rowCount)
    throw new AppError('Task was already updated. Refresh and try again.', 409, 'INVALID_STATUS');
  const updated = await fetchSingleTask(companyId, actor, taskId);
  return formatTaskRow(updated.row, actor, caps);
}

async function deleteTasks(companyId, actor, taskIds) {
  const uniqueIds = [...new Set(taskIds.map(Number))];
  return withTransaction(async (client) => {
    const res = await client.query(
      `SELECT id, created_by, status, closed_at, created_at
     FROM tasks
     WHERE company_id = $1 AND id = ANY($2::int[]) ORDER BY id FOR UPDATE`,
      [companyId, uniqueIds]
    );

    if (res.rows.length !== uniqueIds.length) {
      throw new AppError('One or more selected tasks could not be found.', 404, 'NOT_FOUND');
    }

    for (const row of res.rows) {
      if (row.status === 'closed' || row.closed_at) {
        throw new AppError(
          'A closed task is retained for audit and cannot be deleted.',
          409,
          'TASK_CLOSED'
        );
      }
      if (actor.roleName !== ROLE_NAMES.SUPER_ADMIN) {
        if (Number(row.created_by) !== Number(actor.id)) {
          throw new AppError('You can delete only tasks that you created.', 403, 'FORBIDDEN');
        }
        if (row.status !== 'pending') {
          throw new AppError(
            'A completed or reviewed task cannot be deleted.',
            409,
            'INVALID_STATUS'
          );
        }
        const ageMs = Date.now() - new Date(row.created_at).getTime();
        if (ageMs > DELETE_WINDOW_MS) {
          throw new AppError(
            'Tasks can only be deleted within 30 minutes of creation.',
            403,
            'DELETE_WINDOW_EXPIRED'
          );
        }
      }
    }

    await client.query(`DELETE FROM tasks WHERE company_id = $1 AND id = ANY($2::int[])`, [
      companyId,
      uniqueIds,
    ]);
    return { deletedIds: uniqueIds };
  });
}

async function listComments(companyId, actor, taskId) {
  await fetchSingleTask(companyId, actor, taskId);
  const res = await query(
    `SELECT tc.id, tc.task_id, tc.user_id, tc.comment, tc.created_at,
            u.name AS user_name
     FROM task_comments tc
     LEFT JOIN users u ON u.id = tc.user_id AND u.company_id = tc.company_id
     WHERE tc.company_id = $1 AND tc.task_id = $2
     ORDER BY tc.id ASC
     LIMIT 500`,
    [companyId, taskId]
  );

  return res.rows.map((r) => ({
    id: r.id,
    taskId: r.task_id,
    userId: r.user_id,
    userName: r.user_name || 'Unknown',
    comment: r.comment,
    createdAt: r.created_at,
  }));
}

async function addComment(companyId, actor, taskId, { comment }) {
  await fetchSingleTask(companyId, actor, taskId);
  const inserted = await query(
    `INSERT INTO task_comments (company_id, task_id, user_id, comment)
     VALUES ($1, $2, $3, $4)
     RETURNING id, task_id, user_id, comment, created_at`,
    [companyId, taskId, actor.id, comment]
  );

  const row = inserted.rows[0];
  return {
    id: row.id,
    taskId: row.task_id,
    userId: row.user_id,
    userName: actor.name,
    comment: row.comment,
    createdAt: row.created_at,
  };
}

async function updateTask(companyId, actor, taskId, payload) {
  const { row, caps } = await fetchSingleTask(companyId, actor, taskId);
  if (row.closed_at || row.status !== 'pending') {
    throw new AppError('Only pending unbooked tasks can be edited.', 409, 'INVALID_STATUS');
  }
  if (row.effort_id) {
    throw new AppError('Effort is already booked on this task.', 409, 'ALREADY_BOOKED');
  }
  const canEdit =
    caps.isSuperAdmin ||
    Number(row.created_by) === Number(actor.id) ||
    Number(row.assigned_to) === Number(actor.id);
  if (!canEdit) {
    throw new AppError('You do not have permission to edit this task.', 403, 'FORBIDDEN');
  }

  const fields = [];
  const params = [];
  if (payload.title !== undefined) {
    params.push(payload.title);
    fields.push(`title = $${params.length}`);
  }
  if (payload.details !== undefined) {
    params.push(payload.details || null);
    fields.push(`details = $${params.length}`);
  }
  if (payload.estimateMinutes !== undefined) {
    params.push(payload.estimateMinutes);
    fields.push(`estimate_minutes = $${params.length}`);
  }
  if (payload.priority !== undefined) {
    params.push(payload.priority);
    fields.push(`priority = $${params.length}`);
  }
  if (payload.projectId !== undefined) {
    params.push(payload.projectId || null);
    fields.push(`project_id = $${params.length}`);
  }
  if (payload.projectTaskId !== undefined) {
    params.push(payload.projectTaskId || null);
    fields.push(`project_task_id = $${params.length}`);
  }
  if (fields.length === 0) throw new AppError('No fields to update.', 400, 'EMPTY_UPDATE');

  fields.push('updated_at = NOW()');
  params.push(taskId, companyId);

  await query(
    `UPDATE tasks SET ${fields.join(', ')} WHERE id = $${params.length - 1} AND company_id = $${params.length}`,
    params
  );

  return formatTaskRow((await fetchSingleTask(companyId, actor, taskId)).row, actor, caps);
}

async function getDailyBoard(companyId, actor, { date, departmentIds } = {}) {
  const caps = actorCapabilities(actor);
  const viewDate = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date : todayIso();

  const deptRes = await query(
    `SELECT id, name FROM departments WHERE company_id = $1 AND status = 'active' ORDER BY name ASC`,
    [companyId]
  );
  const allDepartments = deptRes.rows;

  const employees = await getVisibleEmployees(companyId, actor);

  let selectedDeptIds = [];
  if (typeof departmentIds === 'string' && departmentIds.trim() !== '') {
    selectedDeptIds = departmentIds
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => n > 0);
  } else if (Array.isArray(departmentIds)) {
    selectedDeptIds = departmentIds.map(Number).filter((n) => n > 0);
  }

  // Group employees by department (including an "Unassigned" bucket if needed)
  const deptNameMap = new Map(allDepartments.map((d) => [d.id, d.name]));
  const visibleMembers = employees.filter((m) => {
    if (selectedDeptIds.length === 0) return true;
    return m.department_id && selectedDeptIds.includes(Number(m.department_id));
  });

  const memberIds = visibleMembers.map((m) => m.id);
  const tasksByUser = new Map();
  const oldPendingCountMap = new Map();

  if (memberIds.length > 0) {
    const tasksRes = await query(
      `SELECT t.id, t.company_id, t.title, t.details, t.assigned_to, t.created_by,
              t.department_id, t.completion_image_required,
              t.project_id, t.project_task_id, t.effort_id, t.effort_type_id, t.work_status_id,
              t.billable, t.is_leave,
              TO_CHAR(t.due_date, 'YYYY-MM-DD') AS due_date,
              TO_CHAR(t.due_time, 'HH24:MI') AS due_time,
              TO_CHAR(t.task_date, 'YYYY-MM-DD') AS task_date,
              t.estimate_minutes, t.priority, t.approval_mode, t.approval_user_id,
              t.status, t.completed_at, t.completed_note, t.actual_minutes,
              t.reviewed_by, t.reviewed_at, t.review_note,
              t.closed_at, t.closed_by, t.close_reason, t.created_at,
              assignee.name AS assignee_name, assignee.email AS assignee_email,
              assignee.manager_1_id AS assignee_manager_id,
              creator.name AS creator_name,
              approver.name AS approver_name,
              reviewer.name AS reviewer_name,
              closer.name AS closer_name,
              dept.name AS department_name,
              proj.name AS project_name,
              cli.name AS client_name,
              pt.title AS project_task_title,
              et.name AS effort_type_name,
              ws.name AS work_status_name,
              ws.background_color AS work_status_bg,
              ws.border_color AS work_status_border,
              eff.description AS booked_description,
              eff.hour AS booked_hour,
              eff.min AS booked_min,
              (SELECT COUNT(*)::int FROM task_images ti WHERE ti.company_id = t.company_id AND ti.task_id = t.id AND ti.image_type = 'reference') AS reference_image_count,
              (SELECT COUNT(*)::int FROM task_images ti WHERE ti.company_id = t.company_id AND ti.task_id = t.id AND ti.image_type = 'completion') AS completion_image_count,
              (SELECT COUNT(*)::int FROM task_comments tc WHERE tc.company_id = t.company_id AND tc.task_id = t.id) AS comments_count
       FROM tasks t
       JOIN users assignee ON assignee.id = t.assigned_to AND assignee.company_id = t.company_id
       LEFT JOIN users creator ON creator.id = t.created_by AND creator.company_id = t.company_id
       LEFT JOIN users approver ON approver.id = t.approval_user_id AND approver.company_id = t.company_id
       LEFT JOIN users reviewer ON reviewer.id = t.reviewed_by AND reviewer.company_id = t.company_id
       LEFT JOIN users closer ON closer.id = t.closed_by AND closer.company_id = t.company_id
       LEFT JOIN departments dept ON dept.id = t.department_id AND dept.company_id = t.company_id
       LEFT JOIN projects proj ON proj.id = t.project_id AND proj.company_id = t.company_id
       LEFT JOIN clients cli ON cli.id = proj.client_id AND cli.company_id = t.company_id
       LEFT JOIN project_tasks pt ON pt.id = t.project_task_id AND pt.company_id = t.company_id
       LEFT JOIN effort_types et ON et.id = t.effort_type_id AND et.company_id = t.company_id
       LEFT JOIN work_statuses ws ON ws.id = t.work_status_id AND ws.company_id = t.company_id
       LEFT JOIN task_efforts eff ON eff.id = t.effort_id AND eff.company_id = t.company_id
       WHERE t.company_id = $1
         AND t.assigned_to = ANY($2::int[])
         AND t.task_date = $3::date
         AND t.closed_at IS NULL
       ORDER BY t.priority DESC, t.id ASC`,
      [companyId, memberIds, viewDate]
    );

    for (const r of tasksRes.rows) {
      const uid = Number(r.assigned_to);
      if (!tasksByUser.has(uid)) tasksByUser.set(uid, []);
      tasksByUser.get(uid).push(formatTaskRow(r, actor, caps));
    }

    const oldRes = await query(
      `SELECT assigned_to, COUNT(*)::int AS pending_count
       FROM tasks
       WHERE company_id = $1
         AND assigned_to = ANY($2::int[])
         AND task_date < $3::date
         AND effort_id IS NULL
         AND status = 'pending'
         AND closed_at IS NULL
         AND is_leave = 0
       GROUP BY assigned_to`,
      [companyId, memberIds, viewDate]
    );
    for (const r of oldRes.rows) {
      oldPendingCountMap.set(Number(r.assigned_to), Number(r.pending_count || 0));
    }
  }

  const members = visibleMembers.map((m) => {
    const memberTasks = tasksByUser.get(Number(m.id)) || [];
    let assignedMinutes = 0;
    let bookedMinutes = 0;
    for (const t of memberTasks) {
      assignedMinutes += Number(t.estimateMinutes || 0);
      if (t.effortId) {
        bookedMinutes += Number(t.bookedHour || 0) * 60 + Number(t.bookedMin || 0);
      } else if (t.actualMinutes) {
        bookedMinutes += Number(t.actualMinutes || 0);
      }
    }

    const isOwnColumn = Number(m.id) === Number(actor.id);
    const isSuperAdminTarget = String(m.role_name || '').toUpperCase() === ROLE_NAMES.SUPER_ADMIN;
    const canAddTask =
      caps.canCreate &&
      (isOwnColumn || (caps.canAssignOthers && (!isSuperAdminTarget || caps.isSuperAdmin)));

    return {
      id: m.id,
      name: m.name,
      email: m.email,
      roleName: m.role_name,
      departmentId: m.department_id || 0,
      departmentName: m.department_id ? deptNameMap.get(m.department_id) || m.department_name || 'General' : 'General',
      assignedMinutes,
      bookedMinutes,
      oldPendingCount: oldPendingCountMap.get(Number(m.id)) || 0,
      canAddTask,
      canAddEffort: isOwnColumn && caps.canAddMyEffort,
      tasks: memberTasks,
    };
  });

  return {
    date: viewDate,
    today: todayIso(),
    allDepartments,
    members,
    permissions: caps,
  };
}

async function getOldPendingTasks(companyId, actor, { userId, beforeDate }) {
  const caps = actorCapabilities(actor);
  const targetUserId = Number(userId || actor.id);
  const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(beforeDate || '') ? beforeDate : todayIso();

  if (!caps.isSuperAdmin && targetUserId !== Number(actor.id)) {
    const employees = await getVisibleEmployees(companyId, actor);
    if (!employees.some((e) => Number(e.id) === targetUserId)) {
      throw new AppError('You do not have permission to view this employee’s pending tasks.', 403, 'FORBIDDEN');
    }
  }

  const res = await query(
    `SELECT t.id, t.title, t.details, t.estimate_minutes, t.priority, t.status,
            t.assigned_to, t.created_by,
            TO_CHAR(t.task_date, 'YYYY-MM-DD') AS task_date,
            p.name AS project_name,
            u.name AS employee_name
     FROM tasks t
     LEFT JOIN projects p ON p.id = t.project_id
     LEFT JOIN users u ON u.id = t.assigned_to
     WHERE t.company_id = $1
       AND t.assigned_to = $2
       AND t.task_date < $3::date
       AND t.effort_id IS NULL
       AND t.status = 'pending'
       AND t.closed_at IS NULL
       AND t.is_leave = 0
     ORDER BY t.task_date DESC, t.priority DESC, t.id DESC
     LIMIT 200`,
    [companyId, targetUserId, targetDate]
  );

  const employeeName = res.rows[0]?.employee_name || '';
  const tasks = res.rows.map((r) => ({
    id: r.id,
    title: r.title,
    details: r.details || '',
    projectName: r.project_name || '',
    taskDate: r.task_date,
    estimateMinutes: Number(r.estimate_minutes || 0),
    priority: Number(r.priority || 2),
    canClose:
      Number(r.assigned_to) === Number(actor.id) ||
      Number(r.created_by) === Number(actor.id) ||
      caps.canClose ||
      caps.canAssignOthers,
  }));

  return {
    employeeName,
    count: tasks.length,
    tasks,
  };
}

module.exports = {
  listImages,
  listWorkspace,
  getDailyBoard,
  getOldPendingTasks,
  getBoardData,
  getCalendarData,
  createTasks,
  updateTask,
  completeTask,
  reviewTask,
  closeTask,
  deleteTasks,
  listComments,
  addComment,
};
