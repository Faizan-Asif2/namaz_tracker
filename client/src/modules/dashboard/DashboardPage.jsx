import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Compass,
  Flame,
  Snowflake,
  Sparkles,
  Calendar,
  ArrowRight,
  Sunrise,
  Sun,
  CloudSun,
  Sunset,
  MoonStar,
} from 'lucide-react';
import YearlyHeatmap from '../tracking/YearlyHeatmap.jsx';
import StatusBadge from '../tracking/StatusBadge.jsx';
import { buildPreviewDays } from '../tracking/heatmapUtils.js';
import { findNextPrayer, formatCountdown } from '../prayer/prayerTimeUtils.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';

const PRAYER_ICONS = {
  fajr: Sunrise,
  dhuhr: Sun,
  asr: CloudSun,
  maghrib: Sunset,
  isha: MoonStar,
};

export default function DashboardPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [schedule, setSchedule] = useState(null);
  const [tomorrowSchedule, setTomorrowSchedule] = useState(null);
  const [dayData, setDayData] = useState(null);
  const [qibla, setQibla] = useState(null);
  const [streaks, setStreaks] = useState(null);
  const [insight, setInsight] = useState(null);
  const [comeback, setComeback] = useState(null);
  const [historyState, setHistoryState] = useState(() => ({
    days: buildPreviewDays(),
    isPreview: true,
  }));
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const hasLocation =
      user &&
      typeof user.latitude === 'number' &&
      typeof user.longitude === 'number' &&
      Boolean(user.timeZone);

    if (hasLocation) {
      Promise.all([
        fetch('/api/tracking/day', { credentials: 'include', signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/prayer/times', { credentials: 'include', signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/prayer/qibla', { credentials: 'include', signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/tracking/history', { credentials: 'include', signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/streaks', { credentials: 'include', signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/insights/weekly', { credentials: 'include', signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/insights/comeback', { credentials: 'include', signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([dayRes, timesRes, qiblaRes, histRes, streakRes, insightRes, comebackRes]) => {
          if (dayRes) setDayData(dayRes);
          if (timesRes) {
            setSchedule(timesRes);
            // Fetch tomorrow's Fajr for smooth post-Isha countdown.
            const [y, m, d] = timesRes.date.split('-').map(Number);
            const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
            fetch(`/api/prayer/times?date=${next}`, { credentials: 'include', signal: controller.signal })
              .then((r) => (r.ok ? r.json() : null))
              .then((tRes) => tRes && setTomorrowSchedule(tRes))
              .catch(() => {});
          }
          if (qiblaRes) setQibla(qiblaRes);
          if (histRes && Array.isArray(histRes.days)) {
            setHistoryState({ days: histRes.days, isPreview: false });
          }
          if (streakRes) setStreaks(streakRes);
          if (insightRes) setInsight(insightRes);
          if (comebackRes) setComeback(comebackRes.comeback);
        })
        .catch(() => {});
    } else if (user) {
      fetch('/api/streaks', { credentials: 'include', signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => s && setStreaks(s))
        .catch(() => {});
      fetch('/api/tracking/history', { credentials: 'include', signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((h) => h && Array.isArray(h.days) && setHistoryState({ days: h.days, isPreview: false }))
        .catch(() => {});
    }

    return () => controller.abort();
  }, [user]);

  const prayers = dayData?.prayers || schedule?.prayers || [];
  const nextPrayer = schedule
    ? findNextPrayer(schedule.prayers, tomorrowSchedule?.prayers, nowMs)
    : null;
  const countdown = nextPrayer ? formatCountdown(nextPrayer.targetMs - nowMs) : null;
  const onTimeToday = dayData?.summary?.onTime ?? 0;

  const handleStartComeback = async () => {
    const res = await fetch('/api/insights/comeback/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        preferredPrayer: insight?.weakestPrayer || 'fajr',
        advance: Boolean(comeback?.readyToLevelUp),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setComeback(data.comeback);
    }
  };

  return (
    <div className="space-y-6">
      {/* Peaceful Hero / Greeting Card with subtle mosque silhouette */}
      <section className="nt-card relative overflow-hidden p-6 sm:p-8">
        <svg
          aria-hidden="true"
          viewBox="0 0 600 120"
          className="pointer-events-none absolute bottom-0 right-0 h-28 w-auto opacity-[0.07]"
          fill="currentColor"
        >
          <path d="M0 120V92h40v-18c0-18 14-32 32-32s32 14 32 32v18h20V50h8V26l4-10 4 10v24h8v42h30V76c0-26 22-48 48-48s48 22 48 48v16h34V38h10V18l4-10 4 10v20h10v54h42c0-20 16-36 36-36s36 16 36 36v28H0z" />
        </svg>

        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest nt-gold">
              {t.greeting.welcome}
            </p>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl font-bold">
              {user ? user.name : 'Welcome'}
            </h1>
            <p className="mt-1.5 text-sm nt-secondary max-w-xl">
              {t.greeting.peaceful}
            </p>
            {schedule && (
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs nt-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  {schedule.date}
                </span>
                {schedule.hijriDate && <span>• {schedule.hijriDate}</span>}
                {user?.locationLabel && <span>• {user.locationLabel}</span>}
              </div>
            )}
          </div>

          {nextPrayer ? (
            <div className="nt-card-elevated px-5 py-4 text-center md:min-w-[220px]">
              <p className="text-xs uppercase tracking-wider nt-muted">
                {t.greeting.nextPrayer}
              </p>
              <p className="mt-0.5 text-2xl font-bold nt-gold">
                {t.prayers[nextPrayer.prayer.key] || nextPrayer.prayer.name}
              </p>
              <p className="font-mono text-2xl font-semibold tracking-wider mt-1">
                {countdown}
              </p>
              <p className="text-xs nt-muted mt-0.5">
                {nextPrayer.prayer.startLocal}
              </p>
            </div>
          ) : (
            <div className="nt-card-elevated px-5 py-4 text-sm nt-secondary max-w-xs">
              <p>{t.greeting.setLocationPrompt}</p>
              <Link to={user ? '/settings' : '/auth'} className="nt-btn-gold mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
                <span>{user ? t.greeting.goToSettings : t.nav.signIn}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Simple 3-step guide for first-time visitors */}
      {(!user || typeof user?.latitude !== 'number') && (
        <section className="nt-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider nt-gold mb-3">
            Quick start — easy as 1, 2, 3
          </p>
          <div className="grid gap-3 sm:grid-cols-3 text-sm">
            <div className="nt-card-elevated p-3.5">
              <p className="font-semibold">1. Pick your city</p>
              <p className="text-xs nt-muted mt-0.5">Use GPS or search your city name in Settings.</p>
            </div>
            <div className="nt-card-elevated p-3.5">
              <p className="font-semibold">2. See exact times</p>
              <p className="text-xs nt-muted mt-0.5">All 5 prayer times and Qibla update automatically.</p>
            </div>
            <div className="nt-card-elevated p-3.5">
              <p className="font-semibold">3. Tap when prayed</p>
              <p className="text-xs nt-muted mt-0.5">Keep track gently and get optional email reminders.</p>
            </div>
          </div>
        </section>
      )}

      {/* Five Individual Prayer Cards */}
      <section aria-label="Daily prayers">
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
          {(prayers.length > 0
            ? prayers
            : ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((key) => ({
                key,
                name: t.prayers[key],
                startLocal: '--:--',
                endLocal: '--:--',
                status: 'pending',
              }))
          ).map((prayer) => {
            const Icon = PRAYER_ICONS[prayer.key] || Sun;
            const isNext = nextPrayer?.prayer?.key === prayer.key && !nextPrayer?.isTomorrow;
            return (
              <div
                key={prayer.key}
                className={`nt-card p-4 flex flex-col justify-between gap-3 ${
                  isNext ? 'ring-1 ring-amber-400/60' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">
                    {t.prayers[prayer.key] || prayer.name}
                  </span>
                  <Icon className="h-4 w-4 nt-gold" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xl font-bold tabular-nums">{prayer.startLocal}</p>
                  <p className="text-[11px] nt-muted">Ends {prayer.endLocal}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <StatusBadge status={prayer.status} />
                  <Link
                    to="/tracker"
                    className="text-xs font-medium nt-gold hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                  >
                    {t.greeting.update}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Summary Row: Progress, Qibla Preview, Streaks & Freezes */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="nt-card p-5 space-y-3">
          <h2 className="text-sm font-semibold nt-secondary">{t.greeting.dailyProgress}</h2>
          <p className="text-3xl font-bold text-emerald-400">
            {onTimeToday} <span className="text-base font-normal nt-muted">/ 5 on time</span>
          </p>
          <div className="h-2.5 w-full rounded-full bg-emerald-950 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400 transition-all duration-300"
              style={{ width: `${Math.min(100, (onTimeToday / 5) * 100)}%` }}
            />
          </div>
          {dayData?.summary && (
            <p className="text-xs nt-muted">
              Late: {dayData.summary.late} • Qada: {dayData.summary.qada} • Excused: {dayData.summary.excused}
            </p>
          )}
        </div>

        <div className="nt-card p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold nt-secondary">{t.greeting.qiblaPreview}</h2>
            <Compass className="h-5 w-5 nt-gold" aria-hidden="true" />
          </div>
          <div>
            <p className="text-3xl font-bold nt-gold">
              {qibla ? `${qibla.bearing}° ${qibla.cardinal}` : '—'}
            </p>
            <p className="text-xs nt-muted mt-0.5">
              {qibla ? `${qibla.distanceKm.toLocaleString()} km to Kaaba` : 'Save your location to view bearing'}
            </p>
          </div>
          <Link to="/qibla" className="text-xs font-semibold nt-gold hover:underline inline-flex items-center gap-1">
            {t.greeting.openQibla} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="nt-card p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold nt-secondary">{t.streaks.title}</h2>
            <Flame className="h-5 w-5 text-amber-400" aria-hidden="true" />
          </div>
          <p className="text-3xl font-bold">
            {streaks?.fullDay?.current ?? 0}{' '}
            <span className="text-sm font-normal nt-muted">days</span>
          </p>
          <p className="text-xs nt-secondary">
            {streaks?.fullDay?.message || 'Every fresh start begins with the very next prayer.'}
          </p>
          {streaks?.fullDay?.freezes && (
            <div className="flex items-center gap-2 text-xs nt-muted pt-1">
              <Snowflake className="h-3.5 w-3.5 text-sky-300" />
              <span>
                {t.streaks.freezesAvailable}: <strong>{streaks.fullDay.freezes.available}</strong> (next in {streaks.fullDay.freezes.daysUntilNext}d)
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Weekly Private Insight & Comeback Mode */}
      {user && (insight || streaks) && (
        <section className="grid gap-4 md:grid-cols-2">
          {insight && (
            <div className="nt-card p-5 space-y-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 nt-gold" />
                <h2 className="text-sm font-semibold nt-secondary">{t.insights.weeklyTitle}</h2>
              </div>
              <p className="text-sm">{insight.headline}</p>
              {insight.smartReminderSuggestion && (
                <Link
                  to="/settings"
                  className="inline-flex items-center gap-1 text-xs font-medium nt-gold hover:underline pt-1"
                >
                  {insight.smartReminderSuggestion.message} <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          )}

          <div className="nt-card p-5 space-y-2">
            <h2 className="text-sm font-semibold nt-secondary">{t.insights.comebackTitle}</h2>
            {comeback ? (
              <>
                <p className="text-sm">{comeback.message}</p>
                {comeback.readyToLevelUp && (
                  <button type="button" onClick={handleStartComeback} className="nt-btn-gold px-3 py-1.5 text-xs">
                    {t.insights.advanceComeback}
                  </button>
                )}
              </>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs nt-muted">
                  Start small with one prayer on time for 3 days, then grow gently.
                </p>
                <button type="button" onClick={handleStartComeback} className="nt-btn-outline px-3 py-1.5 text-xs shrink-0">
                  {t.insights.startComeback}
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Full-Year Contribution Heatmap */}
      <section className="flex justify-center">
        <YearlyHeatmap days={historyState.days} isPreview={historyState.isPreview} />
      </section>
    </div>
  );
}
