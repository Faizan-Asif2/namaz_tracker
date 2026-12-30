import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import TrackerPage from './TrackerPage.jsx';
import { LanguageProvider } from '../i18n/LanguageContext.jsx';

vi.mock('../auth/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: { id: 'u1', name: 'Ayesha' },
  }),
}));

const SAMPLE_DAY = {
  date: '2026-12-28',
  prayers: [
    {
      key: 'fajr',
      name: 'Fajr',
      startLocal: '05:30',
      endLocal: '07:00',
      status: 'missed',
      marked: false,
      reason: null,
      reasonNote: null,
    },
    {
      key: 'asr',
      name: 'Asr',
      startLocal: '15:15',
      endLocal: '17:05',
      status: 'late',
      marked: true,
      reason: null,
      reasonNote: null,
    },
    {
      key: 'maghrib',
      name: 'Maghrib',
      startLocal: '17:05',
      endLocal: '18:30',
      status: 'late',
      marked: true,
      reason: 'other',
      reasonNote: 'Family emergency',
    },
  ],
};

function mockFetchImplementation(overrides = {}) {
  return vi.fn(async (url, options = {}) => {
    if (overrides[url]) {
      return overrides[url](options);
    }
    if (String(url).startsWith('/api/tracking/day')) {
      return { ok: true, json: async () => SAMPLE_DAY };
    }
    if (String(url).startsWith('/api/streaks/excused')) {
      return { ok: true, json: async () => ({ active: false }) };
    }
    if (String(url).startsWith('/api/insights/obstacles')) {
      return {
        ok: true,
        json: async () => ({
          from: '2026-11-29',
          to: '2026-12-28',
          totalRecorded: 0,
          topReason: null,
          causes: [],
        }),
      };
    }
    return { ok: true, json: async () => ({}) };
  });
}

describe('TrackerPage custom manual reason', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('keeps Sleep/Work/Travel, replaces static Other with Write your own..., and saves custom text for late prayers', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetchImplementation();
    global.fetch = fetchMock;

    render(
      <MemoryRouter>
        <LanguageProvider>
          <TrackerPage />
        </LanguageProvider>
      </MemoryRouter>
    );

    const asrSelect = await screen.findByLabelText(/Reason for Asr/i);
    const options = Array.from(asrSelect.querySelectorAll('option')).map((opt) => opt.textContent);
    expect(options).toEqual(['Reason', 'Sleep', 'Work', 'Travel', 'Write your own...']);

    await user.selectOptions(asrSelect, 'other');

    const input = screen.getByLabelText(/Type your reason .* for Asr/i);
    await user.type(input, '  Doctor appointment  ');
    await user.click(screen.getByRole('button', { name: /^Save$/i }));

    await waitFor(() => {
      const saveCall = fetchMock.mock.calls.find(
        ([url, opts]) => url === '/api/tracking/logs' && opts?.method === 'PUT'
      );
      expect(saveCall).toBeTruthy();
      expect(JSON.parse(saveCall[1].body)).toEqual({
        date: '2026-12-28',
        prayer: 'asr',
        status: 'late',
        reason: 'other',
        reasonNote: 'Doctor appointment',
      });
    });
  });

  it('saves custom manual text for missed prayers through /api/insights/missed-reasons', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetchImplementation();
    global.fetch = fetchMock;

    render(
      <MemoryRouter>
        <LanguageProvider>
          <TrackerPage />
        </LanguageProvider>
      </MemoryRouter>
    );

    const fajrSelect = await screen.findByLabelText(/Reason for Fajr/i);
    await user.selectOptions(fajrSelect, 'other');

    const input = screen.getByLabelText(/Type your reason .* for Fajr/i);
    await user.type(input, 'Power cut stopped alarm');
    await user.keyboard('{Enter}');

    await waitFor(() => {
      const missedCall = fetchMock.mock.calls.find(
        ([url, opts]) => url === '/api/insights/missed-reasons' && opts?.method === 'PUT'
      );
      expect(missedCall).toBeTruthy();
      expect(JSON.parse(missedCall[1].body)).toEqual({
        date: '2026-12-28',
        prayer: 'fajr',
        reason: 'other',
        note: 'Power cut stopped alarm',
      });
    });
  });

  it('shows a validation message and does not call the API when saving a blank custom reason', async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetchImplementation();
    global.fetch = fetchMock;

    render(
      <MemoryRouter>
        <LanguageProvider>
          <TrackerPage />
        </LanguageProvider>
      </MemoryRouter>
    );

    const asrSelect = await screen.findByLabelText(/Reason for Asr/i);
    await user.selectOptions(asrSelect, 'other');

    const input = screen.getByLabelText(/Type your reason .* for Asr/i);
    await user.type(input, '   ');
    await user.click(screen.getByRole('button', { name: /^Save$/i }));

    expect(screen.getByText(/Please write a short reason before saving/i)).toBeInTheDocument();
    const saveCall = fetchMock.mock.calls.find(([url]) => url === '/api/tracking/logs');
    expect(saveCall).toBeUndefined();
  });

  it('displays an already saved custom reason and lets the user edit it', async () => {
    const user = userEvent.setup();
    global.fetch = mockFetchImplementation();

    render(
      <MemoryRouter>
        <LanguageProvider>
          <TrackerPage />
        </LanguageProvider>
      </MemoryRouter>
    );

    const savedChip = await screen.findByRole('button', { name: /Edit custom reason for Maghrib/i });
    expect(savedChip).toHaveTextContent('Family emergency');

    await user.click(savedChip);
    const input = screen.getByLabelText(/Type your reason .* for Maghrib/i);
    expect(input).toHaveValue('Family emergency');
  });
});
