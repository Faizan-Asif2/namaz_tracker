import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import YearlyHeatmap from './YearlyHeatmap.jsx';

const sampleDays = [
  {
    date: '2026-12-24',
    prayers: { fajr: 'on_time', dhuhr: 'on_time', asr: 'on_time', maghrib: 'on_time', isha: 'on_time' },
    onTime: 5, late: 0, qada: 0, excused: 0, missed: 0, pending: 0, notDue: 0, level: 4,
  },
  {
    date: '2026-12-25',
    prayers: { fajr: 'on_time', dhuhr: 'late', asr: 'qada', maghrib: 'excused', isha: 'missed' },
    onTime: 1, late: 1, qada: 1, excused: 1, missed: 1, pending: 0, notDue: 0, level: 1,
  },
  {
    date: '2026-12-27',
    prayers: { fajr: 'not_due', dhuhr: 'not_due', asr: 'not_due', maghrib: 'not_due', isha: 'not_due' },
    onTime: 0, late: 0, qada: 0, excused: 0, missed: 0, pending: 0, notDue: 5, level: 0,
  },
];

describe('YearlyHeatmap', () => {
  it('renders month label, weekday labels, legend, and accessible day squares', () => {
    render(<YearlyHeatmap days={sampleDays} isPreview />);

    expect(screen.getByText('Dec')).toBeInTheDocument();
    expect(screen.getByText('Mon')).toBeInTheDocument();
    expect(screen.getByText('0 on time')).toBeInTheDocument();
    expect(screen.getByText('5/5 on time')).toBeInTheDocument();
    expect(screen.getByText(/sample preview/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2026-12-24: 5/5 on time' })).toBeInTheDocument();
  });

  it('expands all 5 prayers inline below the heatmap (not a modal) with honest summary', async () => {
    const user = userEvent.setup();
    render(<YearlyHeatmap days={sampleDays} />);

    const dayButton = screen.getByRole('button', { name: '2026-12-25: 1/5 on time' });
    await user.click(dayButton);

    expect(dayButton).toHaveAttribute('aria-pressed', 'true');
    // Inline section, never a modal dialog.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    expect(screen.getByRole('heading', { name: '2026-12-25' })).toBeInTheDocument();
    expect(screen.getByText('1/5 on time')).toBeInTheDocument();
    expect(screen.getByText(/1 qada/i)).toBeInTheDocument();
    expect(screen.getByText(/1 excused/i)).toBeInTheDocument();
    expect(screen.getByText('On time')).toBeInTheDocument();
    expect(screen.getByText('Late')).toBeInTheDocument();
    expect(screen.getByText('Qada')).toBeInTheDocument();
    expect(screen.getByText('Excused')).toBeInTheDocument();
    expect(screen.getByText('Missed')).toBeInTheDocument();
  });

  it('shows Not yet due (never Missed) for a future day', async () => {
    const user = userEvent.setup();
    render(<YearlyHeatmap days={sampleDays} />);

    await user.click(screen.getByRole('button', { name: '2026-12-27: 0/5 on time' }));

    expect(screen.getAllByText('Not yet due')).toHaveLength(5);
    expect(screen.queryByText('Missed')).not.toBeInTheDocument();
  });

  it('supports keyboard selection with Enter', async () => {
    const user = userEvent.setup();
    render(<YearlyHeatmap days={sampleDays} />);

    const dayButton = screen.getByRole('button', { name: '2026-12-24: 5/5 on time' });
    dayButton.focus();
    await user.keyboard('{Enter}');

    expect(dayButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: '2026-12-24' })).toBeInTheDocument();
    expect(screen.getByText('5/5 on time', { selector: 'strong' })).toBeInTheDocument();
  });
});
