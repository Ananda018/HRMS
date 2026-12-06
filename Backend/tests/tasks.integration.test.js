const { test, after, before } = require('node:test');
const assert = require('node:assert/strict');
const { pool, query } = require('../src/config/db');
const { signAccessToken } = require('../src/utils/jwt');
const app = require('../src/app');
const sharp = require('sharp');
const { createTaskSchema } = require('../src/validators/task.validator');

let server, base, company, otherCompany, admin, employee, stranger, outsider;
const today = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();
let png;
async function request(actor, path, method = 'GET', data, image = false) {
  const headers = {
    Authorization: `Bearer ${signAccessToken({ userId: actor, companyId: actor === outsider ? otherCompany : company })}`,
  };
  let body;
  if (image) {
    body = new FormData();
    body.append('data', JSON.stringify(data));
    body.append('images', new Blob([png], { type: 'image/png' }), 'proof.png');
  } else if (data) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(data);
  }
  const response = await fetch(`${base}/api/tasks${path}`, { method, headers, body });
  return { status: response.status, ...(await response.json()) };
}
async function create(overrides = {}, image = false) {
  const res = await request(
    admin,
    '',
    'POST',
    { title: 'Integration task', assigneeIds: [employee], dueDate: today, ...overrides },
    image
  );
  assert.equal(res.status, 201, JSON.stringify(res));
  return res.data.taskIds;
}
before(async () => {
  png = await sharp({ create: { width: 1800, height: 900, channels: 3, background: '#078768' } })
    .png()
    .toBuffer();
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}`;
  const suffix = `task-test-${Date.now()}`;
  company = (
    await query('INSERT INTO companies(name,slug) VALUES ($1,$2) RETURNING id', [
      'Task test',
      suffix,
    ])
  ).rows[0].id;
  otherCompany = (
    await query('INSERT INTO companies(name,slug) VALUES ($1,$2) RETURNING id', [
      'Other task test',
      `${suffix}-other`,
    ])
  ).rows[0].id;
  async function user(tenant, role, name) {
    const roleId = (
      await query('INSERT INTO roles(company_id,name,permissions) VALUES ($1,$2,$3) RETURNING id', [
        tenant,
        `${role}-${name}`,
        JSON.stringify({ tasks: ['view', 'create'] }),
      ])
    ).rows[0].id;
    if (role === 'SUPER ADMIN') await query('UPDATE roles SET name=$1 WHERE id=$2', [role, roleId]);
    return (
      await query(
        'INSERT INTO users(company_id,role_id,name,email,password_hash) VALUES ($1,$2,$3,$4,$5) RETURNING id',
        [tenant, roleId, name, `${suffix}-${name}@example.invalid`, 'unused-test-hash']
      )
    ).rows[0].id;
  }
  admin = await user(company, 'SUPER ADMIN', 'Admin');
  employee = await user(company, 'EMPLOYEE', 'Employee');
  stranger = await user(company, 'EMPLOYEE', 'Stranger');
  outsider = await user(otherCompany, 'EMPLOYEE', 'Outsider');
  await query('UPDATE users SET manager_1_id=$1 WHERE id=$2', [admin, employee]);
});
after(async () => {
  if (company) await query('DELETE FROM companies WHERE id=$1', [company]);
  if (otherCompany) await query('DELETE FROM companies WHERE id=$1', [otherCompany]);
  if (server) await new Promise((resolve) => server.close(resolve));
  await pool.end();
});
test('rejects invalid dates and malformed recurrence options', () => {
  assert.equal(
    createTaskSchema.safeParse({ title: 'X', assigneeIds: [1], dueDate: '2026-02-30' }).success,
    false
  );
  assert.equal(
    createTaskSchema.safeParse({ title: 'X', assigneeIds: [1], dueDate: today, repeatWeekday: 8 })
      .success,
    false
  );
});
test('creates multiple assignees and monthly repeats clamped to month end', async () => {
  const ids = await create({
    assigneeIds: [employee, stranger],
    dueDate: '2027-01-31',
    repeatType: 'monthly',
    repeatMonthDay: 31,
    repeatUntil: '2027-03-31',
  });
  assert.equal(ids.length, 6);
  const rows = (
    await query(
      "SELECT TO_CHAR(due_date,'YYYY-MM-DD') AS due FROM tasks WHERE id=ANY($1::int[]) ORDER BY due_date",
      [ids]
    )
  ).rows;
  assert.deepEqual(
    rows.map((r) => r.due),
    ['2027-01-31', '2027-01-31', '2027-02-28', '2027-02-28', '2027-03-31', '2027-03-31']
  );
});
test('requires completion proof and preserves rejection history and reference photos', async () => {
  const [id] = await create(
    { approvalMode: 'specific', approvalUserId: admin, completionImageRequired: true },
    true
  );
  const stored = (
    await query('SELECT mime_type,image_data FROM task_images WHERE task_id=$1', [id])
  ).rows[0];
  assert.equal(stored.mime_type, 'image/jpeg');
  assert.equal((await sharp(stored.image_data).metadata()).width, 1600);
  assert.equal(
    (await request(employee, `/${id}/complete`, 'POST', { note: 'Done', actualMinutes: 30 }))
      .status,
    400
  );
  const completed = await request(
    employee,
    `/${id}/complete`,
    'POST',
    { note: 'Done', actualMinutes: 30 },
    true
  );
  assert.equal(completed.status, 200, JSON.stringify(completed));
  assert.equal(completed.data.task.status, 'waiting_approval');
  assert.equal(
    (await request(stranger, `/${id}/review`, 'POST', { decision: 'approve' })).status,
    404
  );
  const rejected = await request(admin, `/${id}/review`, 'POST', {
    decision: 'reject',
    rescheduleDate: today,
    note: 'Please retry',
  });
  assert.equal(rejected.status, 200, JSON.stringify(rejected));
  assert.equal(rejected.data.task.status, 'not_done');
  const copy = (
    await query('SELECT id,status,completion_image_required FROM tasks WHERE rescheduled_from=$1', [
      id,
    ])
  ).rows[0];
  assert.equal(copy.status, 'pending');
  assert.equal(copy.completion_image_required, true);
  const images = await request(employee, `/${copy.id}/images`);
  assert.equal(images.data.images.length, 1);
  assert.equal(images.data.images[0].type, 'reference');
});
test('comments and photos enforce visibility and tenant isolation', async () => {
  const [id] = await create({}, true);
  assert.equal(
    (await request(employee, `/${id}/comments`, 'POST', { comment: 'Working on it' })).status,
    201
  );
  for (const actor of [stranger, outsider])
    for (const suffix of ['comments', 'images'])
      assert.equal((await request(actor, `/${id}/${suffix}`)).status, 404);
  assert.equal(
    (await request(stranger, `/${id}/comments`, 'POST', { comment: 'Not allowed' })).status,
    404
  );
  const visible = await request(employee, `/${id}/comments`);
  assert.equal(visible.data.comments[0].comment, 'Working on it');
});
test('only one concurrent completion succeeds', async () => {
  const [id] = await create();
  const responses = await Promise.all([
    request(employee, `/${id}/complete`, 'POST', {}),
    request(employee, `/${id}/complete`, 'POST', {}),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
});
test('close keeps audit history and prevents completion or deletion', async () => {
  const [id] = await create();
  assert.equal(
    (await request(employee, `/${id}/close`, 'POST', { reason: 'No longer required' })).status,
    200
  );
  assert.equal((await request(employee, `/${id}/complete`, 'POST', {})).status, 409);
  assert.equal((await request(admin, `/${id}`, 'DELETE')).status, 409);
});
test('workspace, board, calendar and counts load successfully', async () => {
  for (const path of ['', '?filter=approval', '/board', `/calendar?month=${today.slice(0, 7)}`]) {
    const res = await request(admin, path);
    assert.equal(res.status, 200, JSON.stringify(res));
  }
  assert.equal((await request(admin, '/calendar?month=2026-99')).status, 400);
  assert.equal((await request(employee, '')).status, 200);
});
test('bulk deletion is all-or-nothing and honors creator time window', async () => {
  const [id] = await create();
  const res = await request(employee, '', 'POST', {
    title: 'Own task',
    assigneeIds: [employee],
    dueDate: today,
  });
  assert.equal(res.status, 201);
  const own = res.data.taskIds[0];
  assert.equal(
    (await request(employee, '/bulk-delete', 'POST', { taskIds: [own, id] })).status,
    403
  );
  assert.equal((await query('SELECT id FROM tasks WHERE id=$1', [own])).rowCount, 1);
  await query("UPDATE tasks SET created_at=NOW()-INTERVAL '31 minutes' WHERE id=$1", [own]);
  assert.equal((await request(employee, `/${own}`, 'DELETE')).status, 403);
  assert.equal((await request(admin, '/bulk-delete', 'POST', { taskIds: [own, id] })).status, 200);
});
