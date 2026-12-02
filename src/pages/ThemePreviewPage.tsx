import React, { useState } from 'react';
import {
  Sun,
  Moon,
  Coffee,
  Heart,
  Star,
  MapPin,
  Clock,
  Check,
  AlertCircle,
  Bell,
  Utensils,
  Share2,
  Receipt,
  ArrowRight
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { VisualTheme } from '../types/index.js';

const THEMES_CONFIG: Array<{
  id: VisualTheme;
  title: string;
  palette: {
    bg: string;
    surface: string;
    surfaceHover: string;
    border: string;
    fg: string;
    fgMuted: string;
    fgSubtle: string;
    accent: string;
    accentFg: string;
    radius: string;
  };
}> = [
  {
    id: 'daylight',
    title: 'Daylight',
    palette: {
      bg: '#fcfbfa',
      surface: '#ffffff',
      surfaceHover: '#f5f3f0',
      border: '#e7e3dc',
      fg: '#1c1917',
      fgMuted: '#44403c',
      fgSubtle: '#78716c',
      accent: '#c2410c',
      accentFg: '#ffffff',
      radius: '1.25rem'
    }
  },
  {
    id: 'night',
    title: 'Night',
    palette: {
      bg: '#0b0a09',
      surface: '#1a1715',
      surfaceHover: '#24201c',
      border: '#2e2824',
      fg: '#f7f6f4',
      fgMuted: '#d1cac3',
      fgSubtle: '#998f86',
      accent: '#f59e0b',
      accentFg: '#0c0a09',
      radius: '1.25rem'
    }
  },
  {
    id: 'cozy',
    title: 'Cozy',
    palette: {
      bg: '#f5ede2',
      surface: '#fffcf7',
      surfaceHover: '#f3ebe0',
      border: '#ded2c1',
      fg: '#2c2118',
      fgMuted: '#5a4738',
      fgSubtle: '#766352',
      accent: '#b44315',
      accentFg: '#ffffff',
      radius: '1.75rem'
    }
  },
  {
    id: 'romantic',
    title: 'Romantic',
    palette: {
      bg: '#150d18',
      surface: '#25182b',
      surfaceHover: '#32213a',
      border: '#422b4c',
      fg: '#fbf5fa',
      fgMuted: '#dfc7d9',
      fgSubtle: '#a68ba2',
      accent: '#e27b9b',
      accentFg: '#180b19',
      radius: '1.5rem'
    }
  }
];

export const ThemePreviewPage: React.FC = () => {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { t } = useLanguage();
  const [sampleInputText, setSampleInputText] = useState('Indiranagar, Bengaluru');

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8 animate-fade-in text-fg">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
        <div>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-accent/15 text-accent text-xs font-semibold mb-2 border border-accent/25">
            <span>Visual System QA</span>
            <span>•</span>
            <span>Storybook Preview</span>
          </div>
          <h1 className="text-3xl font-serif font-extrabold text-fg">
            Theme Gallery & Design Token Preview
          </h1>
          <p className="text-sm text-fg-muted mt-1">
            Side-by-side comparison of Daylight, Night, Cozy, and Romantic design tokens and interactive components.
          </p>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <span className="text-xs text-fg-subtle">Active in App:</span>
          <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-surface border border-border text-accent capitalize">
            {resolvedTheme}
          </span>
        </div>
      </div>

      {/* Side-by-Side 4-Theme Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {THEMES_CONFIG.map((cfg) => {
          const p = cfg.palette;
          const isActive = resolvedTheme === cfg.id;

          return (
            <div
              key={cfg.id}
              className="p-5 flex flex-col space-y-5 transition-all shadow-xl"
              style={{
                backgroundColor: p.bg,
                color: p.fg,
                borderRadius: p.radius,
                border: isActive ? `2px solid ${p.accent}` : `1px solid ${p.border}`
              }}
            >
              {/* Header with Switcher Button */}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold flex items-center space-x-2">
                    {cfg.id === 'romantic' && (
                      <Heart className="w-4 h-4 fill-rose-400 text-rose-400 animate-pulse" />
                    )}
                    <span>{cfg.title}</span>
                    {isActive && (
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider"
                        style={{ backgroundColor: p.accent, color: p.accentFg }}
                      >
                        Active
                      </span>
                    )}
                  </h2>
                  <span className="text-[11px]" style={{ color: p.fgSubtle }}>
                    Radius: {p.radius}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setTheme(cfg.id, 'manual')}
                  className="px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer shadow-xs"
                  style={{
                    backgroundColor: isActive ? p.accent : p.surface,
                    color: isActive ? p.accentFg : p.fg,
                    border: `1px solid ${p.border}`
                  }}
                >
                  {isActive ? 'Current' : 'Select'}
                </button>
              </div>

              {/* Color Swatches */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: p.fgSubtle }}>
                  Token Swatches
                </span>
                <div className="grid grid-cols-5 gap-1.5 text-center">
                  <div
                    className="h-8 rounded-lg border flex items-center justify-center text-[9px] font-bold"
                    style={{ backgroundColor: p.bg, borderColor: p.border, color: p.fg }}
                    title="Background"
                  >
                    BG
                  </div>
                  <div
                    className="h-8 rounded-lg border flex items-center justify-center text-[9px] font-bold"
                    style={{ backgroundColor: p.surface, borderColor: p.border, color: p.fg }}
                    title="Surface"
                  >
                    Card
                  </div>
                  <div
                    className="h-8 rounded-lg border flex items-center justify-center text-[9px] font-bold"
                    style={{ backgroundColor: p.accent, borderColor: p.border, color: p.accentFg }}
                    title="Accent"
                  >
                    Accent
                  </div>
                  <div
                    className="h-8 rounded-lg border flex items-center justify-center text-[9px] font-bold"
                    style={{ backgroundColor: p.surfaceHover, borderColor: p.border, color: p.fgMuted }}
                    title="Muted"
                  >
                    Muted
                  </div>
                  <div
                    className="h-8 rounded-lg border flex items-center justify-center text-[9px] font-bold"
                    style={{ backgroundColor: p.border, borderColor: p.border, color: p.fg }}
                    title="Border"
                  >
                    Line
                  </div>
                </div>
              </div>

              {/* Sample Restaurant Card Mock */}
              <div
                className="p-4 space-y-3 shadow-md transition-all"
                style={{
                  backgroundColor: p.surface,
                  borderColor: p.border,
                  borderWidth: '1px',
                  borderRadius: p.radius
                }}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-sm" style={{ color: p.fg }}>
                      The Amber Bistro
                    </h3>
                    <p className="text-xs" style={{ color: p.fgSubtle }}>
                      Indiranagar • Contemporary Cafe
                    </p>
                  </div>
                  <span
                    className="text-xs font-bold px-2 py-0.5 rounded-md flex items-center space-x-1"
                    style={{ backgroundColor: `${p.accent}20`, color: p.accent }}
                  >
                    <Star className="w-3 h-3 fill-current" />
                    <span>4.8</span>
                  </span>
                </div>

                <div className="flex items-center space-x-2 text-xs">
                  <span
                    className="px-2 py-0.5 rounded text-[11px] font-semibold"
                    style={{ backgroundColor: `${p.accent}15`, color: p.accent }}
                  >
                    ≈ ₹450 / person
                  </span>
                  <span
                    className="px-2 py-0.5 rounded text-[11px] font-semibold"
                    style={{ backgroundColor: '#15803d20', color: '#16a34a' }}
                  >
                    Pure Veg
                  </span>
                </div>

                <p className="text-xs leading-relaxed line-clamp-2" style={{ color: p.fgMuted }}>
                  Artisanal sourdough pizzas, hand-brewed pour-overs, and garden-fresh salads.
                </p>

                {/* Card CTA Buttons */}
                <div className="pt-2 flex items-center space-x-2">
                  <button
                    type="button"
                    className="flex-1 py-1.5 px-3 text-xs font-bold rounded-lg shadow-sm text-center"
                    style={{
                      backgroundColor: p.accent,
                      color: p.accentFg
                    }}
                  >
                    View Venue
                  </button>
                  <button
                    type="button"
                    className="p-1.5 rounded-lg border"
                    style={{
                      backgroundColor: p.surfaceHover,
                      borderColor: p.border,
                      color: p.fgMuted
                    }}
                    title="Split Bill"
                  >
                    <Receipt className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Sample Form Controls */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: p.fgSubtle }}>
                  Form Controls
                </span>
                <input
                  type="text"
                  value={sampleInputText}
                  onChange={(e) => setSampleInputText(e.target.value)}
                  className="w-full py-1.5 px-3 rounded-lg text-xs font-medium focus:outline-none"
                  style={{
                    backgroundColor: p.surface,
                    borderColor: p.border,
                    borderWidth: '1px',
                    color: p.fg
                  }}
                  placeholder="Enter location..."
                />

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    className="flex-1 py-1 px-2 rounded-lg text-xs font-semibold"
                    style={{ backgroundColor: p.surfaceHover, color: p.fg, border: `1px solid ${p.border}` }}
                  >
                    Secondary
                  </button>
                  <button
                    type="button"
                    className="flex-1 py-1 px-2 rounded-lg text-xs font-bold"
                    style={{ backgroundColor: p.accent, color: p.accentFg }}
                  >
                    Primary
                  </button>
                </div>
              </div>

              {/* Sample Toast & Badge */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: p.fgSubtle }}>
                  Alert & Notification
                </span>
                <div
                  className="p-2.5 rounded-xl border flex items-center space-x-2 text-xs"
                  style={{
                    backgroundColor: `${p.accent}10`,
                    borderColor: `${p.accent}40`,
                    color: p.fg
                  }}
                >
                  <Bell className="w-3.5 h-3.5 shrink-0" style={{ color: p.accent }} />
                  <span className="text-[11px] font-medium line-clamp-1">
                    Table reserved for 8:00 PM tonight.
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
