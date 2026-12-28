import { Coordinates, Qibla } from 'adhan';

// Kaaba coordinates (Makkah) used only to compute great-circle distance for display.
const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;
const EARTH_RADIUS_KM = 6371;

const CARDINALS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

export function getCardinalDirection(bearing) {
  const normalized = ((bearing % 360) + 360) % 360;
  const index = Math.round(normalized / 22.5) % CARDINALS.length;
  return CARDINALS[index];
}

function distanceToKaabaKm(latitude, longitude) {
  const dLat = toRadians(KAABA_LAT - latitude);
  const dLng = toRadians(KAABA_LNG - longitude);
  const lat1 = toRadians(latitude);
  const lat2 = toRadians(KAABA_LAT);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLng / 2) * Math.sin(dLng / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c);
}

// Calculates Qibla bearing in degrees clockwise from true north using the `adhan` library.
export function calculateQibla(latitude, longitude) {
  const coordinates = new Coordinates(latitude, longitude);
  const rawBearing = Qibla(coordinates);
  const bearing = Math.round(rawBearing * 100) / 100;

  return {
    bearing,
    cardinal: getCardinalDirection(bearing),
    distanceKm: distanceToKaabaKm(latitude, longitude),
    coordinates: { latitude, longitude },
  };
}
