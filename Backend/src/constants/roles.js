const ROLE_NAMES = {
  SUPER_ADMIN: 'SUPER ADMIN',
  MANAGER: 'MANAGER',
  EMPLOYEE: 'EMPLOYEE',
};

const PERMISSION_CATALOG = [
  {
    module: 'employees',
    label: 'Employees',
    actions: [
      { key: 'view', label: 'View Directory' },
      { key: 'create', label: 'Add Employee' },
      { key: 'edit', label: 'Edit Employee' },
      { key: 'delete', label: 'Delete Employee' },
    ],
  },
  {
    module: 'departments',
    label: 'Departments',
    actions: [
      { key: 'view', label: 'View Departments' },
      { key: 'create', label: 'Create Department' },
      { key: 'edit', label: 'Edit Department' },
    ],
  },
  {
    module: 'roles',
    label: 'Roles & Permissions',
    actions: [
      { key: 'view', label: 'View Roles' },
      { key: 'create', label: 'Create Role' },
      { key: 'edit', label: 'Edit Permissions' },
      { key: 'delete', label: 'Delete Role' },
    ],
  },
  {
    module: 'projects',
    label: 'Projects',
    actions: [
      { key: 'view', label: 'View Projects' },
      { key: 'create', label: 'Create Project' },
      { key: 'edit', label: 'Edit Project' },
      { key: 'delete', label: 'Delete Project' },
    ],
  },
  {
    module: 'project_tasks',
    label: 'Project Task List',
    actions: [
      { key: 'view', label: 'View Task List' },
      { key: 'create', label: 'Create Project Task' },
      { key: 'edit', label: 'Edit Project Task' },
      { key: 'delete', label: 'Delete Project Task' },
    ],
  },
  {
    module: 'clients',
    label: 'Clients',
    actions: [
      { key: 'view', label: 'View Clients' },
      { key: 'create', label: 'Create Client' },
      { key: 'edit', label: 'Edit Client' },
      { key: 'delete', label: 'Delete Client' },
    ],
  },
  {
    module: 'masters',
    label: 'Master Settings',
    actions: [
      { key: 'view', label: 'View Masters' },
      { key: 'manage', label: 'Manage Project Status, Effort Type & Work Status' },
    ],
  },
  {
    module: 'tasks',
    label: 'Tasks',
    actions: [
      { key: 'view', label: 'View Tasks' },
      { key: 'create', label: 'Create Own Task' },
      { key: 'assign_others', label: 'Assign to Others' },
      { key: 'add_my_effort', label: 'Book My Effort' },
      { key: 'approve', label: 'Approve Tasks' },
      { key: 'close', label: 'Close Tasks' },
    ],
  },
  {
    module: 'leaves',
    label: 'Leave Management',
    actions: [
      { key: 'apply', label: 'Apply & Withdraw Leave' },
      { key: 'view_team', label: 'View Team Requests' },
      { key: 'approve', label: 'Approve / Reject Leave' },
      { key: 'manage_types', label: 'Manage Leave Types & Policies' },
      { key: 'manage_balances', label: 'Adjust Leave Balances' },
    ],
  },
  {
    module: 'screenshots',
    label: 'Screenshot Monitoring',
    actions: [
      { key: 'view_own', label: 'View Own Screenshots' },
      { key: 'view_team', label: 'View Employee Screenshots' },
      { key: 'view_report', label: 'View Screenshot Report' },
      { key: 'manage_settings', label: 'Manage Screenshot Settings' },
    ],
  },
  {
    module: 'attendance',
    label: 'Attendance',
    actions: [
      { key: 'view_own', label: 'View Own Attendance' },
      { key: 'mark', label: 'Mark Punch In / Out' },
      { key: 'view_team', label: 'View Team Attendance' },
      { key: 'manage_settings', label: 'Manage Shift & Geofence' },
    ],
  },
];

const DEFAULT_ROLES = [
  {
    name: ROLE_NAMES.SUPER_ADMIN,
    isSystem: true,
    permissions: {
      employees: ['view', 'create', 'edit', 'delete'],
      departments: ['view', 'create', 'edit'],
      roles: ['view', 'create', 'edit', 'delete'],
      projects: ['view', 'create', 'edit', 'delete'],
      project_tasks: ['view', 'create', 'edit', 'delete'],
      clients: ['view', 'create', 'edit', 'delete'],
      masters: ['view', 'manage'],
      tasks: ['view', 'create', 'assign_others', 'add_my_effort', 'approve', 'close'],
      leaves: ['apply', 'view_team', 'approve', 'manage_types', 'manage_balances'],
      screenshots: ['view_own', 'view_team', 'view_report', 'manage_settings'],
      attendance: ['view_own', 'mark', 'view_team', 'manage_settings'],
    },
  },
  {
    name: ROLE_NAMES.MANAGER,
    isSystem: true,
    permissions: {
      employees: ['view'],
      departments: ['view'],
      projects: ['view', 'create', 'edit'],
      project_tasks: ['view', 'create', 'edit'],
      clients: ['view', 'create', 'edit'],
      masters: ['view'],
      tasks: ['view', 'create', 'assign_others', 'add_my_effort', 'approve', 'close'],
      leaves: ['apply', 'view_team', 'approve'],
      screenshots: ['view_own', 'view_team', 'view_report'],
      attendance: ['view_own', 'mark', 'view_team'],
    },
  },
  {
    name: ROLE_NAMES.EMPLOYEE,
    isSystem: true,
    permissions: {
      employees: ['view'],
      departments: ['view'],
      projects: ['view'],
      project_tasks: ['view'],
      clients: ['view'],
      masters: ['view'],
      tasks: ['view', 'create', 'add_my_effort'],
      leaves: ['apply'],
      screenshots: ['view_own'],
      attendance: ['view_own', 'mark'],
    },
  },
];

module.exports = {
  ROLE_NAMES,
  PERMISSION_CATALOG,
  DEFAULT_ROLES,
};
