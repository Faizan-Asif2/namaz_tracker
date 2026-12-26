const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';

// Read the browser's current IANA time zone (for example, "Asia/Karachi").
export function getBrowserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

function formatGeolocationError(error) {
  if (!error) {
    return 'Could not get your location. Please search for your city below.';
  }
  if (error.code === 1) {
    return 'Location permission was denied. You can search for your city manually below.';
  }
  if (error.code === 2) {
    return 'Your location is currently unavailable. Please search for your city below.';
  }
  if (error.code === 3) {
    return 'Getting your location took too long. Please try again or search for your city below.';
  }
  return 'Could not get your location. Please search for your city below.';
}

// Ask the browser for GPS coordinates and wrap the callback API in a Promise.
// Note: outside localhost, browsers require HTTPS for geolocation.
export function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(
        new Error(
          'Your browser does not support automatic location. Please search for your city below.'
        )
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          label: 'Current location',
          city: null,
          country: null,
          countryCode: null,
          latitude: Number(position.coords.latitude.toFixed(6)),
          longitude: Number(position.coords.longitude.toFixed(6)),
          timeZone: getBrowserTimeZone(),
          source: 'browser',
        });
      },
      (error) => {
        reject(new Error(formatGeolocationError(error)));
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  });
}

// Manual city search fallback using the free, no-key Open-Meteo Geocoding API.
export async function searchCities(query, { signal } = {}) {
  const trimmed = (query || '').trim();

  if (trimmed.length < 2) {
    throw new Error('Please enter at least 2 characters to search for a city.');
  }

  const url = `${GEOCODING_URL}?name=${encodeURIComponent(trimmed)}&count=5&language=en&format=json`;
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error('City search is unavailable right now. Please try again.');
  }

  const data = await response.json();
  const results = Array.isArray(data.results) ? data.results : [];

  return results.map((place) => {
    const labelParts = [place.name, place.admin1, place.country].filter(Boolean);
    return {
      id: String(place.id),
      label: labelParts.join(', '),
      city: place.name,
      country: place.country || null,
      countryCode: place.country_code || null,
      latitude: place.latitude,
      longitude: place.longitude,
      timeZone: place.timezone || getBrowserTimeZone(),
      source: 'search',
    };
  });
}
