const { query, withTransaction } = require('../config/db');
const { ROLE_NAMES } = require('../constants/roles');
const AppError = require('../utils/AppError');

function nextWorkingDateIso(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  // Skip Sunday (0) as fallback weekly off
  while (dt.getUTCDay() === 0) {
    dt.setUTCDate(dt.getUTCDate() + 1);
  }
  return dt.toISOString().slice(0, 10);
}

function addOneMonthClampedIso(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const nextMonthIndex = m; // 0-indexed next month since m is 1-12
  const firstNext = new Date(Date.UTC(y, nextMonthIndex, 1));
  const daysInNext = new Date(
    Date.UTC(firstNext.getUTCFullYear(), firstNext.getUTCMonth() + 1, 0)
  ).getUTCDate();
  const clampedDay = Math.min(d, daysInNext);
  return new Date(Date.UTC(firstNext.getUTCFullYear(), firstNext.getUTCMonth(), clampedDay))
    .toISOString()
    .slice(0, 10);
}

async function cloneRecurringProjectTask(client, ptRow) {
  let newStart = null;
  let newDue = null;
  if (ptRow.start_date) {
    const startStr = String(ptRow.start_date).slice(0, 10);
    newStart = addOneMonthClampedIso(startStr);
    if (ptRow.due_date) {
      const dueStr = String(ptRow.due_date).slice(0, 10);
      const spanDays = Math.round(
        (new Date(dueStr + 'T00:00:00Z').getTime() - new Date(startStr + 'T00:00:00Z').getTime()) /
          86400000
      );
      const nd = new Date(newStart + 'T00:00:00Z');
      nd.setUTCDate(nd.getUTCDate() + spanDays);
      newDue = nd.toISOString().slice(0, 10);
    }
  }

  await client.query(
    `INSERT INTO project_tasks (
       company_id, project_id, title, description, start_date, due_date,
       estimated_hour, estimated_min, assigned_to, is_recurring, status, sort_order, created_by
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE,1,$10,$11)`,
    [
      ptRow.company_id,
      ptRow.project_id,
      ptRow.title,
      ptRow.description,
      newStart,
      newDue,
      ptRow.estimated_hour,
      ptRow.estimated_min,
      ptRow.assigned_to,
      ptRow.sort_order || 0,
      ptRow.created_by,
    ]
  );
}

async function listEfforts(companyId, actor, filters = {}) {
  const isSuperAdmin = actor.roleName === ROLE_NAMES.SUPER_ADMIN;
  const canViewOthers = isSuperAdmin || (actor.permissions?.tasks || []).includes('assign_others');

  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const defaultFrom = `${y}-${m}-01`;
  const lastDay = new Date(Date.UTC(y, Number(m), 0)).getUTCDate();
  const defaultTo = `${y}-${m}-${String(lastDay).padStart(2, '0')}`;

  const dateFrom = /^\d{4}-\d{2}-\d{2}$/.test(filters.dateFrom || '') ? filters.dateFrom : defaultFrom;
  const dateTo = /^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo || '') ? filters.dateTo : defaultTo;

  const targetUserId =
    canViewOthers && Number(filters.userId || 0) > 0 ? Number(filters.userId) : actor.id;

  const res = await query(
    `SELECT e.*,
            TO_CHAR(e.date_added, 'YYYY-MM-DD') AS date_added_str,
            p.name AS project_name,
            c.name AS client_name,
            pt.title AS project_task_title,
            et.name AS effort_type_name,
            ws.name AS work_status_name,
            ws.background_color AS work_status_bg,
            ws.border_color AS work_status_border,
            ws.is_reassign AS work_status_reassign,
            u.name AS user_name,
            t.title AS assign_description,
            t.estimate_minutes AS assign_minutes
     FROM task_efforts e
     LEFT JOIN projects p ON p.id = e.project_id
     LEFT JOIN clients c ON c.id = p.client_id
     LEFT JOIN project_tasks pt ON pt.id = e.project_task_id
     LEFT JOIN effort_types et ON et.id = e.effort_type_id
     LEFT JOIN work_statuses ws ON ws.id = e.work_status_id
     LEFT JOIN users u ON u.id = e.user_id
     LEFT JOIN tasks t ON t.id = e.task_id
     WHERE e.company_id = $1
       AND e.user_id = $2
       AND e.date_added BETWEEN $3::date AND $4::date
     ORDER BY e.date_added DESC, e.id DESC`,
    [companyId, targetUserId, dateFrom, dateTo]
  );

  let totalMins = 0;
  const rows = res.rows.map((r) => {
    const mins = (Number(r.hour || 0) * 60) + Number(r.min || 0);
    totalMins += mins;
    return {
      id: r.id,
      companyId: r.company_id,
      projectId: r.project_id,
      projectName: r.project_name || 'General / No Project',
      clientName: r.client_name || '',
      projectTaskId: r.project_task_id,
      projectTaskTitle: r.project_task_title || '',
      taskId: r.task_id,
      userId: r.user_id,
      userName: r.user_name || '',
      description: r.description,
      assignDescription: r.assign_description || '',
      assignMinutes: Number(r.assign_minutes || 0),
      hour: Number(r.hour || 0),
      min: Number(r.min || 0),
      effortTypeId: r.effort_type_id,
      effortTypeName: r.effort_type_name || '',
      workStatusId: r.work_status_id,
      workStatusName: r.work_status_name || '',
      workStatusBg: r.work_status_bg || '#ffffff',
      workStatusBorder: r.work_status_border || '#dfe3ee',
      dateAdded: r.date_added_str,
      billable: Number(r.billable || 2),
      createdAt: r.created_at,
    };
  });

  const totalHours = Math.floor(totalMins / 60);
  const remMins = totalMins % 60;

  return {
    dateFrom,
    dateTo,
    userId: targetUserId,
    rows,
    summary: {
      totalMinutes: totalMins,
      totalTimeFormatted: `${totalHours}:${String(remMins).padStart(2, '0')}`,
      entryCount: rows.length,
    },
  };
}

async function bookEffort(companyId, actor, payload) {
  const isSuperAdmin = actor.roleName === ROLE_NAMES.SUPER_ADMIN;
  const taskPerms = actor.permissions?.tasks || [];
  const canAddEffort = isSuperAdmin || taskPerms.includes('add_my_effort') || taskPerms.includes('create');
  if (!canAddEffort) {
    throw new AppError('You do not have permission to book effort.', 403, 'FORBIDDEN');
  }

  const targetUserId =
    payload.userId && (isSuperAdmin || taskPerms.includes('assign_others'))
      ? Number(payload.userId)
      : actor.id;

  const [wsRes, etRes, userRes] = await Promise.all([
    query(`SELECT * FROM work_statuses WHERE id = $1 AND company_id = $2`, [
      payload.workStatusId,
      companyId,
    ]),
    query(`SELECT * FROM effort_types WHERE id = $1 AND company_id = $2`, [
      payload.effortTypeId,
      companyId,
    ]),
    query(`SELECT id, department_id FROM users WHERE id = $1 AND company_id = $2 AND status = 'active'`, [
      targetUserId,
      companyId,
    ]),
  ]);

  if (wsRes.rows.length === 0) throw new AppError('Selected work status not found.', 400, 'INVALID_WORK_STATUS');
  if (etRes.rows.length === 0) throw new AppError('Selected effort type not found.', 400, 'INVALID_EFFORT_TYPE');
  if (userRes.rows.length === 0) throw new AppError('Target employee not found.', 400, 'INVALID_USER');

  const workStatus = wsRes.rows[0];
  const targetUser = userRes.rows[0];
  const normalizedWsName = String(workStatus.name || '').trim().toUpperCase();
  const isNotAttended = normalizedWsName === 'NOT ATTEND' || normalizedWsName === 'NOT ATTENDED';
  const bookedHour = isNotAttended ? 0 : Number(payload.hour || 0);
  const bookedMin = isNotAttended ? 0 : Number(payload.min || 0);

  let taskId = payload.taskId ? Number(payload.taskId) : null;
  let existingTask = null;

  if (taskId) {
    const tRes = await query(
      `SELECT * FROM tasks WHERE id = $1 AND company_id = $2 LIMIT 1`,
      [taskId, companyId]
    );
    if (tRes.rows.length === 0) throw new AppError('Task not found.', 404, 'NOT_FOUND');
    existingTask = tRes.rows[0];
    if (existingTask.closed_at || existingTask.status === 'closed') {
      throw new AppError('This task is closed and can no longer be booked.', 409, 'TASK_CLOSED');
    }
    if (!isSuperAdmin && Number(existingTask.assigned_to) !== Number(actor.id)) {
      throw new AppError('Only the assigned employee can book effort on this task.', 403, 'FORBIDDEN');
    }
    if (existingTask.effort_id) {
      throw new AppError('Effort has already been booked for this task.', 409, 'ALREADY_BOOKED');
    }
  }

  const effectiveProjectId = payload.projectId
    ? Number(payload.projectId)
    : existingTask?.project_id || null;
  const effectiveProjectTaskId = payload.projectTaskId
    ? Number(payload.projectTaskId)
    : existingTask?.project_task_id || null;

  let billable = existingTask?.billable || 2;
  if (effectiveProjectId) {
    const projRes = await query(
      `SELECT id, billable FROM projects WHERE id = $1 AND company_id = $2`,
      [effectiveProjectId, companyId]
    );
    if (projRes.rows.length > 0) {
      billable = Number(projRes.rows[0].billable || 2);
    }
  }

  const result = await withTransaction(async (client) => {
    const totalBookedMins = bookedHour * 60 + bookedMin;

    // 1. Create scheduled task row if this was an ad-hoc effort booking
    if (!taskId) {
      const insTask = await client.query(
        `INSERT INTO tasks (
           company_id, title, details, assigned_to, created_by, department_id,
           due_date, task_date, estimate_minutes, priority, approval_mode, status,
           project_id, project_task_id, billable, completed_at, completed_note, actual_minutes
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7::date,$7::date,$8,$9,'none','completed',$10,$11,$12,NOW(),$13,$14)
         RETURNING id, estimate_minutes, priority, approval_mode, approval_user_id`,
        [
          companyId,
          payload.description.slice(0, 500),
          payload.description,
          targetUserId,
          actor.id,
          targetUser.department_id || null,
          payload.dateAdded,
          totalBookedMins,
          payload.priority || 3,
          effectiveProjectId,
          effectiveProjectTaskId,
          billable,
          payload.description,
          totalBookedMins,
        ]
      );
      existingTask = insTask.rows[0];
      taskId = existingTask.id;
    }

    const nextApprovalAction =
      existingTask.approval_mode && existingTask.approval_mode !== 'none' ? 0 : 1;

    // 2. Insert task_efforts row
    const effIns = await client.query(
      `INSERT INTO task_efforts (
         company_id, project_id, project_task_id, task_id, user_id, description,
         hour, min, effort_type_id, work_status_id, date_added, billable, next_day_task_action
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::date,$12,$13)
       RETURNING id`,
      [
        companyId,
        effectiveProjectId,
        effectiveProjectTaskId,
        taskId,
        targetUserId,
        payload.description,
        bookedHour,
        bookedMin,
        payload.effortTypeId,
        payload.workStatusId,
        payload.dateAdded,
        billable,
        nextApprovalAction,
      ]
    );
    const effortId = effIns.rows[0].id;

    // 3. Link effort onto tasks row & transition task status
    const nextTaskStatus =
      existingTask.approval_mode && existingTask.approval_mode !== 'none'
        ? 'waiting_approval'
        : 'completed';

    await client.query(
      `UPDATE tasks
       SET effort_id = $1,
           effort_type_id = $2,
           work_status_id = $3,
           project_id = COALESCE($4, project_id),
           project_task_id = COALESCE($5, project_task_id),
           actual_minutes = $6,
           completed_note = $7,
           completed_at = COALESCE(completed_at, NOW()),
           status = $8,
           updated_at = NOW()
       WHERE id = $9 AND company_id = $10`,
      [
        effortId,
        payload.effortTypeId,
        payload.workStatusId,
        effectiveProjectId,
        effectiveProjectTaskId,
        totalBookedMins,
        payload.description,
        nextTaskStatus,
        taskId,
        companyId,
      ]
    );

    // 4. Sync Project Task status + log + recurring clone if selected
    if (effectiveProjectTaskId && effectiveProjectId) {
      const ptRes = await client.query(
        `SELECT * FROM project_tasks WHERE id = $1 AND company_id = $2 AND is_active = TRUE`,
        [effectiveProjectTaskId, companyId]
      );
      if (ptRes.rows.length > 0) {
        const ptBefore = ptRes.rows[0];
        const derivedPtStatus = workStatus.is_reassign ? 2 : 3;

        await client.query(
          `INSERT INTO project_task_logs (company_id, project_task_id, project_id, user_id, status, note, log_date)
           VALUES ($1,$2,$3,$4,$5,$6,$7::date)`,
          [
            companyId,
            effectiveProjectTaskId,
            effectiveProjectId,
            targetUserId,
            derivedPtStatus,
            payload.description.slice(0, 500),
            payload.dateAdded,
          ]
        );

        await client.query(
          `UPDATE project_tasks SET status = $1, updated_at = NOW() WHERE id = $2`,
          [derivedPtStatus, effectiveProjectTaskId]
        );

        if (ptBefore.is_recurring && derivedPtStatus === 3 && Number(ptBefore.status) !== 3) {
          await cloneRecurringProjectTask(client, ptBefore);
        }
      }
    }

    // 5. Reassign carryover task onto next working date if work_status.is_reassign = true
    let reassignedTaskId = null;
    if (workStatus.is_reassign) {
      const nextDate = nextWorkingDateIso(payload.dateAdded);
      const carriedMinutes = existingTask.estimate_minutes || totalBookedMins;
      const reIns = await client.query(
        `INSERT INTO tasks (
           company_id, title, details, assigned_to, created_by, department_id,
           due_date, task_date, estimate_minutes, priority, approval_mode, approval_user_id,
           project_id, project_task_id, billable, status
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7::date,$7::date,$8,$9,$10,$11,$12,$13,$14,'pending')
         RETURNING id`,
        [
          companyId,
          payload.description.slice(0, 500),
          payload.description,
          targetUserId,
          targetUserId,
          targetUser.department_id || null,
          nextDate,
          carriedMinutes,
          3,
          existingTask.approval_mode || 'none',
          existingTask.approval_user_id || null,
          effectiveProjectId,
          effectiveProjectTaskId,
          billable,
        ]
      );
      reassignedTaskId = reIns.rows[0].id;
    }

    return {
      effortId,
      taskId,
      reassignedTaskId,
    };
  });

  return result;
}

module.exports = {
  listEfforts,
  bookEffort,
};
