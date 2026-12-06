const { query } = require('../config/db');
const AppError = require('../utils/AppError');

const formatClient = (r) => ({
  id: r.id,
  companyId: r.company_id,
  name: r.name,
  companyName: r.company_name || '',
  email: r.email || '',
  phone: r.phone || '',
  address: r.address || '',
  city: r.city || '',
  state: r.state || '',
  country: r.country || '',
  pin: r.pin || '',
  reference: r.reference || '',
  status: r.status,
  projectCount: Number(r.project_count || 0),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

async function listClients(companyId) {
  const res = await query(
    `SELECT c.*,
            (SELECT COUNT(*) FROM projects p WHERE p.client_id = c.id AND p.company_id = c.company_id AND p.active <> 3) AS project_count
     FROM clients c
     WHERE c.company_id = $1 AND c.status <> 'deleted'
     ORDER BY c.id DESC`,
    [companyId]
  );
  return res.rows.map(formatClient);
}

async function createClient(companyId, userId, payload) {
  const res = await query(
    `INSERT INTO clients (
       company_id, name, company_name, email, phone, address, city, state, country, pin, reference, status, created_by
     )
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     RETURNING *`,
    [
      companyId,
      payload.name,
      payload.companyName || null,
      payload.email || null,
      payload.phone || null,
      payload.address || null,
      payload.city || null,
      payload.state || null,
      payload.country || null,
      payload.pin || null,
      payload.reference || null,
      payload.status || 'active',
      userId,
    ]
  );
  return formatClient(res.rows[0]);
}

async function updateClient(companyId, id, payload) {
  const map = {
    name: 'name',
    companyName: 'company_name',
    email: 'email',
    phone: 'phone',
    address: 'address',
    city: 'city',
    state: 'state',
    country: 'country',
    pin: 'pin',
    reference: 'reference',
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
  if (fields.length === 0) throw new AppError('No fields to update.', 400, 'EMPTY_UPDATE');

  fields.push('updated_at = NOW()');
  params.push(id, companyId);

  const res = await query(
    `UPDATE clients SET ${fields.join(', ')}
     WHERE id = $${params.length - 1} AND company_id = $${params.length} AND status <> 'deleted'
     RETURNING *`,
    params
  );
  if (res.rows.length === 0) throw new AppError('Client not found.', 404, 'NOT_FOUND');
  return formatClient(res.rows[0]);
}

async function deleteClient(companyId, id) {
  const res = await query(
    `UPDATE clients SET status = 'deleted', updated_at = NOW()
     WHERE id = $1 AND company_id = $2 AND status <> 'deleted'
     RETURNING id`,
    [id, companyId]
  );
  if (res.rows.length === 0) throw new AppError('Client not found.', 404, 'NOT_FOUND');
  return { deletedId: Number(id) };
}

module.exports = {
  listClients,
  createClient,
  updateClient,
  deleteClient,
};
