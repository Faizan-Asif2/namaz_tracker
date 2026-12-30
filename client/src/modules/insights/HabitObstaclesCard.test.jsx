import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HabitObstaclesCard from './HabitObstaclesCard.jsx';
import { LanguageProvider } from '../i18n/LanguageContext.jsx';

describe('HabitObstaclesCard', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        from: '2026-11-29',
        to: '2026-12-28',
        totalRecorded: 5,
        topReason: 'sleep',
        causes: [
          { reason: 'sleep', count: 3, percent: 60 },
          { reason: 'work', count: 2, percent: 40 },
          { reason: 'travel', count: 0, percent: 0 },
          { reason: 'other', count: 0, percent: 0 },
        ],
      }),
    });
  });

  it('shows ranked obstacle counts, tailored sleep checklist, and saves checked steps', async () => {
    const user = userEvent.setup();

    render(
      <LanguageProvider>
        <HabitObstaclesCard userId="u1" />
      </LanguageProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Most common: Sleep/i)).toBeInTheDocument();
    });

    expect(screen.getByText(/3 times \(60%\)/i)).toBeInTheDocument();
    expect(screen.getByText(/2 times \(40%\)/i)).toBeInTheDocument();

    const firstStep = screen.getByRole('button', { name: /Keep your phone away from the bed/i });
    expect(firstStep).toHaveAttribute('aria-pressed', 'false');

    await user.click(firstStep);
    expect(firstStep).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/1\/3 done/i)).toBeInTheDocument();
  });

  it('displays custom reason counts and includes the top custom label in the badge', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        from: '2026-11-29',
        to: '2026-12-28',
        totalRecorded: 3,
        topReason: 'other',
        causes: [
          { reason: 'other', count: 3, percent: 100 },
          { reason: 'sleep', count: 0, percent: 0 },
          { reason: 'work', count: 0, percent: 0 },
          { reason: 'travel', count: 0, percent: 0 },
        ],
        customReasons: [
          { label: 'Migraine', count: 2, percent: 67 },
          { label: 'Doctor visit', count: 1, percent: 33 },
        ],
      }),
    });

    render(
      <LanguageProvider>
        <HabitObstaclesCard userId="u1" />
      </LanguageProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/Most common: Custom \(Migraine\)/i)).toBeInTheDocument();
    });

    expect(screen.getByText('Migraine')).toBeInTheDocument();
    expect(screen.getByText('×2')).toBeInTheDocument();
    expect(screen.getByText('Doctor visit')).toBeInTheDocument();
    expect(screen.getByText('×1')).toBeInTheDocument();
  });
});
