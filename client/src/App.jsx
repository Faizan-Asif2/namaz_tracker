import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './modules/auth/AuthContext.jsx';
import { LanguageProvider } from './modules/i18n/LanguageContext.jsx';
import { ThemeProvider } from './modules/theme/ThemeContext.jsx';
import AppShell from './modules/layout/AppShell.jsx';
import DashboardPage from './modules/dashboard/DashboardPage.jsx';
import TrackerPage from './modules/tracking/TrackerPage.jsx';
import QiblaPage from './modules/qibla/QiblaPage.jsx';
import HistoryPage from './modules/tracking/HistoryPage.jsx';
import SettingsPage from './modules/layout/SettingsPage.jsx';
import AboutPage from './modules/layout/AboutPage.jsx';
import AuthPage from './modules/auth/AuthPage.jsx';
import {
  ConfirmPrayerPage,
  ResetPasswordPage,
  UnsubscribePage,
  VerifyEmailPage,
} from './modules/auth/ActionPages.jsx';

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<AppShell />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/tracker" element={<TrackerPage />} />
                <Route path="/qibla" element={<QiblaPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/confirm-prayer" element={<ConfirmPrayerPage />} />
                <Route path="/unsubscribe" element={<UnsubscribePage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
