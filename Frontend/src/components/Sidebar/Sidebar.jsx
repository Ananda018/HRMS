import { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Menu,
  Search,
  X,
  Home,
  Users,
  FolderKanban,
  Sliders,
  CheckSquare,
  CalendarCheck,
  Camera,
  Clock,
  UserCircle,
  ChevronDown,
  ArrowRight,
} from 'lucide-react';
import { NAV_GROUPS } from '../../data/navigation';

const ICONS = {
  Home,
  Users,
  FolderKanban,
  Sliders,
  CheckSquare,
  CalendarCheck,
  Camera,
  Clock,
  UserCircle,
};

export function Sidebar({ pinned, onTogglePin, mobileOpen, onCloseMobile }) {
  const location = useLocation();
  const { user } = useSelector((state) => state.auth);
  const [search, setSearch] = useState('');

  const canAccess = (perm) => {
    if (!perm) return true;
    if (user?.roleName === 'SUPER ADMIN') return true;
    const [mod, act] = perm;
    return Boolean(user?.permissions?.[mod]?.includes(act));
  };

  const visibleGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return NAV_GROUPS.map((group) => {
      if (!group.children) {
        if (!canAccess(group.permission)) return null;
        if (q && !group.label.toLowerCase().includes(q)) return null;
        return group;
      }

      const allowedChildren = group.children.filter((child) => canAccess(child.permission));
      if (allowedChildren.length === 0) return null;

      if (!q) {
        return { ...group, children: allowedChildren };
      }

      const groupMatches = group.label.toLowerCase().includes(q);
      const matchingChildren = groupMatches
        ? allowedChildren
        : allowedChildren.filter((child) => child.label.toLowerCase().includes(q));

      if (matchingChildren.length === 0) return null;
      return { ...group, children: matchingChildren };
    }).filter(Boolean);
  }, [search, user]);

  const isPathActive = (targetPath) => {
    const [base, query] = targetPath.split('?');
    if (query) {
      return location.pathname === base && location.search === `?${query}`;
    }
    return location.pathname === base && !location.search;
  };

  const isGroupActive = (group) => {
    if (group.path) return location.pathname === group.path;
    return group.children?.some((child) => location.pathname === child.path.split('?')[0]);
  };

  const activeGroupId = useMemo(() => {
    const match = NAV_GROUPS.find(
      (g) => g.children && g.children.some((child) => location.pathname === child.path.split('?')[0])
    );
    return match ? match.id : null;
  }, [location.pathname]);

  const [openGroupId, setOpenGroupId] = useState(() => activeGroupId);

  useEffect(() => {
    setOpenGroupId(activeGroupId);
  }, [activeGroupId]);

  const toggleGroup = (id) => {
    setOpenGroupId((prev) => (prev === id ? null : id));
  };

  return (
    <aside
      className={`et-sidebar${pinned ? '' : ' collapsed'}${mobileOpen ? ' mobile-open' : ''}`}
      aria-label="Primary navigation"
    >
      <ul className="et-nav-links">
        <li>
          <button
            type="button"
            className="et-nav-trigger"
            onClick={onTogglePin}
            title={pinned ? 'Collapse sidebar' : 'Pin sidebar open'}
            aria-pressed={pinned}
          >
            <Menu size={17} />
            <span className="et-nav-label">Navigation</span>
          </button>
        </li>

        <li className="et-nav-search">
          <div className="et-nav-search-box">
            <Search size={13} className="et-nav-search-icon" />
            <input
              type="search"
              className="et-nav-search-input"
              placeholder="Search modules..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="et-nav-search-clear"
                onClick={() => setSearch('')}
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </li>

        {visibleGroups.length === 0 && (
          <li style={{ padding: '10px 14px', fontSize: 11.5, color: '#6b7591', textAlign: 'center' }}>
            No matching modules
          </li>
        )}

        {visibleGroups.map((group) => {
          const Icon = ICONS[group.icon];
          const active = isGroupActive(group);
          const isOpen = search.trim() ? true : openGroupId === group.id;

          if (group.path) {
            return (
              <li key={group.id} className="et-nav-item">
                <NavLink
                  to={group.path}
                  onClick={() => {
                    setOpenGroupId(null);
                    onCloseMobile();
                  }}
                  className={`et-nav-row${active ? ' active' : ''}`}
                >
                  {Icon && <Icon size={16} className="et-nav-icon" />}
                  <span className="et-nav-label">{group.label}</span>
                </NavLink>
              </li>
            );
          }

          return (
            <li key={group.id} className="et-nav-item">
              <button
                type="button"
                className={`et-nav-row${active ? ' active' : ''}`}
                onClick={() => toggleGroup(group.id)}
                aria-expanded={isOpen}
              >
                {Icon && <Icon size={16} className="et-nav-icon" />}
                <span className="et-nav-label">{group.label}</span>
                <ChevronDown size={13} className={`et-nav-arrow${isOpen ? ' open' : ''}`} />
              </button>

              {isOpen && (
                <ul className="et-submenu">
                  {group.children.map((child) => {
                    const childActive = isPathActive(child.path);
                    return (
                      <li key={child.path}>
                        <NavLink
                          to={child.path}
                          onClick={onCloseMobile}
                          className={`et-submenu-link${childActive ? ' active' : ''}`}
                        >
                          <ArrowRight size={10} />
                          <span style={{ flex: 1 }}>{child.label}</span>
                          {child.badge && (
                            <span className="badge badge-primary" style={{ fontSize: 9, padding: '1px 6px' }}>
                              {child.badge}
                            </span>
                          )}
                        </NavLink>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
