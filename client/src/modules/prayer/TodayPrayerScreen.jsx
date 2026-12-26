import { useEffect, useState } from 'react';
import {
  addOneDay,
  findNextPrayer,
  formatCountdown,
  getPrayerWindowStatus,
} from './prayerTimeUtils.js';

function getDateInTimeZone(timeZone) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year').value;
    const m = parts.find((p) => p.type === 'month').value;
    const d = parts.find((p) => p.type === 'day').value;
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

const STATUS_STYLES = {
  current: {
    label: 'Now',
    symbol: '●',
    badgeClass: 'border-amber-300/60 bg-amber-400/20 text-amber-200',
    cardClass: 'border-amber-300/80 bg-emerald-900/80 shadow-amber-400/10',
  },
  upcoming: {
    label: 'Upcoming',
    symbol: '◷',
    badgeClass: 'border-emerald-500/40 bg-emerald-800/40 text-emerald-200',
    cardClass: 'border-emerald-700/60 bg-emerald-950/75',
  },
  ended: {
    label: 'Ended',
    symbol: '✓',
    badgeClass: 'border-emerald-800 bg-emerald-950/80 text-emerald-100/60',
    cardClass: 'border-emerald-900 bg-emerald-950/50 opacity-85',
  },
};

export default function TodayPrayerScreen({ location }) {
  const todayInZone = getDateInTimeZone(location.timeZone);
  const [date, setDate] = useState(todayInZone);
  const [schedule, setSchedule] = useState(null);
  const [tomorrowSchedule, setTomorrowSchedule] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Reset selected date when the user switches to a city in a different time zone.
  useEffect(() => {
    setDate(getDateInTimeZone(location.timeZone));
  }, [location.latitude, location.longitude, location.timeZone]);

  // Tick once per second so the Next Prayer countdown stays live.
  useEffect(() => {
    const timerId = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(timerId);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSchedule() {
      setLoading(true);
      setError(null);

      const buildUrl = (targetDate) => {
        const params = new URLSearchParams({
          latitude: String(location.latitude),
          longitude: String(location.longitude),
          timeZone: location.timeZone,
          date: targetDate,
        });
        if (location.countryCode) {
          params.set('countryCode', location.countryCode);
        }
        return `/api/prayer/preview?${params.toString()}`;
      };

      try {
        const isViewingToday = date === getDateInTimeZone(location.timeZone);
        const requests = [fetch(buildUrl(date), { signal: controller.signal })];
        if (isViewingToday) {
          requests.push(fetch(buildUrl(addOneDay(date)), { signal: controller.signal }));
        }

        const responses = await Promise.all(requests);
        const todayData = await responses[0].json();
        if (!responses[0].ok) {
          throw new Error(todayData.error || 'Could not load prayer times.');
        }

        let nextDayData = null;
        if (responses[1] && responses[1].ok) {
          nextDayData = await responses[1].json();
        }

        setSchedule(todayData);
        setTomorrowSchedule(nextDayData);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setSchedule(null);
          setTomorrowSchedule(null);
          setError(err.message || 'Could not load prayer times.');
        }
      } finally {
        setLoading(false);
      }
    }

    loadSchedule();
    return () => controller.abort();
  }, [location, date]);

  const isViewingToday = date === todayInZone;
  const nextPrayer = isViewingToday
    ? findNextPrayer(schedule, tomorrowSchedule, nowMs)
    : null;
  const countdown = nextPrayer
    ? formatCountdown(new Date(nextPrayer.start).getTime() - nowMs)
    : null;

  return (
    <section
      aria-label="Today's prayer schedule"
      className="w-full max-w-4xl space-y-5 text-left"
    >
      {/* Next Prayer hero card */}
      <div className="rounded-2xl border border-amber-300/40 bg-gradient-to-br from-emerald-900/90 via-emerald-950/95 to-[#051b16] p-6 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-amber-300/90">
              {nextPrayer ? 'Next Prayer' : 'Prayer Schedule'}
            </p>
            {nextPrayer ? (
              <>
                <h2 className="mt-1 text-3xl font-semibold text-amber-200 sm:text-4xl">
                  {nextPrayer.name}
                  {nextPrayer.isTomorrow && (
                    <span className="ml-2 text-base font-normal text-emerald-200/80">
                      (Tomorrow)
                    </span>
                  )}
                </h2>
                <p className="mt-1 text-lg font-medium text-emerald-50">
                  {nextPrayer.startLocal}
                </p>
                <p
                  aria-live="polite"
                  className="mt-2 inline-block rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 font-mono text-sm text-amber-200"
                >
                  in {countdown}
                </p>
              </>
            ) : (
              <h2 className="mt-1 text-2xl font-semibold text-amber-200">
                {date}
              </h2>
            )}
          </div>

          <div className="space-y-2 text-left sm:text-right">
            <p className="text-sm font-medium text-emerald-50">{location.label}</p>
            {schedule?.hijriDate && (
              <p className="text-xs text-amber-200/90">Hijri: {schedule.hijriDate}</p>
            )}
            <label className="flex items-center gap-2 text-xs text-emerald-100/75 sm:justify-end">
              <span>Date</span>
              <input
                type="date"
                aria-label="Prayer date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="rounded-lg border border-emerald-700 bg-emerald-950 px-2.5 py-1 text-xs text-emerald-50 focus:border-amber-300 focus:outline-none"
              />
            </label>
          </div>
        </div>

        {schedule && (
          <p className="mt-4 border-t border-emerald-800/70 pt-3 text-xs text-emerald-100/70">
            Method: <strong className="text-emerald-50">{schedule.calculationMethod}</strong> · Asr:{' '}
            <strong className="text-emerald-50">{schedule.asrSchool}</strong> · Isha ends:{' '}
            <strong className="text-emerald-50">{schedule.ishaEndPreference}</strong> · Sunrise:{' '}
            <strong className="text-emerald-50">{schedule.sunrise.local}</strong>
          </p>
        )}
      </div>

      {loading && (
        <p className="text-center text-sm text-emerald-100/75">Loading prayer times...</p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-amber-400/40 bg-amber-950/40 p-4 text-sm text-amber-200">
          {error}
        </p>
      )}

      {/* 5 individual prayer cards */}
      {schedule && !loading && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {schedule.prayers.map((prayer) => {
            const status = isViewingToday ? getPrayerWindowStatus(prayer, nowMs) : 'upcoming';
            const style = STATUS_STYLES[status];

            return (
              <article
                key={prayer.key}
                className={`rounded-2xl border p-4 shadow-md transition ${style.cardClass}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-emerald-50">{prayer.name}</h3>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${style.badgeClass}`}
                  >
                    <span aria-hidden="true" className="mr-1">
                      {style.symbol}
                    </span>
                    {style.label}
                  </span>
                </div>
                <p className="mt-3 font-mono text-lg font-semibold text-amber-200">
                  {prayer.startLocal}
                </p>
                <p className="mt-1 text-xs text-emerald-100/70">
                  Ends {prayer.endLocal}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
