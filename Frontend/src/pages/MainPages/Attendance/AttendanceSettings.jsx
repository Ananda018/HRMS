import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Crosshair,
  Info,
  MapPin,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  Star,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { attendanceService } from '../../../services/attendanceService';
import { WeekoffPoliciesTab } from './WeekoffPoliciesTab';
import './attendance.css';

const clockToMinutes = (clock = '') => {
  const parts = String(clock).split(':');
  if (parts.length !== 2) return NaN;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m)) return NaN;
  return h * 60 + m;
}

function splitMinutes(totalMins = 0) {
  const safe = Math.max(0, Math.round(Number(totalMins) || 0));
  return {
    hours: String(Math.floor(safe / 60)),
    minutes: String(safe % 60),
  };
}

function combineHoursMinutes(hoursStr, minsStr) {
  if (hoursStr === '' || minsStr === '') return null;
  const h = Number(hoursStr);
  const m = Number(minsStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function formatDurationLabel(totalMinutes) {
  const safe = Math.max(0, Math.round(totalMinutes));
  return `${Math.floor(safe / 60)}h ${safe % 60}m`;
}

function format12h(clock = '09:30') {
  const [hStr, mStr] = String(clock).split(':');
  let h = Number(hStr);
  if (Number.isNaN(h)) return clock;
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${mStr || '00'} ${ampm}`;
}

const emptyShiftForm = () => ({
  shiftName: '',
  shiftInTime: '09:30',
  shiftOutTime: '18:30',
  lateHours: '0',
  lateMinutesPart: '15',
  halfMinHours: '4',
  halfMinMinutesPart: '0',
  fullDayHours: '8',
  fullDayMinutesPart: '0',
  isDefault: false,
  isActive: true,
});

export function AttendanceSettings() {
  const [activeTab, setActiveTab] = useState('shift');

  const [shifts, setShifts] = useState([]);
  const [weekoffPolicies, setWeekoffPolicies] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [shiftForm, setShiftForm] = useState(emptyShiftForm);
  const [savingShift, setSavingShift] = useState(false);
  const [confirmDeleteShiftId, setConfirmDeleteShiftId] = useState(null);

  const [policyForm, setPolicyForm] = useState({
    geofenceEnabled: false,
    officeLatitude: '',
    officeLongitude: '',
    geofenceRadiusM: 150,
    weeklyOffDays: [0],
    allowUserWeekoffApply: false,
  });

  const [loading, setLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [profRes, shiftsRes, policiesRes, empRes] = await Promise.all([
        attendanceService.getProfile(),
        attendanceService.listShifts(),
        attendanceService.listWeekoffPolicies(),
        attendanceService.listEmployees(),
      ]);
      const p = profRes.data?.profile;
      if (p) {
        setPolicyForm({
          geofenceEnabled: Boolean(p.geofenceEnabled),
          officeLatitude:
            p.officeLatitude !== null && p.officeLatitude !== undefined
              ? String(p.officeLatitude)
              : '',
          officeLongitude:
            p.officeLongitude !== null && p.officeLongitude !== undefined
              ? String(p.officeLongitude)
              : '',
          geofenceRadiusM: Number(p.geofenceRadiusM ?? 150),
          weeklyOffDays: Array.isArray(p.weeklyOffDays) ? p.weeklyOffDays.map(Number) : [0],
          allowUserWeekoffApply: Boolean(p.allowUserWeekoffApply),
        });
      }
      setShifts(shiftsRes.data?.shifts || []);
      setWeekoffPolicies(policiesRes.data?.policies || []);
      setEmployees(empRes.data?.employees || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Live EfforTrak validation logic matching shifting-time/add-edit.php
  const shiftValidation = useMemo(() => {
    const startMins = clockToMinutes(shiftForm.shiftInTime);
    const endMins = clockToMinutes(shiftForm.shiftOutTime);
    const lateMins = combineHoursMinutes(shiftForm.lateHours, shiftForm.lateMinutesPart);
    const halfMins = combineHoursMinutes(shiftForm.halfMinHours, shiftForm.halfMinMinutesPart);
    const fullMins = combineHoursMinutes(shiftForm.fullDayHours, shiftForm.fullDayMinutesPart);

    const out = {
      shiftLength: null,
      windowError: '',
      lateError: '',
      halfError: '',
      fullError: '',
      isValid: true,
    };

    if (Number.isNaN(startMins) || Number.isNaN(endMins)) {
      out.windowError = 'Enter both Shift In and Shift Out times.';
      out.isValid = false;
      return out;
    }

    if (endMins <= startMins) {
      out.windowError = 'Shift Out must be later than Shift In.';
      out.isValid = false;
      return out;
    }

    const length = endMins - startMins;
    out.shiftLength = length;

    if (lateMins === null || lateMins < 0 || lateMins >= length) {
      out.lateError = `Mark Late After must be between 0m and ${formatDurationLabel(length)}.`;
      out.isValid = false;
    }

    if (halfMins === null || halfMins <= 0 || halfMins >= length) {
      out.halfError = `Half Day minimum must be above 0 and below ${formatDurationLabel(length)}.`;
      out.isValid = false;
    } else if (fullMins !== null && halfMins >= fullMins) {
      out.halfError = 'Half Day minimum must be less than Full Day minimum.';
      out.isValid = false;
    }

    if (fullMins === null || fullMins <= 0 || fullMins > length) {
      out.fullError = `Full Day minimum must be above 0 and at most ${formatDurationLabel(length)}.`;
      out.isValid = false;
    }

    if (!shiftForm.shiftName.trim()) {
      out.isValid = false;
    }

    return out;
  }, [shiftForm]);

  const openAddShift = () => {
    setError('');
    setNotice('');
    setEditingShift(null);
    setShiftForm(emptyShiftForm());
    setShiftModalOpen(true);
  };

  const openEditShift = (shift) => {
    setError('');
    setNotice('');
    setEditingShift(shift);
    const late = splitMinutes(shift.graceMinutes);
    const half = splitMinutes(shift.halfDayMinutes);
    const full = splitMinutes(shift.fullDayMinutes);
    setShiftForm({
      shiftName: shift.shiftName,
      shiftInTime: shift.shiftInTime,
      shiftOutTime: shift.shiftOutTime,
      lateHours: late.hours,
      lateMinutesPart: late.minutes,
      halfMinHours: half.hours,
      halfMinMinutesPart: half.minutes,
      fullDayHours: full.hours,
      fullDayMinutesPart: full.minutes,
      isDefault: Boolean(shift.isDefault),
      isActive: Boolean(shift.isActive),
    });
    setShiftModalOpen(true);
  };

  const handleSaveShift = async (e) => {
    e.preventDefault();
    if (!shiftValidation.isValid) return;

    setSavingShift(true);
    setError('');
    setNotice('');
    try {
      const payload = {
        shiftName: shiftForm.shiftName.trim(),
        shiftInTime: shiftForm.shiftInTime,
        shiftOutTime: shiftForm.shiftOutTime,
        graceMinutes: combineHoursMinutes(shiftForm.lateHours, shiftForm.lateMinutesPart) ?? 15,
        halfDayMinutes: combineHoursMinutes(shiftForm.halfMinHours, shiftForm.halfMinMinutesPart) ?? 240,
        fullDayMinutes: combineHoursMinutes(shiftForm.fullDayHours, shiftForm.fullDayMinutesPart) ?? 480,
        isDefault: Boolean(shiftForm.isDefault),
        isActive: Boolean(shiftForm.isActive),
      };

      if (editingShift) {
        await attendanceService.updateShift(editingShift.id, payload);
        setNotice(`Updated shift "${payload.shiftName}".`);
      } else {
        await attendanceService.createShift(payload);
        setNotice(`Added shift "${payload.shiftName}".`);
      }

      setShiftModalOpen(false);
      setEditingShift(null);
      const shiftsRes = await attendanceService.listShifts();
      setShifts(shiftsRes.data?.shifts || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingShift(false);
    }
  };

  const handleSetDefaultShift = async (shift) => {
    setError('');
    setNotice('');
    try {
      await attendanceService.updateShift(shift.id, { isDefault: true });
      setNotice(`"${shift.shiftName}" is now the company default shift.`);
      const shiftsRes = await attendanceService.listShifts();
      setShifts(shiftsRes.data?.shifts || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteShift = async (shift) => {
    setError('');
    setNotice('');
    try {
      await attendanceService.deleteShift(shift.id);
      setNotice(`Deleted shift "${shift.shiftName}".`);
      setConfirmDeleteShiftId(null);
      const shiftsRes = await attendanceService.listShifts();
      setShifts(shiftsRes.data?.shifts || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPolicyForm((prev) => ({
          ...prev,
          officeLatitude: pos.coords.latitude.toFixed(6),
          officeLongitude: pos.coords.longitude.toFixed(6),
        }));
        setLocating(false);
      },
      (err) => {
        setError(err.message || 'Could not retrieve current GPS coordinates.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSavePolicy = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSavingPolicy(true);
    try {
      await attendanceService.updateSettings({
        geofenceEnabled: Boolean(policyForm.geofenceEnabled),
        officeLatitude: policyForm.officeLatitude !== '' ? Number(policyForm.officeLatitude) : null,
        officeLongitude: policyForm.officeLongitude !== '' ? Number(policyForm.officeLongitude) : null,
        geofenceRadiusM: Number(policyForm.geofenceRadiusM) || 150,
        weeklyOffDays: policyForm.weeklyOffDays,
        allowUserWeekoffApply: Boolean(policyForm.allowUserWeekoffApply),
      });
      setNotice('Geofence and week-off settings saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingPolicy(false);
    }
  };

  const latNum = Number(policyForm.officeLatitude);
  const lngNum = Number(policyForm.officeLongitude);
  const hasCoords =
    policyForm.officeLatitude !== '' &&
    policyForm.officeLongitude !== '' &&
    !Number.isNaN(latNum) &&
    !Number.isNaN(lngNum);

  return (
    <div className="att-page">
      <div className="att-header">
        <div>
          <h1 className="page-title">Attendance Settings</h1>
          <p className="page-subtitle">
            Manage multiple work shifts, shift-specific attendance cutoffs, office GPS geofencing, and week-off settings.
          </p>
        </div>

        {activeTab === 'shift' ? (
          <button type="button" className="btn btn-primary" onClick={openAddShift}>
            <Plus size={15} /> Add Shift
          </button>
        ) : activeTab === 'location' ? (
          <button
            type="button"
            className="btn btn-primary"
            disabled={loading || savingPolicy}
            onClick={handleSavePolicy}
          >
            <Save size={15} /> {savingPolicy ? 'Saving...' : 'Save Settings'}
          </button>
        ) : null}
      </div>

      {error && <div className="alert-error">{error}</div>}
      {notice && <div className="alert-success">{notice}</div>}

      {/* EfforTrak Section Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {[
          { id: 'shift', label: `Work Shifts (${shifts.length})`, icon: Clock },
          { id: 'location', label: 'Office Location & Geofence', icon: MapPin },
          { id: 'weekoff', label: `Week-off Policies (${weekoffPolicies.length})`, icon: CalendarDays },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={active ? 'btn btn-primary' : 'btn btn-outline'}
              style={{ gap: 7 }}
            >
              <Icon size={15} /> {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="card">
          <div className="card-body" style={{ color: 'var(--text-secondary)' }}>
            Loading attendance settings...
          </div>
        </div>
      ) : (
        <>
          {/* ── TAB 1: WORK SHIFTS LIST & ADD SHIFT (from shifting-time/list.php) ──────── */}
          {activeTab === 'shift' && (
            <>
              <div className="att-profile-bar">
                <div className="att-emp-identity">
                  <div className="att-avatar">
                    <Clock size={18} />
                  </div>
                  <div>
                    <div className="att-emp-name">{shifts.length} Shifts Configured</div>
                    <div className="att-emp-meta">
                      Add Morning, General, Evening, or Night shifts and assign them per employee in the Employees page.
                    </div>
                  </div>
                </div>

                <div className="att-profile-controls">
                  <span className="att-month-pill">
                    <Info size={13} /> Employee shift overrides company default
                  </span>
                  <button type="button" className="btn btn-primary" onClick={openAddShift}>
                    <Plus size={14} /> Add Shift
                  </button>
                </div>
              </div>

              <div className="card">
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Shift Name</th>
                        <th>Shift Window</th>
                        <th>Duration</th>
                        <th>Late After</th>
                        <th>Half Day / Full Day</th>
                        <th>Assigned</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shifts.length === 0 ? (
                        <tr>
                          <td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                            No shifts configured yet. Click Add Shift to create your first shift.
                          </td>
                        </tr>
                      ) : (
                        shifts.map((s, idx) => {
                          const len =
                            (clockToMinutes(s.shiftOutTime) || 0) - (clockToMinutes(s.shiftInTime) || 0);
                          const confirming = confirmDeleteShiftId === s.id;
                          return (
                            <tr key={s.id}>
                              <td>{idx + 1}</td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                  <strong style={{ color: 'var(--text-primary)' }}>{s.shiftName}</strong>
                                  {s.isDefault && (
                                    <span className="badge badge-primary" style={{ fontSize: 10 }}>
                                      Default
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td style={{ fontWeight: 600 }}>
                                {format12h(s.shiftInTime)} – {format12h(s.shiftOutTime)}
                              </td>
                              <td>{formatDurationLabel(Math.max(0, len))}</td>
                              <td>{formatDurationLabel(s.graceMinutes)}</td>
                              <td>
                                {formatDurationLabel(s.halfDayMinutes)} /{' '}
                                {formatDurationLabel(s.fullDayMinutes)}
                              </td>
                              <td>
                                <span
                                  className="badge badge-neutral"
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                >
                                  <Users size={11} /> {s.assignedCount}
                                </span>
                              </td>
                              <td>
                                <span
                                  className={`badge ${s.isActive ? 'badge-success' : 'badge-neutral'}`}
                                >
                                  {s.isActive ? 'Active' : 'Inactive'}
                                </span>
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                {confirming ? (
                                  <div style={{ display: 'inline-flex', gap: 6 }}>
                                    <button
                                      type="button"
                                      className="btn btn-outline"
                                      style={{
                                        padding: '5px 9px',
                                        fontSize: 12,
                                        color: 'var(--danger-text)',
                                        borderColor: 'var(--danger-border)',
                                      }}
                                      onClick={() => handleDeleteShift(s)}
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-outline"
                                      style={{ padding: '5px 9px', fontSize: 12 }}
                                      onClick={() => setConfirmDeleteShiftId(null)}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <div style={{ display: 'inline-flex', gap: 6 }}>
                                    {!s.isDefault && (
                                      <button
                                        type="button"
                                        className="btn btn-outline"
                                        style={{ padding: '5px 9px', fontSize: 12 }}
                                        onClick={() => handleSetDefaultShift(s)}
                                        title="Set as default company shift"
                                      >
                                        <Star size={12} /> Set Default
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="btn btn-outline"
                                      style={{ padding: '5px 9px', fontSize: 12 }}
                                      onClick={() => openEditShift(s)}
                                    >
                                      <Pencil size={12} /> Edit
                                    </button>
                                    {!s.isDefault && (
                                      <button
                                        type="button"
                                        className="btn btn-outline"
                                        style={{
                                          padding: '5px 9px',
                                          fontSize: 12,
                                          color: 'var(--danger-text)',
                                          borderColor: 'var(--danger-border)',
                                        }}
                                        onClick={() => setConfirmDeleteShiftId(s.id)}
                                      >
                                        <Trash2 size={12} /> Delete
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* ── TAB 2: OFFICE LOCATION & GEOFENCE ─────────────────────────────────────── */}
          {activeTab === 'location' && (
            <form onSubmit={handleSavePolicy}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(320px, 2fr) minmax(280px, 1.2fr)',
                  gap: 16,
                  alignItems: 'start',
                }}
              >
                <div className="card">
                  <div className="card-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 9,
                          background: '#ecfdf5',
                          color: '#16a34a',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <MapPin size={18} />
                      </div>
                      <div>
                        <h2 className="card-title" style={{ margin: 0 }}>
                          Office Location &amp; Geofence Details
                        </h2>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                          Set office GPS coordinates and allowed punch-in radius for mobile attendance.
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 10,
                        border: '1px solid var(--border-input)',
                        background: 'var(--bg-page)',
                        cursor: 'pointer',
                        fontSize: 13.5,
                        fontWeight: 600,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(policyForm.geofenceEnabled)}
                        onChange={(e) =>
                          setPolicyForm((p) => ({ ...p, geofenceEnabled: e.target.checked }))
                        }
                        style={{ width: 17, height: 17 }}
                      />
                      <span>Enforce Office GPS Geofence on Mobile Punch</span>
                    </label>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div className="form-group">
                        <label className="form-label">Office Latitude</label>
                        <input
                          type="number"
                          step="any"
                          className="form-input"
                          placeholder="e.g. 22.572600"
                          value={policyForm.officeLatitude}
                          onChange={(e) =>
                            setPolicyForm((p) => ({ ...p, officeLatitude: e.target.value }))
                          }
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label">Office Longitude</label>
                        <input
                          type="number"
                          step="any"
                          className="form-input"
                          placeholder="e.g. 88.363900"
                          value={policyForm.officeLongitude}
                          onChange={(e) =>
                            setPolicyForm((p) => ({ ...p, officeLongitude: e.target.value }))
                          }
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
                      <div className="form-group" style={{ flex: 1, minWidth: 180 }}>
                        <label className="form-label">Allowed Geofence Radius (meters)</label>
                        <input
                          type="number"
                          min={20}
                          max={10000}
                          className="form-input"
                          value={policyForm.geofenceRadiusM}
                          onChange={(e) =>
                            setPolicyForm((p) => ({ ...p, geofenceRadiusM: e.target.value }))
                          }
                        />
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={handleUseCurrentGps}
                        disabled={locating}
                        style={{ height: 40 }}
                      >
                        <Crosshair size={14} /> {locating ? 'Locating...' : 'Use Browser GPS'}
                      </button>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 8,
                        padding: 12,
                        borderRadius: 10,
                        background: '#eef2ff',
                        color: '#3040d0',
                        fontSize: 12,
                        lineHeight: 1.5,
                      }}
                    >
                      <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>
                        Employees assigned <strong>WFO</strong> must punch inside this radius when geofencing is active. Employees marked <strong>WFH</strong> or <strong>HYBRID</strong> can punch from remote locations.
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Map Preview */}
                <div className="card">
                  <div className="card-header">
                    <h3 className="card-title" style={{ margin: 0, fontSize: 14 }}>
                      Live Map Preview
                    </h3>
                  </div>
                  <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div
                      style={{
                        borderRadius: 10,
                        overflow: 'hidden',
                        border: '1px solid var(--border-color)',
                        background: '#f0f4ff',
                        height: 220,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {hasCoords ? (
                        <iframe
                          title="Office Location Map"
                          src={`https://maps.google.com/maps?q=${latNum},${lngNum}&z=15&output=embed`}
                          style={{ width: '100%', height: '100%', border: 0 }}
                          loading="lazy"
                        />
                      ) : (
                        <div style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: 12, padding: 16 }}>
                          <MapPin size={26} color="#94a3b8" style={{ marginBottom: 6 }} />
                          <div>Enter Latitude &amp; Longitude or click Use Browser GPS to preview location.</div>
                        </div>
                      )}
                    </div>

                    {hasCoords && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        <span className="att-month-pill">Lat: {latNum.toFixed(6)}</span>
                        <span className="att-month-pill">Lng: {lngNum.toFixed(6)}</span>
                        <span className="att-month-pill">Radius: {policyForm.geofenceRadiusM}m</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* ── TAB 3: CUSTOM WEEK-OFF POLICIES ─────────────────────────────────────────── */}
          {activeTab === 'weekoff' && (
            <WeekoffPoliciesTab
              policies={weekoffPolicies}
              employees={employees}
              allowUserWeekoffApply={policyForm.allowUserWeekoffApply}
              onChangeAllowUserWeekoffApply={(val) =>
                setPolicyForm((p) => ({ ...p, allowUserWeekoffApply: val }))
              }
              onSaveGeneralWeekoffSetting={handleSavePolicy}
              savingPolicy={savingPolicy}
              onReload={async () => {
                const [policiesRes, empRes] = await Promise.all([
                  attendanceService.listWeekoffPolicies(),
                  attendanceService.listEmployees(),
                ]);
                setWeekoffPolicies(policiesRes.data?.policies || []);
                setEmployees(empRes.data?.employees || []);
              }}
              onError={setError}
              onNotice={setNotice}
            />
          )}
        </>
      )}

      {/* ── ADD / EDIT SHIFT MODAL (exact EfforTrak shifting-time/add-edit.php form) ─── */}
      {shiftModalOpen && (
        <div className="att-modal-backdrop" onClick={() => setShiftModalOpen(false)}>
          <div
            className="att-modal-card"
            style={{ maxWidth: 640 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Clock size={18} color="#4154f1" />
                <div>
                  <h3 className="card-title" style={{ margin: 0 }}>
                    {editingShift ? `Edit Shift: ${editingShift.shiftName}` : 'Add Work Shift'}
                  </h3>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    Set the shift window and attendance cutoffs.
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '6px 8px' }}
                onClick={() => setShiftModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={handleSaveShift}
              className="card-body"
              style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
            >
              <div className="form-group">
                <label className="form-label">
                  Shift name <span style={{ color: '#e53935' }}>*</span>{' '}
                  <span style={{ fontWeight: 400, color: 'var(--text-secondary)', marginLeft: 6 }}>
                    Use a short, recognizable name
                  </span>
                </label>
                <div style={{ position: 'relative' }}>
                  <Tag
                    size={14}
                    style={{
                      position: 'absolute',
                      left: 11,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-secondary)',
                    }}
                  />
                  <input
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: 32 }}
                    placeholder="e.g. Morning Shift"
                    maxLength={100}
                    value={shiftForm.shiftName}
                    onChange={(e) =>
                      setShiftForm((p) => ({ ...p, shiftName: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>

              <div>
                <label className="form-label">
                  Shift window <span style={{ color: '#e53935' }}>*</span>
                </label>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1fr) 28px minmax(0, 1fr)',
                    alignItems: 'end',
                    gap: 10,
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        color: 'var(--text-secondary)',
                        marginBottom: 4,
                      }}
                    >
                      Shift In
                    </div>
                    <input
                      type="time"
                      className="form-input"
                      value={shiftForm.shiftInTime}
                      onChange={(e) =>
                        setShiftForm((p) => ({ ...p, shiftInTime: e.target.value }))
                      }
                      required
                    />
                  </div>

                  <div
                    style={{
                      height: 40,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <ArrowRight size={16} />
                  </div>

                  <div>
                    <div
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        color: 'var(--text-secondary)',
                        marginBottom: 4,
                      }}
                    >
                      Shift Out
                    </div>
                    <input
                      type="time"
                      className="form-input"
                      value={shiftForm.shiftOutTime}
                      onChange={(e) =>
                        setShiftForm((p) => ({ ...p, shiftOutTime: e.target.value }))
                      }
                      required
                    />
                  </div>
                </div>

                {shiftValidation.windowError ? (
                  <div style={{ color: '#e53935', fontSize: 12, marginTop: 6 }}>
                    {shiftValidation.windowError}
                  </div>
                ) : (
                  shiftValidation.shiftLength !== null && (
                    <div style={{ color: '#4154f1', fontSize: 12, fontWeight: 600, marginTop: 6 }}>
                      Shift duration: {formatDurationLabel(shiftValidation.shiftLength)}
                    </div>
                  )
                )}
              </div>

              <div>
                <label className="form-label">
                  Mark late after <span style={{ color: '#e53935' }}>*</span>{' '}
                  <span style={{ fontWeight: 400, color: 'var(--text-secondary)', marginLeft: 6 }}>
                    Elapsed from Shift In
                  </span>
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                    <input
                      type="number"
                      min={0}
                      max={23}
                      className="form-input"
                      style={{ width: 76 }}
                      value={shiftForm.lateHours}
                      onChange={(e) =>
                        setShiftForm((p) => ({ ...p, lateHours: e.target.value }))
                      }
                      required
                    />
                    hours
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                    <input
                      type="number"
                      min={0}
                      max={59}
                      className="form-input"
                      style={{ width: 76 }}
                      value={shiftForm.lateMinutesPart}
                      onChange={(e) =>
                        setShiftForm((p) => ({ ...p, lateMinutesPart: e.target.value }))
                      }
                      required
                    />
                    min
                  </label>
                </div>
                {shiftValidation.lateError && (
                  <div style={{ color: '#e53935', fontSize: 12, marginTop: 5 }}>
                    {shiftValidation.lateError}
                  </div>
                )}
              </div>

              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: 12 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 10 }}>
                  Half Day and Absent rule
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                  <div>
                    <label className="form-label">Half Day - Work At least *</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5 }}>
                        <input
                          type="number"
                          min={0}
                          max={23}
                          className="form-input"
                          style={{ width: 66 }}
                          value={shiftForm.halfMinHours}
                          onChange={(e) =>
                            setShiftForm((p) => ({ ...p, halfMinHours: e.target.value }))
                          }
                          required
                        />
                        h
                      </label>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5 }}>
                        <input
                          type="number"
                          min={0}
                          max={59}
                          className="form-input"
                          style={{ width: 66 }}
                          value={shiftForm.halfMinMinutesPart}
                          onChange={(e) =>
                            setShiftForm((p) => ({ ...p, halfMinMinutesPart: e.target.value }))
                          }
                          required
                        />
                        m
                      </label>
                    </div>
                    {shiftValidation.halfError && (
                      <div style={{ color: '#e53935', fontSize: 11.5, marginTop: 5 }}>
                        {shiftValidation.halfError}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="form-label">Full Day - Work At least *</label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5 }}>
                        <input
                          type="number"
                          min={0}
                          max={23}
                          className="form-input"
                          style={{ width: 66 }}
                          value={shiftForm.fullDayHours}
                          onChange={(e) =>
                            setShiftForm((p) => ({ ...p, fullDayHours: e.target.value }))
                          }
                          required
                        />
                        h
                      </label>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5 }}>
                        <input
                          type="number"
                          min={0}
                          max={59}
                          className="form-input"
                          style={{ width: 66 }}
                          value={shiftForm.fullDayMinutesPart}
                          onChange={(e) =>
                            setShiftForm((p) => ({ ...p, fullDayMinutesPart: e.target.value }))
                          }
                          required
                        />
                        m
                      </label>
                    </div>
                    {shiftValidation.fullError && (
                      <div style={{ color: '#e53935', fontSize: 11.5, marginTop: 5 }}>
                        {shiftValidation.fullError}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(shiftForm.isDefault)}
                    onChange={(e) =>
                      setShiftForm((p) => ({ ...p, isDefault: e.target.checked }))
                    }
                  />
                  <span>Set as company default shift</span>
                </label>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(shiftForm.isActive)}
                    onChange={(e) =>
                      setShiftForm((p) => ({ ...p, isActive: e.target.checked }))
                    }
                  />
                  <span>Active</span>
                </label>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: '10px 12px',
                  border: '1px solid #d7e4ff',
                  borderRadius: 8,
                  background: '#f5f8ff',
                  color: '#465e94',
                  fontSize: 11.5,
                  lineHeight: 1.45,
                }}
              >
                <Info size={15} style={{ flexShrink: 0, marginTop: 2, color: '#4154f1' }} />
                <span>
                  Below Half Day is Absent; between Half Day and Full Day is Half Day; at or above Full Day is Present (Late applies only to Present).
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShiftModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingShift || !shiftValidation.isValid}
                >
                  <Save size={14} />{' '}
                  {savingShift ? 'Saving...' : editingShift ? 'Save changes' : 'Add shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
