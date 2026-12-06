import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Kanban, ChevronLeft, ChevronRight, Info, Calendar, User, Clock } from 'lucide-react';
import { projectService } from '../../../services/projectService';
import './projects.css';

const STATUS_META = {
  1: { label: 'Pending', bg: '#f1f3f5', bd: '#dee2e6', tx: '#6c757d' },
  2: { label: 'In Progress', bg: '#fff8e1', bd: '#ffe082', tx: '#e65100' },
  3: { label: 'Done', bg: '#ecfdf5', bd: '#bbf7d0', tx: '#16a34a' },
};

export function ProjectTaskBoard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const projectIdParam = searchParams.get('projectId') || '';
  const monthParam = searchParams.get('month') || '';

  const [board, setBoard] = useState({
    projects: [],
    selectedProjectId: 0,
    month: null,
    tasks: [],
    latestLogMap: {},
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await projectService.getTaskBoard({
          projectId: projectIdParam,
          month: monthParam,
        });
        if (active) setBoard(res.data);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [projectIdParam, monthParam]);

  const updateQuery = (nextProj, nextMonth) => {
    const p = {};
    if (nextProj) p.projectId = String(nextProj);
    if (nextMonth) p.month = nextMonth;
    setSearchParams(p);
  };

  return (
    <div className="et-page">
      <div className="pagetitle" style={{ marginBottom: 16 }}>
        <h1>Project Task Board</h1>
        <nav>
          <ol className="breadcrumb">
            <li className="breadcrumb-item">Home</li>
            <li className="breadcrumb-item">Project Management</li>
            <li className="breadcrumb-item active">Project Task Board</li>
          </ol>
        </nav>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="et-card">
        <div className="et-card-head">
          <h5 className="et-head-title">
            <span className="et-head-icon"><Kanban size={16} /></span>
            Task Progress
          </h5>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <label htmlFor="pbProj" style={{ fontSize: 11, fontWeight: 700, color: '#6b7591', textTransform: 'uppercase' }}>
              Project
            </label>
            <select
              id="pbProj"
              value={board.selectedProjectId || ''}
              onChange={(e) => updateQuery(e.target.value, monthParam)}
              style={{ border: '1.5px solid #dce2ee', borderRadius: 8, padding: '6px 12px', fontSize: 13, minWidth: 240 }}
            >
              {board.projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            {board.selectedProjectId ? (
              <Link to={`/projects/${board.selectedProjectId}/tasks`} className="et-btn-secondary">
                Manage List
              </Link>
            ) : null}
          </div>
        </div>

        <div style={{ padding: '8px 16px', background: '#f5f6f8', borderBottom: '1px solid #e8ecf3', fontSize: 12, color: '#6b7591', display: 'flex', alignItems: 'center', gap: 7 }}>
          <Info size={14} color="#4154f1" />
          <span>
            Read-only progress view. Status updates automatically whenever staff pick a Project Task in{' '}
            <Link to="/tasks">Task Assign</Link> or Book Effort.
          </span>
        </div>

        <div style={{ padding: 16 }}>
          {board.month && (
            <div className="et-month-nav" style={{ marginBottom: 14, padding: '8px 12px', background: '#f5f6f8', borderRadius: 8, border: '1px solid #e5e9f0' }}>
              <button type="button" className="et-month-btn" onClick={() => updateQuery(board.selectedProjectId, board.month.prevMonth)}>
                <ChevronLeft size={16} />
              </button>
              <span style={{ fontSize: 14, fontWeight: 700, minWidth: 130, textAlign: 'center' }}>{board.month.label}</span>
              <button type="button" className="et-month-btn" onClick={() => updateQuery(board.selectedProjectId, board.month.nextMonth)}>
                <ChevronRight size={16} />
              </button>
              {!board.month.isCurrent && (
                <button type="button" className="et-pill et-pill-blue" style={{ cursor: 'pointer' }} onClick={() => updateQuery(board.selectedProjectId, '')}>
                  Back to this month
                </button>
              )}
              <span className="et-pill et-pill-blue" style={{ marginLeft: 'auto' }}>
                {board.tasks.length} task{board.tasks.length === 1 ? '' : 's'}
              </span>
            </div>
          )}

          {loading ? (
            <div style={{ textAlign: 'center', padding: 36 }}>Loading board...</div>
          ) : board.tasks.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: '#9aa3b5' }}>
              No tasks for {board.month?.label || 'this month'}.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {board.tasks.map((t) => {
                const st = STATUS_META[t.status] || STATUS_META[1];
                const log = board.latestLogMap?.[t.id];
                return (
                  <div
                    key={t.id}
                    style={{
                      background: '#fff',
                      border: '1px solid #e4e9f2',
                      borderRadius: 10,
                      padding: '12px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 14,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 260 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 13.5, fontWeight: 700, color: '#1a2347' }}>{t.title}</span>
                        <span className="et-pill" style={{ background: st.bg, borderColor: st.bd, color: st.tx }}>
                          {st.label}
                        </span>
                      </div>
                      {t.description && (
                        <div style={{ fontSize: 12, color: '#6b7591', marginTop: 3 }}>{t.description}</div>
                      )}
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                        {t.assignedToName && <span className="et-pill et-pill-gray"><User size={11} /> {t.assignedToName}</span>}
                        {t.dueDate && <span className="et-pill et-pill-gray"><Calendar size={11} /> Due {t.dueDate}</span>}
                        {(t.estimatedHour !== null || t.estimatedMin !== null) && (
                          <span className="et-pill et-pill-gray"><Clock size={11} /> Est {t.estimatedHour || 0}h {t.estimatedMin || 0}m</span>
                        )}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right', minWidth: 200 }}>
                      {log ? (
                        <div style={{ fontSize: 11.5, color: '#6b7591' }}>
                          <div>
                            <strong style={{ color: '#1a2347' }}>{log.userName}</strong> · {log.logDate}
                          </div>
                          {log.note && <div style={{ fontStyle: 'italic', marginTop: 2 }}>{log.note}</div>}
                        </div>
                      ) : (
                        <span className="et-pill et-pill-gray">No effort logged yet</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
