import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, act, within } from '@testing-library/react';
import TodayPrayerScreen from './TodayPrayerScreen.jsx';
import { formatCountdown } from './prayerTimeUtils.js';

const mockLocation = {
  label: 'Test City',
  latitude: 24.8608,
  longitude: 67.0104,
  timeZone: 'UTC',
  countryCode: 'PK',
};

const todaySchedule = {
  date: '2026-12-26',
  hijriDate: '16 Rajab 1448',
  timeZone: 'UTC',
  calculationMethod: 'Karachi',
  asrSchool: 'Hanafi',
  ishaEndPreference: 'midnight',
  sunrise: { iso: '2026-12-26T06:00:00.000Z', local: '06:00 AM' },
  prayers: [
    { key: 'fajr', name: 'Fajr', start: '2026-12-26T04:30:00.000Z', end: '2026-12-26T06:00:00.000Z', startLocal: '04:30 AM', endLocal: '06:00 AM' },
    { key: 'dhuhr', name: 'Dhuhr', start: '2026-12-26T12:00:00.000Z', end: '2026-12-26T15:00:00.000Z', startLocal: '12:00 PM', endLocal: '03:00 PM' },
    { key: 'asr', name: 'Asr', start: '2026-12-26T15:00:00.000Z', end: '2026-12-26T17:30:00.000Z', startLocal: '03:00 PM', endLocal: '05:30 PM' },
    { key: 'maghrib', name: 'Maghrib', start: '2026-12-26T17:30:00.000Z', end: '2026-12-26T19:00:00.000Z', startLocal: '05:30 PM', endLocal: '07:00 PM' },
    { key: 'isha', name: 'Isha', start: '2026-12-26T19:00:00.000Z', end: '2026-12-26T23:45:00.000Z', startLocal: '07:00 PM', endLocal: '11:45 PM' },
  ],
};

const tomorrowSchedule = {
  ...todaySchedule,
  date: '2026-12-27',
  prayers: [
    { key: 'fajr', name: 'Fajr', start: '2026-12-27T04:31:00.000Z', end: '2026-12-27T06:01:00.000Z', startLocal: '04:31 AM', endLocal: '06:01 AM' },
  ],
};

function mockPreviewFetch() {
  fetch.mockImplementation(async (url) => ({
    ok: true,
    json: async () => (url.includes('2026-12-27') ? tomorrowSchedule : todaySchedule),
  }));
}

describe('TodayPrayerScreen', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows next prayer, exact countdown, and status badges during the day', async () => {
    // 14:00 UTC: Fajr ended, Dhuhr is active, Asr starts in exactly 1h.
    vi.setSystemTime(new Date('2026-12-26T14:00:00.000Z'));
    mockPreviewFetch();

    render(<TodayPrayerScreen location={mockLocation} />);

    // Flush initial fetch promise cleanly while keeping fake timers active.
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Asr');
    expect(screen.getByText('in 1h 00m 00s')).toBeInTheDocument();

    const fajrCard = screen.getByRole('heading', { name: 'Fajr' }).closest('article');
    const dhuhrCard = screen.getByRole('heading', { name: 'Dhuhr' }).closest('article');
    const maghribCard = screen.getByRole('heading', { name: 'Maghrib' }).closest('article');

    expect(within(fajrCard).getByText('Ended')).toBeInTheDocument();
    expect(within(dhuhrCard).getByText('Now')).toBeInTheDocument();
    expect(within(maghribCard).getByText('Upcoming')).toBeInTheDocument();
  });

  it('ticks the countdown down every second', async () => {
    vi.setSystemTime(new Date('2026-12-26T14:00:00.000Z'));
    mockPreviewFetch();

    render(<TodayPrayerScreen location={mockLocation} />);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText('in 1h 00m 00s')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(screen.getByText('in 59m 55s')).toBeInTheDocument();
  });

  it('switches to tomorrow Fajr once today Isha has started', async () => {
    // 20:00 UTC: all 5 prayers today have started -> next is tomorrow's Fajr (04:31 AM).
    vi.setSystemTime(new Date('2026-12-26T20:00:00.000Z'));
    mockPreviewFetch();

    render(<TodayPrayerScreen location={mockLocation} />);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(/fajr.*tomorrow/i);
    expect(screen.getByText('in 8h 31m 00s')).toBeInTheDocument();
  });

  it('formats countdown cleanly and never shows negative values', () => {
    expect(formatCountdown(0)).toBe('0m 00s');
    expect(formatCountdown(-5000)).toBe('0m 00s');
    expect(formatCountdown(42000)).toBe('0m 42s');
    expect(formatCountdown((2 * 3600 + 16 * 60 + 8) * 1000)).toBe('2h 16m 08s');
  });
});
