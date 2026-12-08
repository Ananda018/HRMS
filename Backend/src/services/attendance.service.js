const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const sharp = require('sharp');
const { query } = require('../config/db');
const { ROLE_NAMES } = require('../constants/roles');
const AppError = require('../utils/AppError');

const UPLOAD_ROOT = path.resolve(__dirname, '../../uploads/attendance');

function hasAnyAttendancePermission(actor, keys) {
  if (actor.roleName === ROLE_NAMES.SUPER_ADMIN) return true;
  const perms = actor.permissions?.attendance;
  return Array.isArray(perms) && keys.some((k) => perms.includes(k));
}

function haversineDistanceMetres(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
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

function formatDisplayDate(isoDate) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

function todayLocalIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function currentLocalTimeSql() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

function timeToMinutesOfDay(timeStr) {
  if (!timeStr) return null;
  const match = String(timeStr).match(/^(\d{2}):(\d{2})/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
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

async function normalizeSelfieBuffer(buffer) {
  if (!buffer || buffer.length < 12) {
    throw new AppError('Attendance selfie image is required.', 400, 'MISSING_IMAGE');
  }

  const isJpeg = buffer.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
  const isPng = buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isJpeg && !isPng && !isWebp) {
    throw new AppError('Use a valid JPEG, PNG, or WebP photo.', 400, 'INVALID_IMAGE');
  }

  return sharp(buffer, { limitInputPixels: 40000000 })
    .rotate()
    .resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 75 })
    .toBuffer();
}

async function getAttendanceProfile(companyId, userId, actor) {
  const res = await query(
    `SELECT u.id, u.name, u.email, u.employee_code, u.work_mode, u.is_mobile_attendance_enabled,
            u.shift_id, u.weekoff_policy_id,
            TO_CHAR(u.doj, 'YYYY-MM-DD') AS doj,
            r.name AS role_name, d.name AS department_name,
            c.name AS company_name,
            COALESCE(s.shift_name, c.shift_name) AS shift_name,
            COALESCE(s.shift_in_time, c.shift_in_time) AS shift_in_time,
            COALESCE(s.shift_out_time, c.shift_out_time) AS shift_out_time,
            COALESCE(s.grace_minutes, c.grace_minutes) AS grace_minutes,
            COALESCE(s.full_day_minutes, c.full_day_minutes) AS full_day_minutes,
            COALESCE(s.half_day_minutes, c.half_day_minutes) AS half_day_minutes,
            COALESCE(wp.policy_name, dwp.policy_name) AS weekoff_policy_name,
            c.geofence_enabled, c.office_latitude, c.office_longitude, c.geofence_radius_m,
            c.weekly_off_days, c.allow_user_weekoff_apply
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     LEFT JOIN departments d ON d.id = u.department_id AND d.company_id = u.company_id
     LEFT JOIN shifts s ON s.id = u.shift_id AND s.company_id = u.company_id
     LEFT JOIN weekoff_policies wp ON wp.id = u.weekoff_policy_id AND wp.company_id = u.company_id AND wp.is_active = TRUE
     LEFT JOIN weekoff_policies dwp ON dwp.company_id = u.company_id AND dwp.is_default = TRUE AND dwp.is_active = TRUE
     JOIN companies c ON c.id = u.company_id
     WHERE u.id = $1 AND u.company_id = $2
     LIMIT 1`,
    [userId, companyId]
  );

  const row = res.rows[0];
  if (!row) {
    throw new AppError('User profile not found.', 404, 'NOT_FOUND');
  }

  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    employeeCode: row.employee_code,
    roleName: row.role_name,
    departmentName: row.department_name || '',
    workMode: row.work_mode || 'WFO',
    isMobileAttendanceEnabled: Boolean(row.is_mobile_attendance_enabled),
    companyName: row.company_name,
    shiftId: row.shift_id ? Number(row.shift_id) : null,
    shiftName: row.shift_name || 'General Shift',
    shiftInTime: row.shift_in_time || '09:30',
    shiftOutTime: row.shift_out_time || '18:30',
    graceMinutes: Number(row.grace_minutes) || 15,
    fullDayMinutes: Number(row.full_day_minutes) || 480,
    halfDayMinutes: Number(row.half_day_minutes) || 240,
    geofenceEnabled: Boolean(row.geofence_enabled),
    officeLatitude: row.office_latitude !== null ? Number(row.office_latitude) : null,
    officeLongitude: row.office_longitude !== null ? Number(row.office_longitude) : null,
    geofenceRadiusM: Number(row.geofence_radius_m) || 150,
    weeklyOffDays: Array.isArray(row.weekly_off_days) ? row.weekly_off_days : [0],
    allowUserWeekoffApply: Boolean(row.allow_user_weekoff_apply),
    weekoffPolicyId: row.weekoff_policy_id ? Number(row.weekoff_policy_id) : null,
    weekoffPolicyName: row.weekoff_policy_name || 'Default Week-off Policy',
    canViewTeam: hasAnyAttendancePermission(actor, ['view_team']),
    canManageSettings: hasAnyAttendancePermission(actor, ['manage_settings']),
  };
}

async function listAttendanceEmployees(companyId) {
  const res = await query(
    `SELECT u.id, u.name, u.employee_code, u.work_mode, u.shift_id, u.weekoff_policy_id,
            d.name AS department_name, r.name AS role_name,
            wp.policy_name AS weekoff_policy_name
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     LEFT JOIN departments d ON d.id = u.department_id AND d.company_id = u.company_id
     LEFT JOIN weekoff_policies wp ON wp.id = u.weekoff_policy_id AND wp.company_id = u.company_id
     WHERE u.company_id = $1 AND u.status = 'active'
     ORDER BY u.name ASC`,
    [companyId]
  );

  return res.rows.map((r) => ({
    id: Number(r.id),
    name: r.name,
    employeeCode: r.employee_code || '',
    departmentName: r.department_name || '',
    roleName: r.role_name,
    workMode: r.work_mode || 'WFO',
    shiftId: r.shift_id ? Number(r.shift_id) : null,
    weekoffPolicyId: r.weekoff_policy_id ? Number(r.weekoff_policy_id) : null,
    weekoffPolicyName: r.weekoff_policy_name || null,
  }));
}

async function listShifts(companyId) {
  const res = await query(
    `SELECT s.id, s.shift_name, s.shift_in_time, s.shift_out_time,
            s.grace_minutes, s.half_day_minutes, s.full_day_minutes,
            s.is_default, s.is_active,
            COUNT(u.id)::int AS assigned_count
     FROM shifts s
     LEFT JOIN users u ON u.shift_id = s.id AND u.company_id = s.company_id AND u.status = 'active'
     WHERE s.company_id = $1
     GROUP BY s.id
     ORDER BY s.is_default DESC, s.id ASC`,
    [companyId]
  );

  return res.rows.map((r) => ({
    id: Number(r.id),
    shiftName: r.shift_name,
    shiftInTime: r.shift_in_time,
    shiftOutTime: r.shift_out_time,
    graceMinutes: Number(r.grace_minutes),
    halfDayMinutes: Number(r.half_day_minutes),
    fullDayMinutes: Number(r.full_day_minutes),
    isDefault: Boolean(r.is_default),
    isActive: Boolean(r.is_active),
    assignedCount: Number(r.assigned_count) || 0,
  }));
}

function validateShiftRuleValues({ shiftInTime, shiftOutTime, graceMinutes, halfDayMinutes, fullDayMinutes }) {
  const inMins = timeToMinutesOfDay(shiftInTime);
  const outMins = timeToMinutesOfDay(shiftOutTime);
  if (inMins === null || outMins === null || outMins <= inMins) {
    throw new AppError('Shift Out must be later than Shift In.', 400, 'INVALID_SHIFT_WINDOW');
  }
  const length = outMins - inMins;
  if (graceMinutes < 0 || graceMinutes >= length) {
    throw new AppError('Mark Late After must be less than shift duration.', 400, 'INVALID_SHIFT_RULE');
  }
  if (halfDayMinutes <= 0 || halfDayMinutes >= length) {
    throw new AppError('Half Day minimum must be above 0 and below shift duration.', 400, 'INVALID_SHIFT_RULE');
  }
  if (fullDayMinutes <= halfDayMinutes || fullDayMinutes > length) {
    throw new AppError(
      'Full Day minimum must be greater than Half Day minimum and at most shift duration.',
      400,
      'INVALID_SHIFT_RULE'
    );
  }
}

async function syncCompanyDefaultShift(companyId, shift) {
  await query(
    `UPDATE companies
     SET shift_name = $2, shift_in_time = $3, shift_out_time = $4,
         grace_minutes = $5, half_day_minutes = $6, full_day_minutes = $7
     WHERE id = $1`,
    [
      companyId,
      shift.shift_name,
      shift.shift_in_time,
      shift.shift_out_time,
      shift.grace_minutes,
      shift.half_day_minutes,
      shift.full_day_minutes,
    ]
  );
}

async function createShift(companyId, payload) {
  validateShiftRuleValues(payload);

  const countRes = await query('SELECT COUNT(*)::int AS total FROM shifts WHERE company_id = $1', [
    companyId,
  ]);
  const makeDefault = Boolean(payload.isDefault) || (countRes.rows[0]?.total || 0) === 0;

  if (makeDefault) {
    await query('UPDATE shifts SET is_default = FALSE WHERE company_id = $1', [companyId]);
  }

  const inserted = await query(
    `INSERT INTO shifts (
       company_id, shift_name, shift_in_time, shift_out_time,
       grace_minutes, half_day_minutes, full_day_minutes,
       is_default, is_active
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      companyId,
      payload.shiftName,
      payload.shiftInTime,
      payload.shiftOutTime,
      payload.graceMinutes,
      payload.halfDayMinutes,
      payload.fullDayMinutes,
      makeDefault,
      payload.isActive !== undefined ? Boolean(payload.isActive) : true,
    ]
  );

  if (makeDefault) {
    await syncCompanyDefaultShift(companyId, inserted.rows[0]);
  }

  return (await listShifts(companyId)).find((s) => s.id === Number(inserted.rows[0].id));
}

async function updateShift(companyId, shiftId, payload) {
  const currentRes = await query(
    'SELECT * FROM shifts WHERE id = $1 AND company_id = $2 LIMIT 1',
    [shiftId, companyId]
  );
  const current = currentRes.rows[0];
  if (!current) {
    throw new AppError('Shift not found.', 404, 'NOT_FOUND');
  }

  const merged = {
    shiftName: payload.shiftName ?? current.shift_name,
    shiftInTime: payload.shiftInTime ?? current.shift_in_time,
    shiftOutTime: payload.shiftOutTime ?? current.shift_out_time,
    graceMinutes: payload.graceMinutes ?? Number(current.grace_minutes),
    halfDayMinutes: payload.halfDayMinutes ?? Number(current.half_day_minutes),
    fullDayMinutes: payload.fullDayMinutes ?? Number(current.full_day_minutes),
    isDefault: payload.isDefault !== undefined ? Boolean(payload.isDefault) : Boolean(current.is_default),
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : Boolean(current.is_active),
  };

  validateShiftRuleValues(merged);

  if (merged.isDefault && !current.is_default) {
    await query('UPDATE shifts SET is_default = FALSE WHERE company_id = $1', [companyId]);
  }

  const updated = await query(
    `UPDATE shifts
     SET shift_name = $3, shift_in_time = $4, shift_out_time = $5,
         grace_minutes = $6, half_day_minutes = $7, full_day_minutes = $8,
         is_default = $9, is_active = $10, updated_at = NOW()
     WHERE id = $1 AND company_id = $2
     RETURNING *`,
    [
      shiftId,
      companyId,
      merged.shiftName,
      merged.shiftInTime,
      merged.shiftOutTime,
      merged.graceMinutes,
      merged.halfDayMinutes,
      merged.fullDayMinutes,
      merged.isDefault,
      merged.isActive,
    ]
  );

  if (merged.isDefault) {
    await syncCompanyDefaultShift(companyId, updated.rows[0]);
  }

  return (await listShifts(companyId)).find((s) => s.id === Number(shiftId));
}

async function deleteShift(companyId, shiftId) {
  const currentRes = await query(
    'SELECT id, is_default FROM shifts WHERE id = $1 AND company_id = $2 LIMIT 1',
    [shiftId, companyId]
  );
  const current = currentRes.rows[0];
  if (!current) {
    throw new AppError('Shift not found.', 404, 'NOT_FOUND');
  }
  if (current.is_default) {
    throw new AppError('Default shift cannot be deleted. Assign another default shift first.', 400, 'DEFAULT_SHIFT');
  }

  await query('DELETE FROM shifts WHERE id = $1 AND company_id = $2', [shiftId, companyId]);
  return { id: Number(shiftId) };
}

async function listWeekoffPolicies(companyId) {
  const res = await query(
    `SELECT wp.id, wp.policy_name, wp.rules, wp.is_default, wp.is_active,
            COUNT(u.id)::int AS assigned_count
     FROM weekoff_policies wp
     LEFT JOIN users u ON u.weekoff_policy_id = wp.id AND u.company_id = wp.company_id AND u.status = 'active'
     WHERE wp.company_id = $1
     GROUP BY wp.id
     ORDER BY wp.is_default DESC, wp.id DESC`,
    [companyId]
  );

  return res.rows.map((r) => ({
    id: Number(r.id),
    policyName: r.policy_name,
    rules: r.rules && typeof r.rules === 'object' ? r.rules : {},
    isDefault: Boolean(r.is_default),
    isActive: Boolean(r.is_active),
    assignedCount: Number(r.assigned_count) || 0,
  }));
}

async function createWeekoffPolicy(companyId, payload) {
  const countRes = await query(
    'SELECT COUNT(*)::int AS total FROM weekoff_policies WHERE company_id = $1',
    [companyId]
  );
  const makeDefault = Boolean(payload.isDefault) || (countRes.rows[0]?.total || 0) === 0;

  if (makeDefault) {
    await query('UPDATE weekoff_policies SET is_default = FALSE WHERE company_id = $1', [companyId]);
  }

  const inserted = await query(
    `INSERT INTO weekoff_policies (company_id, policy_name, rules, is_default, is_active)
     VALUES ($1, $2, $3::jsonb, $4, $5)
     RETURNING id`,
    [
      companyId,
      payload.policyName,
      JSON.stringify(payload.rules || {}),
      makeDefault,
      payload.isActive !== undefined ? Boolean(payload.isActive) : true,
    ]
  );

  return (await listWeekoffPolicies(companyId)).find((p) => p.id === Number(inserted.rows[0].id));
}

async function updateWeekoffPolicy(companyId, policyId, payload) {
  const currentRes = await query(
    'SELECT * FROM weekoff_policies WHERE id = $1 AND company_id = $2 LIMIT 1',
    [policyId, companyId]
  );
  const current = currentRes.rows[0];
  if (!current) {
    throw new AppError('Week-off policy not found.', 404, 'NOT_FOUND');
  }

  const mergedDefault =
    payload.isDefault !== undefined ? Boolean(payload.isDefault) : Boolean(current.is_default);
  if (mergedDefault && !current.is_default) {
    await query('UPDATE weekoff_policies SET is_default = FALSE WHERE company_id = $1', [companyId]);
  }

  await query(
    `UPDATE weekoff_policies
     SET policy_name = $3,
         rules = $4::jsonb,
         is_default = $5,
         is_active = $6,
         updated_at = NOW()
     WHERE id = $1 AND company_id = $2`,
    [
      policyId,
      companyId,
      payload.policyName ?? current.policy_name,
      JSON.stringify(payload.rules !== undefined ? payload.rules : current.rules || {}),
      mergedDefault,
      payload.isActive !== undefined ? Boolean(payload.isActive) : Boolean(current.is_active),
    ]
  );

  return (await listWeekoffPolicies(companyId)).find((p) => p.id === Number(policyId));
}

async function deleteWeekoffPolicy(companyId, policyId) {
  const currentRes = await query(
    'SELECT id, is_default FROM weekoff_policies WHERE id = $1 AND company_id = $2 LIMIT 1',
    [policyId, companyId]
  );
  const current = currentRes.rows[0];
  if (!current) {
    throw new AppError('Week-off policy not found.', 404, 'NOT_FOUND');
  }
  if (current.is_default) {
    throw new AppError('Default week-off policy cannot be deleted.', 400, 'DEFAULT_POLICY');
  }

  await query('DELETE FROM weekoff_policies WHERE id = $1 AND company_id = $2', [
    policyId,
    companyId,
  ]);
  return { id: Number(policyId) };
}

async function bulkAssignWeekoffPolicy(companyId, { policyId, userIds }) {
  if (policyId) {
    const checkRes = await query(
      'SELECT id FROM weekoff_policies WHERE id = $1 AND company_id = $2 LIMIT 1',
      [policyId, companyId]
    );
    if (checkRes.rows.length === 0) {
      throw new AppError('Invalid week-off policy for this company.', 400, 'INVALID_REFERENCE');
    }
  }

  const cleanIds = userIds.map(Number).filter((id) => Number.isInteger(id) && id > 0);
  if (cleanIds.length === 0) {
    throw new AppError('Select at least one valid employee.', 400, 'INVALID_USERS');
  }

  const res = await query(
    `UPDATE users
     SET weekoff_policy_id = $3, updated_at = NOW()
     WHERE company_id = $1 AND id = ANY($2::bigint[])`,
    [companyId, cleanIds, policyId || null]
  );

  return {
    updatedCount: res.rowCount || 0,
    policyId: policyId || null,
  };
}

async function updateAttendanceSettings(companyId, payload) {
  const fields = [];
  const values = [];
  const push = (col, val) => {
    values.push(val);
    fields.push(`${col} = $${values.length}`);
  };

  if (payload.shiftName !== undefined) push('shift_name', payload.shiftName);
  if (payload.shiftInTime !== undefined) push('shift_in_time', payload.shiftInTime);
  if (payload.shiftOutTime !== undefined) push('shift_out_time', payload.shiftOutTime);
  if (payload.graceMinutes !== undefined) push('grace_minutes', payload.graceMinutes);
  if (payload.fullDayMinutes !== undefined) push('full_day_minutes', payload.fullDayMinutes);
  if (payload.halfDayMinutes !== undefined) push('half_day_minutes', payload.halfDayMinutes);
  if (payload.geofenceEnabled !== undefined) push('geofence_enabled', payload.geofenceEnabled);
  if (payload.officeLatitude !== undefined) push('office_latitude', payload.officeLatitude);
  if (payload.officeLongitude !== undefined) push('office_longitude', payload.officeLongitude);
  if (payload.geofenceRadiusM !== undefined) push('geofence_radius_m', payload.geofenceRadiusM);
  if (payload.weeklyOffDays !== undefined) push('weekly_off_days', JSON.stringify(payload.weeklyOffDays));
  if (payload.allowUserWeekoffApply !== undefined) push('allow_user_weekoff_apply', Boolean(payload.allowUserWeekoffApply));

  if (fields.length > 0) {
    values.push(companyId);
    await query(
      `UPDATE companies SET ${fields.join(', ')} WHERE id = $${values.length}`,
      values
    );
  }
}

async function checkGeolocationDistance(companyId, userId, { latitude, longitude }) {
  const res = await query(
    `SELECT u.work_mode,
            c.geofence_enabled, c.office_latitude, c.office_longitude, c.geofence_radius_m
     FROM users u
     JOIN companies c ON c.id = u.company_id
     WHERE u.id = $1 AND u.company_id = $2
     LIMIT 1`,
    [userId, companyId]
  );

  const row = res.rows[0];
  if (!row) {
    throw new AppError('User not found.', 404, 'NOT_FOUND');
  }

  const workMode = String(row.work_mode || 'WFO').toUpperCase();
  const radiusM = Number(row.geofence_radius_m) || 150;

  if (
    workMode === 'WFH' ||
    !row.geofence_enabled ||
    row.office_latitude === null ||
    row.office_longitude === null
  ) {
    return {
      withinRange: true,
      distanceFromOfficeM: 0,
      allowedDistanceM: radiusM,
      workMode,
      message: 'Within attendance range.',
    };
  }

  const distance = haversineDistanceMetres(
    Number(latitude),
    Number(longitude),
    Number(row.office_latitude),
    Number(row.office_longitude)
  );
  const roundedDist = Math.round(distance);
  const withinRange = roundedDist <= radiusM;

  return {
    withinRange,
    distanceFromOfficeM: roundedDist,
    allowedDistanceM: radiusM,
    workMode,
    message: withinRange
      ? 'Within attendance range.'
      : `You are ${roundedDist}m away from the office (allowed range: ${radiusM}m).`,
  };
}

async function markAttendance(companyId, userId, body, file) {
  const userRes = await query(
    `SELECT u.id, u.is_mobile_attendance_enabled
     FROM users u
     WHERE u.id = $1 AND u.company_id = $2 AND u.status = 'active'
     LIMIT 1`,
    [userId, companyId]
  );
  const userRow = userRes.rows[0];
  if (!userRow) {
    throw new AppError('User not found.', 404, 'NOT_FOUND');
  }
  if (!userRow.is_mobile_attendance_enabled) {
    throw new AppError(
      'Mobile attendance is disabled for your account.',
      403,
      'MOBILE_ATTENDANCE_DISABLED'
    );
  }

  const geo = await checkGeolocationDistance(companyId, userId, {
    latitude: body.latitude,
    longitude: body.longitude,
  });
  if (!geo.withinRange) {
    throw new AppError(geo.message, 400, 'OUTSIDE_GEOFENCE');
  }

  if (!file?.buffer) {
    throw new AppError('Selfie photo is required to mark attendance.', 400, 'MISSING_IMAGE');
  }

  const processed = await normalizeSelfieBuffer(file.buffer);
  const todayIso = todayLocalIso();
  const nowTime = currentLocalTimeSql();
  const [y, m] = todayIso.split('-');
  const fileName = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}.jpg`;
  const relativePath = path.posix.join(String(companyId), String(userId), y, m, fileName);
  const targetPath = path.join(UPLOAD_ROOT, String(companyId), String(userId), y, m, fileName);

  await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.promises.writeFile(targetPath, processed);

  const requestedType = Number(body.punch_type);
  const address = String(body.address || '').trim();

  const openRes = await query(
    `SELECT id, punch_in_time
     FROM attendances
     WHERE company_id = $1 AND user_id = $2 AND punch_date = $3::date AND status = 1 AND is_active = 1
     ORDER BY id DESC
     LIMIT 1`,
    [companyId, userId, todayIso]
  );
  const openSession = openRes.rows[0];

  try {
    if (requestedType === 1 || !openSession) {
      if (openSession && requestedType === 1) {
        throw new AppError('You are already punched in for this session.', 400, 'ALREADY_PUNCHED_IN');
      }

      await query(
        `INSERT INTO attendances (
           company_id, user_id, punch_date, punch_in_time,
           punch_in_lat, punch_in_lng, punch_in_address, punch_in_image,
           status, source
         )
         VALUES ($1, $2, $3::date, $4::time, $5, $6, $7, $8, 1, 'mobile')`,
        [
          companyId,
          userId,
          todayIso,
          nowTime,
          body.latitude,
          body.longitude,
          address,
          relativePath,
        ]
      );

      return {
        punchType: 1,
        message: 'Attendance Punch In Successfully!',
      };
    }

    const inMins = timeToMinutesOfDay(openSession.punch_in_time);
    const outMins = timeToMinutesOfDay(nowTime);
    const sessionMinutes =
      inMins !== null && outMins !== null ? Math.max(0, outMins - inMins) : 0;

    await query(
      `UPDATE attendances
       SET punch_out_time = $1::time,
           punch_out_lat = $2,
           punch_out_lng = $3,
           punch_out_address = $4,
           punch_out_image = $5,
           attendance_time = $6,
           status = 2,
           updated_at = NOW()
       WHERE id = $7 AND company_id = $8`,
      [
        nowTime,
        body.latitude,
        body.longitude,
        address,
        relativePath,
        sessionMinutes,
        openSession.id,
        companyId,
      ]
    );

    return {
      punchType: 2,
      message: 'Punch Out Successfully!',
    };
  } catch (err) {
    await fs.promises.unlink(targetPath).catch(() => {});
    throw err;
  }
}

async function getSingleDayAttendance(companyId, actor, targetUserId, dateParam) {
  const numericTarget = Number(targetUserId);
  const isSelf = numericTarget === Number(actor.id);
  if (isSelf) {
    if (!hasAnyAttendancePermission(actor, ['view_own', 'mark', 'view_team'])) {
      throw new AppError('Permission denied.', 403, 'FORBIDDEN');
    }
  } else if (!hasAnyAttendancePermission(actor, ['view_team'])) {
    throw new AppError('You may only view your own attendance.', 403, 'FORBIDDEN');
  }

  const dateIso =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(String(dateParam)) ? String(dateParam) : todayLocalIso();

  const [companyRes, attnRes, leaveRes, holidayRes] = await Promise.all([
    query(
      `SELECT COALESCE(s.shift_in_time, c.shift_in_time) AS shift_in_time,
              COALESCE(s.grace_minutes, c.grace_minutes) AS grace_minutes,
              COALESCE(s.full_day_minutes, c.full_day_minutes) AS full_day_minutes,
              COALESCE(s.half_day_minutes, c.half_day_minutes) AS half_day_minutes,
              c.weekly_off_days
       FROM users u
       JOIN companies c ON c.id = u.company_id
       LEFT JOIN shifts s ON s.id = u.shift_id AND s.company_id = u.company_id
       WHERE u.id = $1 AND u.company_id = $2
       LIMIT 1`,
      [numericTarget, companyId]
    ),
    query(
      `SELECT id, TO_CHAR(punch_date, 'YYYY-MM-DD') AS punch_date,
              TO_CHAR(punch_in_time, 'HH24:MI:SS') AS punch_in_time,
              punch_in_lat, punch_in_lng, punch_in_address, punch_in_image,
              TO_CHAR(punch_out_time, 'HH24:MI:SS') AS punch_out_time,
              punch_out_lat, punch_out_lng, punch_out_address, punch_out_image,
              attendance_time, note, status
       FROM attendances
       WHERE company_id = $1 AND user_id = $2 AND punch_date = $3::date AND is_active = 1
       ORDER BY id ASC`,
      [companyId, numericTarget, dateIso]
    ),
    query(
      `SELECT lr.total_days, lt.leave_type_name
       FROM leave_requests lr
       LEFT JOIN leave_types lt ON lt.id = lr.leave_type_id
       WHERE lr.company_id = $1 AND lr.user_id = $2
         AND lr.status IN ('approved', 'withdraw_requested')
         AND lr.start_date <= $3::date AND lr.end_date >= $3::date
       ORDER BY lr.id DESC LIMIT 1`,
      [companyId, numericTarget, dateIso]
    ),
    query(
      `SELECT title FROM holidays
       WHERE company_id = $1 AND status = 'active'
         AND start_date <= $2::date AND end_date >= $2::date
       LIMIT 1`,
      [companyId, dateIso]
    ),
  ]);

  const rules = companyRes.rows[0] || {};
  const shiftInMins = timeToMinutesOfDay(rules.shift_in_time || '09:30') ?? 570;
  const graceMins = Number(rules.grace_minutes ?? 15);
  const fullDayMins = Number(rules.full_day_minutes ?? 480);
  const halfDayMins = Number(rules.half_day_minutes ?? 240);

  const rows = attnRes.rows;
  const approvedLeave = leaveRes.rows[0] || null;
  const holiday = holidayRes.rows[0] || null;

  const attnDatas = [];
  let totalMinutes = 0;

  for (const row of rows) {
    if (row.punch_in_time) {
      attnDatas.push({
        id: Number(row.id),
        punch_date: formatDisplayDate(dateIso),
        label: 'In',
        time: formatTime12h(row.punch_in_time),
        rawTime: row.punch_in_time,
        address: row.punch_in_address || '',
        lat: row.punch_in_lat !== null ? Number(row.punch_in_lat) : null,
        lng: row.punch_in_lng !== null ? Number(row.punch_in_lng) : null,
        image: row.punch_in_image ? `/api/attendance/image/${row.id}/in` : '',
        type: 1,
      });
    }
    if (Number(row.status) === 2 && row.punch_out_time) {
      attnDatas.push({
        id: Number(row.id),
        punch_date: formatDisplayDate(dateIso),
        label: 'Out',
        time: formatTime12h(row.punch_out_time),
        rawTime: row.punch_out_time,
        address: row.punch_out_address || '',
        lat: row.punch_out_lat !== null ? Number(row.punch_out_lat) : null,
        lng: row.punch_out_lng !== null ? Number(row.punch_out_lng) : null,
        image: row.punch_out_image ? `/api/attendance/image/${row.id}/out` : '',
        type: 2,
      });
    }
    totalMinutes += Number(row.attendance_time) || 0;
  }

  const firstRow = rows[0] || null;
  const latestRow = rows[rows.length - 1] || null;
  const isPunchoutMissing = rows.some((r) => Number(r.status) === 1);

  let isAbsent = rows.length === 0 ? 1 : 0;
  let isHalfday = 0;
  let isFullday = 0;
  let isLate = 0;

  if (rows.length > 0 && !isPunchoutMissing) {
    if (totalMinutes >= fullDayMins) {
      isFullday = 1;
    } else if (totalMinutes >= halfDayMins) {
      isHalfday = 1;
    } else {
      isAbsent = 1;
    }

    const firstInMins = timeToMinutesOfDay(firstRow?.punch_in_time);
    if (firstInMins !== null && firstInMins > shiftInMins + graceMins && isFullday === 1) {
      isLate = 1;
    }
  }

  return {
    punch_date: formatDisplayDate(dateIso),
    raw_date: dateIso,
    punch_in_time: latestRow?.punch_in_time ? formatTime12h(latestRow.punch_in_time) : '',
    punch_in_address: latestRow?.punch_in_address || '',
    punch_in_image: latestRow?.punch_in_image ? `/api/attendance/image/${latestRow.id}/in` : '',
    punch_out_time: latestRow?.punch_out_time ? formatTime12h(latestRow.punch_out_time) : '',
    punch_out_address: latestRow?.punch_out_address || '',
    punch_out_image: latestRow?.punch_out_image ? `/api/attendance/image/${latestRow.id}/out` : '',
    isAbsent,
    isHalfday,
    isFullday,
    isPunchoutMissing: isPunchoutMissing ? 1 : 0,
    isLate,
    isLeave: approvedLeave ? 1 : 0,
    leave_type_name: approvedLeave?.leave_type_name || '',
    isHoliday: holiday ? 1 : 0,
    holiday_title: holiday?.title || '',
    note: latestRow?.note || '',
    status: latestRow ? String(latestRow.status) : approvedLeave ? 'leave' : '0',
    attendance_time: Math.round(totalMinutes),
    attnDatas,
  };
}

async function getMonthAttendance(companyId, actor, targetUserId, monthYearStr) {
  const numericTarget = Number(targetUserId);
  const isSelf = numericTarget === Number(actor.id);
  if (isSelf) {
    if (!hasAnyAttendancePermission(actor, ['view_own', 'mark', 'view_team'])) {
      throw new AppError('Permission denied.', 403, 'FORBIDDEN');
    }
  } else if (!hasAnyAttendancePermission(actor, ['view_team'])) {
    throw new AppError('You may only view your own attendance.', 403, 'FORBIDDEN');
  }

  const now = new Date();
  let month = now.getMonth() + 1;
  let year = now.getFullYear();
  if (monthYearStr && /^(0?[1-9]|1[0-2])\/\d{4}$/.test(String(monthYearStr))) {
    const [mPart, yPart] = String(monthYearStr).split('/');
    month = Number(mPart);
    year = Number(yPart);
  }

  const mm = String(month).padStart(2, '0');
  const lastDayNum = new Date(year, month, 0).getDate();
  const startIso = `${year}-${mm}-01`;
  const endIso = `${year}-${mm}-${String(lastDayNum).padStart(2, '0')}`;
  const todayIso = todayLocalIso();

  const [companyRes, userRes, attnRes, leaveRes, holidayRes] = await Promise.all([
    query(
      `SELECT COALESCE(s.shift_in_time, c.shift_in_time) AS shift_in_time,
              COALESCE(s.grace_minutes, c.grace_minutes) AS grace_minutes,
              COALESCE(s.full_day_minutes, c.full_day_minutes) AS full_day_minutes,
              COALESCE(s.half_day_minutes, c.half_day_minutes) AS half_day_minutes,
              c.weekly_off_days,
              COALESCE(wp.rules, dwp.rules) AS weekoff_rules
       FROM users u
       JOIN companies c ON c.id = u.company_id
       LEFT JOIN shifts s ON s.id = u.shift_id AND s.company_id = u.company_id
       LEFT JOIN weekoff_policies wp ON wp.id = u.weekoff_policy_id AND wp.company_id = u.company_id AND wp.is_active = TRUE
       LEFT JOIN weekoff_policies dwp ON dwp.company_id = u.company_id AND dwp.is_default = TRUE AND dwp.is_active = TRUE
       WHERE u.id = $1 AND u.company_id = $2
       LIMIT 1`,
      [numericTarget, companyId]
    ),
    query(
      `SELECT TO_CHAR(doj, 'YYYY-MM-DD') AS doj FROM users WHERE id = $1 AND company_id = $2 LIMIT 1`,
      [numericTarget, companyId]
    ),
    query(
      `SELECT TO_CHAR(punch_date, 'YYYY-MM-DD') AS punch_date,
              TO_CHAR(punch_in_time, 'HH24:MI:SS') AS punch_in_time,
              attendance_time, status
       FROM attendances
       WHERE company_id = $1 AND user_id = $2
         AND punch_date >= $3::date AND punch_date <= $4::date AND is_active = 1
       ORDER BY id ASC`,
      [companyId, numericTarget, startIso, endIso]
    ),
    query(
      `SELECT TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
              TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
              total_days
       FROM leave_requests
       WHERE company_id = $1 AND user_id = $2
         AND status IN ('approved', 'withdraw_requested')
         AND start_date <= $4::date AND end_date >= $3::date`,
      [companyId, numericTarget, startIso, endIso]
    ),
    query(
      `SELECT TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
              TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
              title
       FROM holidays
       WHERE company_id = $1 AND status = 'active'
         AND start_date <= $3::date AND end_date >= $2::date`,
      [companyId, startIso, endIso]
    ),
  ]);

  const rules = companyRes.rows[0] || {};
  const doj = userRes.rows[0]?.doj || '1970-01-01';
  const shiftInMins = timeToMinutesOfDay(rules.shift_in_time || '09:30') ?? 570;
  const graceMins = Number(rules.grace_minutes ?? 15);
  const fullDayMins = Number(rules.full_day_minutes ?? 480);
  const halfDayMins = Number(rules.half_day_minutes ?? 240);
  const weekoffDays = new Set(
    Array.isArray(rules.weekly_off_days) ? rules.weekly_off_days.map(Number) : [0]
  );

  const byDate = new Map();
  for (const row of attnRes.rows) {
    if (!byDate.has(row.punch_date)) byDate.set(row.punch_date, []);
    byDate.get(row.punch_date).push(row);
  }

  let presentCount = 0;
  let halfdayCount = 0;
  let lateCount = 0;
  let absentCount = 0;
  let leaveCount = 0;
  let weekoffCount = 0;

  const markDates = {};

  for (let d = 1; d <= lastDayNum; d += 1) {
    const dateIso = `${year}-${mm}-${String(d).padStart(2, '0')}`;
    const weekday = new Date(`${dateIso}T12:00:00`).getDay();
    const isFuture = dateIso > todayIso;
    const isBeforeJoin = dateIso < doj;

    if (isFuture || isBeforeJoin) {
      markDates[dateIso] = {
        status: 'DISABLED',
        backgroundColor: '#D5D5CE',
        disableTouchEvent: 1,
      };
      continue;
    }

    const dayRows = byDate.get(dateIso) || [];
    const holiday = holidayRes.rows.find((h) => h.start_date <= dateIso && h.end_date >= dateIso);
    const leave = leaveRes.rows.find((l) => l.start_date <= dateIso && l.end_date >= dateIso);
    const weekoffState = resolveWeekoffState(dateIso, rules.weekoff_rules, weekoffDays);
    const isWeekoff = weekoffState === 'full' || weekoffState === 'half';

    let status = 'A';
    let backgroundColor = '#F41F22';
    let disableTouchEvent = 0;

    if (dayRows.length > 0) {
      const hasOpen = dayRows.some((r) => Number(r.status) === 1);
      const totalMins = dayRows.reduce((acc, r) => acc + (Number(r.attendance_time) || 0), 0);
      const firstInMins = timeToMinutesOfDay(dayRows[0].punch_in_time);
      const isLate = firstInMins !== null && firstInMins > shiftInMins + graceMins;

      if (hasOpen) {
        status = 'POM';
        backgroundColor = '#76E21B';
        presentCount += 1;
      } else if (totalMins >= fullDayMins) {
        if (isLate) {
          status = 'LATE';
          backgroundColor = '#1E81B0';
          presentCount += 1;
          lateCount += 1;
        } else {
          status = 'P';
          backgroundColor = '#39A835';
          presentCount += 1;
        }
      } else if (totalMins >= halfDayMins) {
        status = 'HD';
        backgroundColor = '#E4AA39';
        halfdayCount += 1;
      } else {
        status = 'A';
        backgroundColor = '#F41F22';
        absentCount += 1;
      }
    } else if (holiday) {
      status = 'H';
      backgroundColor = '#D623EA';
    } else if (isWeekoff) {
      status = 'WO';
      backgroundColor = '#0D9488';
      weekoffCount += 1;
    } else if (leave) {
      status = 'PL';
      backgroundColor = '#8B5CF6';
      leaveCount += Number(leave.total_days) === 0.5 ? 0.5 : 1;
    } else {
      status = 'A';
      backgroundColor = '#F41F22';
      absentCount += 1;
    }

    markDates[dateIso] = {
      status,
      backgroundColor,
      disableTouchEvent,
    };
  }

  const holidays = {};
  for (let d = 1; d <= lastDayNum; d += 1) {
    const dateIso = `${year}-${mm}-${String(d).padStart(2, '0')}`;
    const holiday = holidayRes.rows.find((h) => h.start_date <= dateIso && h.end_date >= dateIso);
    if (holiday) {
      holidays[dateIso] = holiday.title;
    }
  }

  return {
    monthYear: `${mm}/${year}`,
    present_count: presentCount,
    halfday_count: halfdayCount,
    late_count: lateCount,
    absent_count: absentCount,
    leave_count: leaveCount,
    weekoff_count: weekoffCount,
    markDates,
    holidays,
  };
}

async function getAttendanceReport(companyId, { reportType = 'today_report', month, date, search = '' } = {}) {
  const todayIso = todayLocalIso();
  const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) ? String(date) : todayIso;
  const targetMonth = /^\d{4}-\d{2}$/.test(String(month || ''))
    ? String(month)
    : targetDate.slice(0, 7);

  let dateList = [];
  if (reportType === 'today_report' || reportType === 'late_early_report') {
    dateList = [targetDate];
  } else if (reportType === 'last7_report') {
    const anchor = new Date(`${targetDate}T12:00:00`);
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(anchor);
      d.setDate(anchor.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      dateList.push(iso);
    }
  } else {
    const [yStr, mStr] = targetMonth.split('-');
    const yearNum = Number(yStr);
    const monthNum = Number(mStr);
    const lastDayNum = new Date(yearNum, monthNum, 0).getDate();
    for (let d = 1; d <= lastDayNum; d += 1) {
      dateList.push(`${yStr}-${mStr}-${String(d).padStart(2, '0')}`);
    }
  }

  const startIso = dateList[0];
  const endIso = dateList[dateList.length - 1];

  const [companyRes, usersRes, attnRes, leaveRes, holidayRes] = await Promise.all([
    query(
      `SELECT shift_name, shift_in_time, shift_out_time, grace_minutes, full_day_minutes, half_day_minutes, weekly_off_days
       FROM companies WHERE id = $1 LIMIT 1`,
      [companyId]
    ),
    query(
      `SELECT u.id, u.name, u.employee_code, u.work_mode, TO_CHAR(u.doj, 'YYYY-MM-DD') AS doj,
              d.name AS department_name,
              s.shift_name AS emp_shift_name,
              s.shift_in_time AS emp_shift_in_time,
              s.shift_out_time AS emp_shift_out_time,
              s.grace_minutes AS emp_grace_minutes,
              s.full_day_minutes AS emp_full_day_minutes,
              s.half_day_minutes AS emp_half_day_minutes,
              COALESCE(wp.rules, dwp.rules) AS emp_weekoff_rules
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id AND d.company_id = u.company_id
       LEFT JOIN shifts s ON s.id = u.shift_id AND s.company_id = u.company_id
       LEFT JOIN weekoff_policies wp ON wp.id = u.weekoff_policy_id AND wp.company_id = u.company_id AND wp.is_active = TRUE
       LEFT JOIN weekoff_policies dwp ON dwp.company_id = u.company_id AND dwp.is_default = TRUE AND dwp.is_active = TRUE
       WHERE u.company_id = $1 AND u.status = 'active'
       ORDER BY u.name ASC`,
      [companyId]
    ),
    query(
      `SELECT id, user_id, TO_CHAR(punch_date, 'YYYY-MM-DD') AS punch_date,
              TO_CHAR(punch_in_time, 'HH24:MI:SS') AS punch_in_raw,
              TO_CHAR(punch_out_time, 'HH24:MI:SS') AS punch_out_raw,
              punch_in_address, punch_out_address, punch_in_image, punch_out_image,
              attendance_time, note, status
       FROM attendances
       WHERE company_id = $1 AND punch_date >= $2::date AND punch_date <= $3::date AND is_active = 1
       ORDER BY id ASC`,
      [companyId, startIso, endIso]
    ),
    query(
      `SELECT lr.user_id, TO_CHAR(lr.start_date, 'YYYY-MM-DD') AS start_date,
              TO_CHAR(lr.end_date, 'YYYY-MM-DD') AS end_date, lr.total_days,
              COALESCE(lt.leave_type_name, 'Leave') AS leave_type_name
       FROM leave_requests lr
       LEFT JOIN leave_types lt ON lt.id = lr.leave_type_id
       WHERE lr.company_id = $1 AND lr.status IN ('approved', 'withdraw_requested')
         AND lr.start_date <= $3::date AND lr.end_date >= $2::date`,
      [companyId, startIso, endIso]
    ),
    query(
      `SELECT TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
              TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
              title
       FROM holidays
       WHERE company_id = $1 AND status = 'active'
         AND start_date <= $3::date AND end_date >= $2::date`,
      [companyId, startIso, endIso]
    ),
  ]);

  const rules = companyRes.rows[0] || {};
  const shiftInTime = rules.shift_in_time || '09:30';
  const shiftOutTime = rules.shift_out_time || '18:30';
  const shiftInMins = timeToMinutesOfDay(shiftInTime) ?? 570;
  const shiftOutMins = timeToMinutesOfDay(shiftOutTime) ?? 1110;
  const graceMins = Number(rules.grace_minutes ?? 15);
  const fullDayMins = Number(rules.full_day_minutes ?? 480);
  const halfDayMins = Number(rules.half_day_minutes ?? 240);
  const weekoffDays = new Set(
    Array.isArray(rules.weekly_off_days) ? rules.weekly_off_days.map(Number) : [0]
  );

  const attnByUserDate = new Map();
  for (const row of attnRes.rows) {
    const key = `${row.user_id}:${row.punch_date}`;
    if (!attnByUserDate.has(key)) attnByUserDate.set(key, []);
    attnByUserDate.get(key).push(row);
  }

  const leavesByUser = new Map();
  for (const row of leaveRes.rows) {
    const uid = Number(row.user_id);
    if (!leavesByUser.has(uid)) leavesByUser.set(uid, []);
    leavesByUser.get(uid).push(row);
  }

  const datesMeta = dateList.map((iso) => {
    const dObj = new Date(`${iso}T12:00:00`);
    const weekday = dObj.getDay();
    const holiday = holidayRes.rows.find((h) => h.start_date <= iso && h.end_date >= iso);
    return {
      iso,
      day: Number(iso.slice(8, 10)),
      weekdayShort: dObj.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
      isWeekoff: weekoffDays.has(weekday),
      holidayTitle: holiday ? holiday.title : '',
    };
  });

  const q = String(search || '').trim().toLowerCase();
  const filteredUsers = usersRes.rows.filter((u) => {
    if (!q) return true;
    return (
      String(u.name || '').toLowerCase().includes(q) ||
      String(u.employee_code || '').toLowerCase().includes(q) ||
      String(u.department_name || '').toLowerCase().includes(q)
    );
  });

  const summary = {
    totalEmployees: filteredUsers.length,
    presentCount: 0,
    halfDayCount: 0,
    lateCount: 0,
    absentCount: 0,
    leaveCount: 0,
    pendingOutCount: 0,
    earlyCount: 0,
    onTimeCount: 0,
  };

  const rows = filteredUsers.map((u) => {
    const uid = Number(u.id);
    const doj = u.doj || '1970-01-01';
    const userShiftInMins = timeToMinutesOfDay(u.emp_shift_in_time || shiftInTime) ?? shiftInMins;
    const userShiftOutMins = timeToMinutesOfDay(u.emp_shift_out_time || shiftOutTime) ?? shiftOutMins;
    const userGraceMins = u.emp_grace_minutes !== null && u.emp_grace_minutes !== undefined
      ? Number(u.emp_grace_minutes)
      : graceMins;
    const userFullDayMins = u.emp_full_day_minutes !== null && u.emp_full_day_minutes !== undefined
      ? Number(u.emp_full_day_minutes)
      : fullDayMins;
    const userHalfDayMins = u.emp_half_day_minutes !== null && u.emp_half_day_minutes !== undefined
      ? Number(u.emp_half_day_minutes)
      : halfDayMins;
    const userLeaves = leavesByUser.get(uid) || [];
    const totals = {
      present: 0,
      halfDay: 0,
      late: 0,
      absent: 0,
      leave: 0,
      weekoff: 0,
      holiday: 0,
      workingDays: 0,
      totalMinutes: 0,
    };
    const days = {};

    for (const meta of datesMeta) {
      const iso = meta.iso;
      const isFuture = iso > todayIso;
      const isBeforeJoin = iso < doj;
      const dayRows = attnByUserDate.get(`${uid}:${iso}`) || [];
      const leave = userLeaves.find((l) => l.start_date <= iso && l.end_date >= iso);
      const userWeekoffState = resolveWeekoffState(iso, u.emp_weekoff_rules, weekoffDays);
      const userIsWeekoff = userWeekoffState === 'full' || userWeekoffState === 'half';

      if (isFuture || isBeforeJoin) {
        days[iso] = {
          dateIso: iso,
          statusCode: '-',
          statusLabel: isFuture ? 'Upcoming' : 'Before DOJ',
          punchInTime: '',
          punchOutTime: '',
          workedMinutes: 0,
          isLate: false,
          lateMinutes: 0,
          earlyMinutes: 0,
          punctualityStatus: 'off',
        };
        continue;
      }

      if (!meta.holidayTitle && !userIsWeekoff) {
        totals.workingDays += 1;
      }

      if (dayRows.length > 0) {
        const first = dayRows[0];
        const last = dayRows[dayRows.length - 1];
        const hasOpen = dayRows.some((r) => Number(r.status) === 1);
        const totalMins = dayRows.reduce((acc, r) => acc + (Number(r.attendance_time) || 0), 0);
        const firstInMins = timeToMinutesOfDay(first.punch_in_raw);
        const lastOutMins = !hasOpen ? timeToMinutesOfDay(last.punch_out_raw) : null;

        const isLate = firstInMins !== null && firstInMins > userShiftInMins + userGraceMins;
        const lateMinutes = isLate ? Math.max(0, firstInMins - (userShiftInMins + userGraceMins)) : 0;
        const earlyMinutes =
          lastOutMins !== null && lastOutMins < userShiftOutMins ? userShiftOutMins - lastOutMins : 0;

        let statusCode = 'A';
        let statusLabel = 'Absent';
        if (hasOpen) {
          statusCode = 'POM';
          statusLabel = 'Punchout Pending';
          totals.present += 1;
          summary.pendingOutCount += 1;
          if (isLate) totals.late += 1;
        } else if (totalMins >= userFullDayMins) {
          statusCode = isLate ? 'L' : 'P';
          statusLabel = isLate ? 'Late' : 'Present';
          totals.present += 1;
          if (isLate) totals.late += 1;
        } else if (totalMins >= userHalfDayMins) {
          statusCode = 'HD';
          statusLabel = 'Half Day';
          totals.halfDay += 1;
        } else {
          totals.absent += 1;
        }

        totals.totalMinutes += totalMins;

        let punctualityStatus = 'on_time';
        if (isLate && earlyMinutes > 0) punctualityStatus = 'late_early';
        else if (isLate) punctualityStatus = 'late';
        else if (earlyMinutes > 0) punctualityStatus = 'early';

        if (datesMeta.length === 1) {
          if (statusCode === 'P' || statusCode === 'L' || statusCode === 'POM') summary.presentCount += 1;
          else if (statusCode === 'HD') summary.halfDayCount += 1;
          else summary.absentCount += 1;
          if (isLate) summary.lateCount += 1;
          if (earlyMinutes > 0) summary.earlyCount += 1;
          if (!isLate && earlyMinutes === 0) summary.onTimeCount += 1;
        }

        days[iso] = {
          dateIso: iso,
          attendanceId: first.id,
          statusCode,
          statusLabel,
          punchInTime: formatTime12h(first.punch_in_raw),
          punchOutTime: hasOpen ? '' : formatTime12h(last.punch_out_raw),
          punchInRaw: first.punch_in_raw || '',
          punchOutRaw: hasOpen ? '' : last.punch_out_raw || '',
          punchInImage: first.punch_in_image ? `/api/attendance/image/${first.id}/in` : null,
          punchOutImage:
            !hasOpen && last.punch_out_image ? `/api/attendance/image/${last.id}/out` : null,
          punchInAddress: first.punch_in_address || '',
          punchOutAddress: !hasOpen ? last.punch_out_address || '' : '',
          workedMinutes: totalMins,
          isLate,
          lateMinutes,
          earlyMinutes,
          punctualityStatus,
          note: dayRows.find((r) => r.note)?.note || '',
          holidayTitle: meta.holidayTitle,
          leaveTitle: leave ? leave.leave_type_name : '',
        };
      } else if (meta.holidayTitle) {
        totals.holiday += 1;
        days[iso] = {
          dateIso: iso,
          statusCode: 'H',
          statusLabel: meta.holidayTitle,
          punchInTime: '',
          punchOutTime: '',
          workedMinutes: 0,
          isLate: false,
          lateMinutes: 0,
          earlyMinutes: 0,
          punctualityStatus: 'off',
          holidayTitle: meta.holidayTitle,
        };
      } else if (userIsWeekoff) {
        totals.weekoff += userWeekoffState === 'half' ? 0.5 : 1;
        days[iso] = {
          dateIso: iso,
          statusCode: 'WO',
          statusLabel: userWeekoffState === 'half' ? 'Half Week Off' : 'Week Off',
          punchInTime: '',
          punchOutTime: '',
          workedMinutes: 0,
          isLate: false,
          lateMinutes: 0,
          earlyMinutes: 0,
          punctualityStatus: 'off',
        };
      } else if (leave) {
        totals.leave += Number(leave.total_days) === 0.5 ? 0.5 : 1;
        if (datesMeta.length === 1) summary.leaveCount += 1;
        days[iso] = {
          dateIso: iso,
          statusCode: 'PL',
          statusLabel: leave.leave_type_name || 'Leave',
          punchInTime: '',
          punchOutTime: '',
          workedMinutes: 0,
          isLate: false,
          lateMinutes: 0,
          earlyMinutes: 0,
          punctualityStatus: 'off',
          leaveTitle: leave.leave_type_name,
        };
      } else {
        totals.absent += 1;
        if (datesMeta.length === 1) summary.absentCount += 1;
        days[iso] = {
          dateIso: iso,
          statusCode: 'A',
          statusLabel: 'Absent',
          punchInTime: '',
          punchOutTime: '',
          workedMinutes: 0,
          isLate: false,
          lateMinutes: 0,
          earlyMinutes: 0,
          punctualityStatus: 'absent',
        };
      }
    }

    return {
      userId: uid,
      name: u.name,
      employeeCode: u.employee_code || '',
      departmentName: u.department_name || '',
      workMode: u.work_mode || 'WFO',
      doj,
      totals,
      days,
    };
  });

  const periodLabel =
    datesMeta.length === 1
      ? formatDisplayDate(datesMeta[0].iso)
      : `${formatDisplayDate(startIso)} - ${formatDisplayDate(endIso)}`;

  return {
    reportType,
    month: targetMonth,
    date: targetDate,
    periodLabel,
    shiftRules: {
      shiftName: rules.shift_name || 'General Shift',
      shiftInTime,
      shiftOutTime,
      graceMinutes: graceMins,
      fullDayMinutes: fullDayMins,
      halfDayMinutes: halfDayMins,
    },
    dates: datesMeta,
    summary,
    rows,
  };
}

async function saveDayNote(companyId, userId, { note_date, note }) {
  const existing = await query(
    `SELECT id FROM attendances
     WHERE company_id = $1 AND user_id = $2 AND punch_date = $3::date AND is_active = 1`,
    [companyId, userId, note_date]
  );

  if (existing.rows.length === 0) {
    throw new AppError('No attendance entry found on this date to attach a note.', 404, 'NOT_FOUND');
  }

  await query(
    `UPDATE attendances
     SET note = $1, updated_at = NOW()
     WHERE company_id = $2 AND user_id = $3 AND punch_date = $4::date AND is_active = 1`,
    [note, companyId, userId, note_date]
  );

  return { note_date, note };
}

async function resolveAttendanceImagePath(companyId, actor, attendanceId, side) {
  const res = await query(
    `SELECT user_id, punch_in_image, punch_out_image
     FROM attendances
     WHERE id = $1 AND company_id = $2
     LIMIT 1`,
    [attendanceId, companyId]
  );

  const row = res.rows[0];
  if (!row) {
    throw new AppError('Attendance record not found.', 404, 'NOT_FOUND');
  }

  const isOwner = Number(row.user_id) === Number(actor.id);
  const allowed = isOwner
    ? hasAnyAttendancePermission(actor, ['view_own', 'mark', 'view_team'])
    : hasAnyAttendancePermission(actor, ['view_team']);

  if (!allowed) {
    throw new AppError('Permission denied.', 403, 'FORBIDDEN');
  }

  const rel = side === 'out' ? row.punch_out_image : row.punch_in_image;
  if (!rel) {
    throw new AppError('Attendance photo not available.', 404, 'NOT_FOUND');
  }

  const resolved = path.resolve(UPLOAD_ROOT, rel);
  if (!resolved.startsWith(UPLOAD_ROOT) || !fs.existsSync(resolved)) {
    throw new AppError('Attendance image file not found on disk.', 404, 'FILE_MISSING');
  }

  return resolved;
}

module.exports = {
  getAttendanceProfile,
  listAttendanceEmployees,
  listShifts,
  createShift,
  updateShift,
  deleteShift,
  listWeekoffPolicies,
  createWeekoffPolicy,
  updateWeekoffPolicy,
  deleteWeekoffPolicy,
  bulkAssignWeekoffPolicy,
  updateAttendanceSettings,
  checkGeolocationDistance,
  markAttendance,
  getSingleDayAttendance,
  getMonthAttendance,
  getAttendanceReport,
  saveDayNote,
  resolveAttendanceImagePath,
};
