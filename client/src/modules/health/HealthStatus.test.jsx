import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HealthStatus from './HealthStatus.jsx';

describe('HealthStatus', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows a loading message while checking the API', () => {
    // Return a promise that never resolves during this test to inspect the pending state.
    fetch.mockReturnValueOnce(new Promise(() => {}));

    render(<HealthStatus />);

    expect(screen.getByText(/checking connection to api/i)).toBeInTheDocument();
  });

  it('displays connected status and timestamp when the API responds with 200', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        status: 'ok',
        timestamp: '2026-12-25T10:00:00.000Z',
      }),
    });

    render(<HealthStatus />);

    expect(await screen.findByText(/api connected \(ok\)/i)).toBeInTheDocument();
    expect(screen.getByText('2026-12-25T10:00:00.000Z')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      '/api/health',
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it('shows an error state and Retry button when the server returns 500', async () => {
    fetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
    });

    render(<HealthStatus />);

    expect(await screen.findByText(/unable to reach the api/i)).toBeInTheDocument();
    expect(screen.getByText(/server responded with status 500/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('recovers when the user clicks Retry after a network failure', async () => {
    const user = userEvent.setup();

    fetch
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          status: 'ok',
          timestamp: '2026-12-25T10:05:00.000Z',
        }),
      });

    render(<HealthStatus />);

    const retryButton = await screen.findByRole('button', { name: /retry/i });
    expect(screen.getByText(/network down/i)).toBeInTheDocument();

    await user.click(retryButton);

    expect(await screen.findByText(/api connected \(ok\)/i)).toBeInTheDocument();
    expect(screen.getByText('2026-12-25T10:05:00.000Z')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
