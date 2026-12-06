const DEFAULT_PROJECT_STATUSES = [
  { name: 'Active', sortOrder: 1 },
  { name: 'In Progress', sortOrder: 2 },
  { name: 'On Hold', sortOrder: 3 },
  { name: 'Maintenance', sortOrder: 4 },
  { name: 'Completed', sortOrder: 5 },
  { name: 'Closed', sortOrder: 6 },
];

const DEFAULT_EFFORT_TYPES = [
  'Development',
  'Design',
  'Testing / QA',
  'Meeting / Discussion',
  'Bug Fix',
  'Support',
  'Research & R&D',
  'Documentation',
];

const DEFAULT_WORK_STATUSES = [
  {
    name: 'Completed',
    backgroundColor: '#ecfdf5',
    borderColor: '#86efac',
    isSchedule: true,
    isReassign: false,
  },
  {
    name: 'In Progress',
    backgroundColor: '#fff8e1',
    borderColor: '#fcd34d',
    isSchedule: true,
    isReassign: true,
  },
  {
    name: 'On Hold',
    backgroundColor: '#fef2f2',
    borderColor: '#fca5a5',
    isSchedule: true,
    isReassign: false,
  },
  {
    name: 'Not Attended',
    backgroundColor: '#f1f5f9',
    borderColor: '#cbd5e1',
    isSchedule: true,
    isReassign: false,
  },
  {
    name: 'Pending Review',
    backgroundColor: '#eef2ff',
    borderColor: '#a5b4fc',
    isSchedule: true,
    isReassign: false,
  },
];

async function seedCompanyMasters(client, companyId) {
  for (const ps of DEFAULT_PROJECT_STATUSES) {
    await client.query(
      `INSERT INTO project_statuses (company_id, name, sort_order)
       VALUES ($1, $2, $3)
       ON CONFLICT (company_id, name) DO NOTHING`,
      [companyId, ps.name, ps.sortOrder]
    );
  }

  for (const name of DEFAULT_EFFORT_TYPES) {
    await client.query(
      `INSERT INTO effort_types (company_id, name)
       VALUES ($1, $2)
       ON CONFLICT (company_id, name) DO NOTHING`,
      [companyId, name]
    );
  }

  for (const ws of DEFAULT_WORK_STATUSES) {
    await client.query(
      `INSERT INTO work_statuses (company_id, name, background_color, border_color, is_schedule, is_reassign)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (company_id, name) DO NOTHING`,
      [companyId, ws.name, ws.backgroundColor, ws.borderColor, ws.isSchedule, ws.isReassign]
    );
  }
}

module.exports = {
  seedCompanyMasters,
};
