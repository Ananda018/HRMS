import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Calendar,
  Clock,
  AlertTriangle,
  Repeat,
  ShieldCheck,
  Users,
  FolderKanban,
} from 'lucide-react';
import { fetchBootstrapMasters } from '../../../features/masters/mastersSlice';
import { projectService } from '../../../services/projectService';
import { TaskDialog } from './TaskDialog';
import { localDate } from './taskUtils';

function addDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const WEEKDAY_OPTIONS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 7, label: 'Sun' },
];

export function TaskComposerModal({
  open,
  onClose,
  onSubmit,
  assignees = [],
  currentUserId,
  canAssignOthers,
  saving,
  error = '',
}) {
  if (!open) return null;
  return (
    <ComposerForm
      onClose={onClose}
      onSubmit={onSubmit}
      assignees={assignees}
      currentUserId={currentUserId}
      canAssignOthers={canAssignOthers}
      saving={saving}
      error={error}
    />
  );
}

function ComposerForm({
  onClose,
  onSubmit,
  assignees,
  currentUserId,
  canAssignOthers,
  saving,
  error,
}) {
  const dispatch = useDispatch();
  const { projects } = useSelector((s) => s.masters);

  const [projectId, setProjectId] = useState('');
  const [projectTaskId, setProjectTaskId] = useState('');
  const [projectTasks, setProjectTasks] = useState([]);

  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [selectedIds, setSelectedIds] = useState(
    canAssignOthers || !currentUserId ? [] : [Number(currentUserId)]
  );
  const [assigneeSearch, setAssigneeSearch] = useState('');
  const [dueDate, setDueDate] = useState(localDate());
  const [dueTime, setDueTime] = useState('');
  const [estimateMinutes, setEstimateMinutes] = useState(0);
  const [priority, setPriority] = useState(2);
  const [approvalMode, setApprovalMode] = useState('none');
  const [approvalUserId, setApprovalUserId] = useState('');
  const [repeatType, setRepeatType] = useState('none');
  const [repeatUntil, setRepeatUntil] = useState(addDays(30));
  const [repeatWeekdays, setRepeatWeekdays] = useState([1, 2, 3, 4, 5]);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    dispatch(fetchBootstrapMasters());
  }, [dispatch]);

  useEffect(() => {
    if (!projectId) {
      setProjectTasks([]);
      return;
    }
    let active = true;
    projectService
      .getTasksForDropdown(projectId, { excludeClaimed: '1', includeFuture: '1', asOf: dueDate })
      .then((res) => {
        if (active) setProjectTasks(res.data?.available || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [projectId, dueDate]);

  const filteredAssignees = useMemo(() => {
    const pool = assignees.filter(
      (a) => canAssignOthers || Number(a.id) === Number(currentUserId)
    );
    const q = assigneeSearch.trim().toLowerCase();
    if (!q) return pool;
    return pool.filter((a) =>
      `${a.name} ${a.departmentName || ''}`.toLowerCase().includes(q)
    );
  }, [assignees, assigneeSearch, canAssignOthers, currentUserId]);

  const toggleAssignee = (id) => {
    const numId = Number(id);
    setSelectedIds((prev) =>
      prev.includes(numId) ? prev.filter((item) => item !== numId) : [...prev, numId]
    );
  };

  const toggleWeekday = (day) => {
    setRepeatWeekdays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    if (!title.trim()) {
      setLocalError('Enter a task title.');
      return;
    }
    if (selectedIds.length === 0) {
      setLocalError('Choose at least one employee.');
      return;
    }
    if (approvalMode === 'specific' && !approvalUserId) {
      setLocalError('Choose a specific approver.');
      return;
    }

    const ok = await onSubmit({
      projectId: projectId ? Number(projectId) : null,
      projectTaskId: projectTaskId ? Number(projectTaskId) : null,
      title: title.trim(),
      details,
      assigneeIds: selectedIds,
      dueDate,
      dueTime,
      estimateMinutes: Number(estimateMinutes) || 0,
      priority: Number(priority),
      approvalMode,
      approvalUserId: approvalMode === 'specific' ? Number(approvalUserId) : null,
      repeatType,
      repeatUntil: repeatType !== 'none' ? repeatUntil : '',
      repeatWeekdays: repeatType === 'weekdays' ? repeatWeekdays : [],
    });

    if (ok) {
      onClose();
    }
  };

  return (
    <TaskDialog title="New task" onClose={saving ? () => {} : onClose}>
      <form
        onSubmit={handleSubmit}
        style={{
          padding: 18,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {(localError || error) && (
          <div className="alert-error" role="alert">
            {localError || error}
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 12,
          }}
        >
          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <FolderKanban size={13} /> Project (Optional)
            </label>
            <select
              className="form-select"
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setProjectTaskId('');
              }}
            >
              <option value="">No project (optional)</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.clientName ? ` (${p.clientName})` : ''}
                </option>
              ))}
            </select>
          </div>

          {projectId && (
            <div className="form-group">
              <label className="form-label">Project Task Backlog</label>
              <select
                className="form-select"
                value={projectTaskId}
                onChange={(e) => {
                  const ptId = e.target.value;
                  setProjectTaskId(ptId);
                  const pt = projectTasks.find((t) => String(t.id) === String(ptId));
                  if (pt) {
                    setTitle(pt.title);
                    if (pt.estimatedHour || pt.estimatedMin) {
                      setEstimateMinutes(
                        Number(pt.estimatedHour || 0) * 60 + Number(pt.estimatedMin || 0)
                      );
                    }
                  }
                }}
              >
                <option value="">— Pick from Project Task list —</option>
                {projectTasks.map((pt) => (
                  <option key={pt.id} value={pt.id}>
                    {pt.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="task-title">
            Task Title
          </label>
          <input
            id="task-title"
            className="form-input"
            required
            maxLength={500}
            placeholder="What needs to be done?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="task-details">
            Details (Optional)
          </label>
          <textarea
            id="task-details"
            className="form-input"
            rows={3}
            maxLength={3000}
            placeholder="Add instructions, checklist, or context..."
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Users size={14} /> Assign To ({selectedIds.length} selected)
          </label>

          {canAssignOthers && (
            <input
              className="form-input"
              placeholder="Search employees..."
              value={assigneeSearch}
              onChange={(e) => setAssigneeSearch(e.target.value)}
              style={{ marginBottom: 6 }}
            />
          )}

          <div
            style={{
              maxHeight: 140,
              overflowY: 'auto',
              border: '1px solid #dce2ee',
              borderRadius: 8,
              padding: 8,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))',
              gap: 6,
            }}
          >
            {filteredAssignees.map((person) => {
              const checked = selectedIds.includes(Number(person.id));
              return (
                <label
                  key={person.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 8px',
                    borderRadius: 6,
                    background: checked ? '#e9f7f2' : '#fafbfc',
                    border: `1px solid ${checked ? '#79c3ae' : '#eceef2'}`,
                    cursor: 'pointer',
                    fontSize: 12,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleAssignee(person.id)}
                  />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {person.name}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: 12,
          }}
        >
          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Calendar size={13} /> Due Date
            </label>
            <input
              type="date"
              className="form-input"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Clock size={13} /> Due Time (Optional)
            </label>
            <input
              type="time"
              className="form-input"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Estimate (Minutes)</label>
            <select
              className="form-select"
              value={estimateMinutes}
              onChange={(e) => setEstimateMinutes(Number(e.target.value))}
            >
              <option value={0}>No estimate</option>
              <option value={15}>15 mins</option>
              <option value={30}>30 mins</option>
              <option value={60}>1 hour</option>
              <option value={120}>2 hours</option>
              <option value={240}>4 hours</option>
              <option value={480}>8 hours</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <AlertTriangle size={13} /> Priority
            </label>
            <select
              className="form-select"
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
            >
              <option value={1}>Low</option>
              <option value={2}>Medium</option>
              <option value={3}>High / Urgent</option>
            </select>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 12,
          }}
        >
          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <ShieldCheck size={13} /> Completion Approval
            </label>
            <select
              className="form-select"
              value={approvalMode}
              onChange={(e) => setApprovalMode(e.target.value)}
            >
              <option value="none">No approval needed</option>
              <option value="any">Reporting Manager / Super Admin</option>
              <option value="specific">Specific Approver</option>
            </select>
          </div>

          {approvalMode === 'specific' && (
            <div className="form-group">
              <label className="form-label">Select Approver</label>
              <select
                className="form-select"
                required
                value={approvalUserId}
                onChange={(e) => setApprovalUserId(e.target.value)}
              >
                <option value="">-- Choose Approver --</option>
                {assignees.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Repeat size={13} /> Repeat
            </label>
            <select
              className="form-select"
              value={repeatType}
              onChange={(e) => setRepeatType(e.target.value)}
            >
              <option value="none">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekdays">Specific weekdays</option>
              <option value="biweekly">Every 2 weeks</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>

          {repeatType !== 'none' && (
            <div className="form-group">
              <label className="form-label">Repeat Until</label>
              <input
                type="date"
                className="form-input"
                required
                min={dueDate}
                value={repeatUntil}
                onChange={(e) => setRepeatUntil(e.target.value)}
              />
            </div>
          )}
        </div>

        {repeatType === 'weekdays' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {WEEKDAY_OPTIONS.map((w) => {
              const active = repeatWeekdays.includes(w.value);
              return (
                <button
                  key={w.value}
                  type="button"
                  onClick={() => toggleWeekday(w.value)}
                  style={{
                    padding: '5px 11px',
                    borderRadius: 6,
                    border: `1px solid ${active ? '#078768' : '#dce2ee'}`,
                    background: active ? '#e9f7f2' : '#ffffff',
                    color: active ? '#078768' : '#4d5752',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {w.label}
                </button>
              );
            })}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 6 }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="classic-new-btn" disabled={saving}>
            {saving ? 'Creating...' : 'Create Task'}
          </button>
        </div>
      </form>
    </TaskDialog>
  );
}
