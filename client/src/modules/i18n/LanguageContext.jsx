import { createContext, useContext, useEffect, useState } from 'react';
import { LANGUAGES, TRANSLATIONS } from './translations.js';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = localStorage.getItem('nt_language');
      if (saved && TRANSLATIONS[saved]) return saved;
    } catch {
      // Ignore storage errors in restricted contexts.
    }
    return 'en';
  });

  useEffect(() => {
    const meta = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];
    document.documentElement.lang = language === 'roman_ur' ? 'en' : language;
    document.documentElement.dir = meta.dir;
    try {
      localStorage.setItem('nt_language', language);
    } catch {
      // Ignore storage errors.
    }
  }, [language]);

  const setLanguage = (code) => {
    if (TRANSLATIONS[code]) {
      setLanguageState(code);
    }
  };

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, languages: LANGUAGES }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      language: 'en',
      setLanguage: () => {},
      t: TRANSLATIONS.en,
      languages: LANGUAGES,
    };
  }
  return ctx;
}
