import { useEffect, useState } from 'react';
import HealthStatus from './modules/health/HealthStatus.jsx';
import LocationPicker from './modules/location/LocationPicker.jsx';

function getLocalToday() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function App() {
  const [location, setLocation] = useState(null);
  const [date, setDate] = useState(getLocalToday);
  const [schedule, setSchedule] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!location) {
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({
      latitude: String(location.latitude),
      longitude: String(location.longitude),
      timeZone: location.timeZone,
      date,
    });
    if (location.countryCode) {
      params.set('countryCode', location.countryCode);
    }

    fetch(`/api/prayer/preview?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not load prayer times.');
        }
        setSchedule(data);
        setError(null);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setSchedule(null);
          setError(err.message);
        }
      });

    return () => controller.abort();
  }, [location, date]);

  return (
    <main className="flex min-h-screen flex-col items-center gap-6 bg-gradient-to-b from-[#06231d] via-[#061f1a] to-[#041411] px-4 py-12 text-center">
      {/* Brand area displays the Arabic name only, per Section 8.1 of the spec. */}
      <h1
        dir="rtl"
        lang="ar"
        className="text-4xl font-semibold tracking-wide text-amber-300 sm:text-5xl"
      >
        تَطْمَئِنُّ الْقُلُوبُ
      </h1>

      <HealthStatus />
      <LocationPicker onSelectLocation={setLocation} />

      {location && (
        <section className="w-full max-w-md rounded-2xl border border-emerald-700/60 bg-emerald-950/70 p-6 text-left shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium uppercase tracking-wider text-amber-300/90">
              Prayer Times
            </h2>
            <input
              type="date"
              aria-label="Prayer date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="rounded-lg border border-emerald-700 bg-emerald-950 px-2.5 py-1 text-xs text-emerald-50 focus:border-amber-300 focus:outline-none"
            />
          </div>

          {error && <p className="mt-3 text-sm text-amber-200">{error}</p>}

          {schedule && (
            <div className="mt-3 space-y-3">
              <p className="text-xs text-emerald-100/70">
                {schedule.calculationMethod} · {schedule.asrSchool} · Isha ends at {schedule.ishaEndPreference}
              </p>
              {schedule.hijriDate && (
                <p className="text-xs text-amber-200/85">Hijri: {schedule.hijriDate}</p>
              )}
              <ul className="divide-y divide-emerald-800/70 rounded-lg border border-emerald-800/70">
                {schedule.prayers.map((prayer) => (
                  <li key={prayer.key} className="flex items-center justify-between px-3 py-2 text-sm">
                    <span className="font-medium text-emerald-50">{prayer.name}</span>
                    <span className="font-mono text-xs text-emerald-200">
                      {prayer.startLocal} – {prayer.endLocal}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
