import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { setActiveLocale, type Locale } from './index';

const STORAGE_KEY = 'medwaste.locale';

function readLocale(): Locale {
  try { return localStorage.getItem(STORAGE_KEY) === 'ar' ? 'ar' : 'en'; }
  catch { return 'en'; }
}

type LocaleContextValue = { locale: Locale; setLocale: (next: Locale) => void };
const LocaleContext = createContext<LocaleContextValue>({ locale: 'en', setLocale: () => undefined });

export function LocaleProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [preferred, setPreferred] = useState<Locale>(readLocale);
  const locale: Locale = pathname.startsWith('/admin') ? 'en' : preferred;
  setActiveLocale(locale);

  useEffect(() => {
    setActiveLocale(locale);
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    return () => {
      document.documentElement.lang = 'en';
      document.documentElement.dir = 'ltr';
      setActiveLocale('en');
    };
  }, [locale]);

  const value = useMemo<LocaleContextValue>(() => ({
    locale,
    setLocale: (next) => {
      setPreferred(next);
      try { localStorage.setItem(STORAGE_KEY, next); } catch { /* Keep the current session usable. */ }
    },
  }), [locale]);

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue { return useContext(LocaleContext); }
