import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Camera,
  Keyboard,
  MousePointerClick,
  Move,
  Globe,
  AppWindow,
  Share2,
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  Zap,
  Hourglass,
} from 'lucide-react';
import { screenshotService } from '../../../services/screenshotService';
import './screenshots.css';

function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatSeconds(sec) {
  const total = Math.max(0, Number(sec) || 0);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatTimeOnly(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function UserScreenshots({ isSelfView = false }) {
  const { userId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialDate = searchParams.get('date') || todayIso();
  const [date, setDate] = useState(initialDate);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [hoveredSegmentIdx, setHoveredSegmentIdx] = useState(null);

  const loadScreenshots = useCallback(async () => {
    setLoading(true);
    setError('');
    setSelectedIndex(null);
    try {
      const res =
        isSelfView || !userId
          ? await screenshotService.getMyScreenshots(date)
          : await screenshotService.getUserScreenshots(userId, date);
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isSelfView, userId, date]);

  useEffect(() => {
    loadScreenshots();
  }, [loadScreenshots]);

  const handleDateChange = (nextDate) => {
    setDate(nextDate);
    setSearchParams({ date: nextDate });
  };

  const handleEmployeeSwitch = (nextId) => {
    if (!nextId) return;
    navigate(`/screenshots/user/${nextId}?date=${encodeURIComponent(date)}`);
  };

  const screenshots = data?.screenshots || [];
  const timelineSegments = data?.timelineSegments || [];
  const analytics = data?.analytics || {
    totalDurationSeconds: 0,
    totalKeys: 0,
    totalClicks: 0,
    totalMoves: 0,
    topApps: [],
    topUrls: [],
    socialActivity: { totalSeconds: 0, platforms: [] },
  };
  const stats = data?.stats || {
    totalCaptures: 0,
    activeCaptures: 0,
    idleCaptures: 0,
    totalWorkingMinutes: 0,
    productiveMinutes: 0,
    idleMinutes: 0,
    totalWorkingFormatted: '00:00',
    productiveFormatted: '00:00',
    idleFormatted: '00:00',
  };
  const targetUser = data?.targetUser;
  const employees = data?.employees || [];

  const hoursScale = Array.from({ length: 25 }, (_, h) => (h === 24 ? '' : `${h}h`));

  const maxAppSec = analytics.topApps[0]?.seconds || 1;
  const maxUrlSec = analytics.topUrls[0]?.seconds || 1;
  const maxSocialSec = analytics.socialActivity?.platforms?.[0]?.seconds || 1;

  const selectedShot =
    selectedIndex !== null && screenshots[selectedIndex] ? screenshots[selectedIndex] : null;

  return (
    <div className="ss-page">
      <div className="ss-header">
        <div>
          <h1 className="page-title">
            {targetUser ? `${targetUser.name}'s Screenshots` : 'User Screenshots'}
          </h1>
          <p className="page-subtitle">
            {targetUser
              ? `${targetUser.departmentName} • ${targetUser.roleName}${targetUser.employeeCode ? ` • ${targetUser.employeeCode}` : ''}`
              : 'Review daily captured screens, active/idle timeline, and application usage metrics.'}
          </p>
        </div>

        <div className="ss-filter-row">
          {employees.length > 0 && (
            <select
              className="form-select"
              style={{ minWidth: 210 }}
              value={targetUser?.id ? String(targetUser.id) : ''}
              onChange={(e) => handleEmployeeSwitch(e.target.value)}
            >
              <option value="">-- Select Employee --</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} {emp.employeeCode ? `(${emp.employeeCode})` : ''}
                </option>
              ))}
            </select>
          )}

          <input
            type="date"
            className="form-input"
            style={{ width: 'auto' }}
            value={date}
            onChange={(e) => handleDateChange(e.target.value)}
          />
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="ss-kpi-grid">
        <div className="ss-kpi-card">
          <div>
            <div className="ss-kpi-label">Total Captures</div>
            <div className="ss-kpi-value">{stats.totalCaptures}</div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
              {stats.activeCaptures} Active • {stats.idleCaptures} Idle
            </div>
          </div>
          <div className="ss-kpi-icon" style={{ background: '#eef2ff', color: '#4154f1' }}>
            <Camera size={19} />
          </div>
        </div>

        <div className="ss-kpi-card">
          <div>
            <div className="ss-kpi-label">Keyboard Activity</div>
            <div className="ss-kpi-value">{analytics.totalKeys.toLocaleString()}</div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
              Key presses recorded
            </div>
          </div>
          <div className="ss-kpi-icon" style={{ background: '#ecfdf5', color: '#16a34a' }}>
            <Keyboard size={19} />
          </div>
        </div>

        <div className="ss-kpi-card">
          <div>
            <div className="ss-kpi-label">Mouse Clicks</div>
            <div className="ss-kpi-value">{analytics.totalClicks.toLocaleString()}</div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
              Tracked window clicks
            </div>
          </div>
          <div className="ss-kpi-icon" style={{ background: '#f0f9ff', color: '#0284c7' }}>
            <MousePointerClick size={19} />
          </div>
        </div>

        <div className="ss-kpi-card">
          <div>
            <div className="ss-kpi-label">Mouse Movement</div>
            <div className="ss-kpi-value">{analytics.totalMoves.toLocaleString()}</div>
            <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
              Tracked time: {formatSeconds(analytics.totalDurationSeconds)}
            </div>
          </div>
          <div className="ss-kpi-icon" style={{ background: '#fff8e1', color: '#d97706' }}>
            <Move size={19} />
          </div>
        </div>
      </div>

      {/* EfforTrak-style Hours Summary + 24-Hour Capture Timeline */}
      <div className="card">
        <div className="ss-timeline-wrap">
          <div className="ss-hours-stats">
            <div className="ss-hour-pill total">
              <div className="ss-hour-icon" style={{ background: '#eef2ff', color: '#4154f1' }}>
                <Clock size={18} />
              </div>
              <div>
                <div className="ss-hour-label">Total Working Hours</div>
                <div className="ss-hour-val">{stats.totalWorkingFormatted || '00:00'}</div>
                <div className="ss-hour-sub">{formatSeconds(stats.totalWorkingSeconds ?? (stats.totalWorkingMinutes || 0) * 60)} tracked</div>
              </div>
            </div>

            <div className="ss-hour-pill productive">
              <div className="ss-hour-icon" style={{ background: '#dcfce7', color: '#16a34a' }}>
                <Zap size={18} />
              </div>
              <div>
                <div className="ss-hour-label">Productive Hours</div>
                <div className="ss-hour-val" style={{ color: '#16a34a' }}>
                  {stats.productiveFormatted || '00:00'}
                </div>
                <div className="ss-hour-sub">{formatSeconds(stats.productiveSeconds ?? (stats.productiveMinutes || 0) * 60)} active work</div>
              </div>
            </div>

            <div className="ss-hour-pill idle">
              <div className="ss-hour-icon" style={{ background: '#fef9c3', color: '#ca8a04' }}>
                <Hourglass size={18} />
              </div>
              <div>
                <div className="ss-hour-label">Idle Hours</div>
                <div className="ss-hour-val" style={{ color: '#ca8a04' }}>
                  {stats.idleFormatted || '00:00'}
                </div>
                <div className="ss-hour-sub">{formatSeconds(stats.idleSeconds ?? (stats.idleMinutes || 0) * 60)} idle</div>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <h2 className="card-title">24-Hour Activity Timeline ({date})</h2>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Hover segments for duration, click to view screenshot
            </span>
          </div>

          <div className="ss-timeline-box">
            <div className="ss-timeline-track">
              {timelineSegments.map((seg, idx) => (
                <button
                  key={`${seg.screenshotId}-${idx}`}
                  type="button"
                  className={`ss-timeline-seg ${seg.color}`}
                  style={{
                    left: `${seg.leftPercent}%`,
                    width: `${seg.widthPercent}%`,
                  }}
                  onMouseEnter={() => setHoveredSegmentIdx(idx)}
                  onMouseLeave={() => setHoveredSegmentIdx(null)}
                  onClick={() => setSelectedIndex(seg.screenshotIndex)}
                  aria-label={`${seg.status} ${seg.groupMinutes} mins ${seg.groupInitTime} - ${seg.groupEndTime}`}
                >
                  {hoveredSegmentIdx === idx && (
                    <div className="ss-timeline-tooltip">
                      <div>{seg.groupMinutes} mins</div>
                      <div>{seg.status}</div>
                      <div>{seg.groupInitTime} - {seg.groupEndTime}</div>
                    </div>
                  )}
                </button>
              ))}
            </div>

            <div className="ss-timeline-hours">
              {hoursScale.map((label, hIdx) => (
                <span key={hIdx} className="ss-timeline-hour">
                  {label}
                </span>
              ))}
            </div>
          </div>

          <div className="ss-timeline-legend">
            <span className="ss-legend-item">
              <span className="ss-legend-dot active" /> Active
            </span>
            <span className="ss-legend-item">
              <span className="ss-legend-dot idle" /> Idle
            </span>
            <span className="ss-legend-item">
              <span className="ss-legend-dot others" /> Others
            </span>
          </div>
        </div>
      </div>

      {/* Screenshot Grid */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Captured Screenshots ({screenshots.length})</h2>
        </div>
        <div className="card-body">
          {loading ? (
            <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 24 }}>
              Loading screenshots...
            </div>
          ) : screenshots.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 24 }}>
              No screenshots captured on {date}.
            </div>
          ) : (
            <div className="ss-gallery-grid">
              {screenshots.map((shot, idx) => (
                <div key={shot.id} className="ss-shot-card">
                  <button
                    type="button"
                    className="ss-shot-thumb-btn"
                    onClick={() => setSelectedIndex(idx)}
                  >
                    <img
                      src={screenshotService.buildImageUrl(shot.imageUrl)}
                      alt={shot.activeAppName}
                      className="ss-shot-thumb"
                      loading="lazy"
                    />
                    <span className={`ss-shot-status ${shot.isActive ? 'active' : 'idle'}`}>
                      {shot.isActive ? 'ACTIVE' : 'IDLE'}
                    </span>
                    <span className="ss-shot-time">{formatTimeOnly(shot.timeStamp)}</span>
                  </button>

                  <div className="ss-shot-body">
                    <div className="ss-shot-app" title={shot.activeAppName}>
                      {shot.activeAppName}
                    </div>
                    <div className="ss-shot-url" title={shot.activeAppUrl || 'Desktop Application'}>
                      {shot.activeAppUrl || 'Desktop Application'}
                    </div>
                    <div className="ss-shot-meter">
                      <span>Keys: <strong>{shot.metrics.keyPressCount}</strong></span>
                      <span>Clicks: <strong>{shot.metrics.mouseClickCount}</strong></span>
                      <span>Moves: <strong>{shot.metrics.mouseMoveCount}</strong></span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Daily App Usage / Web URLs / Social Activity */}
      <div className="ss-analytics-grid">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AppWindow size={16} /> Top 10 Applications
            </h2>
          </div>
          <div className="card-body">
            {analytics.topApps.length === 0 ? (
              <div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>No application usage logged.</div>
            ) : (
              <div className="ss-bar-list">
                {analytics.topApps.map((app) => (
                  <div key={app.label}>
                    <div className="ss-bar-item-head">
                      <span className="ss-bar-label" title={app.label}>{app.label}</span>
                      <span>{formatSeconds(app.seconds)}</span>
                    </div>
                    <div className="ss-bar-track">
                      <div
                        className="ss-bar-fill"
                        style={{ width: `${Math.max(4, Math.round((app.seconds / maxAppSec) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Globe size={16} /> Top 10 Web URLs
            </h2>
          </div>
          <div className="card-body">
            {analytics.topUrls.length === 0 ? (
              <div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>No browser URLs captured.</div>
            ) : (
              <div className="ss-bar-list">
                {analytics.topUrls.map((item) => (
                  <div key={item.label}>
                    <div className="ss-bar-item-head">
                      <span className="ss-bar-label" title={item.rawUrl || item.label}>{item.label}</span>
                      <span>{formatSeconds(item.seconds)}</span>
                    </div>
                    <div className="ss-bar-track">
                      <div
                        className="ss-bar-fill"
                        style={{
                          width: `${Math.max(4, Math.round((item.seconds / maxUrlSec) * 100))}%`,
                          background: '#0284c7',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Share2 size={16} /> Social Media Activity
            </h2>
            <span className="badge badge-neutral">
              {formatSeconds(analytics.socialActivity?.totalSeconds || 0)}
            </span>
          </div>
          <div className="card-body">
            {!analytics.socialActivity?.platforms?.length ? (
              <div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>No social platform usage detected.</div>
            ) : (
              <div className="ss-bar-list">
                {analytics.socialActivity.platforms.map((plat) => (
                  <div key={plat.key}>
                    <div className="ss-bar-item-head">
                      <span className="ss-bar-label">{plat.label}</span>
                      <span>{formatSeconds(plat.seconds)}</span>
                    </div>
                    <div className="ss-bar-track">
                      <div
                        className="ss-bar-fill"
                        style={{
                          width: `${Math.max(4, Math.round((plat.seconds / maxSocialSec) * 100))}%`,
                          background: '#d97706',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Lightbox Modal */}
      {selectedShot && (
        <div
          className="ss-lightbox-backdrop"
          onClick={() => setSelectedIndex(null)}
        >
          <div className="ss-lightbox-modal" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <div>
                <h2 className="card-title">
                  {selectedShot.activeAppName} • {formatTimeOnly(selectedShot.timeStamp)}
                </h2>
                {selectedShot.activeAppUrl && (
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {selectedShot.activeAppUrl}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className={`badge ${selectedShot.isActive ? 'badge-success' : 'badge-neutral'}`}>
                  {selectedShot.isActive ? 'ACTIVE' : 'IDLE'}
                </span>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={selectedIndex <= 0}
                  onClick={() => setSelectedIndex((i) => Math.max(0, i - 1))}
                  style={{ padding: '6px 10px' }}
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={selectedIndex >= screenshots.length - 1}
                  onClick={() => setSelectedIndex((i) => Math.min(screenshots.length - 1, i + 1))}
                  style={{ padding: '6px 10px' }}
                >
                  <ChevronRight size={15} />
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setSelectedIndex(null)}
                  style={{ padding: '6px 10px' }}
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className="ss-lightbox-body">
              <img
                src={screenshotService.buildImageUrl(selectedShot.imageUrl)}
                alt={selectedShot.activeAppName}
                className="ss-lightbox-img"
              />

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 13 }}>
                <span>Keyboard Presses: <strong>{selectedShot.metrics.keyPressCount}</strong></span>
                <span>Mouse Clicks: <strong>{selectedShot.metrics.mouseClickCount}</strong></span>
                <span>Mouse Moves: <strong>{selectedShot.metrics.mouseMoveCount}</strong></span>
                <span>Interval Duration: <strong>{formatSeconds(selectedShot.metrics.durationSeconds)}</strong></span>
              </div>

              {selectedShot.appUsage?.length > 0 && (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Application</th>
                        <th>URL / Context</th>
                        <th>Duration</th>
                        <th>Keys</th>
                        <th>Clicks</th>
                        <th>Moves</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedShot.appUsage.map((item, idx) => (
                        <tr key={`${item.appName}-${idx}`}>
                          <td style={{ fontWeight: 600 }}>{item.appName}</td>
                          <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{item.appUrl || '—'}</td>
                          <td>{formatSeconds(item.durationSeconds)}</td>
                          <td>{item.keyPressCount}</td>
                          <td>{item.mouseClickCount}</td>
                          <td>{item.mouseMoveCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
