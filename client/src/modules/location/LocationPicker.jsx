import { useEffect, useState } from 'react';
import { getBrowserLocation, searchCities } from './locationService.js';

export default function LocationPicker({ onSelectLocation, savedLocation = null }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(savedLocation);
  const [loadingGps, setLoadingGps] = useState(false);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState(null);

  // Keep the displayed saved location in sync once the user profile loads.
  useEffect(() => {
    if (savedLocation && typeof savedLocation.latitude === 'number') {
      setSelected(savedLocation);
    }
  }, [savedLocation?.latitude, savedLocation?.longitude, savedLocation?.timeZone, savedLocation?.label]);

  function chooseLocation(location) {
    setSelected(location);
    setError(null);
    if (onSelectLocation) {
      onSelectLocation(location);
    }
  }

  async function handleUseCurrentLocation() {
    setError(null);
    setLoadingGps(true);

    try {
      const location = await getBrowserLocation();
      chooseLocation(location);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingGps(false);
    }
  }

  async function handleSearch(event) {
    event.preventDefault();
    setError(null);
    setSearched(false);

    if (query.trim().length < 2) {
      setResults([]);
      setError('Please enter at least 2 characters to search for a city.');
      return;
    }

    setLoadingSearch(true);

    try {
      const matches = await searchCities(query);
      setResults(matches);
      setSearched(true);
    } catch (err) {
      setResults([]);
      setError(err.message || 'Could not search cities right now.');
    } finally {
      setLoadingSearch(false);
    }
  }

  return (
    <section
      aria-labelledby="location-picker-heading"
      className="w-full max-w-md rounded-2xl border border-emerald-700/60 bg-emerald-950/70 p-6 text-left shadow-lg"
    >
      <h2
        id="location-picker-heading"
        className="text-sm font-medium uppercase tracking-wider text-amber-300/90"
      >
        Your Location
      </h2>
      <p className="mt-2 text-sm text-emerald-100/75">
        Used to calculate accurate prayer times. Outside localhost, automatic location requires HTTPS.
      </p>

      <button
        type="button"
        onClick={handleUseCurrentLocation}
        disabled={loadingGps}
        className="mt-4 w-full rounded-lg bg-amber-400/90 px-4 py-2.5 text-sm font-semibold text-emerald-950 transition hover:bg-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:ring-offset-2 focus:ring-offset-emerald-950 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loadingGps ? 'Getting location...' : 'Use My Current Location'}
      </button>

      <form onSubmit={handleSearch} className="mt-5">
        <label htmlFor="city-search" className="block text-xs font-medium text-emerald-100/80">
          Or search for your city
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="city-search"
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="e.g. Karachi, London, Toronto"
            className="min-w-0 flex-1 rounded-lg border border-emerald-700 bg-emerald-950 px-3 py-2 text-sm text-emerald-50 placeholder:text-emerald-100/40 focus:border-amber-300 focus:outline-none focus:ring-1 focus:ring-amber-300"
          />
          <button
            type="submit"
            disabled={loadingSearch}
            className="rounded-lg border border-emerald-600 bg-emerald-900 px-4 py-2 text-sm font-medium text-emerald-50 transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-amber-300 disabled:opacity-60"
          >
            {loadingSearch ? 'Searching...' : 'Search'}
          </button>
        </div>
      </form>

      <div aria-live="polite" className="mt-4 space-y-2">
        {error && (
          <p role="alert" className="rounded-lg border border-amber-400/40 bg-amber-950/40 p-3 text-sm text-amber-200">
            {error}
          </p>
        )}

        {searched && !error && results.length === 0 && (
          <p className="text-sm text-emerald-100/75">No matching cities found.</p>
        )}

        {results.length > 0 && (
          <ul className="space-y-2">
            {results.map((place) => (
              <li key={place.id}>
                <button
                  type="button"
                  onClick={() => chooseLocation(place)}
                  className="w-full rounded-lg border border-emerald-800 bg-emerald-900/40 px-3 py-2 text-left text-sm transition hover:border-amber-300/60 hover:bg-emerald-900/80 focus:outline-none focus:ring-2 focus:ring-amber-300"
                >
                  <span className="block font-medium text-emerald-50">{place.label}</span>
                  <span className="block text-xs text-emerald-100/65">
                    {place.latitude.toFixed(2)}, {place.longitude.toFixed(2)} · {place.timeZone}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {selected && (
          <div className="rounded-lg border border-emerald-500/50 bg-emerald-900/50 p-3 text-sm">
            <p className="font-semibold text-emerald-300">Selected: {selected.label}</p>
            <p className="mt-1 font-mono text-xs text-emerald-100/80">
              {selected.latitude}, {selected.longitude} · {selected.timeZone}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
