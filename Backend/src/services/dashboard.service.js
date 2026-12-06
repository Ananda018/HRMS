const { query } = require('../config/db');
const { ROLE_NAMES } = require('../constants/roles');

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function nextOccurrenceInWindow(dateStr, todayStart, windowDays = 7) {
  if (!dateStr) return null;
  const [yearStr, monthStr, dayStr] = String(dateStr).split('-');
  const originYear = Number(yearStr);
  const month = Number(monthStr) - 1;
  const day = Number(dayStr);
  if (Number.isNaN(originYear) || Number.isNaN(month) || Number.isNaN(day)) return null;

  let nextDate = new Date(todayStart.getFullYear(), month, day);
  if (nextDate < todayStart) {
    nextDate = new Date(todayStart.getFullYear() + 1, month, day);
  }

  const diffDays = Math.round((nextDate - todayStart) / (1000 * 60 * 60 * 24));
  if (diffDays < 0 || diffDays > windowDays) return null;

  const years = nextDate.getFullYear() - originYear;
  return {
    diffDays,
    years,
    displayDate: `${String(day).padStart(2, '0')} ${MONTH_NAMES[month]}`,
  };
}

function computeUpcomingWishes(rows) {
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const wishes = [];

  for (const row of rows) {
    const bday = nextOccurrenceInWindow(row.dob, todayStart, 7);
    if (bday) {
      wishes.push({
        key: `birthday-${row.id}`,
        id: row.id,
        name: row.name,
        employeeCode: row.employee_code,
        departmentName: row.department_name,
        eventType: 'birthday',
        type: 'Birthday',
        icon: '🎂',
        isToday: bday.diffDays === 0,
        daysAway: bday.diffDays,
        displayDate: bday.displayDate,
      });
    }

    const anniv = nextOccurrenceInWindow(row.doj, todayStart, 7);
    if (anniv && anniv.years >= 1) {
      wishes.push({
        key: `anniversary-${row.id}`,
        id: row.id,
        name: row.name,
        employeeCode: row.employee_code,
        departmentName: row.department_name,
        eventType: 'anniversary',
        type: `${anniv.years} Yr Work Anniv.`,
        icon: '🎉',
        isToday: anniv.diffDays === 0,
        daysAway: anniv.diffDays,
        displayDate: anniv.displayDate,
      });
    }
  }

  return wishes.sort((a, b) => a.daysAway - b.daysAway || a.name.localeCompare(b.name));
}

async function getDashboardSummary(companyId, userId, actor = null) {
  const isSA = actor?.roleName === ROLE_NAMES.SUPER_ADMIN;
  const leavePerms = Array.isArray(actor?.permissions?.leaves) ? actor.permissions.leaves : [];
  const canApproveLeaves = isSA || leavePerms.includes('approve');

  const [countsRes, managerRes, wishesRes, teamRes, latestLeaveRes, pendingLeavesRes] = await Promise.all([
    query(
      `SELECT
         (SELECT COUNT(*)::int FROM users WHERE company_id = $1 AND status = 'active') AS active_employees,
         (SELECT COUNT(*)::int FROM users WHERE company_id = $1 AND status <> 'active') AS inactive_employees,
         (SELECT COUNT(*)::int FROM departments WHERE company_id = $1 AND status = 'active') AS departments_count,
         (SELECT COUNT(*)::int FROM roles WHERE company_id = $1) AS roles_count,
         (SELECT COUNT(*)::int FROM users WHERE company_id = $1 AND manager_1_id = $2 AND status = 'active') AS direct_reports_count,
         (SELECT COUNT(*)::int FROM tasks WHERE company_id = $1 AND assigned_to = $2 AND status = 'pending') AS my_pending_tasks,
         (SELECT COUNT(*)::int FROM tasks WHERE company_id = $1 AND status = 'pending') AS company_pending_tasks,
         (SELECT COUNT(*)::int FROM tasks WHERE company_id = $1 AND status = 'waiting_approval') AS waiting_approval_tasks,
         (SELECT COUNT(*)::int FROM leave_requests WHERE company_id = $1 AND user_id = $2 AND status = 'pending') AS my_pending_leaves,
         (SELECT COUNT(*)::int FROM leave_requests WHERE company_id = $1 AND user_id = $2 AND status = 'approved') AS my_approved_leaves`,
      [companyId, userId]
    ),
    query(
      `SELECT m.id, m.name, m.email, r.name AS role_name
       FROM users u
       JOIN users m ON m.id = u.manager_1_id AND m.company_id = u.company_id
       JOIN roles r ON r.id = m.role_id AND r.company_id = u.company_id
       WHERE u.id = $1 AND u.company_id = $2 AND m.status = 'active'
       LIMIT 1`,
      [userId, companyId]
    ),
    query(
      `SELECT u.id, u.name, u.employee_code,
              TO_CHAR(u.dob, 'YYYY-MM-DD') AS dob,
              TO_CHAR(u.doj, 'YYYY-MM-DD') AS doj,
              d.name AS department_name
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id AND d.company_id = u.company_id
       WHERE u.company_id = $1 AND u.status = 'active' AND (u.dob IS NOT NULL OR u.doj IS NOT NULL)`,
      [companyId]
    ),
    query(
      `SELECT u.id, u.name, u.employee_code, u.email, r.name AS role_name, d.name AS department_name
       FROM users u
       JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
       LEFT JOIN departments d ON d.id = u.department_id AND d.company_id = u.company_id
       WHERE u.company_id = $1 AND u.status = 'active'
       ORDER BY u.id DESC
       LIMIT 6`,
      [companyId]
    ),
    query(
      `SELECT lr.id, lr.status, lr.day_type, lr.total_days,
              TO_CHAR(lr.start_date, 'YYYY-MM-DD') AS start_date,
              TO_CHAR(lr.end_date, 'YYYY-MM-DD') AS end_date,
              lr.created_at,
              lt.leave_type_name
       FROM leave_requests lr
       LEFT JOIN leave_types lt ON lt.id = lr.leave_type_id
       WHERE lr.company_id = $1 AND lr.user_id = $2 AND lr.status <> 'deleted'
       ORDER BY lr.created_at DESC, lr.id DESC
       LIMIT 1`,
      [companyId, userId]
    ),
    canApproveLeaves
      ? query(
          `SELECT lr.id, lr.status, lr.day_type, lr.total_days,
                  TO_CHAR(lr.start_date, 'YYYY-MM-DD') AS start_date,
                  TO_CHAR(lr.end_date, 'YYYY-MM-DD') AS end_date,
                  lr.created_at,
                  u.name AS employee_name, u.employee_code,
                  lt.leave_type_name
           FROM leave_requests lr
           JOIN users u ON u.id = lr.user_id AND u.company_id = lr.company_id
           LEFT JOIN leave_types lt ON lt.id = lr.leave_type_id
           WHERE lr.company_id = $1
             AND lr.status IN ('pending', 'withdraw_requested')
             AND lr.user_id <> $2
           ORDER BY lr.created_at DESC, lr.id DESC`,
          [companyId, userId]
        )
      : Promise.resolve({ rows: [] }),
  ]);

  const c = countsRes.rows[0] || {};
  const manager = managerRes.rows[0] || null;
  const latestLeave = latestLeaveRes.rows[0] || null;
  const pendingLeaveRows = pendingLeavesRes.rows || [];

  return {
    stats: {
      activeEmployees: c.active_employees || 0,
      inactiveEmployees: c.inactive_employees || 0,
      departmentsCount: c.departments_count || 0,
      rolesCount: c.roles_count || 0,
      directReportsCount: c.direct_reports_count || 0,
      myPendingTasks: c.my_pending_tasks || 0,
      companyPendingTasks: c.company_pending_tasks || 0,
      waitingApprovalTasks: c.waiting_approval_tasks || 0,
      myPendingLeaves: c.my_pending_leaves || 0,
      myApprovedLeaves: c.my_approved_leaves || 0,
      pendingLeaveApprovalsCount: canApproveLeaves ? pendingLeaveRows.length : 0,
    },
    canApproveLeaves,
    pendingLeaveNotifications: canApproveLeaves
      ? pendingLeaveRows.slice(0, 5).map((r) => ({
          id: r.id,
          employeeName: r.employee_name,
          employeeCode: r.employee_code || '',
          leaveTypeName: r.leave_type_name || 'Leave',
          dayType: r.day_type,
          startDate: r.start_date,
          endDate: r.end_date,
          totalDays: Number(r.total_days || 0),
          status: r.status,
          createdAt: r.created_at,
        }))
      : [],
    latestLeave: latestLeave
      ? {
          id: latestLeave.id,
          leaveTypeName: latestLeave.leave_type_name || 'Leave request',
          dayType: latestLeave.day_type,
          startDate: latestLeave.start_date,
          endDate: latestLeave.end_date,
          totalDays: Number(latestLeave.total_days || 0),
          status: latestLeave.status,
          createdAt: latestLeave.created_at,
        }
      : null,
    reportingTo: manager
      ? {
          id: manager.id,
          name: manager.name,
          email: manager.email,
          roleName: manager.role_name,
        }
      : null,
    upcomingWishes: computeUpcomingWishes(wishesRes.rows),
    recentTeam: teamRes.rows.map((row) => ({
      id: row.id,
      name: row.name,
      employeeCode: row.employee_code,
      email: row.email,
      roleName: row.role_name,
      departmentName: row.department_name,
    })),
  };
}

module.exports = {
  getDashboardSummary,
};
