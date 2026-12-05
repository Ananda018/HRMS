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
    id: 'effort-management',
    label: 'Task Management',
    icon: 'CheckSquare',
    children: [
      { label: 'Task Assign', path: '/tasks', badge: 'Next' },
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
