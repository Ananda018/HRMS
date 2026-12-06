import { useEffect, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Users, Sun, X } from 'lucide-react';
import { leaveService } from '../../../services/leaveService';
import '../Projects/projects.css';
import './leaves.css';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function LeaveCalendarTab() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [cal, setCal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    leaveService
      .getCalendar(month)
      .then((res) => {
        if (active) setCal(res.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month]);

  const summary = cal?.summary || { totalLeaveDays: 0, totalLeaveEntries: 0, totalHolidays: 0, uniqueStaffCount: 0 };
  const weekoffSet = new Set((cal?.weeklyOffDays || [0]).map(Number));

  return (
    <div className="lv-page">
      <div className="lv-4-stats">
        <div className="et-stat-card">
          <div className="et-stat-icon" style={{ background: '#eef2ff', color: '#4154f1' }}><Calendar size={18} /></div>
          <div>
            <div className="et-stat-label">Days With Leaves</div>
            <div className="et-stat-value">{summary.totalLeaveDays}</div>
          </div>
        </div>
        <div className="et-stat-card">
          <div className="et-stat-icon" style={{ background: '#ecfdf5', color: '#16a34a' }}><Calendar size={18} /></div>
          <div>
            <div className="et-stat-label">Leave Entries</div>
            <div className="et-stat-value">{summary.totalLeaveEntries}</div>
          </div>
        </div>
        <div className="et-stat-card">
          <div className="et-stat-icon" style={{ background: '#fff8e1', color: '#d97706' }}><Sun size={18} /></div>
          <div>
            <div className="et-stat-label">Holiday Days</div>
            <div className="et-stat-value">{summary.totalHolidays}</div>
          </div>
        </div>
        <div className="et-stat-card">
          <div className="et-stat-icon" style={{ background: '#f1f5f9', color: '#334155' }}><Users size={18} /></div>
          <div>
            <div className="et-stat-label">Employees On Leave</div>
            <div className="et-stat-value">{summary.uniqueStaffCount}</div>
          </div>
        </div>
      </div>

      <div className="et-card">
        <div className="et-card-head">
          <h5 className="et-head-title">
            <span className="et-head-icon"><Calendar size={16} /></span>
            {cal?.monthLabel || month}
          </h5>

          <div className="et-month-nav">
            <button type="button" className="et-month-btn" onClick={() => cal && setMonth(cal.prevMonth)}>
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="et-btn-secondary"
              onClick={() => cal && setMonth(cal.todayMonth)}
            >
              This Month
            </button>
            <button type="button" className="et-month-btn" onClick={() => cal && setMonth(cal.nextMonth)}>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: 720 }}>
            <div className="lv-cal-grid">
              {WEEKDAYS.map((w) => (
                <div key={w} className="lv-cal-head">{w}</div>
              ))}
              {loading && !cal ? (
                <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40 }}>Loading calendar...</div>
              ) : (
                (cal?.cells || []).map((iso, i) => {
                  if (!iso) {
                    return <div key={`blank-${i}`} className="lv-cal-cell" style={{ background: '#f8fafc' }} />;
                  }
                  const dt = new Date(iso + 'T00:00:00Z');
                  const dow = dt.getUTCDay();
                  const isWeekoff = weekoffSet.has(dow);
                  const hols = cal?.holidaysByDate?.[iso] || [];
                  const leaves = cal?.leavesByDate?.[iso] || [];
                  const isToday = iso === cal?.today;

                  return (
                    <div
                      key={iso}
                      className={`lv-cal-cell ${isWeekoff ? 'weekoff' : ''} ${isToday ? 'today' : ''}`}
                      onClick={() => setSelectedDay({ iso, hols, leaves, isWeekoff })}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: isToday ? '#4154f1' : '#1a2347' }}>
                          {Number(iso.slice(8))}
                        </span>
                        {isWeekoff && <span style={{ fontSize: 9.5, color: '#94a3b8', fontWeight: 700 }}>OFF</span>}
                      </div>

                      {hols.map((h) => (
                        <div
                          key={h.id}
                          className="lv-cal-chip"
                          style={{ background: h.bgColor, color: h.textColor }}
                          title={h.title}
                        >
                          {h.title}
                        </div>
                      ))}

                      {leaves.slice(0, 3).map((lv) => (
                        <div
                          key={`${lv.id}-${lv.userId}`}
                          className="lv-cal-chip"
                          style={{
                            background: '#eef2ff',
                            borderLeft: `3px solid ${lv.colour}`,
                            color: '#1e293b',
                          }}
                          title={`${lv.employeeName} — ${lv.leaveTypeName}`}
                        >
                          {lv.employeeName} {lv.dayType === 'half' ? '(0.5)' : ''}
                        </div>
                      ))}

                      {leaves.length > 3 && (
                        <span style={{ fontSize: 10.5, color: '#4154f1', fontWeight: 700 }}>
                          +{leaves.length - 3} more
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {selectedDay && (
        <div className="et-modal-overlay" onClick={() => setSelectedDay(null)}>
          <div className="et-modal-card" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3><Calendar size={15} color="#4154f1" /> {selectedDay.iso}</h3>
              <button type="button" className="et-icon-btn" onClick={() => setSelectedDay(null)}><X size={15} /></button>
            </div>
            <div className="et-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {selectedDay.isWeekoff && <span className="et-pill et-pill-gray">Company Weekly Off</span>}
              {selectedDay.hols.map((h) => (
                <div key={h.id} style={{ padding: '8px 10px', borderRadius: 8, background: h.bgColor, color: h.textColor, fontWeight: 700 }}>
                  Holiday: {h.title}
                </div>
              ))}
              {selectedDay.leaves.length === 0 ? (
                <div style={{ color: '#9aa3b5', fontSize: 13 }}>No approved leaves on this date.</div>
              ) : (
                selectedDay.leaves.map((lv) => (
                  <div key={lv.id} style={{ padding: '8px 10px', border: '1px solid #e4e9f2', borderLeft: `4px solid ${lv.colour}`, borderRadius: 8 }}>
                    <div style={{ fontWeight: 700, color: '#1a2347' }}>{lv.employeeName}</div>
                    <div style={{ fontSize: 12, color: '#6b7591' }}>
                      {lv.leaveTypeName} · {lv.departmentName} · {lv.dayType === 'half' ? 'Half Day' : 'Full Day'}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
