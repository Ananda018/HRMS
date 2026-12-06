const { query, withTransaction } = require('../config/db');
const { ROLE_NAMES } = require('../constants/roles');
const AppError = require('../utils/AppError');

const ISO = (d) => (d ? String(d).slice(0, 10) : null);

function todayIso() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(
    n.getDate()
  ).padStart(2, '0')}`;
}

function monthCount(startStr, endStr) {
  const [sy, sm] = startStr.split('-').map(Number);
  const [ey, em] = endStr.split('-').map(Number);
  return Math.max(0, (ey - sy) * 12 + (em - sm) + 1);
}

function capEntitlement(days, quota) {
  const clamped = Math.max(0, Math.min(Number(quota), Number(days)));
  return {
    totalDays: Math.ceil(clamped),
    accruedDays: Math.round(clamped * 100) / 100,
  };
}

function effectiveEntitlement({ defaultDays, fy, policy, userDoj, asOf }) {
  const quota = policy ? Number(policy.days_allowed) : Number(defaultDays || 0);
  if (quota === -1) {
    return { totalDays: -1, accruedDays: 0 };
  }
  if (!fy) {
    return { totalDays: quota, accruedDays: Math.max(0, quota) };
  }

  const fyStart = ISO(fy.start_date);
  const fyEnd = ISO(fy.end_date);
  const effectiveAsOf = asOf && asOf <= fyEnd ? asOf : fyEnd < todayIso() ? fyEnd : todayIso();
  const accrualType = policy?.accrual_type === 'monthly' ? 'monthly' : 'upfront';

  let effectiveStart = fyStart;
  const doj = userDoj ? ISO(userDoj) : null;
  if (doj && doj > fyStart) {
    if (accrualType === 'monthly' || policy?.prorate_for_new_joiners) {
      effectiveStart = doj;
    }
  }

  if (effectiveStart > fyEnd || effectiveStart > effectiveAsOf) {
    return { totalDays: 0, accruedDays: 0 };
  }

  if (accrualType === 'monthly') {
    const perMonth = quota / Math.max(1, monthCount(fyStart, fyEnd));
    const accrued = monthCount(effectiveStart, effectiveAsOf) * perMonth;
    return capEntitlement(accrued, quota);
  }

  if (effectiveStart > fyStart) {
    const fyMonths = monthCount(fyStart, fyEnd);
    const remMonths = monthCount(effectiveStart, fyEnd);
    const prorated = quota * (remMonths / Math.max(1, fyMonths));
    return capEntitlement(prorated, quota);
  }

  return { totalDays: quota, accruedDays: quota };
}

// ── Financial Years & Settings ──────────────────────────────────────────────
async function getFinancialYears(companyId, runner = query) {
  const fn = typeof runner === 'function' ? runner : (sql, params) => runner.query(sql, params);
  const res = await fn(
    `SELECT id, name,
            TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
            TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
            is_active
     FROM financial_years
     WHERE company_id = $1
     ORDER BY start_date DESC`,
    [companyId]
  );
  return res.rows;
}

async function resolveFy(companyId, fyId, forDate, runner = query) {
  const fys = await getFinancialYears(companyId, runner);
  if (fyId) {
    const match = fys.find((f) => Number(f.id) === Number(fyId));
    if (match) return { fy: match, allFys: fys };
  }
  if (forDate) {
    const dateMatch = fys.find((f) => f.start_date <= forDate && f.end_date >= forDate);
    if (dateMatch) return { fy: dateMatch, allFys: fys };
  }
  const active = fys.find((f) => f.is_active) || fys[0] || null;
  return { fy: active, allFys: fys };
}

async function getLeaveSettings(companyId, runner = query) {
  const fn = typeof runner === 'function' ? runner : (sql, params) => runner.query(sql, params);
  const compRes = await fn(
    `SELECT apply_sandwich_rule, weekly_off_days FROM companies WHERE id = $1`,
    [companyId]
  );
  const wsRes = await fn(`SELECT * FROM leave_withdraw_settings WHERE company_id = $1`, [companyId]);
  const comp = compRes.rows[0] || {};
  const ws = wsRes.rows[0] || {};
  return {
    applySandwichRule: Boolean(comp.apply_sandwich_rule),
    weeklyOffDays: Array.isArray(comp.weekly_off_days) ? comp.weekly_off_days.map(Number) : [0],
    allowUserWithdraw: ws.allow_user_withdraw ?? true,
    withdrawMode: ws.withdraw_mode || 'approval_required',
    userWithdrawBeforeDays: Number(ws.user_withdraw_before_days ?? 1),
    adminWithdrawPastDays: Number(ws.admin_withdraw_past_days ?? 30),
  };
}

async function updateLeaveSettings(companyId, payload) {
  await withTransaction(async (client) => {
    const compFields = [];
    const compParams = [];
    if (payload.applySandwichRule !== undefined) {
      compParams.push(Boolean(payload.applySandwichRule));
      compFields.push(`apply_sandwich_rule = $${compParams.length}`);
    }
    if (payload.weeklyOffDays !== undefined) {
      compParams.push(JSON.stringify([...new Set(payload.weeklyOffDays.map(Number))]));
      compFields.push(`weekly_off_days = $${compParams.length}::jsonb`);
    }
    if (compFields.length > 0) {
      compFields.push('updated_at = NOW()');
      compParams.push(companyId);
      await client.query(
        `UPDATE companies SET ${compFields.join(', ')} WHERE id = $${compParams.length}`,
        compParams
      );
    }

    if (
      payload.allowUserWithdraw !== undefined ||
      payload.withdrawMode !== undefined ||
      payload.userWithdrawBeforeDays !== undefined ||
      payload.adminWithdrawPastDays !== undefined
    ) {
      await client.query(
        `INSERT INTO leave_withdraw_settings (
           company_id, allow_user_withdraw, withdraw_mode, user_withdraw_before_days, admin_withdraw_past_days
         )
         VALUES ($1, COALESCE($2, TRUE), COALESCE($3, 'approval_required'), COALESCE($4, 1), COALESCE($5, 30))
         ON CONFLICT (company_id) DO UPDATE SET
           allow_user_withdraw = COALESCE($2, leave_withdraw_settings.allow_user_withdraw),
           withdraw_mode = COALESCE($3, leave_withdraw_settings.withdraw_mode),
           user_withdraw_before_days = COALESCE($4, leave_withdraw_settings.user_withdraw_before_days),
           admin_withdraw_past_days = COALESCE($5, leave_withdraw_settings.admin_withdraw_past_days),
           updated_at = NOW()`,
        [
          companyId,
          payload.allowUserWithdraw ?? null,
          payload.withdrawMode ?? null,
          payload.userWithdrawBeforeDays ?? null,
          payload.adminWithdrawPastDays ?? null,
        ]
      );
    }
  });
  return getLeaveSettings(companyId);
}

// ── Holidays ────────────────────────────────────────────────────────────────
async function listHolidays(companyId, fyId) {
  const params = [companyId];
  let fyFilter = '';
  if (fyId) {
    params.push(Number(fyId));
    fyFilter = `AND (financial_year_id IS NULL OR financial_year_id = $${params.length})`;
  }
  const res = await query(
    `SELECT id, company_id, financial_year_id, title,
            TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
            TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
            bg_color, text_color, status
     FROM holidays
     WHERE company_id = $1 ${fyFilter}
     ORDER BY start_date ASC`,
    params
  );
  return res.rows.map((h) => ({
    id: h.id,
    financialYearId: h.financial_year_id,
    title: h.title,
    startDate: h.start_date,
    endDate: h.end_date,
    bgColor: h.bg_color,
    textColor: h.text_color,
    status: h.status,
  }));
}

async function createHoliday(companyId, payload) {
  const { fy } = await resolveFy(companyId, null, payload.startDate);
  const res = await query(
    `INSERT INTO holidays (company_id, financial_year_id, title, start_date, end_date, bg_color, text_color, status)
     VALUES ($1,$2,$3,$4::date,$5::date,$6,$7,'active')
     RETURNING id, financial_year_id, title,
               TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
               TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
               bg_color, text_color, status`,
    [
      companyId,
      fy?.id || null,
      payload.title,
      payload.startDate,
      payload.endDate,
      payload.bgColor || '#fef3c7',
      payload.textColor || '#92400e',
    ]
  );
  const h = res.rows[0];
  return {
    id: h.id,
    financialYearId: h.financial_year_id,
    title: h.title,
    startDate: h.start_date,
    endDate: h.end_date,
    bgColor: h.bg_color,
    textColor: h.text_color,
    status: h.status,
  };
}

async function updateHoliday(companyId, id, payload) {
  const map = {
    title: 'title',
    startDate: 'start_date',
    endDate: 'end_date',
    bgColor: 'bg_color',
    textColor: 'text_color',
    status: 'status',
  };
  const fields = [];
  const params = [];
  for (const [k, col] of Object.entries(map)) {
    if (payload[k] !== undefined) {
      params.push(payload[k]);
      fields.push(`${col} = $${params.length}`);
    }
  }
  if (!fields.length) throw new AppError('No fields to update.', 400, 'EMPTY_UPDATE');
  fields.push('updated_at = NOW()');
  params.push(id, companyId);
  const res = await query(
    `UPDATE holidays SET ${fields.join(', ')}
     WHERE id = $${params.length - 1} AND company_id = $${params.length}
     RETURNING id, financial_year_id, title,
               TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
               TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date,
               bg_color, text_color, status`,
    params
  );
  if (!res.rows.length) throw new AppError('Holiday not found.', 404, 'NOT_FOUND');
  const h = res.rows[0];
  return {
    id: h.id,
    financialYearId: h.financial_year_id,
    title: h.title,
    startDate: h.start_date,
    endDate: h.end_date,
    bgColor: h.bg_color,
    textColor: h.text_color,
    status: h.status,
  };
}

async function deleteHoliday(companyId, id) {
  const res = await query(`DELETE FROM holidays WHERE id = $1 AND company_id = $2 RETURNING id`, [
    id,
    companyId,
  ]);
  if (!res.rows.length) throw new AppError('Holiday not found.', 404, 'NOT_FOUND');
  return { deletedId: Number(id) };
}

// ── Leave Types & FY Policies ───────────────────────────────────────────────
async function listLeaveTypesWithPolicies(companyId, fyIdParam) {
  const { fy, allFys } = await resolveFy(companyId, fyIdParam);
  const [ltRes, settings] = await Promise.all([
    query(
      `SELECT lt.*,
              (SELECT COUNT(*)::int FROM leave_requests lr WHERE lr.leave_type_id = lt.id AND lr.status <> 'deleted') AS req_count,
              (SELECT COUNT(*)::int FROM leave_balances lb WHERE lb.leave_type_id = lt.id) AS bal_count
       FROM leave_types lt
       WHERE lt.company_id = $1 AND lt.status <> 3
       ORDER BY lt.id ASC`,
      [companyId]
    ),
    getLeaveSettings(companyId),
  ]);

  let policiesByType = {};
  if (fy) {
    const polRes = await query(
      `SELECT * FROM fy_leave_policies WHERE company_id = $1 AND financial_year_id = $2`,
      [companyId, fy.id]
    );
    for (const p of polRes.rows) {
      policiesByType[p.leave_type_id] = {
        id: p.id,
        financialYearId: p.financial_year_id,
        leaveTypeId: p.leave_type_id,
        daysAllowed: Number(p.days_allowed),
        accrualType: p.accrual_type,
        prorateForNewJoiners: Boolean(p.prorate_for_new_joiners),
        carryForwardAllowed: Boolean(p.carry_forward_allowed),
        maxCarryDays: Number(p.max_carry_days || 0),
        lapseUnused: Boolean(p.lapse_unused),
      };
    }
  }

  const leaveTypes = ltRes.rows.map((r) => ({
    id: r.id,
    leaveTypeName: r.leave_type_name,
    daysAllowed: Number(r.days_allowed),
    isPaid: Boolean(r.is_paid),
    description: r.description || '',
    colour: r.colour || '#4154f1',
    icon: r.icon || 'calendar',
    status: Number(r.status),
    usageCount: Number(r.req_count || 0) + Number(r.bal_count || 0),
    policy: policiesByType[r.id] || null,
  }));

  return {
    financialYears: allFys,
    selectedFy: fy,
    leaveTypes,
    settings,
  };
}

async function createLeaveType(companyId, payload) {
  return withTransaction(async (client) => {
    const ins = await client.query(
      `INSERT INTO leave_types (
         company_id, leave_type_name, days_allowed, is_paid, description, colour, icon, status
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING id`,
      [
        companyId,
        payload.leaveTypeName,
        payload.daysAllowed ?? 0,
        payload.isPaid ?? true,
        payload.description || null,
        payload.colour || '#4154f1',
        payload.icon || 'calendar',
        payload.status ?? 1,
      ]
    );
    const ltId = ins.rows[0].id;
    const { fy } = await resolveFy(companyId, null, null, client);
    if (fy) {
      await client.query(
        `INSERT INTO fy_leave_policies (
           company_id, financial_year_id, leave_type_id, days_allowed, accrual_type,
           prorate_for_new_joiners, carry_forward_allowed, max_carry_days, lapse_unused
         )
         VALUES ($1,$2,$3,$4,'upfront',TRUE,FALSE,0,TRUE)
         ON CONFLICT (financial_year_id, leave_type_id) DO NOTHING`,
        [companyId, fy.id, ltId, payload.daysAllowed ?? 0]
      );
    }
    return { id: ltId };
  });
}

async function updateLeaveType(companyId, id, payload) {
  const map = {
    leaveTypeName: 'leave_type_name',
    daysAllowed: 'days_allowed',
    isPaid: 'is_paid',
    description: 'description',
    colour: 'colour',
    icon: 'icon',
    status: 'status',
  };
  const fields = [];
  const params = [];
  for (const [k, col] of Object.entries(map)) {
    if (payload[k] !== undefined) {
      params.push(payload[k] === '' ? null : payload[k]);
      fields.push(`${col} = $${params.length}`);
    }
  }
  if (!fields.length) throw new AppError('No fields to update.', 400, 'EMPTY_UPDATE');
  fields.push('updated_at = NOW()');
  params.push(id, companyId);

  const res = await query(
    `UPDATE leave_types SET ${fields.join(', ')}
     WHERE id = $${params.length - 1} AND company_id = $${params.length} AND status <> 3
     RETURNING id`,
    params
  );
  if (!res.rows.length) throw new AppError('Leave type not found.', 404, 'NOT_FOUND');
  return { id: Number(id) };
}

async function deleteLeaveType(companyId, id) {
  const usageRes = await query(
    `SELECT
       (SELECT COUNT(*)::int FROM leave_requests WHERE leave_type_id = $1 AND status <> 'deleted') AS rc,
       (SELECT COUNT(*)::int FROM leave_balances WHERE leave_type_id = $1) AS bc`,
    [id]
  );
  const rc = Number(usageRes.rows[0]?.rc || 0);
  const bc = Number(usageRes.rows[0]?.bc || 0);
  if (rc + bc > 0) {
    throw new AppError(
      'This leave type already has leave history or balances and cannot be deleted. You can mark it Inactive instead.',
      409,
      'IN_USE'
    );
  }
  const res = await query(
    `UPDATE leave_types SET status = 3, updated_at = NOW() WHERE id = $1 AND company_id = $2 RETURNING id`,
    [id, companyId]
  );
  if (!res.rows.length) throw new AppError('Leave type not found.', 404, 'NOT_FOUND');
  return { deletedId: Number(id) };
}

async function saveFyPolicy(companyId, payload) {
  return withTransaction(async (client) => {
    const fyRes = await client.query(
      `SELECT id, TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date, TO_CHAR(end_date, 'YYYY-MM-DD') AS end_date
       FROM financial_years WHERE id = $1 AND company_id = $2`,
      [payload.financialYearId, companyId]
    );
    const ltRes = await client.query(
      `SELECT id, days_allowed FROM leave_types WHERE id = $1 AND company_id = $2 AND status <> 3`,
      [payload.leaveTypeId, companyId]
    );
    if (!fyRes.rows.length || !ltRes.rows.length) {
      throw new AppError('Invalid financial year or leave type.', 400, 'INVALID_TARGET');
    }
    const fy = fyRes.rows[0];

    const upRes = await client.query(
      `INSERT INTO fy_leave_policies (
         company_id, financial_year_id, leave_type_id, days_allowed, accrual_type,
         prorate_for_new_joiners, carry_forward_allowed, max_carry_days, lapse_unused
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (financial_year_id, leave_type_id) DO UPDATE SET
         days_allowed = EXCLUDED.days_allowed,
         accrual_type = EXCLUDED.accrual_type,
         prorate_for_new_joiners = EXCLUDED.prorate_for_new_joiners,
         carry_forward_allowed = EXCLUDED.carry_forward_allowed,
         max_carry_days = EXCLUDED.max_carry_days,
         lapse_unused = EXCLUDED.lapse_unused,
         updated_at = NOW()
       RETURNING *`,
      [
        companyId,
        payload.financialYearId,
        payload.leaveTypeId,
        payload.daysAllowed,
        payload.accrualType,
        Boolean(payload.prorateForNewJoiners),
        Boolean(payload.carryForwardAllowed),
        payload.carryForwardAllowed ? Number(payload.maxCarryDays || 0) : 0,
        Boolean(payload.lapseUnused),
      ]
    );
    const savedPolicy = upRes.rows[0];

    // Sync balances for existing rows without manual adjustments
    const balRes = await client.query(
      `SELECT lb.*, u.doj
       FROM leave_balances lb
       JOIN users u ON u.id = lb.user_id
       WHERE lb.company_id = $1 AND lb.financial_year_id = $2 AND lb.leave_type_id = $3`,
      [companyId, fy.id, payload.leaveTypeId]
    );

    let updatedCount = 0;
    let skippedManual = 0;
    for (const b of balRes.rows) {
      const manualRes = await client.query(
        `SELECT COUNT(*)::int AS cnt FROM leave_balance_logs WHERE leave_balance_id = $1 AND change_type = 'manual_adjust'`,
        [b.id]
      );
      if (Number(manualRes.rows[0]?.cnt || 0) > 0) {
        skippedManual += 1;
        continue;
      }

      const ent = effectiveEntitlement({
        defaultDays: savedPolicy.days_allowed,
        fy,
        policy: savedPolicy,
        userDoj: b.doj,
      });
      const cf = Number(b.carry_forward_days || 0);
      const isUnlimited = ent.totalDays === -1;
      const targetTotal = isUnlimited ? -1 : ent.totalDays + cf;
      const targetAccrued = isUnlimited ? 0 : ent.accruedDays + cf;

      if (Number(b.total_days) !== targetTotal || Number(b.accrued_days) !== targetAccrued) {
        await client.query(
          `UPDATE leave_balances SET total_days = $1, accrued_days = $2, updated_at = NOW() WHERE id = $3`,
          [targetTotal, targetAccrued, b.id]
        );
        updatedCount += 1;
      }
    }

    return { policy: savedPolicy, sync: { updatedCount, skippedManual } };
  });
}

// ── Balance Computation & Rebuild ───────────────────────────────────────────
async function ensureLeaveBalance(runner, companyId, userId, leaveTypeId, defaultDays, fy, policyRow, userDoj) {
  const fn = typeof runner === 'function' ? runner : (sql, params) => runner.query(sql, params);
  if (!fy) return null;

  const existingRes = await fn(
    `SELECT * FROM leave_balances
     WHERE company_id = $1 AND financial_year_id = $2 AND user_id = $3 AND leave_type_id = $4`,
    [companyId, fy.id, userId, leaveTypeId]
  );
  const existing = existingRes.rows[0];

  const ent = effectiveEntitlement({ defaultDays, fy, policy: policyRow, userDoj });
  if (existing) {
    const manualRes = await fn(
      `SELECT COUNT(*)::int AS cnt FROM leave_balance_logs WHERE leave_balance_id = $1 AND change_type = 'manual_adjust'`,
      [existing.id]
    );
    const hasManual = Number(manualRes.rows[0]?.cnt || 0) > 0;
    const cf = Number(existing.carry_forward_days || 0);
    const targetTotal = ent.totalDays === -1 ? -1 : ent.totalDays + cf;
    const targetAccrued = ent.totalDays === -1 ? 0 : ent.accruedDays + cf;

    if (!hasManual && (Number(existing.total_days) !== targetTotal || Number(existing.accrued_days) !== targetAccrued)) {
      const upd = await fn(
        `UPDATE leave_balances SET total_days = $1, accrued_days = $2, updated_at = NOW()
         WHERE id = $3 RETURNING *`,
        [targetTotal, targetAccrued, existing.id]
      );
      return upd.rows[0];
    }
    return existing;
  }

  const ins = await fn(
    `INSERT INTO leave_balances (
       company_id, financial_year_id, user_id, leave_type_id, total_days, used_days, manual_used_adjustment, carry_forward_days, accrued_days
     )
     VALUES ($1,$2,$3,$4,$5,0,0,0,$6)
     ON CONFLICT (company_id, financial_year_id, user_id, leave_type_id) DO UPDATE SET updated_at = NOW()
     RETURNING *`,
    [companyId, fy.id, userId, leaveTypeId, ent.totalDays, ent.totalDays === -1 ? 0 : ent.accruedDays]
  );
  return ins.rows[0];
}

async function rebuildLeaveBalance(client, companyId, userId, leaveTypeId, financialYearId) {
  const { fy } = await resolveFy(companyId, financialYearId, null, client);
  if (!fy) return;

  const ltRes = await client.query(
    `SELECT id, days_allowed FROM leave_types WHERE id = $1 AND company_id = $2`,
    [leaveTypeId, companyId]
  );
  const polRes = await client.query(
    `SELECT * FROM fy_leave_policies WHERE financial_year_id = $1 AND leave_type_id = $2`,
    [fy.id, leaveTypeId]
  );
  const userRes = await client.query(
    `SELECT TO_CHAR(doj, 'YYYY-MM-DD') AS doj FROM users WHERE id = $1`,
    [userId]
  );
  const balRes = await client.query(
    `SELECT * FROM leave_balances WHERE company_id = $1 AND financial_year_id = $2 AND user_id = $3 AND leave_type_id = $4`,
    [companyId, fy.id, userId, leaveTypeId]
  );
  const approvedRes = await client.query(
    `SELECT COALESCE(SUM(total_days), 0) AS used
     FROM leave_requests
     WHERE company_id = $1 AND user_id = $2 AND leave_type_id = $3
       AND status = 'approved'
       AND (
         financial_year_id = $4
         OR (financial_year_id IS NULL AND start_date BETWEEN $5::date AND $6::date)
       )`,
    [companyId, userId, leaveTypeId, fy.id, fy.start_date, fy.end_date]
  );

  const lt = ltRes.rows[0];
  if (!lt) return;
  const approvedUsed = Number(approvedRes.rows[0]?.used || 0);
  const existing = balRes.rows[0];
  const manualAdj = existing ? Number(existing.manual_used_adjustment || 0) : 0;
  const totalUsed = Math.round((approvedUsed + manualAdj) * 100) / 100;

  if (existing) {
    await client.query(
      `UPDATE leave_balances SET used_days = $1, updated_at = NOW() WHERE id = $2`,
      [totalUsed, existing.id]
    );
  } else {
    const ent = effectiveEntitlement({
      defaultDays: lt.days_allowed,
      fy,
      policy: polRes.rows[0] || null,
      userDoj: userRes.rows[0]?.doj || null,
    });
    await client.query(
      `INSERT INTO leave_balances (
         company_id, financial_year_id, user_id, leave_type_id, total_days, used_days, manual_used_adjustment, accrued_days
       )
       VALUES ($1,$2,$3,$4,$5,$6,0,$7)`,
      [companyId, fy.id, userId, leaveTypeId, ent.totalDays, totalUsed, ent.totalDays === -1 ? 0 : ent.accruedDays]
    );
  }
}

// ── Working Day Math (Sandwich Rule + Weekoffs + Holidays) ──────────────────
async function buildHolidayDateSet(companyId, startDate, endDate) {
  const res = await query(
    `SELECT TO_CHAR(start_date, 'YYYY-MM-DD') AS s, TO_CHAR(end_date, 'YYYY-MM-DD') AS e, title
     FROM holidays
     WHERE company_id = $1 AND status = 'active' AND start_date <= $3::date AND end_date >= $2::date`,
    [companyId, startDate, endDate]
  );
  const set = new Set();
  for (const r of res.rows) {
    const from = r.s > startDate ? r.s : startDate;
    const to = r.e < endDate ? r.e : endDate;
    let cur = new Date(from + 'T00:00:00Z');
    const end = new Date(to + 'T00:00:00Z');
    while (cur <= end) {
      set.add(cur.toISOString().slice(0, 10));
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }
  return set;
}

async function calculateLeaveDays(companyId, startDate, endDate, dayType) {
  const settings = await getLeaveSettings(companyId);
  const startDt = new Date(startDate + 'T00:00:00Z');
  const endDt = new Date(endDate + 'T00:00:00Z');
  if (endDt < startDt) return 0;

  if (dayType === 'half') {
    if (settings.applySandwichRule) return 0.5;
    const dow = startDt.getUTCDay();
    if (settings.weeklyOffDays.includes(dow)) return 0;
    const hols = await buildHolidayDateSet(companyId, startDate, startDate);
    return hols.has(startDate) ? 0 : 0.5;
  }

  if (settings.applySandwichRule) {
    return Math.round((endDt - startDt) / 86400000) + 1;
  }

  const hols = await buildHolidayDateSet(companyId, startDate, endDate);
  let count = 0;
  const cur = new Date(startDt);
  while (cur <= endDt) {
    const iso = cur.toISOString().slice(0, 10);
    if (!settings.weeklyOffDays.includes(cur.getUTCDay()) && !hols.has(iso)) {
      count += 1;
    }
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return count;
}

// ── Apply Overview & Submission ─────────────────────────────────────────────
async function getApplyOverview(companyId, userId) {
  const { fy } = await resolveFy(companyId);
  const [ltRes, settings, userRes] = await Promise.all([
    query(`SELECT * FROM leave_types WHERE company_id = $1 AND status = 1 ORDER BY id ASC`, [companyId]),
    getLeaveSettings(companyId),
    query(`SELECT TO_CHAR(doj, 'YYYY-MM-DD') AS doj FROM users WHERE id = $1`, [userId]),
  ]);

  const polMap = {};
  if (fy) {
    const polRes = await query(
      `SELECT * FROM fy_leave_policies WHERE company_id = $1 AND financial_year_id = $2`,
      [companyId, fy.id]
    );
    for (const p of polRes.rows) polMap[p.leave_type_id] = p;
  }

  const hols = fy ? await listHolidays(companyId, fy.id) : [];
  const holidayDates = [];
  for (const h of hols.filter((x) => x.status === 'active')) {
    const cur = new Date(h.startDate + 'T00:00:00Z');
    const end = new Date(h.endDate + 'T00:00:00Z');
    while (cur <= end) {
      holidayDates.push(cur.toISOString().slice(0, 10));
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }

  const cards = [];
  for (const lt of ltRes.rows) {
    const policy = polMap[lt.id] || null;
    const quota = policy ? Number(policy.days_allowed) : Number(lt.days_allowed);
    const isUnlimited = quota === -1;

    if (isUnlimited) {
      const usedRes = await query(
        `SELECT COALESCE(SUM(used_days), 0) AS used FROM leave_balances WHERE company_id = $1 AND user_id = $2 AND leave_type_id = $3`,
        [companyId, userId, lt.id]
      );
      cards.push({
        id: lt.id,
        leaveTypeName: lt.leave_type_name,
        description: lt.description || '',
        isPaid: Boolean(lt.is_paid),
        colour: lt.colour || '#4154f1',
        totalDays: -1,
        usedDays: Number(usedRes.rows[0]?.used || 0),
        carryForwardDays: 0,
        remaining: null,
        isUnlimited: true,
        carryForwardAllowed: Boolean(policy?.carry_forward_allowed),
        accrualType: policy?.accrual_type || 'upfront',
      });
    } else {
      const bal = await ensureLeaveBalance(
        query,
        companyId,
        userId,
        lt.id,
        lt.days_allowed,
        fy,
        policy,
        userRes.rows[0]?.doj || null
      );
      const totalDays = bal ? Number(bal.total_days) : quota;
      const usedDays = bal ? Number(bal.used_days) : 0;
      const cfDays = bal ? Number(bal.carry_forward_days || 0) : 0;
      const remaining = Math.max(0, Math.round((totalDays - usedDays) * 100) / 100);
      cards.push({
        id: lt.id,
        leaveTypeName: lt.leave_type_name,
        description: lt.description || '',
        isPaid: Boolean(lt.is_paid),
        colour: lt.colour || '#4154f1',
        totalDays,
        usedDays,
        carryForwardDays: cfDays,
        remaining,
        isUnlimited: false,
        carryForwardAllowed: Boolean(policy?.carry_forward_allowed),
        accrualType: policy?.accrual_type || 'upfront',
      });
    }
  }

  return {
    activeFy: fy,
    leaveTypes: cards,
    sandwichRule: settings.applySandwichRule,
    weeklyOffDays: settings.weeklyOffDays,
    holidayDates: [...new Set(holidayDates)],
  };
}

async function applyLeave(companyId, userId, payload) {
  const dayType = payload.dayType === 'half' ? 'half' : 'full';
  const startDate = payload.startDate;
  const endDate = dayType === 'half' ? payload.startDate : payload.endDate;

  const ltRes = await query(
    `SELECT * FROM leave_types WHERE id = $1 AND company_id = $2 AND status = 1`,
    [payload.leaveTypeId, companyId]
  );
  if (!ltRes.rows.length) throw new AppError('Invalid leave type selected.', 400, 'INVALID_TYPE');
  const lt = ltRes.rows[0];

  const totalDays = await calculateLeaveDays(companyId, startDate, endDate, dayType);
  if (totalDays <= 0) {
    throw new AppError('Selected dates fall entirely on non-working days or holidays.', 400, 'NON_WORKING_DATES');
  }

  const { fy } = await resolveFy(companyId, null, startDate);
  const [polRes, userRes] = await Promise.all([
    fy
      ? query(`SELECT * FROM fy_leave_policies WHERE financial_year_id = $1 AND leave_type_id = $2`, [
          fy.id,
          lt.id,
        ])
      : { rows: [] },
    query(`SELECT TO_CHAR(doj, 'YYYY-MM-DD') AS doj FROM users WHERE id = $1`, [userId]),
  ]);

  const policy = polRes.rows[0] || null;
  const quota = policy ? Number(policy.days_allowed) : Number(lt.days_allowed);
  const isUnlimited = quota === -1;

  if (!isUnlimited && fy) {
    const bal = await ensureLeaveBalance(
      query,
      companyId,
      userId,
      lt.id,
      lt.days_allowed,
      fy,
      policy,
      userRes.rows[0]?.doj || null
    );
    const remaining = Math.max(0, Number(bal.total_days) - Number(bal.used_days));
    if (totalDays > remaining) {
      throw new AppError(
        `Insufficient balance. You requested ${totalDays} day(s) but only ${remaining} day(s) remaining.`,
        400,
        'INSUFFICIENT_BALANCE'
      );
    }
  }

  const overlapRes = await query(
    `SELECT id FROM leave_requests
     WHERE company_id = $1 AND user_id = $2
       AND status NOT IN ('rejected', 'cancelled', 'withdrawn', 'deleted')
       AND start_date <= $4::date AND end_date >= $3::date
     LIMIT 1`,
    [companyId, userId, startDate, endDate]
  );
  if (overlapRes.rows.length) {
    throw new AppError('You already have a leave application overlapping these dates.', 409, 'OVERLAP');
  }

  const ins = await query(
    `INSERT INTO leave_requests (
       company_id, financial_year_id, user_id, leave_type_id, day_type, start_date, end_date, total_days, reason, status
     )
     VALUES ($1,$2,$3,$4,$5,$6::date,$7::date,$8,$9,'pending')
     RETURNING id`,
    [companyId, fy?.id || null, userId, lt.id, dayType, startDate, endDate, totalDays, payload.reason]
  );

  return { id: ins.rows[0].id, totalDays };
}

// ── My Leave History ────────────────────────────────────────────────────────
function canUserWithdrawRow(settings, userId, row) {
  if (Number(row.user_id) !== Number(userId)) return false;
  if (row.status !== 'approved' || !settings.allowUserWithdraw) return false;
  const minDt = new Date();
  minDt.setUTCDate(minDt.getUTCDate() + Number(settings.userWithdrawBeforeDays || 0));
  return row.start_date >= minDt.toISOString().slice(0, 10);
}

async function listMyHistory(companyId, userId) {
  const [reqRes, logRes, settings] = await Promise.all([
    query(
      `SELECT lr.*,
              TO_CHAR(lr.start_date, 'YYYY-MM-DD') AS start_date_str,
              TO_CHAR(lr.end_date, 'YYYY-MM-DD') AS end_date_str,
              lt.leave_type_name, lt.is_paid, lt.colour,
              ab.name AS approved_by_name
       FROM leave_requests lr
       LEFT JOIN leave_types lt ON lt.id = lr.leave_type_id
       LEFT JOIN users ab ON ab.id = lr.approved_by
       WHERE lr.company_id = $1 AND lr.user_id = $2 AND lr.status <> 'deleted'
       ORDER BY lr.created_at DESC`,
      [companyId, userId]
    ),
    query(
      `SELECT lbl.*, lt.leave_type_name, lt.is_paid, cu.name AS changed_by_name
       FROM leave_balance_logs lbl
       LEFT JOIN leave_types lt ON lt.id = lbl.leave_type_id
       LEFT JOIN users cu ON cu.id = lbl.changed_by
       WHERE lbl.company_id = $1 AND lbl.user_id = $2 AND lbl.change_type = 'manual_adjust'
       ORDER BY lbl.changed_at DESC`,
      [companyId, userId]
    ),
    getLeaveSettings(companyId),
  ]);

  const counts = { total: 0, pending: 0, approved: 0, rejected: 0 };
  const items = [];

  for (const r of reqRes.rows) {
    counts.total += 1;
    if (counts[r.status] !== undefined) counts[r.status] += 1;

    items.push({
      historyEventType: 'leave_request',
      id: r.id,
      leaveTypeId: r.leave_type_id,
      leaveTypeName: r.leave_type_name || '-',
      isPaid: Boolean(r.is_paid),
      colour: r.colour || '#4154f1',
      dayType: r.day_type,
      startDate: r.start_date_str,
      endDate: r.end_date_str,
      totalDays: Number(r.total_days),
      reason: r.reason || '',
      status: r.status,
      approvedByName: r.approved_by_name || '',
      rejectionReason: r.rejection_reason || '',
      withdrawReason: r.withdraw_reason || '',
      withdrawRejectionReason: r.withdraw_rejection_reason || '',
      canCancel: r.status === 'pending',
      canWithdraw: canUserWithdrawRow(settings, userId, {
        ...r,
        start_date: r.start_date_str,
      }),
      createdAt: r.created_at,
    });
  }

  for (const l of logRes.rows) {
    items.push({
      historyEventType: 'manual_adjust',
      id: `adjust-${l.id}`,
      leaveTypeName: l.leave_type_name || '-',
      isPaid: Boolean(l.is_paid),
      colour: '#64748b',
      dayType: 'full',
      startDate: ISO(l.changed_at),
      endDate: ISO(l.changed_at),
      totalDays: Math.round((Number(l.days_after) - Number(l.days_before)) * 100) / 100,
      reason: l.note || 'Leave balance manually adjusted by admin.',
      status: 'adjusted',
      approvedByName: l.changed_by_name || 'Admin',
      canCancel: false,
      canWithdraw: false,
      createdAt: l.changed_at,
    });
  }

  items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return { counts, items, settings };
}

// ── Team Leave Requests & Approvals ─────────────────────────────────────────
async function listTeamRequests(companyId, actor) {
  const isSA = actor.roleName === ROLE_NAMES.SUPER_ADMIN;
  const leavePerms = actor.permissions?.leaves || [];
  const hasTeamPerm = isSA || leavePerms.includes('view_team') || leavePerms.includes('approve');

  const params = [companyId];
  let scopeWhere = '';
  if (!isSA) {
    params.push(actor.id);
    const aParam = `$${params.length}`;
    if (hasTeamPerm) {
      scopeWhere = `AND (lr.user_id = ${aParam} OR u.manager_1_id = ${aParam} OR TRUE)`;
      // Note: anyone with explicit view_team/approve permission sees company requests; still cannot self-approve
    } else {
      scopeWhere = `AND (lr.user_id = ${aParam} OR u.manager_1_id = ${aParam})`;
    }
  }

  const [res, settings] = await Promise.all([
    query(
      `SELECT lr.*,
              TO_CHAR(lr.start_date, 'YYYY-MM-DD') AS start_date_str,
              TO_CHAR(lr.end_date, 'YYYY-MM-DD') AS end_date_str,
              lt.leave_type_name, lt.is_paid, lt.colour,
              u.name AS employee_name, u.employee_code, u.manager_1_id,
              d.name AS department_name,
              ab.name AS approved_by_name
       FROM leave_requests lr
       LEFT JOIN leave_types lt ON lt.id = lr.leave_type_id
       JOIN users u ON u.id = lr.user_id AND u.company_id = lr.company_id
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN users ab ON ab.id = lr.approved_by
       WHERE lr.company_id = $1 AND lr.status <> 'deleted' ${scopeWhere}
       ORDER BY
         CASE WHEN lr.status IN ('pending', 'withdraw_requested') THEN 0 ELSE 1 END,
         lr.created_at DESC`,
      params
    ),
    getLeaveSettings(companyId),
  ]);

  const canApprovePerm = isSA || leavePerms.includes('approve');
  const rows = res.rows.map((r) => {
    const isOwn = Number(r.user_id) === Number(actor.id);
    const isDirectManager = Number(r.manager_1_id) === Number(actor.id);
    const canDecide = !isOwn && (isSA || (canApprovePerm && (isDirectManager || hasTeamPerm)));
    const canForceWithdraw =
      isSA &&
      r.status === 'approved' &&
      r.start_date_str >=
        (() => {
          const dt = new Date();
          dt.setUTCDate(dt.getUTCDate() - Number(settings.adminWithdrawPastDays || 30));
          return dt.toISOString().slice(0, 10);
        })();

    return {
      id: r.id,
      userId: r.user_id,
      employeeName: r.employee_name,
      employeeCode: r.employee_code || '',
      departmentName: r.department_name || '-',
      leaveTypeId: r.leave_type_id,
      leaveTypeName: r.leave_type_name || '-',
      isPaid: Boolean(r.is_paid),
      colour: r.colour || '#4154f1',
      dayType: r.day_type,
      startDate: r.start_date_str,
      endDate: r.end_date_str,
      totalDays: Number(r.total_days),
      reason: r.reason || '',
      status: r.status,
      approvedByName: r.approved_by_name || '',
      rejectionReason: r.rejection_reason || '',
      withdrawReason: r.withdraw_reason || '',
      isOwnRequest: isOwn,
      canDecide,
      canForceWithdraw,
      createdAt: r.created_at,
    };
  });

  const stats = {
    pending: rows.filter((r) => r.status === 'pending').length,
    approved: rows.filter((r) => r.status === 'approved').length,
    rejected: rows.filter((r) => r.status === 'rejected').length,
    withdrawRequested: rows.filter((r) => r.status === 'withdraw_requested').length,
  };

  return { rows, stats };
}

function assertCanDecide(actor, reqRow) {
  const isSA = actor.roleName === ROLE_NAMES.SUPER_ADMIN;
  const leavePerms = actor.permissions?.leaves || [];
  if (Number(reqRow.user_id) === Number(actor.id)) {
    throw new AppError('You cannot approve or reject your own leave request.', 403, 'SELF_DECISION');
  }
  if (isSA || leavePerms.includes('approve')) return;
  if (Number(reqRow.manager_1_id) === Number(actor.id)) return;
  throw new AppError('You are not authorized to decide this leave request.', 403, 'FORBIDDEN');
}

async function decideLeave(companyId, actor, requestId, decision, rejectionReason = '') {
  return withTransaction(async (client) => {
    const res = await client.query(
      `SELECT lr.*, u.manager_1_id
       FROM leave_requests lr
       JOIN users u ON u.id = lr.user_id
       WHERE lr.id = $1 AND lr.company_id = $2 AND lr.status = 'pending'
       FOR UPDATE`,
      [requestId, companyId]
    );
    if (!res.rows.length) {
      throw new AppError('Pending leave request not found.', 404, 'NOT_FOUND');
    }
    const row = res.rows[0];
    assertCanDecide(actor, row);

    if (decision === 'approve') {
      await client.query(
        `UPDATE leave_requests SET status = 'approved', approved_by = $1, approved_at = NOW(), updated_at = NOW() WHERE id = $2`,
        [actor.id, row.id]
      );
      await rebuildLeaveBalance(client, companyId, row.user_id, row.leave_type_id, row.financial_year_id);
    } else {
      await client.query(
        `UPDATE leave_requests SET status = 'rejected', approved_by = $1, approved_at = NOW(), rejection_reason = $2, updated_at = NOW() WHERE id = $3`,
        [actor.id, rejectionReason, row.id]
      );
    }
    return { id: row.id, status: decision === 'approve' ? 'approved' : 'rejected' };
  });
}

async function bulkDecideLeaves(companyId, actor, { action, ids, rejectionReason }) {
  let processed = 0;
  await withTransaction(async (client) => {
    const res = await client.query(
      `SELECT lr.*, u.manager_1_id
       FROM leave_requests lr
       JOIN users u ON u.id = lr.user_id
       WHERE lr.company_id = $1 AND lr.id = ANY($2::int[]) AND lr.status <> 'deleted'
       FOR UPDATE`,
      [companyId, ids]
    );
    for (const row of res.rows) {
      assertCanDecide(actor, row);
      if (action === 'approve' && row.status === 'pending') {
        await client.query(
          `UPDATE leave_requests SET status = 'approved', approved_by = $1, approved_at = NOW(), updated_at = NOW() WHERE id = $2`,
          [actor.id, row.id]
        );
        await rebuildLeaveBalance(client, companyId, row.user_id, row.leave_type_id, row.financial_year_id);
        processed += 1;
      } else if (action === 'reject' && row.status === 'pending') {
        await client.query(
          `UPDATE leave_requests SET status = 'rejected', approved_by = $1, approved_at = NOW(), rejection_reason = $2, updated_at = NOW() WHERE id = $3`,
          [actor.id, rejectionReason, row.id]
        );
        processed += 1;
      } else if (action === 'cancel' && ['pending', 'approved', 'withdraw_requested'].includes(row.status)) {
        const needsRebuild = row.status === 'approved' || row.status === 'withdraw_requested';
        await client.query(
          `UPDATE leave_requests SET status = 'cancelled', updated_at = NOW() WHERE id = $1`,
          [row.id]
        );
        if (needsRebuild) {
          await rebuildLeaveBalance(client, companyId, row.user_id, row.leave_type_id, row.financial_year_id);
        }
        processed += 1;
      }
    }
  });
  return { processed };
}

async function cancelOwnLeave(companyId, userId, requestId) {
  const res = await query(
    `UPDATE leave_requests SET status = 'cancelled', updated_at = NOW()
     WHERE id = $1 AND company_id = $2 AND user_id = $3 AND status = 'pending'
     RETURNING id`,
    [requestId, companyId, userId]
  );
  if (!res.rows.length) {
    throw new AppError('Only your own pending leave requests can be cancelled.', 404, 'NOT_FOUND');
  }
  return { id: Number(requestId), status: 'cancelled' };
}

async function requestWithdraw(companyId, userId, requestId, reason) {
  return withTransaction(async (client) => {
    const settings = await getLeaveSettings(companyId, client);
    const res = await client.query(
      `SELECT *, TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date_str
       FROM leave_requests WHERE id = $1 AND company_id = $2 AND user_id = $3 FOR UPDATE`,
      [requestId, companyId, userId]
    );
    if (!res.rows.length) throw new AppError('Leave request not found.', 404, 'NOT_FOUND');
    const row = res.rows[0];
    if (!canUserWithdrawRow(settings, userId, { ...row, start_date: row.start_date_str })) {
      throw new AppError('This leave cannot be withdrawn under company withdraw policy.', 400, 'CANNOT_WITHDRAW');
    }

    if (settings.withdrawMode === 'direct') {
      await client.query(
        `UPDATE leave_requests
         SET status = 'withdrawn', withdrawn_by = $1, withdrawn_at = NOW(),
             withdraw_reason = $2, withdraw_requested_at = NOW(), updated_at = NOW()
         WHERE id = $3`,
        [userId, reason, row.id]
      );
      await rebuildLeaveBalance(client, companyId, row.user_id, row.leave_type_id, row.financial_year_id);
      return { id: row.id, status: 'withdrawn' };
    }

    await client.query(
      `UPDATE leave_requests
       SET status = 'withdraw_requested', withdraw_requested_at = NOW(), withdraw_reason = $1, updated_at = NOW()
       WHERE id = $2`,
      [reason, row.id]
    );
    return { id: row.id, status: 'withdraw_requested' };
  });
}

async function decideWithdraw(companyId, actor, requestId, decision, rejectionReason = '') {
  return withTransaction(async (client) => {
    const res = await client.query(
      `SELECT lr.*, u.manager_1_id
       FROM leave_requests lr JOIN users u ON u.id = lr.user_id
       WHERE lr.id = $1 AND lr.company_id = $2 AND lr.status = 'withdraw_requested' FOR UPDATE`,
      [requestId, companyId]
    );
    if (!res.rows.length) throw new AppError('Withdraw request not found.', 404, 'NOT_FOUND');
    const row = res.rows[0];
    assertCanDecide(actor, row);

    if (decision === 'approve') {
      await client.query(
        `UPDATE leave_requests SET status = 'withdrawn', withdrawn_by = $1, withdrawn_at = NOW(), updated_at = NOW() WHERE id = $2`,
        [actor.id, row.id]
      );
      await rebuildLeaveBalance(client, companyId, row.user_id, row.leave_type_id, row.financial_year_id);
      return { id: row.id, status: 'withdrawn' };
    }

    await client.query(
      `UPDATE leave_requests SET status = 'approved', withdraw_rejection_reason = $1, updated_at = NOW() WHERE id = $2`,
      [rejectionReason, row.id]
    );
    return { id: row.id, status: 'approved' };
  });
}

async function adminForceWithdraw(companyId, actor, requestId, reason) {
  if (actor.roleName !== ROLE_NAMES.SUPER_ADMIN && !(actor.permissions?.leaves || []).includes('approve')) {
    throw new AppError('Only Super Admin or authorized approver can force withdraw leave.', 403, 'FORBIDDEN');
  }
  return withTransaction(async (client) => {
    const res = await client.query(
      `SELECT * FROM leave_requests WHERE id = $1 AND company_id = $2 AND status = 'approved' FOR UPDATE`,
      [requestId, companyId]
    );
    if (!res.rows.length) throw new AppError('Approved leave request not found.', 404, 'NOT_FOUND');
    const row = res.rows[0];
    await client.query(
      `UPDATE leave_requests SET status = 'withdrawn', withdrawn_by = $1, withdrawn_at = NOW(), withdraw_reason = $2, updated_at = NOW() WHERE id = $3`,
      [actor.id, reason, row.id]
    );
    await rebuildLeaveBalance(client, companyId, row.user_id, row.leave_type_id, row.financial_year_id);
    return { id: row.id, status: 'withdrawn' };
  });
}

// ── Leave Balance Matrix & Manual Adjustments ───────────────────────────────
async function getLeaveBalanceMatrix(companyId, fyIdParam) {
  const { fy, allFys } = await resolveFy(companyId, fyIdParam);
  const [empRes, ltRes] = await Promise.all([
    query(
      `SELECT u.id, u.name, u.employee_code, TO_CHAR(u.doj, 'YYYY-MM-DD') AS doj, d.name AS department_name
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       WHERE u.company_id = $1 AND u.status = 'active'
       ORDER BY u.name ASC`,
      [companyId]
    ),
    query(`SELECT * FROM leave_types WHERE company_id = $1 AND status = 1 ORDER BY id ASC`, [companyId]),
  ]);

  const polMap = {};
  if (fy) {
    const polRes = await query(
      `SELECT * FROM fy_leave_policies WHERE company_id = $1 AND financial_year_id = $2`,
      [companyId, fy.id]
    );
    for (const p of polRes.rows) polMap[p.leave_type_id] = p;
  }

  const existingBalMap = new Map();
  if (fy) {
    const balRes = await query(
      `SELECT lb.*,
              (SELECT COUNT(*)::int FROM leave_balance_logs l WHERE l.leave_balance_id = lb.id AND l.change_type = 'manual_adjust') AS manual_cnt
       FROM leave_balances lb
       WHERE lb.company_id = $1 AND lb.financial_year_id = $2`,
      [companyId, fy.id]
    );
    for (const b of balRes.rows) {
      existingBalMap.set(`${b.user_id}:${b.leave_type_id}`, b);
    }
  }

  const rows = empRes.rows.map((emp) => {
    const balances = {};
    for (const lt of ltRes.rows) {
      const policy = polMap[lt.id] || null;
      const stored = existingBalMap.get(`${emp.id}:${lt.id}`);
      const ent = effectiveEntitlement({
        defaultDays: lt.days_allowed,
        fy,
        policy,
        userDoj: emp.doj,
      });
      const totalDays = stored ? Number(stored.total_days) : ent.totalDays;
      const usedDays = stored ? Number(stored.used_days) : 0;
      const isUnlimited = totalDays === -1;
      balances[lt.id] = {
        balanceId: stored?.id || null,
        totalDays,
        usedDays,
        remaining: isUnlimited ? null : Math.round((totalDays - usedDays) * 100) / 100,
        isUnlimited,
        hasManualAdjust: Number(stored?.manual_cnt || 0) > 0,
      };
    }
    return {
      userId: emp.id,
      employeeName: emp.name,
      employeeCode: emp.employee_code || '',
      departmentName: emp.department_name || '-',
      balances,
    };
  });

  return {
    financialYears: allFys,
    selectedFy: fy,
    leaveTypes: ltRes.rows.map((lt) => ({
      id: lt.id,
      leaveTypeName: lt.leave_type_name,
      isPaid: Boolean(lt.is_paid),
      colour: lt.colour || '#4154f1',
    })),
    rows,
  };
}

async function applyManualBalanceChange(client, companyId, actor, fy, lt, adj, reason) {
  const userRes = await client.query(
    `SELECT id, name, TO_CHAR(doj, 'YYYY-MM-DD') AS doj FROM users WHERE id = $1 AND company_id = $2`,
    [adj.userId, companyId]
  );
  if (!userRes.rows.length) throw new AppError('Employee not found.', 404, 'NOT_FOUND');

  const polRes = await client.query(
    `SELECT * FROM fy_leave_policies WHERE financial_year_id = $1 AND leave_type_id = $2`,
    [fy.id, lt.id]
  );
  const bal = await ensureLeaveBalance(
    client,
    companyId,
    adj.userId,
    lt.id,
    lt.days_allowed,
    fy,
    polRes.rows[0] || null,
    userRes.rows[0].doj
  );

  const approvedRes = await client.query(
    `SELECT COALESCE(SUM(total_days), 0) AS used
     FROM leave_requests
     WHERE company_id = $1 AND user_id = $2 AND leave_type_id = $3 AND status = 'approved'
       AND (financial_year_id = $4 OR (financial_year_id IS NULL AND start_date BETWEEN $5::date AND $6::date))`,
    [companyId, adj.userId, lt.id, fy.id, fy.start_date, fy.end_date]
  );
  const approvedUsed = Number(approvedRes.rows[0]?.used || 0);
  const newManualAdj = Math.round((Number(adj.usedDays) - approvedUsed) * 100) / 100;

  const oldRem = Number(bal.total_days) - Number(bal.used_days);
  const newRem = Number(adj.totalDays) - Number(adj.usedDays);

  await client.query(
    `UPDATE leave_balances
     SET total_days = $1, used_days = $2, manual_used_adjustment = $3, updated_at = NOW()
     WHERE id = $4`,
    [adj.totalDays, adj.usedDays, newManualAdj, bal.id]
  );

  const note = `Manual adjustment by ${actor.name}. Total: ${bal.total_days} -> ${adj.totalDays} | Used: ${bal.used_days} -> ${adj.usedDays} | Reason: ${reason}`;
  await client.query(
    `INSERT INTO leave_balance_logs (
       leave_balance_id, financial_year_id, company_id, user_id, leave_type_id,
       change_type, days_before, days_after, changed_by, note
     )
     VALUES ($1,$2,$3,$4,$5,'manual_adjust',$6,$7,$8,$9)`,
    [bal.id, fy.id, companyId, adj.userId, lt.id, oldRem, newRem, actor.id, note]
  );
}

async function adjustBalance(companyId, actor, payload) {
  return withTransaction(async (client) => {
    const { fy } = await resolveFy(companyId, payload.financialYearId, null, client);
    if (!fy) throw new AppError('No active financial year found.', 400, 'NO_FY');
    const ltRes = await client.query(
      `SELECT * FROM leave_types WHERE id = $1 AND company_id = $2 AND status <> 3`,
      [payload.leaveTypeId, companyId]
    );
    if (!ltRes.rows.length) throw new AppError('Leave type not found.', 404, 'NOT_FOUND');

    await applyManualBalanceChange(client, companyId, actor, fy, ltRes.rows[0], payload, payload.reason);
    return { updated: true };
  });
}

async function bulkAdjustBalances(companyId, actor, payload) {
  return withTransaction(async (client) => {
    const { fy } = await resolveFy(companyId, payload.financialYearId, null, client);
    if (!fy) throw new AppError('Financial year not found.', 404, 'NO_FY');
    const ltRes = await client.query(`SELECT * FROM leave_types WHERE company_id = $1 AND status <> 3`, [companyId]);
    const ltMap = new Map(ltRes.rows.map((r) => [r.id, r]));

    let count = 0;
    for (const adj of payload.adjustments) {
      const lt = ltMap.get(Number(adj.leaveTypeId));
      if (!lt) continue;
      await applyManualBalanceChange(client, companyId, actor, fy, lt, adj, payload.reason);
      count += 1;
    }
    return { count };
  });
}

async function getBalanceLogs(companyId, userId) {
  const res = await query(
    `SELECT lbl.*, lt.leave_type_name, fy.name AS fy_name, cu.name AS changed_by_name
     FROM leave_balance_logs lbl
     LEFT JOIN leave_types lt ON lt.id = lbl.leave_type_id
     LEFT JOIN financial_years fy ON fy.id = lbl.financial_year_id
     LEFT JOIN users cu ON cu.id = lbl.changed_by
     WHERE lbl.company_id = $1 AND lbl.user_id = $2
     ORDER BY lbl.changed_at DESC, lbl.id DESC
     LIMIT 100`,
    [companyId, userId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    leaveTypeName: r.leave_type_name || '-',
    fyName: r.fy_name || '-',
    changeType: r.change_type,
    daysBefore: Number(r.days_before),
    daysAfter: Number(r.days_after),
    changedByName: r.changed_by_name || 'System',
    changedAt: r.changed_at,
    note: r.note || '',
  }));
}

// ── Leave Calendar ──────────────────────────────────────────────────────────
async function getLeaveCalendar(companyId, monthParam) {
  const today = todayIso();
  const validMonth = /^\d{4}-\d{2}$/.test(monthParam || '') ? monthParam : today.slice(0, 7);
  const [y, m] = validMonth.split('-').map(Number);
  const startDt = new Date(Date.UTC(y, m - 1, 1));
  const endDt = new Date(Date.UTC(y, m, 0));
  const monthStart = startDt.toISOString().slice(0, 10);
  const monthEnd = endDt.toISOString().slice(0, 10);
  const prevMonth = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const nextMonth = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  const monthLabel = startDt.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  const [lrRes, holRes, settings] = await Promise.all([
    query(
      `SELECT lr.id, lr.user_id, lr.day_type, lr.total_days,
              TO_CHAR(lr.start_date, 'YYYY-MM-DD') AS s,
              TO_CHAR(lr.end_date, 'YYYY-MM-DD') AS e,
              u.name AS employee_name, d.name AS department_name,
              lt.leave_type_name, lt.colour, lt.is_paid
       FROM leave_requests lr
       JOIN users u ON u.id = lr.user_id
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN leave_types lt ON lt.id = lr.leave_type_id
       WHERE lr.company_id = $1 AND lr.status = 'approved'
         AND lr.start_date <= $3::date AND lr.end_date >= $2::date
       ORDER BY u.name ASC`,
      [companyId, monthStart, monthEnd]
    ),
    query(
      `SELECT id, title, TO_CHAR(start_date, 'YYYY-MM-DD') AS s, TO_CHAR(end_date, 'YYYY-MM-DD') AS e, bg_color, text_color
       FROM holidays
       WHERE company_id = $1 AND status = 'active'
         AND start_date <= $3::date AND end_date >= $2::date`,
      [companyId, monthStart, monthEnd]
    ),
    getLeaveSettings(companyId),
  ]);

  const leavesByDate = {};
  const holidaysByDate = {};
  const uniqueUsers = new Set();
  let totalLeaveEntries = 0;

  for (const h of holRes.rows) {
    const from = h.s > monthStart ? h.s : monthStart;
    const to = h.e < monthEnd ? h.e : monthEnd;
    const cur = new Date(from + 'T00:00:00Z');
    const end = new Date(to + 'T00:00:00Z');
    while (cur <= end) {
      const iso = cur.toISOString().slice(0, 10);
      if (!holidaysByDate[iso]) holidaysByDate[iso] = [];
      holidaysByDate[iso].push({
        id: h.id,
        title: h.title,
        bgColor: h.bg_color,
        textColor: h.text_color,
      });
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }

  for (const r of lrRes.rows) {
    uniqueUsers.add(r.user_id);
    const from = r.s > monthStart ? r.s : monthStart;
    const to = r.e < monthEnd ? r.e : monthEnd;
    const cur = new Date(from + 'T00:00:00Z');
    const end = new Date(to + 'T00:00:00Z');
    while (cur <= end) {
      const iso = cur.toISOString().slice(0, 10);
      if (!settings.applySandwichRule) {
        if (settings.weeklyOffDays.includes(cur.getUTCDay()) || holidaysByDate[iso]) {
          cur.setUTCDate(cur.getUTCDate() + 1);
          continue;
        }
      }
      if (!leavesByDate[iso]) leavesByDate[iso] = [];
      leavesByDate[iso].push({
        id: r.id,
        userId: r.user_id,
        employeeName: r.employee_name,
        departmentName: r.department_name || '-',
        leaveTypeName: r.leave_type_name || 'Leave',
        colour: r.colour || '#4154f1',
        dayType: r.day_type,
        totalDays: Number(r.total_days),
      });
      totalLeaveEntries += 1;
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
  }

  // Build calendar grid cells (Sunday start to match EfforTrak calendar!)
  const startOffset = startDt.getUTCDay();
  const daysInMonth = endDt.getUTCDate();
  const cells = [];
  for (let i = 0; i < startOffset; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(`${validMonth}-${String(d).padStart(2, '0')}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);

  return {
    month: validMonth,
    monthLabel,
    prevMonth,
    nextMonth,
    todayMonth: today.slice(0, 7),
    today,
    cells,
    leavesByDate,
    holidaysByDate,
    weeklyOffDays: settings.weeklyOffDays,
    summary: {
      totalLeaveDays: Object.keys(leavesByDate).length,
      totalLeaveEntries,
      totalHolidays: Object.keys(holidaysByDate).length,
      uniqueStaffCount: uniqueUsers.size,
    },
  };
}

module.exports = {
  getLeaveSettings,
  updateLeaveSettings,
  listHolidays,
  createHoliday,
  updateHoliday,
  deleteHoliday,
  listLeaveTypesWithPolicies,
  createLeaveType,
  updateLeaveType,
  deleteLeaveType,
  saveFyPolicy,
  getApplyOverview,
  applyLeave,
  listMyHistory,
  listTeamRequests,
  decideLeave,
  bulkDecideLeaves,
  cancelOwnLeave,
  requestWithdraw,
  decideWithdraw,
  adminForceWithdraw,
  getLeaveBalanceMatrix,
  adjustBalance,
  bulkAdjustBalances,
  getBalanceLogs,
  getLeaveCalendar,
};
