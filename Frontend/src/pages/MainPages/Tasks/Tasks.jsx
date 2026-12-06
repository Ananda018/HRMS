import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Plus,
  Search,
  List,
  Kanban,
  Calendar as CalendarIcon,
  Check,
  MessageSquare,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Clock,
} from 'lucide-react';
import {
  clearTasksError,
  createTasks,
  deleteTask,
  fetchTaskWorkspace,
  fetchTaskBoard,
  fetchTaskCalendar,
} from '../../../features/tasks/tasksSlice';
import { TaskComposerModal } from './TaskComposerModal';
import { TaskDetailModal } from './TaskDetailModal';
import { TaskAssignBoard } from './TaskAssignBoard';
import { localDate } from './taskUtils';
import './tasks.css';

const FILTER_TABS = [
  { key: 'ongoing', label: 'All pending' },
  { key: 'approval', label: 'Pending approval' },
  { key: 'overdue', label: 'Needs attention' },
  { key: 'today', label: 'Today' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'notdone', label: 'Not done' },
  { key: 'closed', label: 'Closed' },
];

function initialsOf(name = '') {
  return (
    String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'U'
  );
}

function shiftMonth(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function Tasks() {
  const dispatch = useDispatch();
  const { user: currentUser } = useSelector((state) => state.auth);
  const {
    items: tasks,
    counts,
    assignees,
    permissions,
    board,
    calendar,
    loading,
    saving,
    error,
  } = useSelector((state) => state.tasks);

  const initial = useMemo(() => new URLSearchParams(window.location.search), []);
  const [mode, setMode] = useState(initial.get('mode') === 'classic' ? 'classic' : 'advanced');
  const [view, setView] = useState('list');
  const [activeFilter, setActiveFilter] = useState('ongoing');
  const [scope, setScope] = useState('all');
  const [groupBy, setGroupBy] = useState('none');
  const [search, setSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [calendarMonth, setCalendarMonth] = useState(() => localDate().slice(0, 7));

  const [composerOpen, setComposerOpen] = useState(initial.get('new') === '1');
  const [activeTask, setActiveTask] = useState(null);
  const [notice, setNotice] = useState('');

  const loadCurrentView = useCallback(() => {
    if (mode !== 'classic') return;
    const base = {
      userId: selectedUserId || undefined,
      search: search.trim() || undefined,
      scope,
    };
    dispatch(fetchTaskWorkspace({ ...base, filter: activeFilter }));
    if (view === 'board') dispatch(fetchTaskBoard(base));
    if (view === 'calendar') dispatch(fetchTaskCalendar({ ...base, month: calendarMonth }));
  }, [mode, dispatch, selectedUserId, search, scope, activeFilter, view, calendarMonth]);

  useEffect(() => {
    const timer = setTimeout(loadCurrentView, 160);
    return () => clearTimeout(timer);
  }, [loadCurrentView]);

  const handleCreate = async (payload) => {
    dispatch(clearTasksError());
    setNotice('');
    const res = await dispatch(createTasks(payload));
    if (createTasks.fulfilled.match(res)) {
      setNotice(res.payload?.message || 'Task created.');
      loadCurrentView();
      return true;
    }
    return false;
  };

  const handleDelete = async (task) => {
    if (!window.confirm('Delete this task?')) return;
    dispatch(clearTasksError());
    setNotice('');
    const res = await dispatch(deleteTask(task.id));
    if (deleteTask.fulfilled.match(res)) {
      setNotice('Task deleted.');
      loadCurrentView();
    }
  };

  const groupedTasks = useMemo(() => {
    if (groupBy === 'none') {
      return [{ key: 'all', label: null, items: tasks }];
    }
    const groups = new Map();
    for (const t of tasks) {
      let key;
      let label;
      if (groupBy === 'person') {
        key = `person-${t.assignedTo}`;
        label = t.assigneeName || 'Employee';
      } else if (groupBy === 'assigned') {
        key = t.taskDate || 'unknown';
        label = `Assigned ${t.taskDate}`;
      } else {
        key = t.dueDate || 'unknown';
        label = `Due ${t.dueDate}`;
      }
      if (!groups.has(key)) groups.set(key, { key, label, items: [] });
      groups.get(key).items.push(t);
    }
    return [...groups.values()];
  }, [tasks, groupBy]);

  const calendarCells = useMemo(() => {
    const ym = calendar.month || calendarMonth;
    const [year, month] = ym.split('-').map(Number);
    const first = new Date(Date.UTC(year, month - 1, 1));
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const startOffset = (first.getUTCDay() + 6) % 7;

    const byDate = new Map();
    for (const t of calendar.tasks || []) {
      if (!byDate.has(t.dueDate)) byDate.set(t.dueDate, []);
      byDate.get(t.dueDate).push(t);
    }

    const cells = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ empty: true, key: `pad-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        empty: false,
        key: dateStr,
        day: d,
        dateStr,
        tasks: byDate.get(dateStr) || [],
      });
    }
    return cells;
  }, [calendar, calendarMonth]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    if (nextMode === 'advanced') {
      window.history.replaceState(null, '', window.location.pathname);
    } else {
      window.history.replaceState(null, '', `${window.location.pathname}?mode=classic`);
    }
  };

  if (mode === 'advanced') {
    return (
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div className="pagetitle" style={{ margin: 0 }}>
            <h1 style={{ margin: 0 }}>Task Assign</h1>
            <nav>
              <ol className="breadcrumb" style={{ marginBottom: 0 }}>
                <li className="breadcrumb-item">Home</li>
                <li className="breadcrumb-item">Task Management</li>
                <li className="breadcrumb-item active">Task Assign</li>
              </ol>
            </nav>
          </div>
          <div
            aria-label="Task view mode"
            style={{
              display: 'inline-flex',
              padding: 4,
              border: '1px solid #d8dfec',
              borderRadius: 10,
              background: '#fff',
              boxShadow: '0 3px 10px rgba(29,45,87,.05)',
            }}
          >
            <button
              type="button"
              onClick={() => switchMode('classic')}
              style={{
                minWidth: 92,
                padding: '7px 16px',
                borderRadius: 7,
                border: 'none',
                background: 'transparent',
                color: '#69738b',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Classic
            </button>
            <button
              type="button"
              onClick={() => switchMode('advanced')}
              style={{
                minWidth: 92,
                padding: '7px 16px',
                borderRadius: 7,
                border: 'none',
                background: '#4154f1',
                color: '#fff',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 3px 8px rgba(65,84,241,.24)',
              }}
            >
              Advanced
            </button>
          </div>
        </div>
        <TaskAssignBoard />
      </div>
    );
  }

  return (
    <div className="classic-task-page">
      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="alert-success" role="status">
          {notice}
        </div>
      )}

      <div className="classic-ref-head">
        <div className="classic-ref-title">
          <h1>
            Tasks <span>{counts[activeFilter] || 0}</span>
          </h1>
          <p>One-off and repeating tasks across your team</p>
        </div>
        <div className="classic-ref-actions" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            aria-label="Task view mode"
            style={{
              display: 'inline-flex',
              padding: 4,
              border: '1px solid #d8dfec',
              borderRadius: 10,
              background: '#fff',
            }}
          >
            <button
              type="button"
              onClick={() => switchMode('classic')}
              style={{
                minWidth: 84,
                padding: '5px 12px',
                borderRadius: 7,
                border: 'none',
                background: '#4154f1',
                color: '#fff',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Classic
            </button>
            <button
              type="button"
              onClick={() => switchMode('advanced')}
              style={{
                minWidth: 84,
                padding: '5px 12px',
                borderRadius: 7,
                border: 'none',
                background: 'transparent',
                color: '#69738b',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Advanced
            </button>
          </div>
          {permissions.canCreate && (
            <button
              type="button"
              className="classic-new-btn"
              onClick={() => {
                dispatch(clearTasksError());
                setComposerOpen(true);
              }}
            >
              <Plus size={14} /> New Task
            </button>
          )}
        </div>
      </div>

      <div className="classic-ref-toolbar">
        <div className="classic-view-tabs" role="tablist" aria-label="Task views">
          <button
            type="button"
            role="tab"
            aria-selected={view === 'list'}
            className={view === 'list' ? 'active' : ''}
            onClick={() => setView('list')}
          >
            <List size={14} /> List
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'board'}
            className={view === 'board' ? 'active' : ''}
            onClick={() => setView('board')}
          >
            <Kanban size={14} /> Board
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'calendar'}
            className={view === 'calendar' ? 'active' : ''}
            onClick={() => setView('calendar')}
          >
            <CalendarIcon size={14} /> Calendar
          </button>
        </div>

        <div className="classic-search-box" style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
          <Search size={14} color="#9aa3b5" />
          <input
            type="text"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ border: '1px solid #dce2ee', borderRadius: 8, padding: '6px 10px', fontSize: 12.5 }}
          />
        </div>
      </div>

      <div className="classic-body">
        <aside className="classic-sidebar">
          <div className="classic-nav-label">Task Views</div>
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`classic-filter${activeFilter === tab.key && view === 'list' ? ' active' : ''}`}
              onClick={() => {
                setActiveFilter(tab.key);
                setView('list');
              }}
            >
              <span>{tab.label}</span>
              <span className="classic-filter-count">{counts[tab.key] ?? 0}</span>
            </button>
          ))}

          <div
            style={{
              borderTop: '1px solid #eef0f6',
              margin: '12px 0',
              paddingTop: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <select
              className="form-select"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              style={{ fontSize: 12, padding: '7px 10px' }}
            >
              <option value="all">All visible</option>
              <option value="mine">Assigned to me</option>
              <option value="byme">Assigned by me</option>
            </select>

            {assignees.length > 1 && (
              <select
                className="form-select"
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                style={{ fontSize: 12, padding: '7px 10px' }}
              >
                <option value="">All employees</option>
                {assignees.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            )}

            {view === 'list' && (
              <select
                className="form-select"
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value)}
                style={{ fontSize: 12, padding: '7px 10px' }}
              >
                <option value="none">Group: None</option>
                <option value="due">Group: Due Date</option>
                <option value="assigned">Group: Given Date</option>
                <option value="person">Group: Employee</option>
              </select>
            )}
          </div>
        </aside>

        <div className="classic-content">
          {view === 'list' && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: 14 }}>
                <strong style={{ fontSize: 15, color: '#18142f' }}>
                  {FILTER_TABS.find((t) => t.key === activeFilter)?.label || 'Tasks'}
                </strong>
                <span
                  style={{
                    marginLeft: 8,
                    padding: '2px 8px',
                    borderRadius: 20,
                    background: '#ecebf3',
                    color: '#6b7591',
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  {tasks.length}
                </span>
              </div>

              {loading ? (
                <div style={{ color: '#9aa3b5', padding: 24, textAlign: 'center' }}>
                  Loading tasks...
                </div>
              ) : tasks.length === 0 ? (
                <div
                  style={{
                    padding: 48,
                    textAlign: 'center',
                    color: '#9aa3b5',
                    border: '1px dashed #dce2ee',
                    borderRadius: 12,
                    background: '#ffffff',
                  }}
                >
                  No tasks in this view.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {groupedTasks.map((grp) => (
                    <div key={grp.key} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {grp.label && (
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#6b7591' }}>
                          {grp.label} ({grp.items.length})
                        </div>
                      )}

                      {grp.items.map((task) => (
                        <div
                          key={task.id}
                          className={`classic-task-card${task.isOverdue ? ' is-overdue' : ''}${
                            task.isUrgent ? ' is-urgent' : ''
                          }`}
                        >
                          <div className="classic-task-person" title={task.assigneeName}>
                            {initialsOf(task.assigneeName)}
                          </div>

                          <div style={{ minWidth: 0 }}>
                            <button
                              type="button"
                              onClick={() => setActiveTask(task)}
                              style={{
                                border: 0,
                                background: 'transparent',
                                padding: 0,
                                textAlign: 'left',
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                              }}
                            >
                              <h3
                                style={{
                                  margin: '0 0 6px',
                                  fontSize: 14,
                                  fontWeight: 700,
                                  color: '#18142f',
                                }}
                              >
                                {task.projectName ? `[${task.projectName}] ` : ''}
                                {task.title}
                              </h3>
                            </button>

                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                              <span className="classic-task-chip">{task.assigneeName}</span>
                              <span className={`classic-task-chip${task.isOverdue ? ' overdue' : ''}`}>
                                Due {task.dueDate}
                                {task.dueTime ? ` · ${task.dueTime}` : ''}
                              </span>
                              {task.isUrgent && (
                                <span className="classic-task-chip urgent">Urgent</span>
                              )}
                              {task.estimateMinutes > 0 && (
                                <span className="classic-task-chip">
                                  <Clock size={11} /> {task.estimateMinutes}m
                                </span>
                              )}
                              {task.status === 'waiting_approval' && (
                                <span className="classic-task-chip waiting">Pending Approval</span>
                              )}
                              {task.status === 'completed' && (
                                <span className="classic-task-chip done">Completed</span>
                              )}
                              {task.status === 'not_done' && (
                                <span className="classic-task-chip overdue">Not Done</span>
                              )}
                              {task.status === 'closed' && (
                                <span className="classic-task-chip">Closed</span>
                              )}
                              <button
                                type="button"
                                onClick={() => setActiveTask(task)}
                                className="classic-task-chip"
                                style={{ border: 0, cursor: 'pointer' }}
                              >
                                <MessageSquare size={11} /> {task.commentsCount}
                              </button>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            {task.canComplete && (
                              <button
                                type="button"
                                className="classic-new-btn"
                                style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                                onClick={() => setActiveTask(task)}
                              >
                                <Check size={13} /> Complete
                              </button>
                            )}
                            {task.canReview && (
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{ padding: '6px 10px', fontSize: 12 }}
                                onClick={() => setActiveTask(task)}
                              >
                                Review
                              </button>
                            )}
                            {task.canDelete && (
                              <button
                                type="button"
                                title="Delete task"
                                onClick={() => handleDelete(task)}
                                style={{
                                  width: 30,
                                  height: 30,
                                  borderRadius: 7,
                                  border: '1px solid #fecaca',
                                  background: '#fff5f5',
                                  color: '#dc2626',
                                  cursor: 'pointer',
                                  display: 'grid',
                                  placeItems: 'center',
                                }}
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {view === 'board' && (
            <div className="classic-board-grid">
              {[
                { key: 'todo', title: 'To Do', items: board.todo || [] },
                { key: 'upcoming', title: 'Upcoming', items: board.upcoming || [] },
                { key: 'approval', title: 'Waiting Approval', items: board.approval || [] },
                { key: 'done', title: 'Done', items: board.done || [] },
              ].map((col) => (
                <div key={col.key} className="classic-board-col">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 13, color: '#1a2347' }}>{col.title}</strong>
                    <span className="badge badge-neutral">{col.items.length}</span>
                  </div>

                  {col.items.length === 0 ? (
                    <div style={{ fontSize: 12, color: '#9aa3b5', padding: '12px 0' }}>Empty</div>
                  ) : (
                    col.items.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTask(t)}
                        style={{
                          textAlign: 'left',
                          padding: 10,
                          borderRadius: 9,
                          border: '1px solid #e4e9f2',
                          background: '#fafbff',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 12.5, color: '#1a2347', marginBottom: 4 }}>
                          {t.projectName ? `[${t.projectName}] ` : ''}
                          {t.title}
                        </div>
                        <div style={{ fontSize: 11, color: '#6b7591' }}>
                          {t.assigneeName} &middot; {t.dueDate}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              ))}
            </div>
          )}

          {view === 'calendar' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <strong style={{ fontSize: 15, color: '#18142f' }}>
                  {calendar.month || calendarMonth}
                </strong>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: '6px 10px' }}
                    onClick={() => setCalendarMonth((m) => shiftMonth(m, -1))}
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: '6px 10px' }}
                    onClick={() => setCalendarMonth((m) => shiftMonth(m, 1))}
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>

              <div className="classic-calendar-grid">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d} className="classic-cal-head">
                    {d}
                  </div>
                ))}
                {calendarCells.map((cell) =>
                  cell.empty ? (
                    <div key={cell.key} className="classic-cal-cell" style={{ background: '#fafbfd' }} />
                  ) : (
                    <div key={cell.key} className="classic-cal-cell">
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#6b7591' }}>{cell.day}</div>
                      {cell.tasks.slice(0, 3).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setActiveTask(t)}
                          style={{
                            border: 0,
                            borderRadius: 5,
                            padding: '3px 6px',
                            fontSize: 10.5,
                            fontWeight: 600,
                            textAlign: 'left',
                            background: t.status === 'completed' ? '#ecfdf5' : '#e9f7f2',
                            color: t.status === 'completed' ? '#16a34a' : '#078768',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            cursor: 'pointer',
                          }}
                          title={`${t.title} (${t.assigneeName})`}
                        >
                          {t.title}
                        </button>
                      ))}
                      {cell.tasks.length > 3 && (
                        <span style={{ fontSize: 10, color: '#6b7591' }}>
                          +{cell.tasks.length - 3} more
                        </span>
                      )}
                    </div>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <TaskComposerModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        onSubmit={handleCreate}
        assignees={assignees}
        currentUserId={currentUser?.id}
        canAssignOthers={permissions.canAssignOthers}
        saving={saving}
        error={error}
        companyName={currentUser?.companyName || ''}
      />

      <TaskDetailModal
        task={activeTask}
        onClose={() => setActiveTask(null)}
        onUpdated={loadCurrentView}
      />
    </div>
  );
}
