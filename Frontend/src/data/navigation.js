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
      { label: 'Leave Overview', path: '/leaves', badge: 'Next' },
      { label: 'Leave Types', path: '/leaves?tab=types' },
      { label: 'Leave Requests', path: '/leaves?tab=requests' },
      { label: 'Apply Leave', path: '/leaves?tab=apply' },
      { label: 'Leave Calendar', path: '/leaves?tab=calendar' },
    ],
  },
  {
    id: 'account',
    label: 'My Account',
    icon: 'UserCircle',
    path: '/account',
  },
];
