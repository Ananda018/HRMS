import { useEffect, useState } from 'react';
import { Calendar, Clock, MapPin, Save, X } from 'lucide-react';
import { attendanceService } from '../../../services/attendanceService';

export function AttendanceDayModal({
  open,
  dayData,
  loading = false,
  canEditNote = true,
  onSaveNote,
  onClose,
}) {
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState('');

  useEffect(() => {
    setNote(dayData?.note || '');
  }, [dayData?.raw_date, dayData?.note]);

  if (!open) return null;

  const chips = [];
  if (dayData) {
    if (dayData.isHoliday) chips.push({ label: dayData.holiday_title || 'Holiday', color: '#d623ea' });
    if (dayData.isLeave) chips.push({ label: dayData.leave_type_name || 'Leave', color: '#8b5cf6' });
    if (dayData.isPunchoutMissing) chips.push({ label: 'Punchout Pending', color: '#65a921' });
    if (dayData.isLate) chips.push({ label: 'Late', color: '#1e81b0' });
    if (dayData.isHalfday) chips.push({ label: 'Half Day', color: '#d79a25' });
    if (dayData.isFullday) chips.push({ label: 'Present', color: '#39a835' });
    if (dayData.isAbsent) chips.push({ label: 'Absent', color: '#f41f22' });
  }

  const handleSave = async (e) => {
    e.preventDefault();
    if (!dayData?.raw_date || !onSaveNote) return;
    setSaving(true);
    try {
      await onSaveNote(dayData.raw_date, note);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="att-modal-backdrop" onClick={onClose}>
        <div className="att-modal-card" onClick={(e) => e.stopPropagation()}>
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Calendar size={18} color="#4154f1" />
              <div>
                <h3 className="card-title" style={{ margin: 0 }}>
                  {dayData?.punch_date || 'Attendance Details'}
                </h3>
                {dayData?.attendance_time > 0 && (
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    Total Worked: {Math.floor(dayData.attendance_time / 60)}h{' '}
                    {Math.round(dayData.attendance_time % 60)}m
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '6px 8px' }}
              onClick={onClose}
            >
              <X size={16} />
            </button>
          </div>

          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {loading ? (
              <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--text-secondary)' }}>
                Loading punch logs...
              </div>
            ) : (
              <>
                {chips.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {chips.map((c, idx) => (
                      <span
                        key={`${c.label}-${idx}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '4px 10px',
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: 700,
                          color: c.color,
                          border: `1px solid ${c.color}44`,
                          background: `${c.color}12`,
                        }}
                      >
                        {c.label}
                      </span>
                    ))}
                  </div>
                )}

                <div>
                  <div
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      color: 'var(--text-secondary)',
                      marginBottom: 8,
                    }}
                  >
                    Punch Logs
                  </div>

                  {!dayData?.attnDatas?.length ? (
                    <div
                      style={{
                        padding: 18,
                        borderRadius: 10,
                        background: 'var(--bg-page)',
                        textAlign: 'center',
                        color: 'var(--text-secondary)',
                        fontSize: 13,
                      }}
                    >
                      No punches captured for this date.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {dayData.attnDatas.map((item, idx) => {
                        const isIn = item.type === 1;
                        const imgUrl = item.image ? attendanceService.buildImageUrl(item.image) : '';
                        return (
                          <div
                            key={`${item.id}-${item.type}-${idx}`}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 12,
                              padding: 12,
                              borderRadius: 10,
                              border: '1px solid var(--border-color)',
                              background: 'var(--bg-page)',
                            }}
                          >
                            {imgUrl ? (
                              <img
                                src={imgUrl}
                                alt={`${item.label} selfie`}
                                className="att-thumb"
                                style={{ width: 52, height: 52 }}
                                onClick={() => setLightboxSrc(imgUrl)}
                              />
                            ) : (
                              <div
                                style={{
                                  width: 52,
                                  height: 52,
                                  borderRadius: 8,
                                  background: '#ffffff',
                                  border: '1px solid var(--border-color)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                <Clock size={18} />
                              </div>
                            )}

                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 8,
                                }}
                              >
                                <span className={isIn ? 'att-chip-in' : 'att-chip-out'}>
                                  {item.label || (isIn ? 'In' : 'Out')}
                                </span>
                                <strong style={{ fontSize: 14, color: 'var(--text-primary)' }}>
                                  {item.time || '--'}
                                </strong>
                              </div>
                              <div
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  marginTop: 5,
                                  fontSize: 12,
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                <MapPin size={13} />
                                <span>
                                  {item.address
                                    ? item.address
                                    : item.lat && item.lng
                                    ? `GPS: ${Number(item.lat).toFixed(5)}, ${Number(item.lng).toFixed(5)}`
                                    : 'Recorded punch location'}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <div
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      color: 'var(--text-secondary)',
                      marginBottom: 8,
                    }}
                  >
                    Daily Note
                  </div>

                  {canEditNote ? (
                    <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <textarea
                        rows={3}
                        className="form-input"
                        placeholder="Add an attendance note for this date..."
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                      />
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button
                          type="submit"
                          className="btn btn-primary"
                          disabled={saving || !dayData?.attnDatas?.length}
                        >
                          <Save size={14} /> {saving ? 'Saving...' : 'Save Note'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-page)',
                        fontSize: 13,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {dayData?.note || 'No note submitted for this day.'}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {lightboxSrc && (
        <div
          className="att-modal-backdrop"
          style={{ zIndex: 1300 }}
          onClick={() => setLightboxSrc('')}
        >
          <img
            src={lightboxSrc}
            alt="Full selfie"
            style={{
              maxWidth: '90vw',
              maxHeight: '85vh',
              borderRadius: 12,
              boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
            }}
          />
        </div>
      )}
    </>
  );
}
