import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck } from 'lucide-react';
import { LeaveHistoryTab } from './LeaveHistoryTab';
import { LeaveApplyTab } from './LeaveApplyTab';
import { LeaveRequestsTab } from './LeaveRequestsTab';
import { LeaveTypesTab } from './LeaveTypesTab';
import { LeaveBalancesTab } from './LeaveBalancesTab';
import { LeaveCalendarTab } from './LeaveCalendarTab';
import { HolidaysTab } from './HolidaysTab';

export function Leaves() {
  const { user } = useSelector((s) => s.auth);
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'history';

  const isSA = user?.roleName === 'SUPER ADMIN';
  const perms = user?.permissions?.leaves || [];
  const canApply = isSA || perms.includes('apply');
  const canViewTeam = isSA || perms.includes('view_team') || perms.includes('approve');
  const canManageTypes = isSA || perms.includes('manage_types');
  const canManageBalances = isSA || perms.includes('manage_balances');

  const tabs = [
    canApply && { id: 'history', label: 'My Leave History' },
    canApply && { id: 'apply', label: 'Apply Leave' },
    canViewTeam && { id: 'requests', label: 'Leave Requests' },
    canManageBalances && { id: 'balances', label: 'Leave Balance' },
    canManageTypes && { id: 'types', label: 'Leave Types & Policies' },
    { id: 'calendar', label: 'Leave Calendar' },
    canManageTypes && { id: 'holidays', label: 'Holidays' },
  ].filter(Boolean);

  const setTab = (next) => {
    if (next === 'history') {
      setSearchParams({});
    } else {
      setSearchParams({ tab: next });
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
        <div className="pagetitle" style={{ margin: 0 }}>
          <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <CalendarCheck size={22} color="#4154f1" /> Leave Management
          </h1>
          <nav>
            <ol className="breadcrumb" style={{ marginBottom: 0 }}>
              <li className="breadcrumb-item">Home</li>
              <li className="breadcrumb-item">Leave Management</li>
              <li className="breadcrumb-item active">{tabs.find((t) => t.id === tab)?.label || 'Overview'}</li>
            </ol>
          </nav>
        </div>

        <div
          style={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            gap: 4,
            padding: 4,
            background: '#fff',
            border: '1px solid #d8dfec',
            borderRadius: 10,
            boxShadow: '0 2px 8px rgba(29, 45, 87, 0.05)',
          }}
        >
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 7,
                  border: 'none',
                  background: active ? '#4154f1' : 'transparent',
                  color: active ? '#fff' : '#64748b',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'apply' && <LeaveApplyTab />}
      {tab === 'requests' && <LeaveRequestsTab />}
      {tab === 'types' && <LeaveTypesTab />}
      {tab === 'balances' && <LeaveBalancesTab />}
      {tab === 'calendar' && <LeaveCalendarTab />}
      {tab === 'holidays' && <HolidaysTab />}
      {(!tab || tab === 'history') && <LeaveHistoryTab onGoApply={() => setTab('apply')} />}
    </div>
  );
}
