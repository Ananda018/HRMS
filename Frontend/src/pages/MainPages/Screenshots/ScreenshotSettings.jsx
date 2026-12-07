import { useEffect, useState } from 'react';
import { Monitor, Save, ShieldCheck, Info } from 'lucide-react';
import { screenshotService } from '../../../services/screenshotService';
import './screenshots.css';

export function ScreenshotSettings() {
  const [form, setForm] = useState({
    screenshotResolution: '1280x720',
    idleTime: 180,
    screenshotTime: 300,
    blurScreenshot: true,
  });
  const [presets, setPresets] = useState(['1280x720', '1366x768', '1600x900', '1920x1080', '800x600']);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    screenshotService
      .getSettings()
      .then((res) => {
        if (!active) return;
        const s = res.data?.settings;
        if (s) {
          setForm({
            screenshotResolution: s.screenshotResolution || '1280x720',
            idleTime: Number(s.idleTime) || 180,
            screenshotTime: Number(s.screenshotTime) || 300,
            blurScreenshot: Boolean(s.blurScreenshot),
          });
        }
        if (Array.isArray(res.data?.presets)) {
          setPresets(res.data.presets);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const res = await screenshotService.updateSettings({
        screenshotResolution: form.screenshotResolution,
        idleTime: Number(form.idleTime),
        screenshotTime: Number(form.screenshotTime),
        blurScreenshot: Boolean(form.blurScreenshot),
      });
      const updated = res.data?.settings;
      if (updated) {
        setForm({
          screenshotResolution: updated.screenshotResolution,
          idleTime: updated.idleTime,
          screenshotTime: updated.screenshotTime,
          blurScreenshot: Boolean(updated.blurScreenshot),
        });
      }
      setNotice('Screenshot settings updated successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const formatDurationHint = (seconds) => {
    const mins = (Number(seconds) || 0) / 60;
    return mins >= 1 ? `${mins.toFixed(mins % 1 === 0 ? 0 : 1)} min` : `${seconds} sec`;
  };

  const isPreset = presets.includes(form.screenshotResolution);

  return (
    <div className="ss-page">
      <div className="ss-header">
        <div>
          <h1 className="page-title">Screenshot Settings</h1>
          <p className="page-subtitle">
            Configure desktop agent capture resolution, idle timeout, upload interval, and privacy blur.
          </p>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}
      {notice && <div className="alert-success">{notice}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 2fr) minmax(260px, 1fr)', gap: 16 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Monitor size={17} /> Capture Policy Configuration
            </h2>
          </div>

          {loading ? (
            <div className="card-body" style={{ color: 'var(--text-secondary)' }}>
              Loading screenshot settings...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="form-group">
                <label className="form-label">Screenshot Resolution</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <select
                    className="form-select"
                    value={isPreset ? form.screenshotResolution : 'custom'}
                    onChange={(e) => {
                      if (e.target.value !== 'custom') {
                        setForm((p) => ({ ...p, screenshotResolution: e.target.value }));
                      }
                    }}
                  >
                    {presets.map((preset) => (
                      <option key={preset} value={preset}>
                        {preset}
                      </option>
                    ))}
                    {!isPreset && <option value="custom">Custom ({form.screenshotResolution})</option>}
                  </select>
                  <input
                    className="form-input"
                    value={form.screenshotResolution}
                    onChange={(e) => setForm((p) => ({ ...p, screenshotResolution: e.target.value }))}
                    placeholder="1280x720"
                    required
                  />
                </div>
                <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Target image dimensions (WIDTHxHEIGHT, 640x480 to 3840x2160) used by the desktop app.
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
                <div className="form-group">
                  <label className="form-label">
                    Idle Time Threshold (seconds) — {formatDurationHint(form.idleTime)}
                  </label>
                  <input
                    type="number"
                    min={60}
                    max={7200}
                    className="form-input"
                    required
                    value={form.idleTime}
                    onChange={(e) => setForm((p) => ({ ...p, idleTime: e.target.value }))}
                  />
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                    Seconds of no mouse/keyboard activity before marking capture idle (60–7200s).
                  </span>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Capture Interval (seconds) — {formatDurationHint(form.screenshotTime)}
                  </label>
                  <input
                    type="number"
                    min={60}
                    max={3600}
                    className="form-input"
                    required
                    value={form.screenshotTime}
                    onChange={(e) => setForm((p) => ({ ...p, screenshotTime: e.target.value }))}
                  />
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                    How often active screenshots are uploaded (60–3600s).
                  </span>
                </div>
              </div>

              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: '1px solid var(--border-default)',
                  background: 'var(--bg-page)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <ShieldCheck size={16} color="var(--primary)" /> Privacy Blur on Capture
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    Applies light privacy blur to captured frames before uploading from desktop client.
                  </div>
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.blurScreenshot)}
                    onChange={(e) => setForm((p) => ({ ...p, blurScreenshot: e.target.checked }))}
                    style={{ width: 17, height: 17 }}
                  />
                  {form.blurScreenshot ? 'Enabled' : 'Disabled'}
                </label>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <Save size={15} /> {saving ? 'Saving...' : 'Save Screenshot Settings'}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Info size={17} /> Desktop Agent Guide
            </h2>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 12.5, color: 'var(--text-secondary)' }}>
            <p style={{ margin: 0 }}>
              1. Enable <strong>Desktop Screenshot Capture</strong> on individual staff in{' '}
              <strong>Employees</strong>. Only enabled staff can sign in to the desktop agent.
            </p>
            <p style={{ margin: 0 }}>
              2. Launch the <strong>KoraHR Desktop Tracker</strong> app and sign in using the employee&apos;s KoraHR email and password.
            </p>
            <p style={{ margin: 0 }}>
              3. Desktop API Endpoint:
              <br />
              <code style={{ display: 'inline-block', marginTop: 4, padding: '4px 8px', background: 'var(--bg-page)', borderRadius: 6, color: 'var(--text-primary)' }}>
                {window.location.origin.replace(':5173', ':5000')}/api/apiv2
              </code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
