const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const sharp = require('sharp');
const { query, withTransaction } = require('../config/db');
const env = require('../config/env');
const { ROLE_NAMES } = require('../constants/roles');
const AppError = require('../utils/AppError');
const { signAccessToken } = require('../utils/jwt');
const { decryptTransportValue } = require('../utils/screenshotCipher');
const { summarizeAppUsage } = require('../utils/screenshotAppUsage');

const UPLOAD_ROOT = path.resolve(__dirname, '../../uploads/screenshots');

const DEFAULT_SETTINGS = {
  screenshotResolution: '1280x720',
  idleTime: 180,
  screenshotTime: 300,
  blurScreenshot: true,
};

const RESOLUTION_PRESETS = [
  '1280x720',
  '1366x768',
  '1600x900',
  '1920x1080',
  '800x600',
];

function parseResolution(resolutionStr) {
  const match = String(resolutionStr || '1280x720').match(/^(\d{3,4})x(\d{3,4})$/);
  if (!match) {
    return { width: 1280, height: 720, normalized: '1280x720' };
  }
  const width = Math.max(640, Math.min(3840, Number(match[1]) || 1280));
  const height = Math.max(480, Math.min(2160, Number(match[2]) || 720));
  return { width, height, normalized: `${width}x${height}` };
}

function formatSettingsRow(row) {
  const resolution = row?.screenshot_resolution || DEFAULT_SETTINGS.screenshotResolution;
  const parsed = parseResolution(resolution);
  const idleTime = Number(row?.idle_time) || DEFAULT_SETTINGS.idleTime;
  const screenshotTime = Number(row?.screenshot_time) || DEFAULT_SETTINGS.screenshotTime;
  const blurScreenshot =
    row?.blur_screenshot !== undefined && row?.blur_screenshot !== null
      ? Boolean(row.blur_screenshot)
      : DEFAULT_SETTINGS.blurScreenshot;

  return {
    screenshotResolution: parsed.normalized,
    imageWidth: parsed.width,
    imageHeight: parsed.height,
    idleTime,
    screenshotTime,
    blurScreenshot,
    updatedAt: row?.updated_at || null,
  };
}

function toDesktopSettingsPayload(settings) {
  return {
    image_width: settings.imageWidth,
    image_height: settings.imageHeight,
    idle_time: settings.idleTime,
    screenshot_interval: settings.screenshotTime,
    blur_screenshot: settings.blurScreenshot ? 1 : 0,
  };
}

async function getCompanySettings(companyId) {
  const res = await query(
    `SELECT screenshot_resolution, idle_time, screenshot_time, blur_screenshot, updated_at
     FROM screenshot_settings
     WHERE company_id = $1
     LIMIT 1`,
    [companyId]
  );

  return formatSettingsRow(res.rows[0] || null);
}

async function updateCompanySettings(companyId, payload) {
  const parsed = parseResolution(payload.screenshotResolution);
  const res = await query(
    `INSERT INTO screenshot_settings (
       company_id, screenshot_resolution, idle_time, screenshot_time, blur_screenshot, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, NOW())
     ON CONFLICT (company_id) DO UPDATE SET
       screenshot_resolution = EXCLUDED.screenshot_resolution,
       idle_time = EXCLUDED.idle_time,
       screenshot_time = EXCLUDED.screenshot_time,
       blur_screenshot = EXCLUDED.blur_screenshot,
       updated_at = NOW()
     RETURNING screenshot_resolution, idle_time, screenshot_time, blur_screenshot, updated_at`,
    [
      companyId,
      parsed.normalized,
      payload.idleTime,
      payload.screenshotTime,
      Boolean(payload.blurScreenshot),
    ]
  );

  return formatSettingsRow(res.rows[0]);
}

async function desktopSignIn({ email, password, deviceType, deviceToken, fcmToken }) {
  const res = await query(
    `SELECT u.id, u.company_id, u.role_id, u.name, u.email, u.password_hash,
            u.status, u.is_screenshot_user,
            r.name AS role_name,
            c.name AS company_name, c.status AS company_status
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     JOIN companies c ON c.id = u.company_id
     WHERE LOWER(u.email) = LOWER($1)
     LIMIT 1`,
    [email]
  );

  const user = res.rows[0];
  if (!user) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status !== 'active' || user.company_status !== 'active') {
    throw new AppError('Your account or company is currently inactive.', 403, 'ACCOUNT_INACTIVE');
  }

  if (!user.is_screenshot_user) {
    throw new AppError(
      "Screenshot monitoring is not enabled for your account. Enable 'Desktop Screenshot Capture' under Employees or contact your HR administrator.",
      403,
      'SCREENSHOT_USER_DISABLED'
    );
  }

  const settings = await getCompanySettings(user.company_id);
  const token = signAccessToken({
    userId: user.id,
    companyId: user.company_id,
    roleId: user.role_id,
  });

  return [
    {
      user_id: Number(user.id),
      org_id: Number(user.company_id),
      company_id: Number(user.company_id),
      company_name: user.company_name,
      name: user.name,
      email: user.email,
      type: user.role_name,
      designation: user.role_name,
      device_type: deviceType || 'WINDOWS',
      device_token: deviceToken || '',
      fcm_token: fcmToken || '',
      app_access_token: token,
      blur_screenshot: settings.blurScreenshot ? 1 : 0,
      is_screenshot_user: 1,
    },
  ];
}

function parseCapturedTimestamp(rawCapturedAt) {
  if (!rawCapturedAt) return new Date();
  const str = String(rawCapturedAt).trim();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/);
  if (match) {
    const dt = new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      Number(match[4]),
      Number(match[5]),
      Number(match[6])
    );
    if (!Number.isNaN(dt.getTime())) {
      const now = Date.now();
      // Guard against invalid clock drift > 5 minutes into future
      if (dt.getTime() <= now + 5 * 60 * 1000) {
        return dt;
      }
    }
  } else {
    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime()) && parsed.getTime() <= Date.now() + 5 * 60 * 1000) {
      return parsed;
    }
  }
  return new Date();
}

async function normalizeImageBuffer(fileBuffer) {
  if (!fileBuffer || fileBuffer.length < 12) {
    throw new AppError('Screenshot image file is required.', 400, 'MISSING_IMAGE');
  }

  const isJpeg = fileBuffer.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
  const isPng = fileBuffer
    .subarray(0, 8)
    .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isWebp =
    fileBuffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    fileBuffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isJpeg && !isPng && !isWebp) {
    throw new AppError('Unsupported screenshot format. Use JPEG, PNG, or WebP.', 400, 'INVALID_IMAGE');
  }

  return sharp(fileBuffer, { limitInputPixels: 40000000 })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 82 })
    .toBuffer();
}

async function uploadDesktopScreenshot(user, body, file) {
  if (!user.isScreenshotUser) {
    throw new AppError('Screenshot monitoring is disabled for this user.', 403, 'SCREENSHOT_USER_DISABLED');
  }
  if (!file?.buffer) {
    throw new AppError('Screenshot image file is required.', 400, 'MISSING_IMAGE');
  }

  const companyId = Number(user.companyId);
  const userId = Number(user.id);

  const decAppName = decryptTransportValue(body.app_name, companyId, env.projectKey);
  const decAppUrl = decryptTransportValue(body.app_url, companyId, env.projectKey);
  const decCapturedAt = decryptTransportValue(body.captured_at, companyId, env.projectKey);
  const decAppUsageRaw = decryptTransportValue(body.app_usage, companyId, env.projectKey);

  const activeAppName = decAppName ? String(decAppName).trim().slice(0, 255) : null;
  const activeAppUrl = decAppUrl ? String(decAppUrl).trim().slice(0, 555) : null;
  const capturedAt = parseCapturedTimestamp(decCapturedAt);
  const idleStatus = Number(body.idle_status) === 0 ? 0 : 1;
  const isIdleNotification =
    body.is_idle_notification === true ||
    String(body.is_idle_notification || '').toLowerCase() === 'true' ||
    String(body.is_idle_notification || '') === '1';

  let appUsageItems = [];
  if (decAppUsageRaw) {
    try {
      const parsedUsage =
        typeof decAppUsageRaw === 'string' ? JSON.parse(decAppUsageRaw) : decAppUsageRaw;
      if (Array.isArray(parsedUsage)) {
        appUsageItems = parsedUsage;
      }
    } catch {
      appUsageItems = [];
    }
  }

  const processedBuffer = await normalizeImageBuffer(file.buffer);
  const year = String(capturedAt.getFullYear());
  const month = String(capturedAt.getMonth() + 1).padStart(2, '0');
  const fileName = `${capturedAt.getTime()}_${crypto.randomBytes(6).toString('hex')}.jpg`;
  const relativePath = path.posix.join(String(companyId), String(userId), year, month, fileName);
  const targetPath = path.join(UPLOAD_ROOT, String(companyId), String(userId), year, month, fileName);

  await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.promises.writeFile(targetPath, processedBuffer);

  try {
    const saved = await withTransaction(async (client) => {
      const insertShot = await client.query(
        `INSERT INTO user_screenshots (
           company_id, user_id, active_app_name, active_app_url,
           image_name, idle_status, is_idle_notification, time_stamp
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, TO_CHAR(time_stamp, 'YYYY-MM-DD HH24:MI:SS') AS time_stamp`,
        [
          companyId,
          userId,
          activeAppName,
          activeAppUrl,
          relativePath,
          idleStatus,
          isIdleNotification,
          capturedAt,
        ]
      );

      const screenshot = insertShot.rows[0];

      for (const item of appUsageItems) {
        if (!item || typeof item !== 'object') continue;
        const appName = String(item.app_name || item.appName || activeAppName || 'Unknown')
          .trim()
          .slice(0, 255) || 'Unknown';
        const appUrl = item.app_url || item.appUrl ? String(item.app_url || item.appUrl).trim().slice(0, 555) : null;
        const duration = Math.max(0, Math.round(Number(item.duration_seconds ?? item.durationSeconds) || 0));
        const keys = Math.max(0, Math.round(Number(item.key_press_count ?? item.keyPressCount) || 0));
        const clicks = Math.max(0, Math.round(Number(item.mouse_click_count ?? item.mouseClickCount) || 0));
        const moves = Math.max(0, Math.round(Number(item.mouse_move_count ?? item.mouseMoveCount) || 0));

        await client.query(
          `INSERT INTO screenshot_user_app_usage (
             user_screenshot_id, company_id, user_id, app_name, app_url,
             duration_seconds, key_press_count, mouse_click_count, mouse_move_count
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [screenshot.id, companyId, userId, appName, appUrl, duration, keys, clicks, moves]
        );
      }

      return screenshot;
    });

    return saved;
  } catch (err) {
    await fs.promises.unlink(targetPath).catch(() => {});
    throw err;
  }
}

function normalizeDateParam(dateStr) {
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr).trim())) {
    return String(dateStr).trim();
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function getScreenshotReport(companyId, queryParams = {}) {
  const date = normalizeDateParam(queryParams.date);
  const search = String(queryParams.search || '').trim();
  const statusFilter = ['active', 'inactive'].includes(queryParams.status) ? queryParams.status : 'all';
  const page = Math.max(1, Number(queryParams.page) || 1);
  const limit = Math.max(10, Math.min(100, Number(queryParams.limit) || 25));

  const dayStart = new Date(`${date}T00:00:00`);
  const dayEnd = new Date(`${date}T23:59:59.999`);

  const allRes = await query(
    `SELECT u.id, u.name, u.email, u.employee_code, u.status AS account_status,
            r.name AS role_name, d.name AS department_name,
            COALESCE(day_agg.captures_count, 0)::int AS captures_on_date,
            COALESCE(day_agg.active_captures, 0)::int AS active_captures,
            COALESCE(day_agg.idle_captures, 0)::int AS idle_captures,
            last_cap.last_capture_at
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     LEFT JOIN departments d ON d.id = u.department_id AND d.company_id = u.company_id
     LEFT JOIN (
       SELECT user_id,
              COUNT(*)::int AS captures_count,
              COUNT(*) FILTER (WHERE idle_status = 1)::int AS active_captures,
              COUNT(*) FILTER (WHERE idle_status = 0)::int AS idle_captures
       FROM user_screenshots
       WHERE company_id = $1 AND time_stamp >= $2 AND time_stamp <= $3
       GROUP BY user_id
     ) day_agg ON day_agg.user_id = u.id
     LEFT JOIN (
       SELECT user_id, MAX(time_stamp) AS last_capture_at
       FROM user_screenshots
       WHERE company_id = $1
       GROUP BY user_id
     ) last_cap ON last_cap.user_id = u.id
     WHERE u.company_id = $1 AND u.status = 'active' AND u.is_screenshot_user = TRUE
     ORDER BY captures_on_date DESC, u.name ASC`,
    [companyId, dayStart, dayEnd]
  );

  const allRows = allRes.rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    email: row.email,
    employeeCode: row.employee_code,
    roleName: row.role_name,
    departmentName: row.department_name || '—',
    capturesOnDate: row.captures_on_date,
    activeCaptures: row.active_captures,
    idleCaptures: row.idle_captures,
    isActiveOnDate: row.captures_on_date > 0,
    lastCaptureAt: row.last_capture_at,
  }));

  const assigned = allRows.length;
  const active = allRows.filter((r) => r.isActiveOnDate).length;
  const inactive = assigned - active;
  const coveragePercent = assigned > 0 ? Math.round((active / assigned) * 100) : 0;

  let filtered = allRows;
  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter(
      (r) =>
        String(r.name || '').toLowerCase().includes(q) ||
        String(r.email || '').toLowerCase().includes(q) ||
        String(r.employeeCode || '').toLowerCase().includes(q)
    );
  }
  if (statusFilter === 'active') {
    filtered = filtered.filter((r) => r.isActiveOnDate);
  } else if (statusFilter === 'inactive') {
    filtered = filtered.filter((r) => !r.isActiveOnDate);
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * limit;
  const items = filtered.slice(startIdx, startIdx + limit);

  return {
    date,
    stats: {
      assigned,
      active,
      inactive,
      coveragePercent,
    },
    pagination: {
      total,
      page: safePage,
      limit,
      totalPages,
    },
    users: items,
  };
}

function secondsOfDayLocal(ts) {
  const d = new Date(ts);
  return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
}

function padTwo(n) {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function formatClockHHMM(secOfDay) {
  const clamped = Math.max(0, Math.min(86399, Math.floor(secOfDay)));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  return `${padTwo(h)}:${padTwo(m)}`;
}

function formatDurationHHMM(totalMinutes) {
  const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${padTwo(h)}:${padTwo(m)}`;
}

/**
 * Mirrors EfforTrak's consecutive-screenshot timeline segment builder:
 * - Active -> Active: capped at screenshot_time (default 300s), Active (green)
 * - Active -> Idle:   idle_time lookback (default 180s), Idle (yellow)
 * - Idle   -> Idle:   capped at screenshot_time (default 300s), Idle (yellow)
 * - Idle   -> Active: capped at screenshot_time (default 300s), Idle (yellow)
 */
function buildTimelineData(screenshots, companySettings) {
  const sampleInterval = Math.max(
    60,
    Math.min(3600, Number(companySettings?.screenshotTime) || 300)
  );
  const idleLookback = Math.max(
    60,
    Math.min(7200, Number(companySettings?.idleTime) || 180)
  );
  const secondsInDay = 86400;

  if (!Array.isArray(screenshots) || screenshots.length < 2) {
    return {
      timelineSegments: [],
      hoursSummary: {
        totalWorkingMinutes: 0,
        productiveMinutes: 0,
        idleMinutes: 0,
        totalWorkingSeconds: 0,
        productiveSeconds: 0,
        idleSeconds: 0,
        totalWorkingFormatted: '00:00',
        productiveFormatted: '00:00',
        idleFormatted: '00:00',
      },
    };
  }

  const rawSegments = [];
  let prev = screenshots[0];

  for (let i = 1; i < screenshots.length; i += 1) {
    const curr = screenshots[i];
    const prevSec = secondsOfDayLocal(prev.timeStamp);
    const currSec = secondsOfDayLocal(curr.timeStamp);
    const deltaSec = Math.abs(currSec - prevSec);

    let widthSec = 0;
    let color = 'green';
    let status = 'Active';

    if (Number(curr.idleStatus) === 1) {
      if (Number(prev.idleStatus) === 1) {
        widthSec = Math.min(sampleInterval, deltaSec);
        color = 'green';
        status = 'Active';
      } else {
        widthSec = Math.min(sampleInterval, deltaSec);
        color = 'yellow';
        status = 'Idle';
      }
    } else if (Number(prev.idleStatus) === 1) {
      widthSec = idleLookback;
      color = 'yellow';
      status = 'Idle';
    } else {
      widthSec = Math.min(sampleInterval, deltaSec);
      color = 'yellow';
      status = 'Idle';
    }

    const initSec = Math.max(0, currSec - widthSec);
    const diffSeconds = Math.max(0, currSec - initSec);
    const diffMinutes = Math.round(diffSeconds / 60);
    const startPercent = (currSec / secondsInDay) * 100;
    const widthPercent = (widthSec / secondsInDay) * 100;
    const leftPercent = Math.max(0, startPercent - widthPercent);

    if (leftPercent + widthPercent <= 100.01) {
      rawSegments.push({
        screenshotIndex: i,
        screenshotId: curr.id,
        diffMinutes,
        diffSeconds,
        initMinutesOfDay: Math.floor(initSec / 60),
        endMinutesOfDay: Math.floor(currSec / 60),
        initTime: formatClockHHMM(initSec),
        endTime: formatClockHHMM(currSec),
        startPercent,
        widthPercent,
        leftPercent,
        color,
        status,
      });
    }

    prev = curr;
  }

  let groupIndex = 0;
  let lastColor = 'green';
  let lastEndMins = rawSegments.length ? rawSegments[0].endMinutesOfDay : 0;

  let productiveMinutes = 0;
  let idleMinutes = 0;
  let productiveSeconds = 0;
  let idleSeconds = 0;

  const groupedSegments = rawSegments.map((seg) => {
    const gap = Math.abs(seg.initMinutesOfDay - lastEndMins);
    if (lastColor === seg.color) {
      if (gap > 0) groupIndex += 1;
    } else {
      groupIndex += 1;
    }
    lastColor = seg.color;
    lastEndMins = seg.endMinutesOfDay;

    if (seg.color === 'green') {
      productiveMinutes += seg.diffMinutes;
      productiveSeconds += seg.diffSeconds;
    } else {
      idleMinutes += seg.diffMinutes;
      idleSeconds += seg.diffSeconds;
    }

    return {
      ...seg,
      groupKey: `${seg.color}-${groupIndex}`,
    };
  });

  const groupAgg = new Map();
  for (const seg of groupedSegments) {
    const existing = groupAgg.get(seg.groupKey) || {
      diffMinutes: 0,
      initTime: seg.initTime,
      endTime: seg.endTime,
      status: seg.status,
    };
    existing.diffMinutes += seg.diffMinutes;
    existing.endTime = seg.endTime;
    groupAgg.set(seg.groupKey, existing);
  }

  const timelineSegments = groupedSegments.map((seg) => {
    const grp = groupAgg.get(seg.groupKey);
    return {
      ...seg,
      groupMinutes: grp.diffMinutes,
      groupInitTime: grp.initTime,
      groupEndTime: grp.endTime,
    };
  });

  const totalWorkingMinutes = productiveMinutes + idleMinutes;
  const totalWorkingSeconds = productiveSeconds + idleSeconds;

  return {
    timelineSegments,
    hoursSummary: {
      totalWorkingMinutes,
      productiveMinutes,
      idleMinutes,
      totalWorkingSeconds,
      productiveSeconds,
      idleSeconds,
      totalWorkingFormatted: formatDurationHHMM(totalWorkingMinutes),
      productiveFormatted: formatDurationHHMM(productiveMinutes),
      idleFormatted: formatDurationHHMM(idleMinutes),
    },
  };
}

function hasAnyScreenshotPermission(actor, keys) {
  if (actor.roleName === ROLE_NAMES.SUPER_ADMIN) return true;
  const perms = actor.permissions?.screenshots;
  return Array.isArray(perms) && keys.some((k) => perms.includes(k));
}

async function getUserScreenshots(companyId, actor, targetUserId, queryParams = {}) {
  const numericTargetId = Number(targetUserId);
  const isSelf = numericTargetId === Number(actor.id);

  if (isSelf) {
    if (!hasAnyScreenshotPermission(actor, ['view_own', 'view_team', 'view_report'])) {
      throw new AppError('You do not have permission to view screenshots.', 403, 'FORBIDDEN');
    }
  } else if (!hasAnyScreenshotPermission(actor, ['view_team', 'view_report'])) {
    throw new AppError('You do not have permission to view other employees screenshots.', 403, 'FORBIDDEN');
  }

  const targetRes = await query(
    `SELECT u.id, u.name, u.email, u.employee_code, u.is_screenshot_user, u.status,
            r.name AS role_name, d.name AS department_name
     FROM users u
     JOIN roles r ON r.id = u.role_id AND r.company_id = u.company_id
     LEFT JOIN departments d ON d.id = u.department_id AND d.company_id = u.company_id
     WHERE u.id = $1 AND u.company_id = $2
     LIMIT 1`,
    [numericTargetId, companyId]
  );
  const targetUser = targetRes.rows[0];
  if (!targetUser) {
    throw new AppError('Employee not found.', 404, 'NOT_FOUND');
  }

  const date = normalizeDateParam(queryParams.date);
  const dayStart = new Date(`${date}T00:00:00`);
  const dayEnd = new Date(`${date}T23:59:59.999`);

  const [shotsRes, companySettings] = await Promise.all([
    query(
      `SELECT id, active_app_name, active_app_url, image_name, idle_status, is_idle_notification, time_stamp
       FROM user_screenshots
       WHERE company_id = $1 AND user_id = $2 AND time_stamp >= $3 AND time_stamp <= $4
       ORDER BY time_stamp ASC, id ASC`,
      [companyId, numericTargetId, dayStart, dayEnd]
    ),
    getCompanySettings(companyId),
  ]);

  const shotIds = shotsRes.rows.map((s) => s.id);
  let usageRows = [];
  if (shotIds.length > 0) {
    const usageRes = await query(
      `SELECT id, user_screenshot_id, app_name, app_url, duration_seconds,
              key_press_count, mouse_click_count, mouse_move_count
       FROM screenshot_user_app_usage
       WHERE company_id = $1 AND user_screenshot_id = ANY($2::bigint[])
       ORDER BY id ASC`,
      [companyId, shotIds]
    );
    usageRows = usageRes.rows;
  }

  const usageByShot = new Map();
  for (const row of usageRows) {
    const key = String(row.user_screenshot_id);
    if (!usageByShot.has(key)) usageByShot.set(key, []);
    usageByShot.get(key).push(row);
  }

  const screenshots = shotsRes.rows.map((shot) => {
    const items = usageByShot.get(String(shot.id)) || [];
    let keyPressCount = 0;
    let mouseClickCount = 0;
    let mouseMoveCount = 0;
    let durationSeconds = 0;

    for (const item of items) {
      keyPressCount += Number(item.key_press_count) || 0;
      mouseClickCount += Number(item.mouse_click_count) || 0;
      mouseMoveCount += Number(item.mouse_move_count) || 0;
      durationSeconds += Number(item.duration_seconds) || 0;
    }

    const totalEvents = keyPressCount + mouseClickCount + mouseMoveCount;
    const tsDate = new Date(shot.time_stamp);
    const minuteOfDay = tsDate.getHours() * 60 + tsDate.getMinutes();

    return {
      id: Number(shot.id),
      activeAppName: shot.active_app_name || 'Unknown',
      activeAppUrl: shot.active_app_url || '',
      idleStatus: Number(shot.idle_status),
      isActive: Number(shot.idle_status) === 1,
      isIdleNotification: Boolean(shot.is_idle_notification),
      timeStamp: shot.time_stamp,
      minuteOfDay,
      imageUrl: `/api/screenshots/image/${shot.id}`,
      metrics: {
        keyPressCount,
        mouseClickCount,
        mouseMoveCount,
        totalEvents,
        durationSeconds,
      },
      appUsage: items.map((u) => ({
        appName: u.app_name,
        appUrl: u.app_url || '',
        durationSeconds: Number(u.duration_seconds) || 0,
        keyPressCount: Number(u.key_press_count) || 0,
        mouseClickCount: Number(u.mouse_click_count) || 0,
        mouseMoveCount: Number(u.mouse_move_count) || 0,
      })),
    };
  });

  const canBrowseOthers = hasAnyScreenshotPermission(actor, ['view_team', 'view_report']);
  let employees = [];
  if (canBrowseOthers) {
    const empRes = await query(
      `SELECT u.id, u.name, u.employee_code, u.is_screenshot_user
       FROM users u
       WHERE u.company_id = $1 AND u.status = 'active'
       ORDER BY u.is_screenshot_user DESC, u.name ASC`,
      [companyId]
    );
    employees = empRes.rows.map((e) => ({
      id: Number(e.id),
      name: e.name,
      employeeCode: e.employee_code,
      isScreenshotUser: Boolean(e.is_screenshot_user),
    }));
  }

  const activeCount = screenshots.filter((s) => s.isActive).length;
  const idleCount = screenshots.length - activeCount;
  const { timelineSegments, hoursSummary } = buildTimelineData(screenshots, companySettings);

  return {
    date,
    targetUser: {
      id: Number(targetUser.id),
      name: targetUser.name,
      email: targetUser.email,
      employeeCode: targetUser.employee_code,
      roleName: targetUser.role_name,
      departmentName: targetUser.department_name || '—',
      isScreenshotUser: Boolean(targetUser.is_screenshot_user),
    },
    stats: {
      totalCaptures: screenshots.length,
      activeCaptures: activeCount,
      idleCaptures: idleCount,
      ...hoursSummary,
    },
    timelineSegments,
    analytics: summarizeAppUsage(usageRows),
    screenshots,
    employees,
  };
}

async function resolveScreenshotFilePath(companyId, actor, screenshotId) {
  const res = await query(
    `SELECT id, user_id, image_name
     FROM user_screenshots
     WHERE id = $1 AND company_id = $2
     LIMIT 1`,
    [screenshotId, companyId]
  );

  const row = res.rows[0];
  if (!row) {
    throw new AppError('Screenshot not found.', 404, 'NOT_FOUND');
  }

  const isOwner = Number(row.user_id) === Number(actor.id);
  const allowed = isOwner
    ? hasAnyScreenshotPermission(actor, ['view_own', 'view_team', 'view_report'])
    : hasAnyScreenshotPermission(actor, ['view_team', 'view_report']);

  if (!allowed) {
    throw new AppError('You do not have permission to view this screenshot.', 403, 'FORBIDDEN');
  }

  const resolved = path.resolve(UPLOAD_ROOT, row.image_name);
  if (!resolved.startsWith(UPLOAD_ROOT)) {
    throw new AppError('Invalid screenshot path.', 400, 'INVALID_PATH');
  }

  if (!fs.existsSync(resolved)) {
    throw new AppError('Screenshot image file is missing on disk.', 404, 'FILE_MISSING');
  }

  return resolved;
}

module.exports = {
  RESOLUTION_PRESETS,
  getCompanySettings,
  toDesktopSettingsPayload,
  updateCompanySettings,
  desktopSignIn,
  uploadDesktopScreenshot,
  getScreenshotReport,
  getUserScreenshots,
  resolveScreenshotFilePath,
};
