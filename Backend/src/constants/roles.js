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
    module: 'tasks',
    label: 'Tasks',
    actions: [
      { key: 'view', label: 'View Tasks' },
      { key: 'create', label: 'Create Own Task' },
      { key: 'assign_others', label: 'Assign to Others' },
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
];

const DEFAULT_ROLES = [
  {
    name: ROLE_NAMES.SUPER_ADMIN,
    isSystem: true,
    permissions: {
      employees: ['view', 'create', 'edit', 'delete'],
      departments: ['view', 'create', 'edit'],
      roles: ['view', 'create', 'edit', 'delete'],
      tasks: ['view', 'create', 'assign_others', 'approve', 'close'],
      leaves: ['apply', 'view_team', 'approve', 'manage_types', 'manage_balances'],
    },
  },
  {
    name: ROLE_NAMES.MANAGER,
    isSystem: true,
    permissions: {
      employees: ['view'],
      departments: ['view'],
      tasks: ['view', 'create', 'assign_others', 'approve', 'close'],
      leaves: ['apply', 'view_team', 'approve'],
    },
  },
  {
    name: ROLE_NAMES.EMPLOYEE,
    isSystem: true,
    permissions: {
      employees: ['view'],
      departments: ['view'],
      tasks: ['view', 'create'],
      leaves: ['apply'],
    },
  },
];

module.exports = {
  ROLE_NAMES,
  PERMISSION_CATALOG,
  DEFAULT_ROLES,
};
