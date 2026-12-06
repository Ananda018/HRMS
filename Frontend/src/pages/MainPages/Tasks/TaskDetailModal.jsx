import { useEffect, useState } from 'react';
import { TaskDialog } from './TaskDialog';
import { TaskPhotos } from './TaskPhotos';
import { taskService } from '../../../services/taskService';
import { dateLabel, duration, localDate, statusLabel, taskState } from './taskUtils';

export function TaskDetailModal({ task, action = 'detail', onClose, onUpdated }) {
  if (!task) return null;
  return (
    <Detail
      key={`${task.id}-${action}`}
      initialTask={task}
      initialAction={action}
      onClose={onClose}
      onUpdated={onUpdated}
    />
  );
}
function Detail({ initialTask, initialAction, onClose, onUpdated }) {
  const [task, setTask] = useState(initialTask);
  const [action, setAction] = useState(initialAction);
  const [comments, setComments] = useState([]);
  const [photos, setPhotos] = useState([]);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [images, setImages] = useState([]);
  const [note, setNote] = useState('');
  const [comment, setComment] = useState('');
  const [hours, setHours] = useState(Math.floor(task.estimateMinutes / 60));
  const [minutes, setMinutes] = useState(task.estimateMinutes % 60);
  const [rescheduleDate, setRescheduleDate] = useState(localDate());
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    Promise.all([taskService.listComments(task.id), taskService.listImages(task.id)])
      .then(([c, p]) => {
        if (live) {
          setComments(c.data.comments);
          setPhotos(p.data.images);
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [task.id]);
  const perform = async (event, decision) => {
    event?.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      let response;
      if (action === 'complete')
        response = await taskService.completeTask(task.id, {
          note,
          actualMinutes: Number(hours) * 60 + Number(minutes),
          images,
        });
      else if (action === 'close')
        response = await taskService.closeTask(task.id, { reason: note });
      else
        response = await taskService.reviewTask(task.id, {
          decision: decision || 'reject',
          note,
          rescheduleDate,
        });
      setTask(response.data.task);
      onUpdated();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const titles = {
    detail: 'Task details',
    complete: 'Complete task',
    close: 'Close task',
    reject: 'Reject and reschedule',
    gallery: 'Task photos',
  };
  return (
    <TaskDialog
      title={titles[action]}
      onClose={busy ? () => {} : onClose}
      className="task-detail-dialog"
    >
      <div className="task-dialog-body">
        {error && (
          <p className="task-error" role="alert">
            {error}
          </p>
        )}
        <h3>{task.title}</h3>
        <div className="task-detail-meta">
          <span>{task.assigneeName}</span>
          <span>
            Due {dateLabel(task.dueDate)} {task.dueTime}
          </span>
          <span className={`classic-chip classic-state-${taskState(task)}`}>
            {statusLabel(task)}
          </span>
        </div>
        {task.details && <p className="task-detail-description">{task.details}</p>}
        {(action === 'detail' || action === 'gallery' || action === 'complete') && (
          <>
            {loading && <p role="status">Loading task history…</p>}
            <div className="task-gallery">
              {photos.map((photo) => (
                <button
                  type="button"
                  className="task-gallery-photo"
                  key={photo.id}
                  onClick={() => setSelectedPhoto(photo)}
                >
                  <img src={photo.url} alt={`${photo.type} photo`} />
                  <small>
                    {photo.type === 'reference' ? 'Reference photo' : 'Completion proof'}
                  </small>
                </button>
              ))}
            </div>
          </>
        )}
        {selectedPhoto && (
          <div className="task-full-photo">
            <button
              type="button"
              className="classic-modal-cancel"
              onClick={() => setSelectedPhoto(null)}
            >
              Close photo
            </button>
            <img src={selectedPhoto.url} alt={`${selectedPhoto.type} photo enlarged`} />
          </div>
        )}
        {action === 'detail' && (
          <>
            {task.completedAt && (
              <div className="classic-effort-detail">
                <strong>Effort booked</strong>
                <span>
                  {duration(task.actualMinutes)} · {task.completedNote}
                </span>
              </div>
            )}
            {task.reviewNote && (
              <div className="classic-effort-detail">
                <strong>Review</strong>
                <span>{task.reviewNote}</span>
              </div>
            )}
            {task.closeReason && (
              <div className="classic-effort-detail">
                <strong>Closed by {task.closerName}</strong>
                <span>{task.closeReason}</span>
              </div>
            )}
            <div className="task-detail-actions">
              {task.canComplete && (
                <button
                  type="button"
                  className="classic-complete-btn"
                  onClick={() => {
                    setAction('complete');
                    setNote('');
                  }}
                >
                  Complete
                </button>
              )}
              {task.canReview && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    className="classic-complete-btn"
                    onClick={(e) => perform(e, 'approve')}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="classic-outline-btn"
                    onClick={() => setAction('reject')}
                  >
                    Reject and reschedule
                  </button>
                </>
              )}
              {task.canClose && (
                <button
                  type="button"
                  className="classic-outline-btn"
                  onClick={() => {
                    setAction('close');
                    setNote('');
                  }}
                >
                  Close task
                </button>
              )}
            </div>
            <h4>Comments ({comments.length})</h4>
            <div className="task-comments">
              {comments.map((c) => (
                <article key={c.id}>
                  <strong>{c.userName}</strong>
                  <time>{new Date(c.createdAt).toLocaleString()}</time>
                  <p>{c.comment}</p>
                </article>
              ))}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                setBusy(true);
                setError('');
                try {
                  const res = await taskService.addComment(task.id, comment);
                  setComments((previous) => [...previous, res.data.comment]);
                  setComment('');
                  onUpdated();
                } catch (err) {
                  setError(err.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label className="task-form-label">
                Comment
                <textarea
                  required
                  maxLength={2000}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Write a comment…"
                />
              </label>
              <button className="classic-modal-submit" disabled={busy || !comment.trim()}>
                Add comment
              </button>
            </form>
          </>
        )}
        {['complete', 'close', 'reject'].includes(action) && (
          <form onSubmit={perform}>
            {action === 'complete' && (
              <>
                <div className="task-duration-inputs">
                  <label className="task-form-label">
                    Hours
                    <input
                      type="number"
                      min="0"
                      max="999"
                      required
                      value={hours}
                      onChange={(e) => setHours(e.target.value)}
                    />
                  </label>
                  <label className="task-form-label">
                    Minutes
                    <input
                      type="number"
                      min="0"
                      max="59"
                      required
                      value={minutes}
                      onChange={(e) => setMinutes(e.target.value)}
                    />
                  </label>
                </div>
                <TaskPhotos
                  files={images}
                  onChange={setImages}
                  required={task.completionImageRequired}
                />
              </>
            )}
            {action === 'close' && (
              <p>
                This removes the task from active pending lists. Existing task and effort history
                will remain unchanged.
              </p>
            )}
            {action === 'reject' && (
              <>
                <p>Choose the date on which this task should be returned to the employee.</p>
                <label className="task-form-label">
                  Reschedule date
                  <input
                    type="date"
                    min={localDate()}
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    required
                  />
                </label>
              </>
            )}
            <label className="task-form-label">
              {action === 'close'
                ? 'Reason for closing'
                : action === 'complete'
                  ? 'Work description'
                  : 'Review note (optional)'}
              <textarea
                required={action === 'close'}
                maxLength={action === 'close' ? 500 : action === 'reject' ? 1000 : 2000}
                placeholder={
                  action === 'close' ? 'For example: No longer required' : 'Add details…'
                }
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <div className="task-dialog-footer">
              <button
                type="button"
                className="classic-modal-cancel"
                onClick={onClose}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="classic-modal-submit"
                disabled={
                  busy || (action === 'complete' && task.completionImageRequired && !images.length)
                }
              >
                {busy
                  ? 'Saving…'
                  : action === 'complete'
                    ? 'Save'
                    : action === 'close'
                      ? 'Close task'
                      : 'Reject task'}
              </button>
            </div>
          </form>
        )}
      </div>
    </TaskDialog>
  );
}
