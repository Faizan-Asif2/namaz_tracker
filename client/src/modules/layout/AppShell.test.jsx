import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import AppShell from './AppShell.jsx';
import { LanguageProvider } from '../i18n/LanguageContext.jsx';
import { ThemeProvider } from '../theme/ThemeContext.jsx';

describe('AppShell (Option B navigation, i18n, and theme)', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.dir = 'ltr';
    document.documentElement.setAttribute('data-theme', 'dark');
  });

  it('renders Arabic-only brand wordmark and all 6 sidebar destinations', () => {
    render(
      <ThemeProvider>
        <LanguageProvider>
          <MemoryRouter>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/" element={<div>Dashboard Content</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </LanguageProvider>
      </ThemeProvider>
    );

    expect(screen.getAllByText('تَطْمَئِنُّ الْقُلُوبُ').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Prayer Tracker' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Qibla Direction' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Prayer History' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'About' })).toBeInTheDocument();
  });

  it('switches to Urdu (RTL) and toggles light theme cleanly', async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <LanguageProvider>
          <MemoryRouter>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/" element={<div>Home</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </LanguageProvider>
      </ThemeProvider>
    );

    await user.selectOptions(screen.getByLabelText('Language'), 'ur');
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('link', { name: 'ڈیش بورڈ' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /switch to light theme/i }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });
});
