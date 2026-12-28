import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PauseCircle, RotateCcw } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import HabitObstaclesCard from '../insights/HabitObstaclesCard.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';

const MARK_OPTIONS = ['on_time', 'late', 'qada', 'excused'];
const REASON_OPTIONS = ['sleep', 'work', 'travel', 'other'];

export default function TrackerPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dayData, setDayData] = useState(null);
  const [excused, setExcused] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [obstacleTick, setObstacleTick] = useState(0);

  const loadDay = useCallback(async () => {
    if (!user) return;
    setError('');
    try {
      const [dayRes, excusedRes] = await Promise.all([
        fetch(`/api/tracking/day?date=${encodeURIComponent(date)}`, { credentials: 'include' }),
        fetch('/api/streaks/excused', { credentials: 'include' }),
      ]);
      const dayJson = await dayRes.json();
      if (!dayRes.ok) {
        setError(dayJson.error || 'Could not load prayer records');
        setDayData(null);
      } else {
        setDayData(dayJson);
      }
      if (excusedRes.ok) {
        setExcused(await excusedRes.json());
      }
    } catch {
      setError('Could not reach server right now.');
    }
  }, [user, date]);

  useEffect(() => {
    loadDay();
  }, [loadDay]);

  const handleMark = async (prayerKey, status, reason = null) => {
    setFeedback('');
    setError('');
    const res = await fetch('/api/tracking/logs', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        date: dayData.date,
        prayer: prayerKey,
        status,
        reason: reason || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not save mark');
      return;
    }
    setFeedback(`Saved ${t.prayers[prayerKey]} as ${t.statuses[status]}.`);
    setObstacleTick((n) => n + 1);
    loadDay();
  };

  const handleMissedReason = async (prayerKey, reason) => {
    if (!reason) return;
    const res = await fetch('/api/insights/missed-reasons', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ date: dayData.date, prayer: prayerKey, reason }),
    });
    if (res.ok) {
      setFeedback(`Reason saved for ${t.prayers[prayerKey]}.`);
      setObstacleTick((n) => n + 1);
      loadDay();
    }
  };

  const handleUndo = async (prayerKey) => {
    setFeedback('');
    setError('');
    const res = await fetch(`/api/tracking/logs/${dayData.date}/${prayerKey}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (res.ok) {
      setFeedback(`Undid mark for ${t.prayers[prayerKey]}.`);
      loadDay();
    } else {
      const data = await res.json();
      setError(data.error || 'Could not undo mark');
    }
  };

  const toggleExcusedMode = async () => {
    const endpoint = excused?.active ? '/api/streaks/excused/end' : '/api/streaks/excused/start';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({}),
    });
    if (res.ok) {
      const data = await res.json();
      setFeedback(data.message);
      loadDay();
    }
  };

  if (!user) {
    return (
      <div className="nt-card p-8 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold">{t.tracker.title}</h1>
        <p className="text-sm nt-secondary">{t.tracker.loginRequired}</p>
        <Link to="/auth" className="nt-btn-gold inline-block px-5 py-2 text-sm">
          {t.nav.signIn}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">{t.tracker.title}</h1>
          <p className="mt-1 text-sm nt-secondary">{t.tracker.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="tracker-date" className="text-xs nt-muted">
            {t.history.date}
          </label>
          <input
            id="tracker-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="nt-input px-3 py-1.5 text-sm"
          />
        </div>
      </div>

      {/* Private Excused Mode Toggle */}
      <section className="nt-card p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <PauseCircle className="h-5 w-5 text-teal-300 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-semibold">{t.tracker.excusedMode}</h2>
            <p className="text-xs nt-muted">
              {excused?.active ? t.tracker.excusedActive : t.tracker.excusedDesc}
            </p>
          </div>
        </div>
        <button type="button" onClick={toggleExcusedMode} className={excused?.active ? 'nt-btn-emerald px-4 py-2 text-xs' : 'nt-btn-outline px-4 py-2 text-xs'}>
          {excused?.active ? t.tracker.endExcused : t.tracker.startExcused}
        </button>
      </section>

      {error && <p className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-3 text-sm text-rose-300">{error}</p>}
      {feedback && <p className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 p-3 text-sm text-emerald-300">{feedback}</p>}

      {dayData && (
        <div className="space-y-3">
          {dayData.prayers.map((prayer) => (
            <article key={prayer.key} className="nt-card p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <h3 className="text-lg font-semibold">{t.prayers[prayer.key] || prayer.name}</h3>
                  <StatusBadge status={prayer.status} />
                </div>
                <p className="text-xs nt-muted">
                  {prayer.startLocal} — {prayer.endLocal}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {MARK_OPTIONS.map((statusOption) => (
                  <button
                    key={statusOption}
                    type="button"
                    onClick={() => handleMark(prayer.key, statusOption, prayer.reason)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition ${
                      prayer.marked && prayer.status === statusOption
                        ? 'bg-amber-400 text-[#052019] border-amber-400 font-semibold'
                        : 'nt-btn-outline'
                    }`}
                  >
                    {t.statuses[statusOption]}
                  </button>
                ))}

                {(prayer.status === 'late' || prayer.status === 'qada' || prayer.status === 'missed') && (
                  <select
                    aria-label={`${t.reasons.addReason} for ${prayer.name}`}
                    value={prayer.reason || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (prayer.status === 'missed') handleMissedReason(prayer.key, val);
                      else handleMark(prayer.key, prayer.status, val || null);
                    }}
                    className="nt-input px-2.5 py-1.5 text-xs"
                  >
                    <option value="">{t.reasons.addReason}</option>
                    {REASON_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        {t.reasons[r]}
                      </option>
                    ))}
                  </select>
                )}

                {prayer.marked && (
                  <button
                    type="button"
                    onClick={() => handleUndo(prayer.key)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t.tracker.undo}
                  </button>
                )}
              </div>
            </article>
          ))}
          <p className="text-xs nt-muted">{t.tracker.futureNote}</p>
        </div>
      )}

      {/* Repetitive obstacles counter + gentle daily habit checklist */}
      <HabitObstaclesCard userId={user.id} refreshKey={obstacleTick} />
    </div>
  );
}
