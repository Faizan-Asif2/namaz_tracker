import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { useTheme } from '../theme/ThemeContext.jsx';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(null);
  const [loading, setLoading] = useState(true);
  const { setLanguage } = useLanguage();
  const { setTheme } = useTheme();

  // Apply saved display preferences whenever a user logs in or refreshes.
  const applyUserPreferences = useCallback(
    (nextUser) => {
      if (!nextUser) return;
      if (nextUser.language) setLanguage(nextUser.language);
      if (nextUser.theme === 'dark' || nextUser.theme === 'light') {
        setTheme(nextUser.theme);
      }
    },
    [setLanguage, setTheme]
  );

  const setUser = useCallback(
    (nextUser) => {
      setUserState(nextUser);
      applyUserPreferences(nextUser);
    },
    [applyUserPreferences]
  );

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setUserState(data.user || null);
        applyUserPreferences(data.user || null);
      } else {
        setUserState(null);
      }
    } catch {
      setUserState(null);
    } finally {
      setLoading(false);
    }
  }, [applyUserPreferences]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    setUserState(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, loading, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    return { user: null, setUser: () => {}, loading: false, refreshUser: async () => {}, logout: async () => {} };
  }
  return ctx;
}
