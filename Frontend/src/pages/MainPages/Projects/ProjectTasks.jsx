import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  User,
  Calendar,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { projectService } from '../../../services/projectService';
import { fetchTeamData } from '../../../features/employees/employeesSlice';
import './projects.css';

const STATUS_META = {
  1: { label: 'Pending', bg: '#f1f3f5', bd: '#dee2e6', tx: '#6c757d' },
  2: { label: 'In Progress', bg: '#fff8e1', bd: '#ffe082', tx: '#e65100' },
  3: { label: 'Done', bg: '#ecfdf5', bd: '#bbf7d0', tx: '#16a34a' },
};

const emptyForm = {
  title: '',
  description: '',
  startDate: '',
  dueDate: '',
  estimatedHour: '',
  estimatedMin: '',
  assignedTo: '',
  isRecurring: false,
};

export function ProjectTasks() {
  const { projectId } = useParams();
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const { users } = useSelector((s) => s.employees);

  const perms = user?.permissions?.project_tasks || [];
  const isSA = user?.roleName === 'SUPER ADMIN';
  const canCreate = isSA || perms.includes('create');
  const canEdit = isSA || perms.includes('edit');
  const canDelete = isSA || perms.includes('delete');

  const [monthParam, setMonthParam] = useState('');
  const [data, setData] = useState({ project: null, month: null, tasks: [], taskActivityMap: {} });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async (targetMonth = monthParam) => {
    setLoading(true);
    setError('');
    try {
      const res = await projectService.listProjectTasks(projectId, targetMonth || undefined);
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    dispatch(fetchTeamData());
  }, [dispatch]);

  useEffect(() => {
    load(monthParam);
  }, [projectId, monthParam]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = {
        title: form.title,
        description: form.description || null,
        startDate: form.startDate || null,
        dueDate: form.dueDate || null,
        estimatedHour: form.estimatedHour !== '' ? Number(form.estimatedHour) : null,
        estimatedMin: form.estimatedMin !== '' ? Number(form.estimatedMin) : null,
        assignedTo: form.assignedTo ? Number(form.assignedTo) : null,
        isRecurring: Boolean(form.isRecurring),
      };
      if (editingId) {
        await projectService.updateProjectTask(editingId, payload);
        setNotice('Task updated.');
      } else {
        await projectService.createProjectTask(projectId, payload);
        setNotice('Task added to the project backlog.');
      }
      setEditingId(null);
      setForm(emptyForm);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (t) => {
    setEditingId(t.id);
    setForm({
      title: t.title || '',
      description: t.description || '',
      startDate: t.startDate || '',
      dueDate: t.dueDate || '',
      estimatedHour: t.estimatedHour ?? '',
      estimatedMin: t.estimatedMin ?? '',
      assignedTo: t.assignedTo ? String(t.assignedTo) : '',
      isRecurring: Boolean(t.isRecurring),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (t) => {
    if (!window.confirm(`Remove "${t.title}" from this project?`)) return;
    try {
      await projectService.deleteProjectTask(t.id);
      setNotice('Task removed.');
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="et-page">
      <div className="pagetitle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h1>Project Task List</h1>
          <nav>
            <ol className="breadcrumb">
              <li className="breadcrumb-item">Home</li>
              <li className="breadcrumb-item"><Link to="/projects">Projects</Link></li>
              <li className="breadcrumb-item active">{data.project?.name || 'Loading...'}</li>
            </ol>
          </nav>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link to={`/project-task-board?projectId=${projectId}`} className="et-btn-secondary">
            View Board
          </Link>
          <Link to="/projects" className="et-btn-secondary">
            <ArrowLeft size={14} /> Back to Projects
          </Link>
        </div>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="et-card">
        <div className="et-card-head">
          <div>
            <h5 className="et-head-title">
              <span className="et-head-icon"><ListChecks size={16} /></span>
              {data.project?.name || 'Project'} — Backlog Tasks
            </h5>
            <div style={{ fontSize: 12, color: '#6b7591', marginTop: 4 }}>
              Define the task backlog here. Staff select these tasks from the Project Task dropdown in Task Assign & Book Effort instead of typing daily tasks manually.
            </div>
          </div>
        </div>

        <div style={{ padding: 18 }}>
          {(canCreate || (canEdit && editingId)) && (
            <form
              onSubmit={handleSubmit}
              style={{
                background: '#f7f9fc',
                border: '1px solid #e4e9f2',
                borderRadius: 12,
                padding: 16,
                marginBottom: 18,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 700, color: '#1a2347', marginBottom: 12 }}>
                {editingId ? 'Edit Backlog Task' : 'Add Task to Project Backlog'}
              </div>
              <div className="et-form-grid">
                <div className="et-field" style={{ gridColumn: 'span 2' }}>
                  <label>Task Title *</label>
                  <input
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Design homepage wireframe"
                    required
                  />
                </div>
                <div className="et-field">
                  <label>Assigned To (Optional)</label>
                  <select value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}>
                    <option value="">— Any Member —</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>
                <div className="et-field">
                  <label>Start Date</label>
                  <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                </div>
                <div className="et-field">
                  <label>Due Date</label>
                  <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div className="et-field">
                    <label>Est. Hours</label>
                    <input type="number" min={0} value={form.estimatedHour} onChange={(e) => setForm({ ...form, estimatedHour: e.target.value })} />
                  </div>
                  <div className="et-field">
                    <label>Est. Mins</label>
                    <input type="number" min={0} max={59} value={form.estimatedMin} onChange={(e) => setForm({ ...form, estimatedMin: e.target.value })} />
                  </div>
                </div>
                <div className="et-field" style={{ gridColumn: '1 / -1' }}>
                  <label>Description</label>
                  <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, flexWrap: 'wrap', gap: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: '#5f6b85', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={form.isRecurring}
                    onChange={(e) => setForm({ ...form, isRecurring: e.target.checked })}
                  />
                  Recurring monthly (auto-clones next month copy when completed)
                </label>

                <div style={{ display: 'flex', gap: 8 }}>
                  {editingId && (
                    <button
                      type="button"
                      className="et-btn-secondary"
                      onClick={() => {
                        setEditingId(null);
                        setForm(emptyForm);
                      }}
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button type="submit" className="et-btn-primary" disabled={saving}>
                    <Plus size={14} /> {saving ? 'Saving...' : editingId ? 'Update Task' : 'Add to Backlog'}
                  </button>
                </div>
              </div>
            </form>
          )}

          {data.month && (
            <div className="et-month-nav" style={{ marginBottom: 16 }}>
              <button type="button" className="et-month-btn" onClick={() => setMonthParam(data.month.prevMonth)}>
                <ChevronLeft size={16} />
              </button>
              <span style={{ fontSize: 14, fontWeight: 700, minWidth: 130, textAlign: 'center', color: '#1a2347' }}>
                {data.month.label}
              </span>
              <button type="button" className="et-month-btn" onClick={() => setMonthParam(data.month.nextMonth)}>
                <ChevronRight size={16} />
              </button>
              {!data.month.isCurrent && (
                <button
                  type="button"
                  className="et-pill et-pill-blue"
                  style={{ cursor: 'pointer' }}
                  onClick={() => setMonthParam('')}
                >
                  Back to this month
                </button>
              )}
              <span style={{ marginLeft: 'auto', fontSize: 12, color: '#6b7591' }}>
                Undated tasks always appear across every month.
              </span>
            </div>
          )}

          {loading ? (
            <div style={{ textAlign: 'center', padding: 30 }}>Loading backlog...</div>
          ) : data.tasks.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: '#9aa3b5' }}>
              No backlog tasks for {data.month?.label || 'this month'}.
            </div>
          ) : (
            <div>
              {data.tasks.map((t) => {
                const st = STATUS_META[t.status] || STATUS_META[1];
                const act = data.taskActivityMap?.[t.id];
                const isOverdue = t.dueDate && t.status !== 3 && t.dueDate < todayIso;
                return (
                  <div
                    key={t.id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 12,
                      padding: '13px 6px',
                      borderBottom: '1px solid #f0f2f8',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 240 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 14, fontWeight: 700, color: '#1a2347' }}>{t.title}</span>
                        <span
                          className="et-pill"
                          style={{ background: st.bg, borderColor: st.bd, color: st.tx }}
                        >
                          {st.label}
                        </span>
                        {t.isRecurring && (
                          <span className="et-pill et-pill-blue">
                            <RefreshCw size={10} /> Recurring
                          </span>
                        )}
                      </div>
                      {t.description && (
                        <div style={{ fontSize: 12.5, color: '#6b7591', marginTop: 4 }}>{t.description}</div>
                      )}
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 7 }}>
                        {t.assignedToName && (
                          <span className="et-pill et-pill-gray"><User size={11} /> {t.assignedToName}</span>
                        )}
                        {t.startDate && (
                          <span className="et-pill et-pill-gray"><Calendar size={11} /> Start: {t.startDate}</span>
                        )}
                        {t.dueDate && (
                          <span className={`et-pill ${isOverdue ? 'et-pill-red' : 'et-pill-gray'}`}>
                            {isOverdue && <AlertCircle size={11} />} Due: {t.dueDate}
                          </span>
                        )}
                        {(t.estimatedHour !== null || t.estimatedMin !== null) && (
                          <span className="et-pill et-pill-gray">
                            <Clock size={11} /> Est: {t.estimatedHour || 0}h {t.estimatedMin || 0}m
                          </span>
                        )}
                        {act && (
                          <span className="et-pill et-pill-blue">
                            Logged {act.startedDate} {act.lastDate !== act.startedDate ? `-> ${act.lastDate}` : ''}
                            {act.userName ? ` · Last: ${act.userName}` : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    {(canEdit || canDelete) && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        {canEdit && (
                          <button type="button" className="et-icon-btn" title="Edit task" onClick={() => startEdit(t)}>
                            <Pencil size={14} />
                          </button>
                        )}
                        {canDelete && (
                          <button type="button" className="et-icon-btn danger" title="Remove task" onClick={() => handleDelete(t)}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    )}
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
