import { useEffect, useState } from 'react';
import { CheckSquare, Square, Target, Sparkles } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext.jsx';

function getChecklistStorageKey(userId, focusReason) {
  const today = new Date().toISOString().slice(0, 10);
  return `nt_habit_checks:${userId || 'anon'}:${today}:${focusReason}`;
}

export default function HabitObstaclesCard({ userId, refreshKey = 0 }) {
  const { t } = useLanguage();
  const [summary, setSummary] = useState(null);
  const [checked, setChecked] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/insights/obstacles?days=30', {
      credentials: 'include',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setSummary(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [userId, refreshKey]);

  const focusReason = summary?.topReason || 'other';
  const topCustomLabel =
    summary?.topReason === 'other' && summary?.customReasons?.[0]?.label
      ? summary.customReasons[0].label
      : null;
  const tips = t.obstacles?.tips?.[focusReason] || t.obstacles?.tips?.other || [];
  const storageKey = getChecklistStorageKey(userId, focusReason);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      setChecked(Array.isArray(saved) ? saved : []);
    } catch {
      setChecked([]);
    }
  }, [storageKey]);

  const toggleTip = (index) => {
    setChecked((prev) => {
      const next = prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index];
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors in private browsing.
      }
      return next;
    });
  };

  if (!summary) {
    return null;
  }

  return (
    <section className="nt-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Target className="h-5 w-5 nt-gold shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold">{t.obstacles.title}</h2>
            <p className="text-xs nt-muted mt-0.5">{t.obstacles.subtitle}</p>
          </div>
        </div>
        {summary.topReason && (
          <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 text-xs font-medium nt-gold">
            {t.obstacles.mostCommon}: {t.reasons[summary.topReason] || summary.topReason}
            {topCustomLabel ? ` (${topCustomLabel})` : ''}
          </span>
        )}
      </div>

      {/* Ranked counts of recorded obstacles */}
      {summary.totalRecorded === 0 ? (
        <p className="text-xs nt-secondary">{t.obstacles.empty}</p>
      ) : (
        <div className="space-y-3">
          <div className="space-y-2.5" aria-label="Repetitive obstacle counts">
            {summary.causes.map((item) => (
              <div key={item.reason} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{t.reasons[item.reason] || item.reason}</span>
                  <span className="nt-muted tabular-nums">
                    {item.count} {t.obstacles.times} ({item.percent}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-emerald-950/90 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {Array.isArray(summary.customReasons) && summary.customReasons.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1" aria-label="Custom reasons breakdown">
              {summary.customReasons.map((item) => (
                <span
                  key={item.label.toLowerCase()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-xs"
                >
                  <span>{item.label}</span>
                  <span className="nt-gold font-semibold tabular-nums">×{item.count}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Gentle interactive habit checklist tailored to the #1 cause */}
      <div className="border-t pt-4 space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold nt-secondary flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 nt-gold" aria-hidden="true" />
            {t.obstacles.dailySteps}
            {summary.topReason && ` (${t.reasons[summary.topReason]})`}
          </p>
          <span className="text-xs nt-muted tabular-nums">
            {checked.length}/{tips.length} {t.obstacles.doneCount}
          </span>
        </div>

        <ul className="space-y-2">
          {tips.map((tip, idx) => {
            const isDone = checked.includes(idx);
            return (
              <li key={tip}>
                <button
                  type="button"
                  onClick={() => toggleTip(idx)}
                  aria-pressed={isDone}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-start text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isDone
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 line-through opacity-85'
                      : 'nt-card-elevated hover:border-amber-400/40'
                  }`}
                >
                  {isDone ? (
                    <CheckSquare className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <Square className="h-4 w-4 nt-gold shrink-0" aria-hidden="true" />
                  )}
                  <span>{tip}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
