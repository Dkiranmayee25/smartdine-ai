import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { VisualTheme, ThemeMode } from '../types/index.js';
import { useAuth } from './AuthContext.js';
import { api } from '../api/client.js';

export interface AutoThemeSchedule {
  dayStart: number;      // e.g. 6 (6:00 AM)
  eveningStart: number;  // e.g. 17 (5:00 PM)
  nightStart: number;    // e.g. 21 (9:00 PM)
}

export interface RomanticMoodPrompt {
  show: boolean;
  occasion?: string;
  planTitle?: string;
  dismiss: () => void;
  accept: () => void;
}

interface ThemeContextType {
  theme: VisualTheme;
  mode: ThemeMode;
  resolvedTheme: VisualTheme;
  setTheme: (theme: VisualTheme, mode?: ThemeMode) => void;
  setMode: (mode: ThemeMode) => void;
  reduceEffects: boolean;
  setReduceEffects: (val: boolean) => void;
  moodSuggestions: boolean;
  setMoodSuggestions: (val: boolean) => void;
  autoSchedule: AutoThemeSchedule;
  setAutoSchedule: (schedule: AutoThemeSchedule) => void;
  romanticPrompt: RomanticMoodPrompt;
  triggerRomanticCheck: (occasion?: string, planTitle?: string) => void;
}

const THEME_COLORS: Record<VisualTheme, string> = {
  daylight: '#fcfbfa',
  night: '#0b0a09',
  cozy: '#f5ede2',
  romantic: '#150d18'
};

const DEFAULT_SCHEDULE: AutoThemeSchedule = {
  dayStart: 6,
  eveningStart: 17,
  nightStart: 21
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function getSystemTheme(): VisualTheme {
  if (typeof window === 'undefined') return 'night';
  try {
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      return 'daylight';
    }
  } catch {}
  return 'night';
}

function computeAutoTheme(schedule: AutoThemeSchedule): VisualTheme {
  const hour = new Date().getHours();
  if (hour >= schedule.dayStart && hour < schedule.eveningStart) {
    return 'daylight';
  }
  if (hour >= schedule.eveningStart && hour < schedule.nightStart) {
    return 'cozy';
  }
  return 'night';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();

  // Initial theme state from localStorage, user preferences or system default
  const [theme, setThemeState] = useState<VisualTheme>(() => {
    if (typeof window === 'undefined') return 'night';
    const saved = localStorage.getItem('smartdine_theme') as VisualTheme;
    if (saved && ['daylight', 'night', 'cozy', 'romantic'].includes(saved)) {
      return saved;
    }
    return getSystemTheme();
  });

  const [mode, setModeState] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'manual';
    const savedMode = localStorage.getItem('smartdine_theme_mode') as ThemeMode;
    return savedMode === 'auto' ? 'auto' : 'manual';
  });

  const [autoSchedule, setAutoScheduleState] = useState<AutoThemeSchedule>(() => {
    if (typeof window === 'undefined') return DEFAULT_SCHEDULE;
    try {
      const raw = localStorage.getItem('smartdine_auto_schedule');
      if (raw) return JSON.parse(raw);
    } catch {}
    return DEFAULT_SCHEDULE;
  });

  const [reduceEffects, setReduceEffectsState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('smartdine_reduce_effects') === 'true';
  });

  const [moodSuggestions, setMoodSuggestionsState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return localStorage.getItem('smartdine_mood_suggestions') !== 'false';
  });

  // Calculate resolved theme
  const [resolvedTheme, setResolvedTheme] = useState<VisualTheme>(() => {
    if (mode === 'auto') {
      return computeAutoTheme(autoSchedule);
    }
    return theme;
  });

  // Romantic date night offer state
  const [romanticPrompt, setRomanticPrompt] = useState<{
    show: boolean;
    occasion?: string;
    planTitle?: string;
  }>({ show: false });

  // Keep resolved theme updated when in auto mode
  useEffect(() => {
    if (mode !== 'auto') {
      setResolvedTheme(theme);
      return;
    }

    const update = () => {
      setResolvedTheme(computeAutoTheme(autoSchedule));
    };

    update();
    const interval = setInterval(update, 60000); // Check every minute
    return () => clearInterval(interval);
  }, [mode, theme, autoSchedule]);

  // Listen for live browser / OS prefers-color-scheme changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaLight = window.matchMedia('(prefers-color-scheme: light)');
    const handleSystemChange = (e: MediaQueryListEvent) => {
      const saved = localStorage.getItem('smartdine_theme');
      if (!saved || mode === 'auto') {
        const next = e.matches ? 'daylight' : 'night';
        if (mode !== 'auto') {
          setThemeState(next);
        }
        setResolvedTheme(mode === 'auto' ? computeAutoTheme(autoSchedule) : next);
      }
    };

    if (mediaLight.addEventListener) {
      mediaLight.addEventListener('change', handleSystemChange);
      return () => mediaLight.removeEventListener('change', handleSystemChange);
    }
  }, [mode, autoSchedule]);

  // Synchronize with DOM attributes and meta theme-color
  useEffect(() => {
    if (typeof document === 'undefined') return;

    // Apply data-theme to <html>
    document.documentElement.setAttribute('data-theme', resolvedTheme);

    // Apply color-scheme
    const isDark = resolvedTheme === 'night' || resolvedTheme === 'romantic';
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';

    // Apply meta theme-color
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', THEME_COLORS[resolvedTheme] || '#0b0a09');
    }

    // Apply reduce-effects
    if (reduceEffects) {
      document.documentElement.setAttribute('data-reduce-effects', 'true');
    } else {
      document.documentElement.removeAttribute('data-reduce-effects');
    }
  }, [resolvedTheme, reduceEffects]);

  // Load from user preferences when user logs in
  useEffect(() => {
    if (!user?.preferences) return;
    const pref = user.preferences;
    if (pref.theme && ['daylight', 'night', 'cozy', 'romantic'].includes(pref.theme)) {
      setThemeState(pref.theme);
      localStorage.setItem('smartdine_theme', pref.theme);
    }
    if (pref.themeMode) {
      setModeState(pref.themeMode);
      localStorage.setItem('smartdine_theme_mode', pref.themeMode);
    }
    if (typeof pref.reduceEffects === 'boolean') {
      setReduceEffectsState(pref.reduceEffects);
      localStorage.setItem('smartdine_reduce_effects', String(pref.reduceEffects));
    }
    if (typeof pref.moodSuggestionsEnabled === 'boolean') {
      setMoodSuggestionsState(pref.moodSuggestionsEnabled);
      localStorage.setItem('smartdine_mood_suggestions', String(pref.moodSuggestionsEnabled));
    }
  }, [user]);

  // Public setters
  const setTheme = useCallback((newTheme: VisualTheme, newMode?: ThemeMode) => {
    setThemeState(newTheme);
    localStorage.setItem('smartdine_theme', newTheme);
    if (newMode !== undefined) {
      setModeState(newMode);
      localStorage.setItem('smartdine_theme_mode', newMode);
    } else if (mode === 'auto') {
      setModeState('manual');
      localStorage.setItem('smartdine_theme_mode', 'manual');
    }

    // Sync to user preferences if logged in
    if (user?.id) {
      api.updatePreferences({ theme: newTheme, themeMode: newMode || 'manual' }).catch(() => {});
    }
  }, [mode, user]);

  const setMode = useCallback((newMode: ThemeMode) => {
    setModeState(newMode);
    localStorage.setItem('smartdine_theme_mode', newMode);
    if (user?.id) {
      api.updatePreferences({ themeMode: newMode }).catch(() => {});
    }
  }, [user]);

  const setReduceEffects = useCallback((val: boolean) => {
    setReduceEffectsState(val);
    localStorage.setItem('smartdine_reduce_effects', String(val));
    if (user?.id) {
      api.updatePreferences({ reduceEffects: val }).catch(() => {});
    }
  }, [user]);

  const setMoodSuggestions = useCallback((val: boolean) => {
    setMoodSuggestionsState(val);
    localStorage.setItem('smartdine_mood_suggestions', String(val));
    if (user?.id) {
      api.updatePreferences({ moodSuggestionsEnabled: val }).catch(() => {});
    }
  }, [user]);

  const setAutoSchedule = useCallback((sched: AutoThemeSchedule) => {
    setAutoScheduleState(sched);
    localStorage.setItem('smartdine_auto_schedule', JSON.stringify(sched));
  }, []);

  const triggerRomanticCheck = useCallback((occasion?: string, planTitle?: string) => {
    const occ = (occasion || '').toLowerCase();
    const title = (planTitle || '').toLowerCase();
    const isRomantic = occ.includes('romantic') || occ.includes('date') || occ.includes('anniversary') ||
                       title.includes('date night') || title.includes('anniversary');

    if (isRomantic && resolvedTheme !== 'romantic') {
      // Show offer banner
      setRomanticPrompt({
        show: true,
        occasion: occasion || 'Date Night',
        planTitle
      });
    }
  }, [resolvedTheme]);

  const romanticPromptValue: RomanticMoodPrompt = useMemo(() => ({
    show: romanticPrompt.show,
    occasion: romanticPrompt.occasion,
    planTitle: romanticPrompt.planTitle,
    dismiss: () => setRomanticPrompt((p) => ({ ...p, show: false })),
    accept: () => {
      setTheme('romantic', 'manual');
      setRomanticPrompt((p) => ({ ...p, show: false }));
    }
  }), [romanticPrompt, setTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        mode,
        resolvedTheme,
        setTheme,
        setMode,
        reduceEffects,
        setReduceEffects,
        moodSuggestions,
        setMoodSuggestions,
        autoSchedule,
        setAutoSchedule,
        romanticPrompt: romanticPromptValue,
        triggerRomanticCheck
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
