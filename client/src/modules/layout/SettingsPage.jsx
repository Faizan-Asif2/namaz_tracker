import { useEffect, useState } from 'react';
import { Download, Trash2, Bell, Globe } from 'lucide-react';
import LocationPicker from '../location/LocationPicker.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { useTheme } from '../theme/ThemeContext.jsx';

export default function SettingsPage() {
  const { user, refreshUser, logout } = useAuth();
  const { t, language, setLanguage, languages } = useLanguage();
  const { theme, setTheme } = useTheme();

  const [calcSettings, setCalcSettings] = useState({
    calculationMethod: 'Karachi',
    asrSchool: 'Hanafi',
    ishaEndPreference: 'midnight',
  });
  const [methods, setMethods] = useState(['Karachi', 'MuslimWorldLeague', 'ISNA', 'Egyptian', 'UmmAlQura']);
  const [ishaExplanation, setIshaExplanation] = useState({});
  const [notifPrefs, setNotifPrefs] = useState({ notifyPrayerStart: true, notifyEndingSoon: true });
  const [emailQuota, setEmailQuota] = useState(null);
  const [qadaPlan, setQadaPlan] = useState({ fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0, dailyTarget: 1, totalRemaining: 0, estimatedDays: 0 });
  const [phone, setPhone] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setPhone(user.phoneNumber || '');
    Promise.all([
      fetch('/api/prayer/settings', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
      fetch('/api/notifications/preferences', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
      fetch('/api/insights/qada-plan', { credentials: 'include' }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([sData, nData, qData]) => {
        if (sData) {
          setCalcSettings(sData.settings);
          setMethods(sData.options.calculationMethods);
          setIshaExplanation(sData.explanations.ishaEndPreference || {});
        }
        if (nData) {
          setNotifPrefs(nData.preferences);
          setEmailQuota(nData.emailQuota);
        }
        if (qData?.plan) {
          setQadaPlan(qData.plan);
        }
      })
      .catch(() => {});
  }, [user]);

  const handleSaveLocation = async (loc) => {
    if (!user) return;
    setMessage('');
    setError('');
    try {
      const res = await fetch('/api/prayer/location', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          latitude: loc.latitude,
          longitude: loc.longitude,
          timeZone: loc.timeZone,
          locationLabel: loc.label || loc.name || 'Saved location',
          countryCode: loc.countryCode || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMessage('Location saved.');
        refreshUser();
      } else {
        setError(data.error || 'Could not save location.');
      }
    } catch {
      setError('Could not save location right now.');
    }
  };

  const handleLanguageChange = async (nextLang) => {
    setLanguage(nextLang);
    if (!user) return;
    await fetch('/api/account/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ language: nextLang }),
    }).catch(() => {});
  };

  const handleThemeChange = async (nextTheme) => {
    setTheme(nextTheme);
    if (!user) return;
    await fetch('/api/account/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ theme: nextTheme }),
    }).catch(() => {});
  };

  const handleSaveCalc = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    const res = await fetch('/api/prayer/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(calcSettings),
    });
    if (res.ok) setMessage(t.settings.saved);
    else setError('Could not save calculation settings.');
  };

  const handleSaveNotif = async () => {
    setMessage('');
    setError('');
    const res = await fetch('/api/notifications/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(notifPrefs),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) setMessage('Notification preferences saved.');
    else setError(data.error || 'Could not save notification preferences.');
  };

  const handleSavePhone = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    const res = await fetch('/api/auth/phone', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ phoneNumber: phone.trim() || null }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error || 'Invalid phone format');
    else setMessage(data.note);
  };

  const handleSaveQada = async (e) => {
    e.preventDefault();
    const res = await fetch('/api/insights/qada-plan', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        fajr: Number(qadaPlan.fajr) || 0,
        dhuhr: Number(qadaPlan.dhuhr) || 0,
        asr: Number(qadaPlan.asr) || 0,
        maghrib: Number(qadaPlan.maghrib) || 0,
        isha: Number(qadaPlan.isha) || 0,
        dailyTarget: Math.max(1, Number(qadaPlan.dailyTarget) || 1),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setQadaPlan(data.plan);
      setMessage('Qada recovery plan updated.');
    }
  };

  const handleLogQada = async (prayerKey) => {
    const res = await fetch('/api/insights/qada-plan/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ prayer: prayerKey }),
    });
    if (res.ok) {
      const data = await res.json();
      setQadaPlan(data.plan);
    }
  };

  const handleExport = async () => {
    const res = await fetch('/api/account/export', { credentials: 'include' });
    if (!res.ok) return;
    const blob = new Blob([await res.text()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'namaz-tracker-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (e) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/account', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ password: deletePassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not delete account');
      return;
    }
    await logout();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">{t.settings.title}</h1>
        <p className="mt-1 text-sm nt-secondary">{t.settings.subtitle}</p>
      </div>

      {message && <p className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 p-3 text-sm text-emerald-300">{message}</p>}
      {error && <p className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-sm text-rose-300">{error}</p>}

      {/* Display & Language */}
      <section className="nt-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 nt-gold" />
          <h2 className="text-lg font-semibold">{t.settings.displaySection}</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-lang" className="block text-xs nt-muted mb-1">{t.settings.language}</label>
            <select id="set-lang" value={language} onChange={(e) => handleLanguageChange(e.target.value)} className="nt-input w-full px-3 py-2 text-sm">
              {languages.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="set-theme" className="block text-xs nt-muted mb-1">{t.settings.theme}</label>
            <select id="set-theme" value={theme} onChange={(e) => handleThemeChange(e.target.value)} className="nt-input w-full px-3 py-2 text-sm">
              <option value="dark">{t.settings.dark}</option>
              <option value="light">{t.settings.light}</option>
            </select>
          </div>
        </div>
      </section>

      {/* Location Picker */}
      <section className="nt-card p-6 space-y-4">
        <h2 className="text-lg font-semibold">{t.settings.locationSection}</h2>
        <LocationPicker
          onSelectLocation={handleSaveLocation}
          savedLocation={
            user && typeof user.latitude === 'number' && typeof user.longitude === 'number'
              ? {
                  label: user.locationLabel || 'Saved location',
                  latitude: user.latitude,
                  longitude: user.longitude,
                  timeZone: user.timeZone || 'UTC',
                  countryCode: user.countryCode || null,
                }
              : null
          }
        />
      </section>

      {user && (
        <>
          {/* Calculation settings */}
          <form onSubmit={handleSaveCalc} className="nt-card p-6 space-y-4">
            <h2 className="text-lg font-semibold">{t.settings.calculationSection}</h2>
            <p className="text-xs nt-muted">{t.settings.pakistanNote}</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="calc-method" className="block text-xs nt-muted mb-1">{t.settings.method}</label>
                <select
                  id="calc-method"
                  value={calcSettings.calculationMethod}
                  onChange={(e) => setCalcSettings((s) => ({ ...s, calculationMethod: e.target.value }))}
                  className="nt-input w-full px-3 py-2 text-sm"
                >
                  {methods.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="asr-school" className="block text-xs nt-muted mb-1">{t.settings.asrSchool}</label>
                <select
                  id="asr-school"
                  value={calcSettings.asrSchool}
                  onChange={(e) => setCalcSettings((s) => ({ ...s, asrSchool: e.target.value }))}
                  className="nt-input w-full px-3 py-2 text-sm"
                >
                  <option value="Hanafi">Hanafi</option>
                  <option value="Shafi">Shafi</option>
                </select>
              </div>
              <div>
                <label htmlFor="isha-rule" className="block text-xs nt-muted mb-1">{t.settings.ishaRule}</label>
                <select
                  id="isha-rule"
                  value={calcSettings.ishaEndPreference}
                  onChange={(e) => setCalcSettings((s) => ({ ...s, ishaEndPreference: e.target.value }))}
                  className="nt-input w-full px-3 py-2 text-sm"
                >
                  <option value="midnight">Islamic midnight (default)</option>
                  <option value="fajr">Fajr</option>
                </select>
              </div>
            </div>
            {ishaExplanation[calcSettings.ishaEndPreference] && (
              <p className="text-xs nt-secondary">{ishaExplanation[calcSettings.ishaEndPreference]}</p>
            )}
            <button type="submit" className="nt-btn-gold px-5 py-2 text-sm">{t.settings.saveSettings}</button>
          </form>

          {/* Notifications */}
          <section className="nt-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 nt-gold" />
              <h2 className="text-lg font-semibold">{t.settings.notificationsSection}</h2>
            </div>
            <label className="flex items-center gap-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={notifPrefs.notifyPrayerStart}
                onChange={(e) => setNotifPrefs((p) => ({ ...p, notifyPrayerStart: e.target.checked }))}
              />
              {t.settings.notifyStart}
            </label>
            <label className="flex items-center gap-3 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={notifPrefs.notifyEndingSoon}
                onChange={(e) => setNotifPrefs((p) => ({ ...p, notifyEndingSoon: e.target.checked }))}
              />
              {t.settings.notifyEnd}
            </label>
            {emailQuota && (
              <p className="text-xs nt-muted">
                Daily reminder emails used today: {emailQuota.sentCount} of {emailQuota.limit}
              </p>
            )}
            <button type="button" onClick={handleSaveNotif} className="nt-btn-outline px-4 py-2 text-xs">
              {t.settings.saveSettings}
            </button>
          </section>

          {/* Qada Recovery Plan */}
          <form onSubmit={handleSaveQada} className="nt-card p-6 space-y-4">
            <h2 className="text-lg font-semibold">{t.settings.qadaSection}</h2>
            <p className="text-xs nt-secondary">
              Catch up on older missed prayers gently by setting how many you have left and a small daily goal.
            </p>
            <p className="text-xs nt-muted">
              Left to make up: <strong>{qadaPlan.totalRemaining}</strong> • Daily goal: <strong>{qadaPlan.dailyTarget}</strong> • Estimated days: <strong>{qadaPlan.estimatedDays}</strong>
            </p>
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-6">
              {['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((p) => (
                <div key={p} className="space-y-1">
                  <label htmlFor={`qada-${p}`} className="block text-xs nt-muted">{t.prayers[p]}</label>
                  <input
                    id={`qada-${p}`}
                    type="number"
                    min={0}
                    value={qadaPlan[p]}
                    onChange={(e) => setQadaPlan((prev) => ({ ...prev, [p]: Number(e.target.value) }))}
                    className="nt-input w-full px-2.5 py-1.5 text-sm"
                  />
                  <button type="button" onClick={() => handleLogQada(p)} className="text-[11px] nt-gold hover:underline">
                    -1 completed
                  </button>
                </div>
              ))}
              <div className="space-y-1">
                <label htmlFor="qada-daily" className="block text-xs nt-muted">Daily target</label>
                <input
                  id="qada-daily"
                  type="number"
                  min={1}
                  max={25}
                  value={qadaPlan.dailyTarget}
                  onChange={(e) => setQadaPlan((prev) => ({ ...prev, dailyTarget: Number(e.target.value) }))}
                  className="nt-input w-full px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>
            <button type="submit" className="nt-btn-outline px-4 py-2 text-xs">Save qada plan</button>
          </form>

          {/* Phone format only */}
          <form onSubmit={handleSavePhone} className="nt-card p-6 space-y-3">
            <h2 className="text-lg font-semibold">{t.settings.phoneSection}</h2>
            <p className="text-xs nt-muted">{t.settings.phoneNote}</p>
            <div className="flex flex-wrap gap-3">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+923001234567"
                className="nt-input px-3 py-2 text-sm flex-1 min-w-[200px]"
              />
              <button type="submit" className="nt-btn-outline px-4 py-2 text-xs">Save phone</button>
            </div>
          </form>

          {/* Export & Delete */}
          <section className="nt-card p-6 space-y-4">
            <h2 className="text-lg font-semibold">{t.settings.accountSection}</h2>
            <button type="button" onClick={handleExport} className="nt-btn-outline inline-flex items-center gap-2 px-4 py-2 text-sm">
              <Download className="h-4 w-4" />
              {t.settings.exportData}
            </button>

            <form onSubmit={handleDelete} className="border-t pt-4 space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <p className="text-xs text-rose-300">
                Permanently delete your account and all saved prayer data. This cannot be undone.
              </p>
              <div className="flex flex-wrap gap-3">
                <input
                  type="password"
                  required
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Enter password to confirm"
                  className="nt-input px-3 py-2 text-sm flex-1 min-w-[200px]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                  {t.settings.deleteAccount}
                </button>
              </div>
            </form>
          </section>
        </>
      )}
    </div>
  );
}
