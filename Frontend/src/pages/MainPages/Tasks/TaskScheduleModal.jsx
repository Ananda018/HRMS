import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  Check,
  UserCheck,
  Calendar,
} from 'lucide-react';
import { projectService } from '../../../services/projectService';
import { taskService } from '../../../services/taskService';
import '../Projects/projects.css';

function shiftIso(dateStr, delta) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function fmtShort(d) {
  if (!d) return '';
  const dt = new Date(d + 'T00:00:00');
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

export function TaskScheduleModal({
  open,
  onClose,
  onSuccess,
  member = null,
  initialDate = '',
  editingTask = null,
}) {
  const { projects } = useSelector((s) => s.masters);

  const [projectId, setProjectId] = useState('');
  const [projectTaskId, setProjectTaskId] = useState('');
  const [ptDropdownOpen, setPtDropdownOpen] = useState(false);
  const [ptAvailable, setPtAvailable] = useState([]);
  const [ptClaimed, setPtClaimed] = useState([]);
  const [bookingInfo, setBookingInfo] = useState(null);
  const [startEarly, setStartEarly] = useState(false);

  const [dateAdded, setDateAdded] = useState('');
  const [description, setDescription] = useState('');
  const [hour, setHour] = useState('0');
  const [min, setMin] = useState('0');
  const [priority, setPriority] = useState(2);
  const [repeatTask, setRepeatTask] = useState(false);
  const [repeatDays, setRepeatDays] = useState('2');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setPtDropdownOpen(false);
    setBookingInfo(null);
    setPtAvailable([]);
    setPtClaimed([]);
    setStartEarly(false);

    if (editingTask) {
      const est = Number(editingTask.estimateMinutes || 0);
      setProjectId(editingTask.projectId ? String(editingTask.projectId) : '');
      setProjectTaskId(editingTask.projectTaskId ? String(editingTask.projectTaskId) : '');
      setDateAdded(editingTask.taskDate || initialDate || new Date().toISOString().slice(0, 10));
      setDescription(editingTask.title || '');
      setHour(String(Math.min(8, Math.floor(est / 60))));
      setMin(String(est % 60));
      setPriority(Number(editingTask.priority || 2));
      setRepeatTask(false);
    } else {
      setProjectId('');
      setProjectTaskId('');
      setDateAdded(initialDate || new Date().toISOString().slice(0, 10));
      setDescription('');
      setHour('0');
      setMin('0');
      setPriority(2);
      setRepeatTask(false);
      setRepeatDays('2');
    }
  }, [open, editingTask, initialDate]);

  useEffect(() => {
    if (!open || !projectId) {
      setBookingInfo(null);
      setPtAvailable([]);
      setPtClaimed([]);
      return;
    }
    let active = true;
    projectService.getBookingInfo(projectId).then((res) => {
      if (active) setBookingInfo(res.data);
    }).catch(() => {});

    projectService
      .getTasksForDropdown(projectId, {
        excludeClaimed: editingTask ? '0' : '1',
        includeFuture: '1',
        asOf: dateAdded,
      })
      .then((res) => {
        if (active) {
          setPtAvailable(res.data?.available || []);
          setPtClaimed(res.data?.claimed || []);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [open, projectId, dateAdded, editingTask]);

  if (!open || !member) return null;

  const selectedPt = ptAvailable.find((t) => String(t.id) === String(projectTaskId));

  const handleSelectProjectTask = (pt) => {
    if (!pt) {
      setProjectTaskId('');
      setStartEarly(false);
      setPtDropdownOpen(false);
      return;
    }
    if (pt.startDate && dateAdded && pt.startDate > dateAdded) {
      const ok = window.confirm(
        `This task is scheduled to start on ${fmtShort(pt.startDate)}. Start it early on ${fmtShort(
          dateAdded
        )}?\n\nIts start date will move to ${fmtShort(dateAdded)}; the due date will remain unchanged.`
      );
      if (!ok) {
        setPtDropdownOpen(false);
        return;
      }
      setStartEarly(true);
    } else {
      setStartEarly(false);
    }

    setProjectTaskId(String(pt.id));
    setDescription(pt.title);
    if (pt.estimatedHour !== null && pt.estimatedHour !== undefined) {
      setHour(String(Math.min(8, Number(pt.estimatedHour))));
    }
    if (pt.estimatedMin !== null && pt.estimatedMin !== undefined) {
      setMin(String(Number(pt.estimatedMin)));
    }
    setPtDropdownOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!description.trim()) {
      setError('Please enter task description.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const estimateMinutes = Number(hour || 0) * 60 + Number(min || 0);
      if (editingTask) {
        await taskService.updateTask(editingTask.id, {
          projectId: projectId ? Number(projectId) : null,
          projectTaskId: projectTaskId ? Number(projectTaskId) : null,
          title: description.trim(),
          estimateMinutes,
          priority: Number(priority),
        });
      } else {
        await taskService.createTasks({
          projectId: projectId ? Number(projectId) : null,
          projectTaskId: projectTaskId ? Number(projectTaskId) : null,
          startEarly,
          taskDate: dateAdded,
          dueDate: dateAdded,
          title: description.trim(),
          assigneeIds: [member.id],
          estimateMinutes,
          priority: Number(priority),
          repeatDays: repeatTask ? Number(repeatDays || 1) : undefined,
        });
      }
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="et-modal-overlay" onClick={onClose}>
      <div className="et-modal-card" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
        <div className="et-modal-header">
          <h3>
            <CalendarPlus size={16} color="#4154f1" />
            {editingTask ? `Edit Task — ${member.name}` : `Task Schedule For ${member.name}`}
          </h3>
          <button type="button" className="et-icon-btn" onClick={onClose}><X size={15} /></button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="et-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {error && <div className="alert alert-danger">{error}</div>}

            <div className="et-field">
              <label>
                Company / Project <span style={{ fontWeight: 400, textTransform: 'none', color: '#9aa3b5' }}>(optional)</span>
              </label>
              <select
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setProjectTaskId('');
                  setStartEarly(false);
                }}
              >
                <option value="">No company / project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}{p.clientName ? ` (${p.clientName})` : ''} - {p.statusName}
                  </option>
                ))}
              </select>
            </div>

            {bookingInfo && (
              <div className="et-booked-chips">
                <div className="et-booked-chip" style={{ background: '#03312e', borderColor: '#03312e', color: '#fff' }}>
                  <span className="ebc-label" style={{ color: '#cbd5e1' }}>
                    {bookingInfo.projectTimeType === 'Onetime' ? 'Assigned Fixed' : 'Assigned Monthly'}
                  </span>
                  <span className="ebc-value" style={{ color: '#fff' }}>{bookingInfo.assigned} hr</span>
                </div>
                <div className="et-booked-chip">
                  <span className="ebc-label">Booked Current Month</span>
                  <span className="ebc-value">{bookingInfo.currentMonthBooking}</span>
                </div>
                <div className="et-booked-chip">
                  <span className="ebc-label">Total Booked from Start</span>
                  <span className="ebc-value">{bookingInfo.totalBooked}</span>
                </div>
              </div>
            )}

            {/* Project Task Rich Dropdown + Date Shift Row */}
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              {projectId ? (
                <div className="et-field" style={{ flex: '1 1 260px', position: 'relative' }}>
                  <label>
                    Project Task{' '}
                    <span style={{ fontWeight: 400, textTransform: 'none', color: '#9aa3b5' }}>
                      ({ptAvailable.length} task{ptAvailable.length === 1 ? '' : 's'})
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setPtDropdownOpen((o) => !o)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      border: '1.5px solid #dce2ee',
                      borderRadius: 8,
                      padding: '7px 11px',
                      background: '#fff',
                      fontSize: 13,
                      color: selectedPt ? '#1a2347' : '#9aa3b5',
                      fontWeight: selectedPt ? 600 : 400,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {selectedPt ? selectedPt.title : '— No specific task —'}
                    </span>
                    <ChevronDown size={14} color="#9aa3b5" />
                  </button>

                  {ptDropdownOpen && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 4px)',
                        left: 0,
                        right: 0,
                        zIndex: 50,
                        background: '#fff',
                        border: '1.5px solid #dce2ee',
                        borderRadius: 10,
                        boxShadow: '0 10px 28px rgba(15,23,42,0.14)',
                        maxHeight: 240,
                        overflowY: 'auto',
                      }}
                    >
                      <div
                        onClick={() => handleSelectProjectTask(null)}
                        style={{
                          padding: '9px 12px',
                          cursor: 'pointer',
                          fontSize: 12.5,
                          color: '#9aa3b5',
                          fontStyle: 'italic',
                          borderBottom: '1px solid #f0f2f8',
                        }}
                      >
                        — No specific task —
                      </div>
                      {ptAvailable.map((pt) => {
                        const metaParts = [];
                        if (pt.assignedToName) metaParts.push(pt.assignedToName);
                        if (pt.startDate) metaParts.push(`Start ${fmtShort(pt.startDate)}`);
                        if (pt.dueDate) metaParts.push(`Due ${fmtShort(pt.dueDate)}`);
                        if (pt.estimatedHour || pt.estimatedMin) {
                          metaParts.push(`Est ${pt.estimatedHour || 0}h ${pt.estimatedMin || 0}m`);
                        }
                        const isFuture = pt.startDate && dateAdded && pt.startDate > dateAdded;
                        return (
                          <div
                            key={pt.id}
                            onClick={() => handleSelectProjectTask(pt)}
                            style={{
                              padding: '9px 12px',
                              cursor: 'pointer',
                              borderBottom: '1px solid #f4f6fb',
                              background: String(projectTaskId) === String(pt.id) ? '#eef2ff' : '#fff',
                            }}
                          >
                            <div style={{ fontSize: 13, fontWeight: 600, color: '#1a2347' }}>{pt.title}</div>
                            <div style={{ fontSize: 11, color: isFuture ? '#b45309' : '#6b7591', marginTop: 2 }}>
                              {isFuture ? 'Future task · ' : ''}
                              {metaParts.join(' · ') || 'No details set'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}

              {!editingTask && (
                <div className="et-field" style={{ flex: '0 0 auto' }}>
                  <label>Schedule Date</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <button
                      type="button"
                      className="et-month-btn"
                      onClick={() => setDateAdded((d) => shiftIso(d, -1))}
                      title="Previous day"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <input
                      type="date"
                      value={dateAdded}
                      onChange={(e) => setDateAdded(e.target.value)}
                      style={{ width: 145 }}
                      required
                    />
                    <button
                      type="button"
                      className="et-month-btn"
                      onClick={() => setDateAdded((d) => shiftIso(d, 1))}
                      title="Next day"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {projectId && ptClaimed.length > 0 && (
              <div style={{ background: '#f8fafc', border: '1px solid #e4e9f2', borderRadius: 8, padding: '8px 11px' }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', color: '#6b7591', marginBottom: 5 }}>
                  Already claimed for this date
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {ptClaimed.map((c) => (
                    <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#475569' }}>
                      <strong style={{ color: '#1a2347', flex: 1 }}>{c.title}</strong>
                      <span><UserCheck size={11} /> {c.claimedByName}</span>
                      <span><Calendar size={11} /> {fmtShort(c.logDate)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="et-field">
              <label>Description *</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What's the task?"
                required
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '0.8fr 0.8fr 1.6fr', gap: 12 }}>
              <div className="et-field">
                <label>Hour *</label>
                <select value={hour} onChange={(e) => setHour(e.target.value)}>
                  {Array.from({ length: 9 }, (_, h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>
              <div className="et-field">
                <label>Minute *</label>
                <input type="number" min={0} max={59} value={min} onChange={(e) => setMin(e.target.value)} required />
              </div>
              <div className="et-field">
                <label>Priority *</label>
                <div style={{ display: 'flex', gap: 10, paddingTop: 6 }}>
                  {[
                    [1, 'Low'],
                    [2, 'Medium'],
                    [3, 'High'],
                  ].map(([val, lbl]) => (
                    <label key={val} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, textTransform: 'none', cursor: 'pointer', color: '#2d3650' }}>
                      <input
                        type="radio"
                        name="priority"
                        checked={Number(priority) === val}
                        onChange={() => setPriority(val)}
                        style={{ width: 'auto' }}
                      />
                      {lbl}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {!editingTask && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: '#2d3650', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={repeatTask}
                    onChange={(e) => setRepeatTask(e.target.checked)}
                  />
                  Repeat this task
                </label>
                {repeatTask && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 12, color: '#6b7591' }}>Repeat for days:</span>
                    <select
                      value={repeatDays}
                      onChange={(e) => setRepeatDays(e.target.value)}
                      style={{ border: '1.5px solid #dce2ee', borderRadius: 8, padding: '4px 10px', fontSize: 12.5 }}
                    >
                      {Array.from({ length: 10 }, (_, i) => (
                        <option key={i + 1} value={i + 1}>{i + 1} day{i === 0 ? '' : 's'}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="et-modal-footer">
            <button type="button" className="et-btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="et-btn-primary" disabled={saving}>
              <Check size={14} /> {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
