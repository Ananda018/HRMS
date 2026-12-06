import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Send, X, Lock } from 'lucide-react';
import { projectService } from '../../../services/projectService';
import { effortService } from '../../../services/effortService';
import '../Projects/projects.css';

export function BookEffortModal({ open, onClose, onSuccess, initialTask = null, defaultDate }) {
  const { projects, effortTypes, workStatuses } = useSelector((s) => s.masters);

  const [projectId, setProjectId] = useState('');
  const [projectTaskId, setProjectTaskId] = useState('');
  const [projectTasks, setProjectTasks] = useState([]);
  const [bookingInfo, setBookingInfo] = useState(null);
  const [dateAdded, setDateAdded] = useState('');
  const [hour, setHour] = useState('0');
  const [min, setMin] = useState('0');
  const [effortTypeId, setEffortTypeId] = useState('');
  const [workStatusId, setWorkStatusId] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const isLockedFromTask = Boolean(initialTask?.id);

  useEffect(() => {
    if (!open) return;
    setError('');
    const today = new Date().toISOString().slice(0, 10);
    if (initialTask) {
      const estMins = Number(initialTask.estimateMinutes || 0);
      setProjectId(initialTask.projectId ? String(initialTask.projectId) : '');
      setProjectTaskId(initialTask.projectTaskId ? String(initialTask.projectTaskId) : '');
      setDateAdded(initialTask.taskDate || defaultDate || today);
      setHour(String(Math.min(24, Math.floor(estMins / 60))));
      setMin(String(estMins % 60));
      setDescription(initialTask.title || '');
    } else {
      setProjectId('');
      setProjectTaskId('');
      setDateAdded(defaultDate || today);
      setHour('1');
      setMin('0');
      setDescription('');
    }
    setEffortTypeId('');
    setWorkStatusId('');
    setBookingInfo(null);
    setProjectTasks([]);
  }, [open, initialTask, defaultDate]);

  useEffect(() => {
    if (!open || !projectId) {
      setBookingInfo(null);
      setProjectTasks([]);
      return;
    }
    let active = true;
    projectService.getBookingInfo(projectId).then((res) => {
      if (active) setBookingInfo(res.data);
    }).catch(() => {});

    if (!isLockedFromTask) {
      projectService
        .getTasksForDropdown(projectId, { asOf: dateAdded || undefined })
        .then((res) => {
          if (active) setProjectTasks(res.data?.available || []);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [open, projectId, dateAdded, isLockedFromTask]);

  if (!open) return null;

  const handleSelectProjectTask = (ptId) => {
    setProjectTaskId(ptId);
    const chosen = projectTasks.find((t) => String(t.id) === String(ptId));
    if (chosen) {
      setDescription(chosen.title);
      if (chosen.estimatedHour !== null && chosen.estimatedHour !== undefined) {
        setHour(String(Math.min(24, Number(chosen.estimatedHour))));
      }
      if (chosen.estimatedMin !== null && chosen.estimatedMin !== undefined) {
        setMin(String(Number(chosen.estimatedMin)));
      }
    }
  };

  const handleWorkStatusChange = (wsId) => {
    setWorkStatusId(wsId);
    const ws = workStatuses.find((w) => String(w.id) === String(wsId));
    const upper = String(ws?.name || '').trim().toUpperCase();
    if (upper === 'NOT ATTEND' || upper === 'NOT ATTENDED') {
      setHour('0');
      setMin('0');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await effortService.bookEffort({
        taskId: initialTask?.id || null,
        userId: initialTask?.assignedTo || null,
        projectId: projectId ? Number(projectId) : null,
        projectTaskId: projectTaskId ? Number(projectTaskId) : null,
        effortTypeId: Number(effortTypeId),
        workStatusId: Number(workStatusId),
        dateAdded,
        hour: Number(hour || 0),
        min: Number(min || 0),
        description,
        priority: initialTask?.priority || 3,
      });
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const selectedWs = workStatuses.find((w) => String(w.id) === String(workStatusId));

  return (
    <div className="et-modal-overlay" onClick={onClose}>
      <div className="et-modal-card" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
        <div className="et-modal-header">
          <h3><Send size={16} color="#4154f1" /> Effort Booking {initialTask?.assigneeName ? `— ${initialTask.assigneeName}` : ''}</h3>
          <button type="button" className="et-icon-btn" onClick={onClose}><X size={15} /></button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="et-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            {error && <div className="alert alert-danger">{error}</div>}

            <div className="et-field">
              <label>
                Project {isLockedFromTask && <Lock size={11} style={{ marginLeft: 4 }} />}
              </label>
              <select
                value={projectId}
                disabled={isLockedFromTask && Boolean(initialTask?.projectId)}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setProjectTaskId('');
                }}
              >
                <option value="">{isLockedFromTask ? 'No Project Linked' : 'Select Project (Optional)'}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}{p.clientName ? ` (${p.clientName})` : ''} — {p.statusName}
                  </option>
                ))}
              </select>
            </div>

            {bookingInfo && (
              <div className="et-booked-chips">
                <div className="et-booked-chip">
                  <span className="ebc-label">
                    {bookingInfo.projectTimeType === 'Onetime' ? 'Assigned Fixed' : 'Assigned Monthly'}
                  </span>
                  <span className="ebc-value">{bookingInfo.assigned} hr</span>
                </div>
                <div className="et-booked-chip">
                  <span className="ebc-label">Booked (This Month)</span>
                  <span className="ebc-value">{bookingInfo.currentMonthBooking}</span>
                </div>
                <div className="et-booked-chip">
                  <span className="ebc-label">Total Booked</span>
                  <span className="ebc-value">{bookingInfo.totalBooked}</span>
                </div>
              </div>
            )}

            <div className="et-field">
              <label>Project Task (from Project Backlog)</label>
              {isLockedFromTask ? (
                <input
                  readOnly
                  value={initialTask?.projectTaskTitle || '— No specific backlog task —'}
                  style={{ background: '#f5f7fb', color: '#6b7591' }}
                />
              ) : (
                <select
                  value={projectTaskId}
                  disabled={!projectId}
                  onChange={(e) => handleSelectProjectTask(e.target.value)}
                >
                  <option value="">— No specific task —</option>
                  {projectTasks.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.title}{pt.assignedToName ? ` · ${pt.assignedToName}` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.8fr 0.8fr', gap: 10 }}>
              <div className="et-field">
                <label>Date *</label>
                <input
                  type="date"
                  value={dateAdded}
                  readOnly={isLockedFromTask}
                  onChange={(e) => setDateAdded(e.target.value)}
                  required
                />
              </div>
              <div className="et-field">
                <label>Hours *</label>
                <select value={hour} onChange={(e) => setHour(e.target.value)} required>
                  {Array.from({ length: 13 }, (_, i) => (
                    <option key={i} value={i}>{i}</option>
                  ))}
                </select>
              </div>
              <div className="et-field">
                <label>Minutes (0-59) *</label>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={min}
                  onChange={(e) => setMin(e.target.value)}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="et-field">
                <label>Effort Type *</label>
                <select value={effortTypeId} onChange={(e) => setEffortTypeId(e.target.value)} required>
                  <option value="">Select Effort Type</option>
                  {effortTypes.map((et) => (
                    <option key={et.id} value={et.id}>{et.name}</option>
                  ))}
                </select>
                {effortTypes.length === 0 && (
                  <div style={{ fontSize: 11, color: '#b45309', marginTop: 4 }}>
                    No effort types found. Create in Master Settings -&gt; Effort Types.
                  </div>
                )}
              </div>
              <div className="et-field">
                <label>Work Status *</label>
                <select value={workStatusId} onChange={(e) => handleWorkStatusChange(e.target.value)} required>
                  <option value="">Select Work Status</option>
                  {workStatuses.map((ws) => (
                    <option key={ws.id} value={ws.id}>{ws.name}</option>
                  ))}
                </select>
                {workStatuses.length === 0 && (
                  <div style={{ fontSize: 11, color: '#b45309', marginTop: 4 }}>
                    No work statuses found. Create in Master Settings -&gt; Work Status.
                  </div>
                )}
              </div>
            </div>

            {selectedWs?.isReassign && (
              <div style={{ fontSize: 12, color: '#b45309', background: '#fff8e1', border: '1px solid #ffe082', borderRadius: 8, padding: '7px 11px' }}>
                This work status automatically carries the task forward onto the next working day and keeps the Project Backlog item In Progress.
              </div>
            )}

            <div className="et-field">
              <label>Work Description *</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What did you work on?"
                required
              />
            </div>
          </div>

          <div className="et-modal-footer">
            <button type="button" className="et-btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="et-btn-primary" disabled={saving}>
              <Send size={14} /> {saving ? 'Booking...' : 'Book Effort'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
