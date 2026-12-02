import React, { useState, useRef, useEffect } from 'react';
import {
  Sun,
  Moon,
  Coffee,
  Heart,
  Clock,
  Check,
  Sparkles,
  Sliders
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { VisualTheme } from '../types/index.js';

interface ThemeSwitcherProps {
  compact?: boolean;
  onOpenFullPreferences?: () => void;
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  compact = true,
  onOpenFullPreferences
}) => {
  const { theme, mode, resolvedTheme, setTheme, setMode } = useTheme();
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const themesList: Array<{
    id: VisualTheme;
    nameKey: string;
    descKey: string;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
    accentColor: string;
    surfaceColor: string;
  }> = [
    {
      id: 'daylight',
      nameKey: 'theme.daylight',
      descKey: 'theme.daylightDesc',
      icon: Sun,
      accentColor: '#c2410c',
      surfaceColor: '#ffffff'
    },
    {
      id: 'night',
      nameKey: 'theme.night',
      descKey: 'theme.nightDesc',
      icon: Moon,
      accentColor: '#f59e0b',
      surfaceColor: '#1a1715'
    },
    {
      id: 'cozy',
      nameKey: 'theme.cozy',
      descKey: 'theme.cozyDesc',
      icon: Coffee,
      accentColor: '#b44315',
      surfaceColor: '#fffcf7'
    },
    {
      id: 'romantic',
      nameKey: 'theme.romantic',
      descKey: 'theme.romanticDesc',
      icon: Heart,
      accentColor: '#e27b9b',
      surfaceColor: '#25182b'
    }
  ];

  const CurrentIcon = useMemoCurrentIcon(mode === 'auto' ? 'auto' : resolvedTheme);

  function useMemoCurrentIcon(active: string) {
    if (active === 'auto') return Clock;
    if (active === 'daylight') return Sun;
    if (active === 'cozy') return Coffee;
    if (active === 'romantic') return Heart;
    return Moon;
  }

  return (
    <div className="relative inline-block" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-label={`${t('theme.title')}: ${t(`theme.${resolvedTheme}`)}`}
        title={`${t('theme.title')} (${t(`theme.${resolvedTheme}`)})`}
        className="relative p-2 rounded-xl bg-[var(--surface)] hover:bg-[var(--surface-hover)] active:scale-95 text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border)] transition-all flex items-center justify-center cursor-pointer shadow-xs group"
      >
        <CurrentIcon className="w-4 h-4 text-[var(--accent)] transition-transform group-hover:rotate-12" />
        {mode === 'auto' && (
          <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--surface)]" />
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label={t('theme.title')}
          className="absolute right-0 mt-2 w-64 p-2 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border)] shadow-[var(--shadow-lg)] z-50 animate-fade-in backdrop-blur-xl space-y-1.5 text-[var(--fg)]"
        >
          {/* Header */}
          <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-[var(--border-subtle)]">
            <span className="text-[11px] font-bold text-[var(--fg-subtle)] uppercase tracking-wider">
              {t('theme.title')}
            </span>
            {mode === 'auto' && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] font-semibold border border-[var(--accent)]/25">
                {t('theme.auto')}
              </span>
            )}
          </div>

          {/* Theme choices */}
          <div className="space-y-1">
            {themesList.map((item) => {
              const Icon = item.icon;
              const isSelected = mode === 'manual' && theme === item.id;
              const isCurrentlyActive = resolvedTheme === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => {
                    setTheme(item.id, 'manual');
                    setIsOpen(false);
                  }}
                  className={`w-full p-2 rounded-xl flex items-center justify-between text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent)]/15 border border-[var(--accent)]/35 text-[var(--fg)]'
                      : 'hover:bg-[var(--surface-hover)] border border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center shadow-xs border border-[var(--border)]"
                      style={{ backgroundColor: item.surfaceColor }}
                    >
                      <Icon className={`w-4 h-4 ${item.id === 'romantic' ? 'fill-rose-400 animate-pulse' : ''}`} style={{ color: item.accentColor }} />
                    </div>
                    <div>
                      <div className="text-xs font-bold flex items-center space-x-1.5">
                        <span>{t(item.nameKey)}</span>
                        {isCurrentlyActive && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-subtle)]">
                            {t('theme.activeTheme')}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-[var(--fg-subtle)] line-clamp-1">
                        {t(item.descKey)}
                      </p>
                    </div>
                  </div>

                  {isSelected && (
                    <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Auto Mode Option */}
          <div className="pt-1.5 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              role="menuitemradio"
              aria-checked={mode === 'auto'}
              onClick={() => {
                setMode('auto');
                setIsOpen(false);
              }}
              className={`w-full p-2 rounded-xl flex items-center justify-between text-left transition-all cursor-pointer ${
                mode === 'auto'
                  ? 'bg-[var(--accent)]/15 border border-[var(--accent)]/35 text-[var(--fg)]'
                  : 'hover:bg-[var(--surface-hover)] border border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <div className="w-7 h-7 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center">
                  <Clock className="w-4 h-4 text-[var(--accent)]" />
                </div>
                <div>
                  <span className="text-xs font-bold block">{t('theme.auto')}</span>
                  <span className="text-[10px] text-[var(--fg-subtle)] block">
                    {t('theme.autoDesc')}
                  </span>
                </div>
              </div>
              {mode === 'auto' && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
            </button>
          </div>

          {/* Preferences Link */}
          {onOpenFullPreferences && (
            <div className="pt-1 border-t border-border-subtle">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenFullPreferences();
                }}
                className="w-full py-1.5 px-2 text-[11px] text-accent hover:text-accent-hover font-semibold flex items-center justify-center space-x-1 hover:underline cursor-pointer"
              >
                <Sliders className="w-3 h-3" />
                <span>Custom Schedule & Options</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
