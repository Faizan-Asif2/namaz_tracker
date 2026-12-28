import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, MapPin, Smartphone, ShieldAlert, Info } from 'lucide-react';
import KaabaLogo from '../layout/KaabaLogo.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import {
  getRelativeQiblaAngle,
  isOrientationSupported,
  needsIosPermission,
  normalizeDegrees,
} from './qiblaUtils.js';

export default function QiblaPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [qibla, setQibla] = useState(null);
  const [error, setError] = useState(null);
  const [compassActive, setCompassActive] = useState(false);
  const [heading, setHeading] = useState(null);
  const [compassStatus, setCompassStatus] = useState('idle'); // idle | active | denied | unsupported

  useEffect(() => {
    const controller = new AbortController();
    setError(null);

    const hasSavedLocation =
      user &&
      typeof user.latitude === 'number' &&
      typeof user.longitude === 'number';
    const url = hasSavedLocation
      ? '/api/prayer/qibla'
      : '/api/prayer/qibla/preview?latitude=31.5204&longitude=74.3587';

    fetch(url, { credentials: 'include', signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not calculate Qibla');
        setQibla({
          ...data,
          isPreview: !hasSavedLocation,
          locationLabel: data.locationLabel || (hasSavedLocation ? `${user.latitude}, ${user.longitude}` : 'Preview location'),
        });
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      });

    return () => controller.abort();
  }, [user]);

  useEffect(() => {
    if (!compassActive) return undefined;

    const handleOrientation = (event) => {
      // Safari/iOS provides webkitCompassHeading clockwise from north; Android uses 360 - alpha.
      if (typeof event.webkitCompassHeading === 'number' && !Number.isNaN(event.webkitCompassHeading)) {
        setHeading(normalizeDegrees(event.webkitCompassHeading));
      } else if (typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
        setHeading(normalizeDegrees(360 - event.alpha));
      }
    };

    const eventName = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    window.addEventListener(eventName, handleOrientation, true);
    return () => window.removeEventListener(eventName, handleOrientation, true);
  }, [compassActive]);

  const handleToggleCompass = async () => {
    if (compassActive) {
      setCompassActive(false);
      setHeading(null);
      setCompassStatus('idle');
      return;
    }

    if (!isOrientationSupported()) {
      setCompassStatus('unsupported');
      return;
    }

    if (needsIosPermission()) {
      try {
        const permission = await window.DeviceOrientationEvent.requestPermission();
        if (permission !== 'granted') {
          setCompassStatus('denied');
          return;
        }
      } catch {
        setCompassStatus('denied');
        return;
      }
    }

    setCompassActive(true);
    setCompassStatus('active');
  };

  const rotation = qibla ? getRelativeQiblaAngle(qibla.bearing, heading) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">{t.qibla.title}</h1>
        <p className="mt-1 text-sm nt-secondary">{t.qibla.subtitle}</p>
      </div>

      {error && (
        <div className="nt-card p-4 border-rose-400/40 text-rose-300 text-sm">{error}</div>
      )}

      {qibla && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Compass Dial */}
          <section className="nt-card flex flex-col items-center justify-center p-8 text-center">
            <div className="relative flex h-64 w-64 items-center justify-center rounded-full border-2 border-amber-400/30 bg-emerald-950/40 shadow-inner">
              <span className="absolute top-2 text-xs font-bold nt-gold">N</span>
              <span className="absolute bottom-2 text-xs nt-muted">S</span>
              <span className="absolute right-3 text-xs nt-muted">E</span>
              <span className="absolute left-3 text-xs nt-muted">W</span>

              {/* Rotating direction indicator */}
              <div
                data-testid="qibla-needle"
                className="absolute inset-4 flex items-start justify-center transition-transform duration-300"
                style={{ transform: `rotate(${rotation}deg)` }}
              >
                <div className="flex flex-col items-center">
                  <div className="h-3 w-3 rounded-full bg-amber-400 shadow-[0_0_14px_rgba(245,185,66,0.8)]" />
                  <div className="h-20 w-1 rounded-full bg-gradient-to-b from-amber-400 to-emerald-500/20" />
                </div>
              </div>

              <div className="z-10 flex flex-col items-center gap-1 rounded-full p-4 nt-card-elevated">
                <KaabaLogo size={42} />
                <span className="text-lg font-bold nt-gold">{qibla.bearing}°</span>
                <span className="text-xs nt-muted">{qibla.cardinal}</span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleToggleCompass}
                className="nt-btn-gold inline-flex items-center gap-2 px-4 py-2 text-sm"
              >
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                <span>{compassActive ? t.qibla.stopCompass : t.qibla.enableCompass}</span>
              </button>
            </div>

            {compassStatus === 'denied' && (
              <p className="mt-3 text-xs text-amber-300 flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                {t.qibla.permissionDenied}
              </p>
            )}
            {compassStatus === 'unsupported' && (
              <p className="mt-3 text-xs nt-muted flex items-center gap-1.5">
                <Info className="h-4 w-4 shrink-0" />
                {t.qibla.noSensor}
              </p>
            )}
            {compassStatus === 'active' && (
              <p className="mt-3 text-xs text-emerald-300">
                {heading !== null
                  ? `${t.qibla.liveHeading}: ${Math.round(heading)}°`
                  : t.qibla.waiting}
              </p>
            )}
          </section>

          {/* Details & guidance */}
          <section className="nt-card p-6 space-y-5">
            <div className="flex items-start gap-3">
              <Compass className="h-6 w-6 nt-gold shrink-0 mt-0.5" />
              <div>
                <p className="text-sm nt-muted">{t.qibla.fromTrueNorth}</p>
                <p className="text-4xl font-bold nt-gold">
                  {qibla.bearing}° <span className="text-xl nt-secondary">{qibla.cardinal}</span>
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="nt-card-elevated p-4">
                <p className="text-xs nt-muted">{t.qibla.distance}</p>
                <p className="mt-1 text-xl font-semibold">{qibla.distanceKm.toLocaleString()} km</p>
              </div>
              <div className="nt-card-elevated p-4">
                <p className="text-xs nt-muted flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {t.qibla.locationLabel}
                </p>
                <p className="mt-1 text-sm font-medium truncate">
                  {qibla.locationLabel}
                  {qibla.isPreview && (
                    <span className="ms-2 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] nt-gold">
                      {t.location.preview}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <Link to="/settings" className="nt-btn-outline inline-flex items-center gap-2 px-4 py-2 text-sm">
              <MapPin className="h-4 w-4" />
              <span>{t.location.changeLocation}</span>
            </Link>

            <div className="space-y-2 rounded-xl border p-4 text-xs nt-secondary" style={{ borderColor: 'var(--border-subtle)' }}>
              <p>{t.qibla.desktopNote}</p>
              <p>{t.qibla.calibration}</p>
              <p className="nt-muted">{t.qibla.httpsNote}</p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
