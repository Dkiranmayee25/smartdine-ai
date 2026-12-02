import React, { createContext, useContext, useState, useEffect } from 'react';
import en from '../locales/en.json';
import hi from '../locales/hi.json';
import kn from '../locales/kn.json';
import te from '../locales/te.json';
import ta from '../locales/ta.json';

export type SupportedLanguage = 'en' | 'hi' | 'kn' | 'te' | 'ta';

export interface LanguageOption {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  speechLocale: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', speechLocale: 'en-IN' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', speechLocale: 'hi-IN' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', speechLocale: 'kn-IN' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', speechLocale: 'te-IN' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', speechLocale: 'ta-IN' }
];

const translations: Record<SupportedLanguage, any> = { en, hi, kn, te, ta };

interface LanguageContextType {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  formatCurrency: (amount: number) => string;
  formatDate: (date: Date | string, options?: Intl.DateTimeFormatOptions) => string;
  formatTime: (date: Date | string) => string;
  formatNumber: (num: number) => string;
  speechLang: string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

function detectBrowserLanguage(): SupportedLanguage {
  if (typeof window === 'undefined' || !window.navigator) return 'en';

  const langs = navigator.languages || [navigator.language || ''];
  for (const l of langs) {
    const lower = l.toLowerCase();
    if (lower.startsWith('hi')) return 'hi';
    if (lower.startsWith('kn')) return 'kn';
    if (lower.startsWith('te')) return 'te';
    if (lower.startsWith('ta')) return 'ta';
  }
  return 'en';
}

function getNested(obj: any, path: string): any {
  if (!obj) return undefined;
  const parts = path.split('.');
  let current = obj;
  for (const part of parts) {
    if (current === undefined || current === null) return undefined;
    current = current[part];
  }
  return current;
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('smartdine_lang') as SupportedLanguage;
        if (saved && ['en', 'hi', 'kn', 'te', 'ta'].includes(saved)) {
          return saved;
        }
      } catch {}
    }
    return detectBrowserLanguage();
  });

  const setLanguage = (lang: SupportedLanguage) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('smartdine_lang', lang);
    } catch {}
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dir = 'ltr';
    }
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
      document.documentElement.dir = 'ltr';
    }
  }, [language]);

  const speechLang = SUPPORTED_LANGUAGES.find((l) => l.code === language)?.speechLocale || 'en-IN';

  // Translate with fallback, pluralization, and parameter interpolation
  const t = (key: string, params?: Record<string, string | number>): string => {
    const currentDict = translations[language] || translations.en;
    const fallbackDict = translations.en;

    let templateKey = key;
    // Pluralization handling
    if (params && typeof params.count === 'number') {
      const pluralKey = `${key}_${params.count === 1 ? 'one' : 'other'}`;
      if (getNested(currentDict, pluralKey) || getNested(fallbackDict, pluralKey)) {
        templateKey = pluralKey;
      }
    }

    let val = getNested(currentDict, templateKey);
    // Fall back to English if missing in target language
    if (val === undefined || val === null || val === '') {
      val = getNested(fallbackDict, templateKey);
    }

    if (val === undefined || val === null) {
      // Last resort fallback
      return key.split('.').pop() || key;
    }

    let result = String(val);

    // Interpolation: replace {paramName}
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        result = result.replaceAll(`{${k}}`, String(v));
      }
    }

    return result;
  };

  const getLocaleTag = (): string => {
    switch (language) {
      case 'hi': return 'hi-IN';
      case 'kn': return 'kn-IN';
      case 'te': return 'te-IN';
      case 'ta': return 'ta-IN';
      default: return 'en-IN';
    }
  };

  const formatCurrency = (amount: number): string => {
    try {
      return new Intl.NumberFormat(getLocaleTag(), {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
      }).format(amount);
    } catch {
      return `₹${amount}`;
    }
  };

  const formatDate = (date: Date | string, options?: Intl.DateTimeFormatOptions): string => {
    const d = typeof date === 'string' ? new Date(date) : date;
    try {
      return new Intl.DateTimeFormat(
        getLocaleTag(),
        options || { month: 'short', day: 'numeric', year: 'numeric' }
      ).format(d);
    } catch {
      return d.toLocaleDateString();
    }
  };

  const formatTime = (date: Date | string): string => {
    const d = typeof date === 'string' ? new Date(date) : date;
    try {
      return new Intl.DateTimeFormat(getLocaleTag(), {
        hour: '2-digit',
        minute: '2-digit'
      }).format(d);
    } catch {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
  };

  const formatNumber = (num: number): string => {
    try {
      return new Intl.NumberFormat(getLocaleTag()).format(num);
    } catch {
      return String(num);
    }
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t,
        formatCurrency,
        formatDate,
        formatTime,
        formatNumber,
        speechLang
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    // Graceful fallback for components rendered outside provider (e.g. isolated test environments)
    return {
      language: 'en',
      setLanguage: () => {},
      t: (key: string, params?: Record<string, string | number>) => {
        let val = getNested(translations.en, key);
        if (params && typeof params.count === 'number') {
          const pk = `${key}_${params.count === 1 ? 'one' : 'other'}`;
          val = getNested(translations.en, pk) || val;
        }
        let str = String(val !== undefined ? val : key.split('.').pop() || key);
        if (params) {
          for (const [k, v] of Object.entries(params)) {
            str = str.replaceAll(`{${k}}`, String(v));
          }
        }
        return str;
      },
      formatCurrency: (n) => `₹${n}`,
      formatDate: (d) => new Date(d).toLocaleDateString(),
      formatTime: (d) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      formatNumber: (n) => String(n),
      speechLang: 'en-IN'
    };
  }
  return ctx;
};
