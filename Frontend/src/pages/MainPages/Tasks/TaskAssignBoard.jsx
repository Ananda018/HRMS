import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  Clock,
  XCircle,
  Send,
  User,
  X,
} from 'lucide-react';
import { fetchDailyBoard } from '../../../features/tasks/tasksSlice';
import { fetchBootstrapMasters } from '../../../features/masters/mastersSlice';
import { taskService } from '../../../services/taskService';
import { TaskScheduleModal } from './TaskScheduleModal';
import { BookEffortModal } from './BookEffortModal';
import './taskBoard.css';

function shiftDate(iso, delta) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function fmtHHMM(mins) {
  const safe = Math.max(0, Number(mins || 0));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

export function TaskAssignBoard() {
  const dispatch = useDispatch();
  const { dailyBoard, loading, error } = useSelector((s) => s.tasks);

  const [viewDate, setViewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedDeptIds, setSelectedDeptIds] = useState([]);

  const [scheduleModal, setScheduleModal] = useState({ open: false, member: null, editingTask: null });
  const [effortModal, setEffortModal] = useState({ open: false, task: null });
  const [oldPendingModal, setOldPendingModal] = useState({ open: false, data: null, loading: false });
  const [closeModal, setCloseModal] = useState({ open: false, task: null, reason: '', saving: false });

  const reload = (targetDate = viewDate, deptIds = selectedDeptIds) => {
    dispatch(
      fetchDailyBoard({
        date: targetDate,
        departmentIds: deptIds.length > 0 ? deptIds.join(',') : '',
      })
    );
  };

  useEffect(() => {
    dispatch(fetchBootstrapMasters());
    reload();
  }, [dispatch, viewDate, selectedDeptIds]);

  const toggleDept = (deptId) => {
    setSelectedDeptIds((prev) =>
      prev.includes(deptId) ? prev.filter((id) => id !== deptId) : [...prev, deptId]
    );
  };

  const openOldPending = async (member) => {
    setOldPendingModal({ open: true, loading: true, data: null });
    try {
      const res = await taskService.getOldPending({ userId: member.id, beforeDate: viewDate });
      setOldPendingModal({ open: true, loading: false, data: res.data });
    } catch {
      setOldPendingModal({ open: true, loading: false, data: { employeeName: member.name, count: 0, tasks: [] } });
    }
  };

  const handleCloseTask = async (e) => {
    e.preventDefault();
    if (!closeModal.task || !closeModal.reason.trim()) return;
    setCloseModal((p) => ({ ...p, saving: true }));
    try {
      await taskService.closeTask(closeModal.task.id, { reason: closeModal.reason.trim() });
      setCloseModal({ open: false, task: null, reason: '', saving: false });
      reload();
    } catch {
      setCloseModal((p) => ({ ...p, saving: false }));
    }
  };

  const today = dailyBoard.today || new Date().toISOString().slice(0, 10);
  const displayDateLabel = useMemo(() => {
    if (!viewDate) return '';
    const d = new Date(viewDate + 'T00:00:00');
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      weekday: 'long',
    });
  }, [viewDate]);

  const members = dailyBoard.members || [];
  const deptColorIndexMap = useMemo(() => {
    const map = new Map();
    let idx = 0;
    members.forEach((m) => {
      if (!map.has(m.departmentId)) {
        map.set(m.departmentId, idx % 4);
        idx += 1;
      }
    });
    return map;
  }, [members]);

  return (
    <div className="tb-wrap">
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tb-toolbar">
        <div>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: '#6b7591', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Departments
          </div>
          <div className="tb-dept-pills">
            <button
              type="button"
              className={`tb-dept-pill ${selectedDeptIds.length === 0 ? 'active' : ''}`}
              onClick={() => setSelectedDeptIds([])}
            >
              All Departments
            </button>
            {(dailyBoard.allDepartments || []).map((d) => (
              <button
                key={d.id}
                type="button"
                className={`tb-dept-pill ${selectedDeptIds.includes(d.id) ? 'active' : ''}`}
                onClick={() => toggleDept(d.id)}
              >
                {d.name}
              </button>
            ))}
          </div>
        </div>

        <div className="tb-date-row">
          <button type="button" className="tb-nav-btn" onClick={() => setViewDate((d) => shiftDate(d, -1))} title="Previous day">
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            className={`tb-nav-btn ${viewDate === today ? 'active' : ''}`}
            onClick={() => setViewDate(today)}
          >
            Today
          </button>
          <button type="button" className="tb-nav-btn" onClick={() => setViewDate((d) => shiftDate(d, 1))} title="Next day">
            <ChevronRight size={15} />
          </button>
          <input
            type="date"
            value={viewDate}
            onChange={(e) => e.target.value && setViewDate(e.target.value)}
            style={{ border: '1.5px solid #dce2ee', borderRadius: 8, padding: '6px 10px', fontSize: 12.5 }}
          />
          <button
            type="button"
            className="tb-nav-btn active"
            style={{ gap: 6, padding: '0 14px' }}
            onClick={() => setEffortModal({ open: true, task: null })}
          >
            <Send size={13} /> Book Effort
          </button>
        </div>
      </div>

      <div className="tb-day-card">
        <div className="tb-day-header">
          <span>{displayDateLabel}</span>
          <span style={{ fontSize: 12, color: '#6b7591', fontWeight: 600 }}>
            {loading ? 'Refreshing...' : `${members.length} member${members.length === 1 ? '' : 's'}`}
          </span>
        </div>

        <div className="tb-board-scroll">
          {members.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: '#6b7591' }}>
              No team members visible for the selected department filter.
            </div>
          ) : (
            <div className="tb-columns">
              {members.map((m) => {
                const colorIdx = deptColorIndexMap.get(m.departmentId) || 0;
                const headClass = colorIdx > 0 ? `dept-alt-${colorIdx}` : '';
                return (
                  <div key={m.id} className="tb-col">
                    <div className={`tb-col-head ${headClass}`}>
                      <div style={{ fontSize: 9.5, textAlign: 'center', opacity: 0.8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {m.departmentName}
                      </div>
                      <div className="tb-member-name">{m.name}</div>
                      <div className="tb-hours-grid">
                        <div className="tb-hour-chip">
                          <span>Assigned</span>
                          <strong>{fmtHHMM(m.assignedMinutes)} hr</strong>
                        </div>
                        <div className="tb-hour-chip">
                          <span>Booked</span>
                          <strong>{fmtHHMM(m.bookedMinutes)} hr</strong>
                        </div>
                      </div>
                    </div>

                    <div className="tb-col-body">
                      {m.tasks.length === 0 ? (
                        <div style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: '14px 4px' }}>
                          No tasks for {viewDate}.
                        </div>
                      ) : (
                        m.tasks.map((t) => {
                          const prioLabel = t.priority === 3 ? 'H' : t.priority === 1 ? 'L' : 'M';
                          const statusLabel =
                            t.workStatusName || (t.status === 'completed' ? 'Completed' : 'Pending');
                          return (
                            <div
                              key={t.id}
                              className="tb-task-card"
                              style={{
                                backgroundColor: t.workStatusId ? t.workStatusBg : '#ffffff',
                                borderColor: t.workStatusId ? t.workStatusBorder : '#dfe3ee',
                              }}
                            >
                              <div className="tb-card-top">
                                <span className={`tb-prio tb-prio-${t.priority || 2}`}>{prioLabel}</span>
                                <div className="tb-card-proj" title={t.projectName || t.title}>
                                  {t.projectName || t.title}
                                </div>
                                <span className="tb-card-time">{fmtHHMM(t.estimateMinutes)} hr</span>
                              </div>

                              {(t.projectName || t.projectTaskTitle) && (
                                <div className="tb-card-desc">
                                  {t.title}
                                  {t.projectTaskTitle && t.projectTaskTitle !== t.title ? (
                                    <div style={{ fontSize: 10.5, color: '#4154f1', marginTop: 2 }}>
                                      Backlog: {t.projectTaskTitle}
                                    </div>
                                  ) : null}
                                </div>
                              )}

                              {t.effortId && (
                                <div className="tb-booked-box">
                                  <div>
                                    Booked: {t.bookedHour} {t.bookedHour === 1 ? 'hr' : 'hrs'} {t.bookedMin}{' '}
                                    {t.bookedMin === 1 ? 'min' : 'mins'}
                                  </div>
                                  {t.bookedDescription && t.bookedDescription !== t.title && (
                                    <div style={{ fontWeight: 400, marginTop: 2 }}>{t.bookedDescription}</div>
                                  )}
                                </div>
                              )}

                              <div className="tb-card-foot">
                                <div className="tb-author-meta">
                                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                    <User size={10} /> {t.creatorName}
                                  </span>
                                  {t.canBookEffort && (
                                    <button
                                      type="button"
                                      className="tb-add-effort-pill"
                                      onClick={() => setEffortModal({ open: true, task: t })}
                                    >
                                      Add Effort
                                    </button>
                                  )}
                                </div>

                                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                  {t.canEdit && (
                                    <button
                                      type="button"
                                      title="Edit task"
                                      onClick={() =>
                                        setScheduleModal({ open: true, member: m, editingTask: t })
                                      }
                                      style={{ border: 'none', background: 'transparent', color: '#4154f1', cursor: 'pointer', padding: 2 }}
                                    >
                                      <Pencil size={13} />
                                    </button>
                                  )}
                                  {t.canClose && !t.effortId && (
                                    <button
                                      type="button"
                                      title="Close task"
                                      onClick={() => setCloseModal({ open: true, task: t, reason: '', saving: false })}
                                      style={{ border: 'none', background: 'transparent', color: '#dc2626', cursor: 'pointer', padding: 2 }}
                                    >
                                      <XCircle size={13} />
                                    </button>
                                  )}
                                  <span className="tb-status-badge">{statusLabel}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}

                      {m.oldPendingCount > 0 && (
                        <button
                          type="button"
                          className="tb-old-pending-btn"
                          onClick={() => openOldPending(m)}
                        >
                          <Clock size={12} />
                          {m.oldPendingCount} pending old task{m.oldPendingCount === 1 ? '' : 's'}
                        </button>
                      )}

                      {m.canAddTask && (
                        <button
                          type="button"
                          className="tb-add-task-btn"
                          onClick={() =>
                            setScheduleModal({ open: true, member: m, editingTask: null })
                          }
                        >
                          <Plus size={14} /> Add Task
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <TaskScheduleModal
        open={scheduleModal.open}
        member={scheduleModal.member}
        editingTask={scheduleModal.editingTask}
        initialDate={viewDate}
        onClose={() => setScheduleModal({ open: false, member: null, editingTask: null })}
        onSuccess={reload}
      />

      <BookEffortModal
        open={effortModal.open}
        initialTask={effortModal.task}
        defaultDate={viewDate}
        onClose={() => setEffortModal({ open: false, task: null })}
        onSuccess={reload}
      />

      {oldPendingModal.open && (
        <div
          className="et-modal-overlay"
          onClick={() => setOldPendingModal({ open: false, data: null, loading: false })}
        >
          <div className="et-modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3>
                <Clock size={16} color="#c2410c" />
                {oldPendingModal.data?.employeeName || 'Employee'} — Old Pending Tasks
              </h3>
              <button
                type="button"
                className="et-icon-btn"
                onClick={() => setOldPendingModal({ open: false, data: null, loading: false })}
              >
                <X size={15} />
              </button>
            </div>
            <div className="et-modal-body">
              {oldPendingModal.loading ? (
                <div style={{ textAlign: 'center', padding: 24 }}>Loading pending tasks...</div>
              ) : !(oldPendingModal.data?.tasks || []).length ? (
                <div style={{ textAlign: 'center', padding: 24, color: '#9aa3b5' }}>No old pending tasks.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {oldPendingModal.data.tasks.map((pt, i) => (
                    <div
                      key={pt.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '9px 11px',
                        border: '1px solid #e5e9f0',
                        borderRadius: 8,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: '#1a2347' }}>
                          {i + 1}. {pt.title}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#6b7591' }}>
                          {pt.taskDate} {pt.projectName ? `· ${pt.projectName}` : ''} · {fmtHHMM(pt.estimateMinutes)} hr
                        </div>
                      </div>
                      {pt.canClose && (
                        <button
                          type="button"
                          className="et-icon-btn danger"
                          title="Close old task"
                          onClick={() => {
                            setOldPendingModal({ open: false, data: null, loading: false });
                            setCloseModal({ open: true, task: pt, reason: '', saving: false });
                          }}
                        >
                          <XCircle size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {closeModal.open && (
        <div
          className="et-modal-overlay"
          onClick={() => setCloseModal({ open: false, task: null, reason: '', saving: false })}
        >
          <div className="et-modal-card" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="et-modal-header">
              <h3><XCircle size={16} color="#dc2626" /> Close Task</h3>
              <button
                type="button"
                className="et-icon-btn"
                onClick={() => setCloseModal({ open: false, task: null, reason: '', saving: false })}
              >
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleCloseTask}>
              <div className="et-modal-body">
                <p style={{ fontSize: 12.5, color: '#6b7591', marginTop: 0 }}>
                  Removes the task from active pending lists while retaining task and effort history.
                </p>
                <div className="et-field">
                  <label>Reason for closing *</label>
                  <textarea
                    rows={3}
                    value={closeModal.reason}
                    onChange={(e) => setCloseModal((p) => ({ ...p, reason: e.target.value }))}
                    placeholder="For example: No longer required"
                    required
                  />
                </div>
              </div>
              <div className="et-modal-footer">
                <button
                  type="button"
                  className="et-btn-secondary"
                  onClick={() => setCloseModal({ open: false, task: null, reason: '', saving: false })}
                >
                  Cancel
                </button>
                <button type="submit" className="et-btn-primary" style={{ background: '#dc2626' }} disabled={closeModal.saving}>
                  {closeModal.saving ? 'Closing...' : 'Close Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
