import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import QiblaPage from './QiblaPage.jsx';
import { LanguageProvider } from '../i18n/LanguageContext.jsx';

describe('QiblaPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        bearing: 260.27,
        cardinal: 'W',
        distanceKm: 3600,
        locationLabel: 'Lahore, Pakistan',
      }),
    });
  });

  it('displays calculated bearing, distance, calibration advice, and HTTPS note on desktop', async () => {
    render(
      <MemoryRouter>
        <LanguageProvider>
          <QiblaPage />
        </LanguageProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText(/260\.27°/).length).toBeGreaterThan(0);
    });
    expect(screen.getByText(/3,600 km/)).toBeInTheDocument();
    expect(screen.getByText(/figure-8/i)).toBeInTheDocument();
    expect(screen.getByText(/HTTPS outside localhost/i)).toBeInTheDocument();
  });

  it('shows a helpful message when no compass sensor is supported', async () => {
    const user = userEvent.setup();
    delete window.DeviceOrientationEvent;

    render(
      <MemoryRouter>
        <LanguageProvider>
          <QiblaPage />
        </LanguageProvider>
      </MemoryRouter>
    );

    await waitFor(() => screen.getByRole('button', { name: /turn on phone compass/i }));
    await user.click(screen.getByRole('button', { name: /turn on phone compass/i }));
    expect(screen.getByText(/no compass sensor detected/i)).toBeInTheDocument();
  });
});
