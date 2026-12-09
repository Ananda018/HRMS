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

function todayLocalIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDaysIso(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function timeToMinutes(timeStr) {
  if (!timeStr) return null;
  const match = String(timeStr).match(/^(\d{2}):(\d{2})/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function formatTime12h(timeStr) {
  if (!timeStr) return '';
  const match = String(timeStr).match(/^(\d{2}):(\d{2})/);
  if (!match) return String(timeStr);
  let hour = Number(match[1]);
  const minute = match[2];
  const suffix = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12 || 12;
  return `${String(hour).padStart(2, '0')}:${minute} ${suffix}`;
}

function resolveWeekoffState(dateIso, policyRules, fallbackWeekoffSet) {
  const dObj = new Date(`${dateIso}T12:00:00`);
  const weekday = dObj.getDay();
  const occurrence = String(Math.floor((dObj.getDate() - 1) / 7) + 1);

  if (policyRules && typeof policyRules === 'object' && Object.keys(policyRules).length > 0) {
    const dayMap = policyRules[String(weekday)];
    if (dayMap && typeof dayMap === 'object') {
      const val = String(dayMap[occurrence] || 'none').toLowerCase();
      if (val === 'full' || val === 'half') return val;
    }
    return 'none';
  }

  return fallbackWeekoffSet && fallbackWeekoffSet.has(weekday) ? 'full' : 'none';
}

function findHolidayForDate(holidays, dateIso) {
  for (const h of holidays) {
    if (dateIso >= h.start_date && dateIso <= h.end_date) {
      return h;
    }
  }
  return null;
}

async function getDashboardSummary(companyId, userId, actor = null) {
  const isSA = actor?.roleName === ROLE_NAMES.SUPER_ADMIN;
  const perms = actor?.permissions || {};
  const leavePerms = Array.isArray(perms.leaves) ? perms.leaves : [];
  const attendancePerms = Array.isArray(perms.attendance) ? perms.attendance : [];
  const projectPerms = Array.isArray(perms.projects) ? perms.projects : [];
  const clientPerms = Array.isArray(perms.clients) ? perms.clients : [];
  const ssPerms = Array.isArray(perms.screenshots) ? perms.screenshots : [];
  const taskPerms = Array.isArray(perms.tasks) ? perms.tasks : [];

  const canApproveLeaves = isSA || leavePerms.includes('approve');
  const canViewAttendanceTeam = isSA || attendancePerms.includes('view_team');
  const canViewMyAttendance =
    isSA || attendancePerms.some((k) => ['view_own', 'mark', 'view_team'].includes(k));
  const canViewProjects = isSA || projectPerms.includes('view');
  const canViewClients = isSA || clientPerms.includes('view');
  const canViewTeamScreenshots = isSA || ssPerms.some((k) => ['view_report', 'view_team'].includes(k));
  const canViewScreenshotInsight = isSA || canViewTeamScreenshots || ssPerms.includes('view_own');
  const canViewAllTasks = isSA || taskPerms.includes('assign_others');

  const todayIso = todayLocalIso();

  const [
    countsRes,
    managerRes,
    wishesRes,
    teamRes,
    latestLeaveRes,
    pendingLeavesRes,
    companyRes,
    shiftsRes,
    policiesRes,
    holidaysRes,
    activeUsersRes,
    recentAttendancesRes,
    approvedLeavesRes,
    taskSnapshotRes,
    todayScreenshotsRes,
    todayAppUsageRes,
  ] = await Promise.all([
    query(
      `SELECT
         (SELECT COUNT(*)::int FROM users WHERE company_id = $1 AND status = 'active') AS active_employees,
         (SELECT COUNT(*)::int FROM users WHERE company_id = $1 AND status <> 'active') AS inactive_employees,
         (SELECT COUNT(*)::int FROM departments WHERE company_id = $1 AND status = 'active') AS departments_count,
         (SELECT COUNT(*)::int FROM roles WHERE company_id = $1) AS roles_count,
         (SELECT COUNT(*)::int FROM users WHERE company_id = $1 AND manager_1_id = $2 AND status = 'active') AS direct_reports_count,
         (SELECT COUNT(*)::int FROM tasks WHERE company_id = $1 AND assigned_to = $2 AND status IN ('pending', 'in_progress')) AS my_pending_tasks,
         (SELECT COUNT(*)::int FROM tasks WHERE company_id = $1 AND status IN ('pending', 'in_progress')) AS company_pending_tasks,
         (SELECT COUNT(*)::int FROM tasks WHERE company_id = $1 AND status = 'waiting_approval') AS waiting_approval_tasks,
         (SELECT COUNT(*)::int FROM leave_requests WHERE company_id = $1 AND user_id = $2 AND status = 'pending') AS my_pending_leaves,
         (SELECT COUNT(*)::int FROM leave_requests WHERE company_id = $1 AND user_id = $2 AND status = 'approved') AS my_approved_leaves,
         (SELECT COUNT(*)::int FROM projects WHERE company_id = $1 AND active = 0) AS active_projects,
         (SELECT COUNT(*)::int FROM projects WHERE company_id = $1 AND active = 0 AND billable = 2) AS billable_projects,
         (SELECT COUNT(*)::int FROM projects WHERE company_id = $1 AND active = 0 AND billable = 1) AS non_billable_projects,
         (SELECT COUNT(*)::int FROM clients WHERE company_id = $1 AND status = 'active') AS active_clients,
         (SELECT COALESCE(SUM(hour * 60 + min), 0)::int FROM task_efforts WHERE company_id = $1 AND date_added = $3::date) AS company_effort_today_mins,
         (SELECT COALESCE(SUM(hour * 60 + min), 0)::int FROM task_efforts WHERE company_id = $1 AND user_id = $2 AND date_added = $3::date) AS my_effort_today_mins,
         (SELECT COALESCE(SUM(hour * 60 + min), 0)::int FROM task_efforts WHERE company_id = $1 AND date_added >= DATE_TRUNC('month', $3::date) AND date_added <= $3::date) AS company_effort_month_mins,
         (SELECT COALESCE(SUM(hour * 60 + min), 0)::int FROM task_efforts WHERE company_id = $1 AND user_id = $2 AND date_added >= DATE_TRUNC('month', $3::date) AND date_added <= $3::date) AS my_effort_month_mins`,
      [companyId, userId, todayIso]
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
    query(
      `SELECT shift_name, shift_in_time, shift_out_time, grace_minutes,
              half_day_minutes, full_day_minutes, weekly_off_days
       FROM companies WHERE id = $1 LIMIT 1`,
      [companyId]
    ),
    query(
      `SELECT id, shift_name, shift_in_time, shift_out_time, grace_minutes, is_default
       FROM shifts
       WHERE company_id = $1 AND is_active = TRUE
       ORDER BY is_default DESC, id ASC`,
      [companyId]
    ),
    query(
      `SELECT id, policy_name, rules, is_default
       FROM weekoff_policies
       WHERE company_id = $1 AND is_active = TRUE
       ORDER BY is_default DESC, id ASC`,
      [companyId]
    ),
    query(
      `SELECT id, title,
              TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
              TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
              bg_color, text_color
       FROM holidays
       WHERE company_id = $1
         AND status = 'active'
         AND end_date >= ($2::date - INTERVAL '21 days')
         AND start_date <= ($2::date + INTERVAL '60 days')
       ORDER BY start_date ASC`,
      [companyId, todayIso]
    ),
    query(
      `SELECT u.id, u.name, u.employee_code, u.shift_id, u.weekoff_policy_id,
              u.work_mode, d.name AS department_name
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id AND d.company_id = u.company_id
       WHERE u.company_id = $1 AND u.status = 'active'
       ORDER BY u.name ASC`,
      [companyId]
    ),
    query(
      `SELECT user_id,
              TO_CHAR(punch_date, 'YYYY-MM-DD') AS punch_date,
              TO_CHAR(punch_in_time, 'HH24:MI:SS') AS punch_in_time,
              TO_CHAR(punch_out_time, 'HH24:MI:SS') AS punch_out_time,
              attendance_time, status
       FROM attendances
       WHERE company_id = $1
         AND is_active = 1
         AND punch_date >= ($2::date - INTERVAL '21 days')
         AND punch_date <= $2::date`,
      [companyId, todayIso]
    ),
    query(
      `SELECT user_id,
              TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
              TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
              day_type
       FROM leave_requests
       WHERE company_id = $1
         AND status = 'approved'
         AND end_date >= ($2::date - INTERVAL '21 days')
         AND start_date <= ($2::date + INTERVAL '28 days')`,
      [companyId, todayIso]
    ),
    query(
      `SELECT id, title, priority, status,
              TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
              TO_CHAR(task_date, 'YYYY-MM-DD') AS task_date,
              estimate_minutes
       FROM tasks
       WHERE company_id = $1
         AND assigned_to = $2
         AND status IN ('pending', 'in_progress', 'waiting_approval')
       ORDER BY due_date ASC, priority DESC
       LIMIT 24`,
      [companyId, userId]
    ),
    canViewScreenshotInsight
      ? query(
          `SELECT us.user_id, u.name AS user_name, u.employee_code, us.idle_status
           FROM user_screenshots us
           JOIN users u ON u.id = us.user_id
           WHERE us.company_id = $1
             AND us.time_stamp >= $2::date
             AND us.time_stamp < ($2::date + INTERVAL '1 day')
             ${canViewTeamScreenshots ? '' : 'AND us.user_id = $3'}`,
          canViewTeamScreenshots ? [companyId, todayIso] : [companyId, todayIso, userId]
        )
      : Promise.resolve({ rows: [] }),
    canViewScreenshotInsight
      ? query(
          `SELECT app_name,
                  SUM(duration_seconds)::bigint AS duration_seconds,
                  SUM(key_press_count)::bigint AS key_count,
                  SUM(mouse_click_count)::bigint AS click_count,
                  SUM(mouse_move_count)::bigint AS move_count
           FROM screenshot_user_app_usage
           WHERE company_id = $1
             AND created_at >= $2::date
             AND created_at < ($2::date + INTERVAL '1 day')
             ${canViewTeamScreenshots ? '' : 'AND user_id = $3'}
           GROUP BY app_name
           ORDER BY duration_seconds DESC`,
          canViewTeamScreenshots ? [companyId, todayIso] : [companyId, todayIso, userId]
        )
      : Promise.resolve({ rows: [] }),
  ]);

  const c = countsRes.rows[0] || {};
  const manager = managerRes.rows[0] || null;
  const latestLeave = latestLeaveRes.rows[0] || null;
  const pendingLeaveRows = pendingLeavesRes.rows || [];

  const companyDefaults = companyRes.rows[0] || {
    shift_name: 'General Shift',
    shift_in_time: '09:30',
    shift_out_time: '18:30',
    grace_minutes: 15,
    weekly_off_days: [0],
  };

  const fallbackWeekoffSet = new Set(
    (Array.isArray(companyDefaults.weekly_off_days) ? companyDefaults.weekly_off_days : [0]).map(Number)
  );

  const shiftMap = new Map();
  let defaultShift = null;
  for (const s of shiftsRes.rows || []) {
    shiftMap.set(Number(s.id), s);
    if (!defaultShift || s.is_default) {
      defaultShift = s;
    }
  }
  if (!defaultShift) {
    defaultShift = {
      shift_name: companyDefaults.shift_name || 'General Shift',
      shift_in_time: companyDefaults.shift_in_time || '09:30',
      shift_out_time: companyDefaults.shift_out_time || '18:30',
      grace_minutes: Number(companyDefaults.grace_minutes ?? 15),
    };
  }

  const policyMap = new Map();
  let defaultPolicy = null;
  for (const p of policiesRes.rows || []) {
    policyMap.set(Number(p.id), p);
    if (!defaultPolicy || p.is_default) {
      defaultPolicy = p;
    }
  }

  const holidays = holidaysRes.rows || [];
  const activeUsers = activeUsersRes.rows || [];
  const activeUserMap = new Map();
  for (const u of activeUsers) {
    activeUserMap.set(Number(u.id), u);
  }

  const attByDate = new Map();
  for (const a of recentAttendancesRes.rows || []) {
    if (!attByDate.has(a.punch_date)) attByDate.set(a.punch_date, new Map());
    attByDate.get(a.punch_date).set(Number(a.user_id), a);
  }

  const leavesByUser = new Map();
  for (const lv of approvedLeavesRes.rows || []) {
    const uid = Number(lv.user_id);
    if (!leavesByUser.has(uid)) leavesByUser.set(uid, []);
    leavesByUser.get(uid).push(lv);
  }

  const isUserOnApprovedLeave = (uid, dateIso) => {
    const list = leavesByUser.get(Number(uid));
    if (!list) return false;
    return list.some((lv) => dateIso >= lv.start_date && dateIso <= lv.end_date);
  };

  const getUserShift = (u) =>
    (u?.shift_id && shiftMap.get(Number(u.shift_id))) || defaultShift;

  const getUserPolicyRules = (u) =>
    (u?.weekoff_policy_id && policyMap.get(Number(u.weekoff_policy_id))?.rules) ||
    defaultPolicy?.rules ||
    null;

  // ── Today's Attendance & Off Today & Modal Lists ────────────────────────────
  const todayAttMap = attByDate.get(todayIso) || new Map();
  const todayHoliday = findHolidayForDate(holidays, todayIso);

  const presentList = [];
  const lateList = [];
  const absentList = [];
  const offTodayItems = [];
  let offLeaveCount = 0;
  let offWeekOffCount = 0;
  let offAbsentCount = 0;

  for (const u of activeUsers) {
    const uid = Number(u.id);
    const att = todayAttMap.get(uid);
    const shift = getUserShift(u);
    const grace = Number(shift?.grace_minutes ?? 15);
    const cutoffMins = (timeToMinutes(shift?.shift_in_time || '09:30') ?? 570) + grace;

    if (att && att.punch_in_time) {
      const punchMins = timeToMinutes(att.punch_in_time);
      const isLate = punchMins !== null && punchMins > cutoffMins;
      const item = {
        id: uid,
        name: u.name,
        employeeCode: u.employee_code || '',
        departmentName: u.department_name || '',
        workMode: u.work_mode || 'WFO',
        punchInTime: formatTime12h(att.punch_in_time),
        punchOutTime: att.punch_out_time ? formatTime12h(att.punch_out_time) : '',
        isLate,
      };
      presentList.push(item);
      if (isLate) lateList.push(item);
    } else if (todayHoliday) {
      offTodayItems.push({
        id: uid,
        name: u.name,
        employeeCode: u.employee_code || '',
        departmentName: u.department_name || '',
        reason: 'Holiday',
      });
    } else if (isUserOnApprovedLeave(uid, todayIso)) {
      offLeaveCount += 1;
      offTodayItems.push({
        id: uid,
        name: u.name,
        employeeCode: u.employee_code || '',
        departmentName: u.department_name || '',
        reason: 'Leave',
      });
    } else if (resolveWeekoffState(todayIso, getUserPolicyRules(u), fallbackWeekoffSet) === 'full') {
      offWeekOffCount += 1;
      offTodayItems.push({
        id: uid,
        name: u.name,
        employeeCode: u.employee_code || '',
        departmentName: u.department_name || '',
        reason: 'Week Off',
      });
    } else {
      offAbsentCount += 1;
      absentList.push({
        id: uid,
        name: u.name,
        employeeCode: u.employee_code || '',
        departmentName: u.department_name || '',
        workMode: u.work_mode || 'WFO',
        punchInTime: '',
        punchOutTime: '',
        isLate: false,
      });
      offTodayItems.push({
        id: uid,
        name: u.name,
        employeeCode: u.employee_code || '',
        departmentName: u.department_name || '',
        reason: 'Absent',
      });
    }
  }

  const reasonPriority = { Leave: 1, Absent: 2, 'Week Off': 3, Holiday: 4 };
  offTodayItems.sort((a, b) => (reasonPriority[a.reason] || 9) - (reasonPriority[b.reason] || 9));

  // ── My Today Punch Card ─────────────────────────────────────────────────────
  const meUser = activeUserMap.get(Number(userId)) || {};
  const myShift = getUserShift(meUser);
  const myTodayAtt = todayAttMap.get(Number(userId)) || null;
  const myPunchInMins = myTodayAtt?.punch_in_time ? timeToMinutes(myTodayAtt.punch_in_time) : null;
  const myCutoffMins =
    (timeToMinutes(myShift?.shift_in_time || '09:30') ?? 570) +
    Number(myShift?.grace_minutes ?? 15);
  const myTodayAttendance = {
    punchDate: todayIso,
    status: myTodayAtt?.punch_out_time
      ? 'completed'
      : myTodayAtt?.punch_in_time
        ? 'punched_in'
        : 'not_punched',
    punchInTime: myTodayAtt?.punch_in_time ? formatTime12h(myTodayAtt.punch_in_time) : '',
    punchOutTime: myTodayAtt?.punch_out_time ? formatTime12h(myTodayAtt.punch_out_time) : '',
    workedMinutes: Number(myTodayAtt?.attendance_time || 0),
    workMode: meUser.work_mode || 'WFO',
    shiftName: myShift?.shift_name || 'General Shift',
    shiftInTime: formatTime12h(myShift?.shift_in_time || '09:30'),
    shiftOutTime: formatTime12h(myShift?.shift_out_time || '18:30'),
    isLate: myPunchInMins !== null && myPunchInMins > myCutoffMins,
    holidayTitle: todayHoliday?.title || '',
    weekoffState: resolveWeekoffState(todayIso, getUserPolicyRules(meUser), fallbackWeekoffSet),
  };

  // ── My Assigned Shifts (28 days starting Monday of current week) ─────────────
  const todayObj = new Date(`${todayIso}T12:00:00`);
  const jsDay = todayObj.getDay();
  const offsetToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const weekStartIso = addDaysIso(todayIso, offsetToMonday);
  const myPolicyRules = getUserPolicyRules(meUser);
  const myShiftSchedule = [];
  for (let i = 0; i < 28; i += 1) {
    const dIso = addDaysIso(weekStartIso, i);
    const dt = new Date(`${dIso}T12:00:00`);
    const hol = findHolidayForDate(holidays, dIso);
    const wo = resolveWeekoffState(dIso, myPolicyRules, fallbackWeekoffSet);
    let status = 'scheduled';
    if (hol) status = 'holiday';
    else if (wo === 'full') status = 'week_off';
    else if (wo === 'half') status = 'half_week_off';
    else if (dIso === todayIso) status = 'today';

    myShiftSchedule.push({
      date: dIso,
      dayShort: dt.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNum: dt.toLocaleDateString('en-US', { day: '2-digit' }),
      monthShort: dt.toLocaleDateString('en-US', { month: 'short' }),
      shiftName: myShift?.shift_name || 'General Shift',
      shiftTimeLabel: `${formatTime12h(myShift?.shift_in_time || '09:30')} - ${formatTime12h(
        myShift?.shift_out_time || '18:30'
      )}`,
      status,
      holidayTitle: hol?.title || '',
      isToday: dIso === todayIso,
    });
  }

  // ── 7-Day Attendance Trend (last 7 working days up to today) ────────────────
  const trendDays = [];
  for (let back = 0; back < 21 && trendDays.length < 7; back += 1) {
    const dIso = addDaysIso(todayIso, -back);
    const dt = new Date(`${dIso}T12:00:00`);
    const hol = findHolidayForDate(holidays, dIso);
    const dayAtt = attByDate.get(dIso) || new Map();

    let scheduledCount = 0;
    let presentCount = 0;
    for (const u of activeUsers) {
      const att = dayAtt.get(Number(u.id));
      if (att && att.punch_in_time) {
        presentCount += 1;
        scheduledCount += 1;
      } else if (!hol && resolveWeekoffState(dIso, getUserPolicyRules(u), fallbackWeekoffSet) !== 'full') {
        scheduledCount += 1;
      }
    }

    if (scheduledCount === 0 && presentCount === 0) {
      continue;
    }

    const totalDenom = scheduledCount || activeUsers.length || 1;
    const pct = Math.min(100, Math.round((presentCount / totalDenom) * 100));
    trendDays.unshift({
      date: dIso,
      dayShort: dt.toLocaleDateString('en-US', { weekday: 'short' }),
      label: dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      present: presentCount,
      total: scheduledCount || activeUsers.length,
      pct,
    });
  }
  const trendAvgPct =
    trendDays.length > 0
      ? Math.round(trendDays.reduce((acc, d) => acc + d.pct, 0) / trendDays.length)
      : 0;

  // ── Upcoming Holidays (next 60 days) ────────────────────────────────────────
  const upcomingHolidays = holidays
    .filter((h) => h.end_date >= todayIso)
    .slice(0, 5)
    .map((h) => {
      const dt = new Date(`${h.start_date}T12:00:00`);
      return {
        id: h.id,
        title: h.title,
        startDate: h.start_date,
        endDate: h.end_date,
        dayNum: dt.toLocaleDateString('en-US', { day: '2-digit' }),
        monthShort: dt.toLocaleDateString('en-US', { month: 'short' }),
        weekdayShort: dt.toLocaleDateString('en-US', { weekday: 'short' }),
        bgColor: h.bg_color || '#fef3c7',
        textColor: h.text_color || '#92400e',
      };
    });

  // ── Activity Insight (today's screenshot & input telemetry) ─────────────────
  let activityInsight = null;
  if (canViewScreenshotInsight) {
    const ssRows = todayScreenshotsRes.rows || [];
    const totalScreenshots = ssRows.length;
    let activeScreenshots = 0;
    let idleScreenshots = 0;
    const userSsCounts = new Map();
    for (const r of ssRows) {
      // idle_status: 1 = Active, 0 = Idle
      const isIdle = Number(r.idle_status) === 0;
      if (isIdle) idleScreenshots += 1;
      else activeScreenshots += 1;

      const uid = Number(r.user_id);
      const prev = userSsCounts.get(uid) || {
        id: uid,
        name: r.user_name,
        employeeCode: r.employee_code || '',
        total: 0,
        idle: 0,
      };
      prev.total += 1;
      if (isIdle) prev.idle += 1;
      userSsCounts.set(uid, prev);
    }

    const appRows = todayAppUsageRes.rows || [];
    let totalDurationSeconds = 0;
    let totalKeys = 0;
    let totalClicks = 0;
    let totalMoves = 0;
    const appsFormatted = appRows.map((a) => {
      const sec = Number(a.duration_seconds || 0);
      const keys = Number(a.key_count || 0);
      const clicks = Number(a.click_count || 0);
      const moves = Number(a.move_count || 0);
      totalDurationSeconds += sec;
      totalKeys += keys;
      totalClicks += clicks;
      totalMoves += moves;
      const mins = sec / 60;
      const inputPerMin = mins > 0 ? Number(((keys + clicks) / mins).toFixed(1)) : 0;
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      return {
        appName: a.app_name || 'Unknown',
        durationSeconds: sec,
        durationLabel: h > 0 ? `${h}h ${m}m` : `${m}m`,
        keys,
        clicks,
        inputPerMin,
      };
    });

    const topAppsByTime = appsFormatted.slice(0, 5);
    const topAppsByEngagement = [...appsFormatted]
      .filter((a) => a.durationSeconds >= 60)
      .sort((a, b) => b.inputPerMin - a.inputPerMin)
      .slice(0, 5);

    const flaggedUsers = canViewTeamScreenshots
      ? Array.from(userSsCounts.values())
          .filter((u) => u.total >= 4 && u.idle / u.total >= 0.5)
          .sort((a, b) => b.idle / b.total - a.idle / a.total)
          .slice(0, 4)
          .map((u) => ({
            ...u,
            idlePercent: Math.round((u.idle / u.total) * 100),
          }))
      : [];

    const activePercent =
      totalScreenshots > 0 ? Math.round((activeScreenshots / totalScreenshots) * 100) : 0;

    activityInsight = {
      date: todayIso,
      scope: canViewTeamScreenshots ? 'team' : 'self',
      totalScreenshots,
      activeScreenshots,
      idleScreenshots,
      activePercent,
      activeUsersCount: userSsCounts.size,
      totalDurationSeconds,
      totalKeys,
      totalClicks,
      totalMoves,
      topAppsByTime,
      topAppsByEngagement,
      flaggedUsers,
    };
  }

  // ── Tasks Board Preview (Yesterday / Today / Upcoming) ──────────────────────
  const taskRows = taskSnapshotRes.rows || [];
  const taskBuckets = { yesterday: [], today: [], upcoming: [] };
  for (const t of taskRows) {
    const item = {
      id: t.id,
      title: t.title,
      priority: Number(t.priority || 2),
      status: t.status,
      dueDate: t.due_date,
      taskDate: t.task_date,
      estimateMinutes: Number(t.estimate_minutes || 0),
    };
    const cmpDate = t.task_date || t.due_date;
    if (cmpDate && cmpDate < todayIso) {
      if (taskBuckets.yesterday.length < 4) taskBuckets.yesterday.push(item);
    } else if (cmpDate === todayIso) {
      if (taskBuckets.today.length < 4) taskBuckets.today.push(item);
    } else if (taskBuckets.upcoming.length < 4) {
      taskBuckets.upcoming.push(item);
    }
  }

  return {
    permissions: {
      canApproveLeaves,
      canViewAttendanceTeam,
      canViewMyAttendance,
      canViewProjects,
      canViewClients,
      canViewScreenshotInsight,
      canViewTeamScreenshots,
      canViewAllTasks,
    },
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
      activeProjects: c.active_projects || 0,
      billableProjects: c.billable_projects || 0,
      nonBillableProjects: c.non_billable_projects || 0,
      activeClients: c.active_clients || 0,
      presentToday: presentList.length,
      lateToday: lateList.length,
      absentToday: absentList.length,
      onLeaveToday: offLeaveCount,
      weekOffToday: offWeekOffCount,
      myEffortTodayMins: c.my_effort_today_mins || 0,
      companyEffortTodayMins: c.company_effort_today_mins || 0,
      myEffortMonthMins: c.my_effort_month_mins || 0,
      companyEffortMonthMins: c.company_effort_month_mins || 0,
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
    upcomingHolidays,
    myTodayAttendance,
    myShiftSchedule,
    attendanceTrend: {
      avgPct: trendAvgPct,
      totalEmployees: activeUsers.length,
      days: trendDays,
    },
    offToday: canViewAttendanceTeam
      ? {
          isCompanyHoliday: Boolean(todayHoliday),
          holidayTitle: todayHoliday?.title || '',
          summary: {
            leave: offLeaveCount,
            weekOff: offWeekOffCount,
            absent: offAbsentCount,
            total: offTodayItems.length,
          },
          items: offTodayItems,
        }
      : null,
    attendanceModalLists: canViewAttendanceTeam
      ? {
          present: presentList,
          late: lateList,
          absent: absentList,
        }
      : null,
    activityInsight,
    taskBuckets,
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
