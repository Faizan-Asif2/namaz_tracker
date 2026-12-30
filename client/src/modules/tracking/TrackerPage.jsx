import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, PauseCircle, RotateCcw } from 'lucide-react';
import StatusBadge from './StatusBadge.jsx';
import HabitObstaclesCard from '../insights/HabitObstaclesCard.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';

const MARK_OPTIONS = ['on_time', 'late', 'qada', 'excused'];
const PRESET_REASONS = ['sleep', 'work', 'travel'];
const MAX_REASON_NOTE_LENGTH = 200;

export default function TrackerPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dayData, setDayData] = useState(null);
  const [excused, setExcused] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [obstacleTick, setObstacleTick] = useState(0);
  // Tracks which prayer row has the manual custom-reason input open and its draft text.
  const [editingReasonPrayer, setEditingReasonPrayer] = useState(null);
  const [customReasonDraft, setCustomReasonDraft] = useState('');

  const userId = user?.id;
  const loadDay = useCallback(async () => {
    if (!userId) return;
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
  }, [userId, date]);

  useEffect(() => {
    loadDay();
  }, [loadDay]);

  useEffect(() => {
    setEditingReasonPrayer(null);
    setCustomReasonDraft('');
  }, [date]);

  const handleMark = async (prayerKey, status, reason = null, reasonNote = null) => {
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
        reason: reason || null,
        reasonNote: reason ? reasonNote || null : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not save mark');
      return false;
    }
    setFeedback(`Saved ${t.prayers[prayerKey]} as ${t.statuses[status]}.`);
    setObstacleTick((n) => n + 1);
    loadDay();
    return true;
  };

  const handleMissedReason = async (prayerKey, reason, note = null) => {
    if (!reason) return false;
    setFeedback('');
    setError('');
    const res = await fetch('/api/insights/missed-reasons', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        date: dayData.date,
        prayer: prayerKey,
        reason,
        note: note || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not save reason');
      return false;
    }
    setFeedback(`Reason saved for ${t.prayers[prayerKey]}.`);
    setObstacleTick((n) => n + 1);
    loadDay();
    return true;
  };

  const openCustomReasonEditor = (prayer) => {
    setError('');
    setEditingReasonPrayer(prayer.key);
    setCustomReasonDraft(prayer.reason === 'other' ? prayer.reasonNote || '' : '');
  };

  const closeCustomReasonEditor = () => {
    setEditingReasonPrayer(null);
    setCustomReasonDraft('');
  };

  const handleSaveCustomReason = async (prayer) => {
    const trimmed = customReasonDraft.trim();
    if (!trimmed) {
      setError(t.reasons.customRequired);
      return;
    }
    const saved =
      prayer.status === 'missed'
        ? await handleMissedReason(prayer.key, 'other', trimmed)
        : await handleMark(prayer.key, prayer.status, 'other', trimmed);
    if (saved) {
      closeCustomReasonEditor();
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
      if (editingReasonPrayer === prayerKey) closeCustomReasonEditor();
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
                    onClick={() =>
                      handleMark(prayer.key, statusOption, prayer.reason, prayer.reasonNote)
                    }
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
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`${t.reasons.addReason} for ${prayer.name}`}
                      value={editingReasonPrayer === prayer.key ? 'other' : prayer.reason || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'other') {
                          openCustomReasonEditor(prayer);
                          return;
                        }
                        if (editingReasonPrayer === prayer.key) closeCustomReasonEditor();
                        if (prayer.status === 'missed') {
                          if (val) handleMissedReason(prayer.key, val, null);
                        } else {
                          handleMark(prayer.key, prayer.status, val || null, null);
                        }
                      }}
                      className="nt-input px-2.5 py-1.5 text-xs"
                    >
                      <option value="">{t.reasons.addReason}</option>
                      {PRESET_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {t.reasons[r]}
                        </option>
                      ))}
                      <option value="other">{t.reasons.writeOwn}</option>
                    </select>

                    {editingReasonPrayer === prayer.key ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="text"
                          aria-label={`${t.reasons.customPlaceholder} for ${prayer.name}`}
                          placeholder={t.reasons.customPlaceholder}
                          maxLength={MAX_REASON_NOTE_LENGTH}
                          value={customReasonDraft}
                          onChange={(e) => setCustomReasonDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveCustomReason(prayer);
                            } else if (e.key === 'Escape') {
                              closeCustomReasonEditor();
                            }
                          }}
                          className="nt-input px-2.5 py-1.5 text-xs w-52 sm:w-60"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveCustomReason(prayer)}
                          className="nt-btn-emerald px-2.5 py-1.5 text-xs"
                        >
                          {t.reasons.saveReason}
                        </button>
                        <button
                          type="button"
                          onClick={closeCustomReasonEditor}
                          className="nt-btn-outline px-2.5 py-1.5 text-xs"
                        >
                          {t.reasons.cancelReason}
                        </button>
                      </div>
                    ) : (
                      prayer.reason === 'other' &&
                      prayer.reasonNote && (
                        <button
                          type="button"
                          onClick={() => openCustomReasonEditor(prayer)}
                          aria-label={`${t.reasons.editReason} for ${prayer.name}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-xs nt-gold hover:bg-amber-400/20"
                        >
                          <span>{prayer.reasonNote}</span>
                          <Pencil className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </button>
                      )
                    )}
                  </div>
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
