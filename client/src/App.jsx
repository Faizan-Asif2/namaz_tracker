import { useState } from 'react';
import HealthStatus from './modules/health/HealthStatus.jsx';
import LocationPicker from './modules/location/LocationPicker.jsx';
import TodayPrayerScreen from './modules/prayer/TodayPrayerScreen.jsx';

export default function App() {
  const [location, setLocation] = useState(null);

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

      <div className="flex w-full max-w-4xl flex-col items-center justify-center gap-6 md:flex-row md:items-start">
        <LocationPicker onSelectLocation={setLocation} />
        <HealthStatus />
      </div>
    </main>
  );
}
