// Pure helpers for Qibla compass angle calculations (no external libraries needed).

export function normalizeDegrees(degrees) {
  return ((degrees % 360) + 360) % 360;
}

export function getRelativeQiblaAngle(qiblaBearing, deviceHeading) {
  if (!Number.isFinite(qiblaBearing)) return 0;
  if (!Number.isFinite(deviceHeading)) return normalizeDegrees(qiblaBearing);
  return normalizeDegrees(qiblaBearing - deviceHeading);
}

export function getCardinalLabel(bearing) {
  const labels = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const index = Math.round(normalizeDegrees(bearing) / 22.5) % labels.length;
  return labels[index];
}

export function isOrientationSupported() {
  return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
}

export function needsIosPermission() {
  return (
    typeof window !== 'undefined' &&
    typeof window.DeviceOrientationEvent !== 'undefined' &&
    typeof window.DeviceOrientationEvent.requestPermission === 'function'
  );
}
