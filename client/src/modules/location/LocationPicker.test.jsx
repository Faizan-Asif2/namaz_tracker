import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LocationPicker from './LocationPicker.jsx';

describe('LocationPicker', () => {
  const originalGeolocation = navigator.geolocation;

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: originalGeolocation,
    });
  });

  it('uses browser geolocation and displays coordinates with time zone', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((success) => {
          success({
            coords: { latitude: 24.8607341, longitude: 67.0011364 },
          });
        }),
      },
    });

    render(<LocationPicker onSelectLocation={onSelect} />);
    await user.click(screen.getByRole('button', { name: /use my current location/i }));

    expect(await screen.findByText(/selected: current location/i)).toBeInTheDocument();
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({
        label: 'Current location',
        latitude: 24.860734,
        longitude: 67.001136,
        source: 'browser',
      })
    );
  });

  it('shows a friendly error when GPS permission is denied and keeps city search working', async () => {
    const user = userEvent.setup();

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((_success, error) => {
          error({ code: 1 });
        }),
      },
    });

    render(<LocationPicker />);
    await user.click(screen.getByRole('button', { name: /use my current location/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/permission was denied/i);
    expect(screen.getByLabelText(/or search for your city/i)).toBeEnabled();
  });

  it('shows a helpful message when browser does not support geolocation', async () => {
    const user = userEvent.setup();

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: undefined,
    });

    render(<LocationPicker />);
    await user.click(screen.getByRole('button', { name: /use my current location/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/does not support automatic location/i);
  });

  it('searches cities and selects a match when clicked', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        results: [
          {
            id: 1174872,
            name: 'Karachi',
            admin1: 'Sindh',
            country: 'Pakistan',
            country_code: 'PK',
            latitude: 24.8608,
            longitude: 67.0104,
            timezone: 'Asia/Karachi',
          },
        ],
      }),
    });

    render(<LocationPicker onSelectLocation={onSelect} />);

    await user.type(screen.getByLabelText(/or search for your city/i), 'Karachi');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    const resultButton = await screen.findByRole('button', { name: /karachi, sindh, pakistan/i });
    await user.click(resultButton);

    expect(await screen.findByText(/selected: karachi, sindh, pakistan/i)).toBeInTheDocument();
    expect(onSelect).toHaveBeenCalledWith({
      id: '1174872',
      label: 'Karachi, Sindh, Pakistan',
      city: 'Karachi',
      country: 'Pakistan',
      countryCode: 'PK',
      latitude: 24.8608,
      longitude: 67.0104,
      timeZone: 'Asia/Karachi',
      source: 'search',
    });
  });

  it('warns on short query without calling fetch and handles empty results', async () => {
    const user = userEvent.setup();

    render(<LocationPicker />);

    await user.type(screen.getByLabelText(/or search for your city/i), 'a');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 2 characters/i);
    expect(fetch).not.toHaveBeenCalled();

    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({}),
    });

    await user.clear(screen.getByLabelText(/or search for your city/i));
    await user.type(screen.getByLabelText(/or search for your city/i), 'Zzznowhere');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    expect(await screen.findByText(/no matching cities found/i)).toBeInTheDocument();
  });

  it('shows a friendly error when city search fails', async () => {
    const user = userEvent.setup();
    fetch.mockRejectedValueOnce(new Error('Network offline'));

    render(<LocationPicker />);
    await user.type(screen.getByLabelText(/or search for your city/i), 'London');
    await user.click(screen.getByRole('button', { name: /^search$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/network offline/i);
  });
});
