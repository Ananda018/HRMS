export const NAV_GROUPS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: 'Home',
    path: '/dashboard',
  },
  {
    id: 'users-permissions',
    label: 'User & Permission Management',
    icon: 'Users',
    children: [
      { label: 'Employees', path: '/employees', permission: ['employees', 'view'] },
      { label: 'Departments', path: '/departments', permission: ['departments', 'view'] },
      { label: 'Roles & Permissions', path: '/roles', permission: ['roles', 'view'] },
    ],
  },
  {
    id: 'project-management',
    label: 'Project Management',
    icon: 'FolderKanban',
    children: [
      { label: 'Projects', path: '/projects', permission: ['projects', 'view'] },
      { label: 'Project Task Board', path: '/project-task-board', permission: ['project_tasks', 'view'] },
      { label: 'Clients', path: '/clients', permission: ['clients', 'view'] },
    ],
  },
  {
    id: 'effort-management',
    label: 'Task Management',
    icon: 'CheckSquare',
    children: [
      { label: 'Task Assign', path: '/tasks', permission: ['tasks', 'view'] },
      { label: 'My Effort History', path: '/efforts', permission: ['tasks', 'view'] },
    ],
  },
  {
    id: 'masters',
    label: 'Master Settings',
    icon: 'Sliders',
    children: [
      { label: 'Project Status', path: '/masters/project-statuses', permission: ['masters', 'view'] },
      { label: 'Effort Types', path: '/masters/effort-types', permission: ['masters', 'view'] },
      { label: 'Work Status', path: '/masters/work-statuses', permission: ['masters', 'view'] },
    ],
  },
  {
    id: 'leave-management',
    label: 'Leave Management',
    icon: 'CalendarCheck',
    children: [
      { label: 'My Leave History', path: '/leaves', permission: ['leaves', 'apply'] },
      { label: 'Apply Leave', path: '/leaves?tab=apply', permission: ['leaves', 'apply'] },
      { label: 'Leave Requests', path: '/leaves?tab=requests', permission: ['leaves', 'view_team'] },
      { label: 'Leave Balance', path: '/leaves?tab=balances', permission: ['leaves', 'manage_balances'] },
      { label: 'Leave Types & Policies', path: '/leaves?tab=types', permission: ['leaves', 'manage_types'] },
      { label: 'Leave Calendar', path: '/leaves?tab=calendar' },
      { label: 'Holidays', path: '/leaves?tab=holidays', permission: ['leaves', 'manage_types'] },
    ],
  },
  {
    id: 'attendance-management',
    label: 'Attendance',
    icon: 'Clock',
    children: [
      { label: 'My Attendance', path: '/attendance/my', permission: ['attendance', 'view_own'] },
      { label: 'Attendance Report', path: '/attendance/report', permission: ['attendance', 'view_team'] },
      { label: 'Attendance Settings', path: '/attendance/settings', permission: ['attendance', 'manage_settings'] },
    ],
  },
  {
    id: 'screenshots',
    label: 'Screenshot Monitoring',
    icon: 'Camera',
    children: [
      { label: 'My Screenshots', path: '/screenshots/my', permission: ['screenshots', 'view_own'] },
      { label: 'Screenshot Report', path: '/screenshots/report', permission: ['screenshots', 'view_report'] },
      { label: 'Screenshot Settings', path: '/screenshots/settings', permission: ['screenshots', 'manage_settings'] },
    ],
  },
  {
    id: 'account',
    label: 'My Account',
    icon: 'UserCircle',
    path: '/account',
  },
];
