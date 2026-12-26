import { useEffect, useState } from 'react';
import HealthStatus from './modules/health/HealthStatus.jsx';
import LocationPicker from './modules/location/LocationPicker.jsx';
import TodayPrayerScreen from './modules/prayer/TodayPrayerScreen.jsx';
import YearlyHeatmap from './modules/tracking/YearlyHeatmap.jsx';
import { buildPreviewDays } from './modules/tracking/heatmapUtils.js';

export default function App() {
  const [location, setLocation] = useState(null);
  const [historyState, setHistoryState] = useState(() => ({
    days: buildPreviewDays(),
    isPreview: true,
  }));

  // Load real history when logged in; fall back to clearly badged preview while logged out.
  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/tracking/history', {
      credentials: 'include',
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          return;
        }
        const data = await res.json();
        if (Array.isArray(data.days)) {
          setHistoryState({ days: data.days, isPreview: false });
        }
      })
      .catch(() => {
        // Keep the clearly labeled preview visible if offline or logged out.
      });

    return () => controller.abort();
  }, []);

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

      {location && <TodayPrayerScreen location={location} />}

      <YearlyHeatmap days={historyState.days} isPreview={historyState.isPreview} />

      <div className="flex w-full max-w-4xl flex-col items-center justify-center gap-6 md:flex-row md:items-start">
        <LocationPicker onSelectLocation={setLocation} />
        <HealthStatus />
      </div>
    </main>
  );
}
