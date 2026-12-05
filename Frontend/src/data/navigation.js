export const NAV_ITEMS = [
  { label: 'Dashboard', path: '/dashboard', icon: 'LayoutDashboard' },
  { label: 'Employees', path: '/employees', icon: 'Users' },
  { label: 'Roles & Permissions', path: '/roles', icon: 'ShieldCheck', permission: ['roles', 'view'] },
  { label: 'Tasks', path: '/tasks', icon: 'CheckSquare', badge: 'Next' },
  { label: 'Leave Management', path: '/leaves', icon: 'CalendarOff', badge: 'Next' },
  { label: 'Account', path: '/account', icon: 'UserCircle' },
];
