import { useState } from 'react';
import { NavLink, Link, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckCircle2,
  Compass,
  CalendarDays,
  Settings,
  Info,
  Sun,
  Moon,
  LogOut,
  LogIn,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import KaabaLogo from './KaabaLogo.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { useTheme } from '../theme/ThemeContext.jsx';
import { useAuth } from '../auth/AuthContext.jsx';

export default function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { language, setLanguage, t, languages } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();

  const navItems = [
    { to: '/', label: t.nav.dashboard, icon: LayoutDashboard, end: true },
    { to: '/tracker', label: t.nav.tracker, icon: CheckCircle2 },
    { to: '/qibla', label: t.nav.qibla, icon: Compass },
    { to: '/history', label: t.nav.history, icon: CalendarDays },
    { to: '/settings', label: t.nav.settings, icon: Settings },
    { to: '/about', label: t.nav.about, icon: Info },
  ];

  const renderBrand = (showWordmark) => (
    <Link to="/" className="flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg p-1">
      <KaabaLogo size={32} />
      {showWordmark && (
        <span
          dir="rtl"
          lang="ar"
          className="font-arabic text-xl font-bold tracking-wide nt-gold whitespace-nowrap"
        >
          تَطْمَئِنُّ الْقُلُوبُ
        </span>
      )}
    </Link>
  );

  const handleLanguageChange = async (event) => {
    const nextLang = event.target.value;
    setLanguage(nextLang);
    if (user) {
      await fetch('/api/account/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ language: nextLang }),
      }).catch(() => {});
    }
  };

  const handleThemeToggle = async () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    if (user) {
      await fetch('/api/account/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ theme: nextTheme }),
      }).catch(() => {});
    }
  };

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
      isActive
        ? 'bg-emerald-500/15 text-amber-400 border border-amber-400/30'
        : 'nt-secondary hover:bg-emerald-500/10 border border-transparent'
    }`;

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      {/* Desktop collapsible sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`hidden md:flex flex-col border-e transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex h-16 items-center justify-between px-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          {renderBrand(!collapsed)}
        </div>

        <nav className="flex-1 space-y-1.5 p-3">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={collapsed ? label : undefined}
              className={navLinkClass}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              {!collapsed && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium nt-muted hover:bg-emerald-500/10 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            aria-label={collapsed ? t.nav.expand : t.nav.collapse}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                <span>{t.nav.collapse}</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <button
            type="button"
            aria-label="Close menu backdrop"
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            className="relative z-10 flex w-72 max-w-[82vw] flex-col p-4 shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-sidebar)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              {renderBrand(true)}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 nt-secondary hover:bg-emerald-500/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 space-y-1.5">
              {navItems.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass}
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header
          className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b px-4 sm:px-6 backdrop-blur"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-sidebar) 88%, transparent)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={t.nav.menu}
              className="rounded-lg p-2 md:hidden nt-secondary hover:bg-emerald-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="md:hidden">{renderBrand(true)}</div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <label className="sr-only" htmlFor="nt-lang-select">
              {t.settings.language}
            </label>
            <select
              id="nt-lang-select"
              value={language}
              onChange={handleLanguageChange}
              className="nt-input px-2.5 py-1.5 text-xs sm:text-sm"
            >
              {languages.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleThemeToggle}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="nt-btn-outline p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 nt-gold" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 nt-gold" aria-hidden="true" />
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/settings"
                  className="hidden sm:flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold nt-card-elevated"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400/20 nt-gold">
                    {(user.name || '?').slice(0, 1).toUpperCase()}
                  </span>
                  <span className="max-w-[120px] truncate">{user.name}</span>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  aria-label={t.nav.signOut}
                  className="nt-btn-outline flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.nav.signOut}</span>
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="nt-btn-gold flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>{t.nav.signIn}</span>
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
