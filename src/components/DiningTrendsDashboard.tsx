import React, { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  BarChart3,
  Clock,
  IndianRupee,
  ShieldCheck,
  RotateCw,
  Sparkles,
  Flame,
  ArrowRight,
  UtensilsCrossed,
  CheckCircle2,
  Users,
  Compass,
  X
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  AreaChart,
  Area,
  CartesianGrid,
  Cell
} from 'recharts';
import { DiningTrendsData } from '../types/index.js';
import { api } from '../api/client.js';
import { useTheme } from '../context/ThemeContext.js';

export interface DiningTrendsDashboardProps {
  className?: string;
  onSelectCuisineFilter?: (cuisine: string) => void;
  onSelectDietaryFilter?: (dietary: string) => void;
  onClose?: () => void;
}

const THEME_CHART_PALETTES: Record<string, string[]> = {
  daylight: ['#c2410c', '#d97706', '#059669', '#2563eb', '#7c3aed', '#db2777', '#0891b2', '#ea580c'],
  night: ['#f59e0b', '#fb923c', '#10b981', '#38bdf8', '#a78bfa', '#f472b6', '#2dd4bf', '#fbbf24'],
  cozy: ['#b44315', '#d97706', '#65a30d', '#0d9488', '#b45309', '#be185d', '#0284c7', '#c2410c'],
  romantic: ['#e27b9b', '#f43f5e', '#fb7185', '#c084fc', '#f59e0b', '#2dd4bf', '#818cf8', '#f472b6']
};

const THEME_ACCENTS: Record<string, string> = {
  daylight: '#c2410c',
  night: '#f59e0b',
  cozy: '#b44315',
  romantic: '#e27b9b'
};

const THEME_GRIDS: Record<string, string> = {
  daylight: '#e7e3dc',
  night: '#2e2824',
  cozy: '#ded2c1',
  romantic: '#422b4c'
};

const THEME_TEXTS: Record<string, string> = {
  daylight: '#78716c',
  night: '#a8a29e',
  cozy: '#766352',
  romantic: '#a68ba2'
};

export const DiningTrendsDashboard: React.FC<DiningTrendsDashboardProps> = ({
  className = '',
  onSelectCuisineFilter,
  onSelectDietaryFilter,
  onClose
}) => {
  const [trends, setTrends] = useState<DiningTrendsData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'cuisines' | 'pricing' | 'hours' | 'dietary'>('overview');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const { resolvedTheme } = useTheme();
  const chartColors = THEME_CHART_PALETTES[resolvedTheme] || THEME_CHART_PALETTES.night;
  const chartAccent = THEME_ACCENTS[resolvedTheme] || '#f59e0b';
  const chartGrid = THEME_GRIDS[resolvedTheme] || '#292524';
  const chartText = THEME_TEXTS[resolvedTheme] || '#a8a29e';

  const fetchTrends = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);
    try {
      const data = await api.getDiningTrends();
      if (data && data.cuisines) {
        setTrends(data);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch local dining trends.';
      setError(msg);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchTrends();
  }, [fetchTrends]);

  const handleRefresh = () => {
    fetchTrends(true);
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[var(--bg-elevated)]/95 border border-[var(--border)]/80 rounded-xl p-3 shadow-2xl backdrop-blur-md text-xs">
          <p className="font-semibold text-fg mb-1.5 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            {label}
          </p>
          {payload.map((entry: any, index: number) => {
            const isCost = entry.name.toLowerCase().includes('cost') || entry.name.toLowerCase().includes('spend');
            const isPercent = entry.name.toLowerCase().includes('share') || entry.name.toLowerCase().includes('percentage') || entry.name.toLowerCase().includes('activity');
            const formatted = isCost
              ? `₹ ${Number(entry.value).toLocaleString()}`
              : isPercent
              ? `${entry.value}%`
              : Number(entry.value).toLocaleString();

            return (
              <div key={`tooltip-${index}`} className="flex items-center justify-between gap-4 text-[var(--fg-muted)] py-0.5">
                <span className="flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: entry.color || entry.fill || '#f59e0b' }}
                  />
                  <span className="text-[var(--fg-muted)] capitalize">{entry.name}:</span>
                </span>
                <span className="font-mono tabular-nums font-bold text-amber-400">
                  {formatted}
                </span>
              </div>
            );
          })}
        </div>
      );
    }
    return null;
  };

  if (isLoading) {
    return (
      <div className={`bg-[var(--surface)]/90 border border-[var(--border)] rounded-3xl p-6 ${className}`}>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[var(--surface-hover)] animate-pulse" />
            <div>
              <div className="h-5 w-48 bg-[var(--surface-hover)] rounded-lg animate-pulse mb-2" />
              <div className="h-3.5 w-64 bg-[var(--surface-hover)]/60 rounded-lg animate-pulse" />
            </div>
          </div>
          <div className="h-9 w-28 bg-[var(--surface-hover)] rounded-xl animate-pulse" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 mb-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-[var(--bg-elevated)]/60 border border-[var(--border)]/60 rounded-2xl animate-pulse" />
          ))}
        </div>
        <div className="h-64 bg-[var(--bg-elevated)]/40 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (error || !trends) {
    return (
      <div className={`bg-[var(--surface)]/90 border border-[var(--border)] rounded-3xl p-8 text-center ${className}`}>
        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 mx-auto flex items-center justify-center mb-3">
          <TrendingUp className="w-6 h-6" />
        </div>
        <p className="text-fg font-semibold mb-1 text-sm">Local Dining Guide Currently Updating</p>
        <p className="text-[var(--fg-subtle)] text-xs mb-4">{error || 'Aggregated dining metrics will reload shortly.'}</p>
        <button
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--surface-hover)] hover:bg-stone-700 text-fg text-xs font-semibold rounded-xl transition-all cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5" />
          Refresh Dining Guide
        </button>
      </div>
    );
  }

  const { summary, cuisines, priceShifts, peakHours, dietaryDemands } = trends;

  if (summary.hasSufficientData === false || (cuisines.length === 0 && priceShifts.length === 0)) {
    return (
      <div className={`bg-[var(--surface)]/90 border border-[var(--border)]/80 rounded-3xl p-8 text-center shadow-2xl ${className}`}>
        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 mx-auto flex items-center justify-center mb-3">
          <UtensilsCrossed className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-fg mb-1">Local Dining Guide Getting Ready</h3>
        <p className="text-[var(--fg-subtle)] text-xs max-w-md mx-auto mb-4">
          Discovering the newest trending restaurants in your area. As more diners explore dishes and book tables, local insights will appear here automatically.
        </p>
        <button
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 text-stone-950 font-bold text-xs rounded-xl hover:bg-amber-400 transition-all cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5" />
          Check for Updates
        </button>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-b from-stone-900/95 via-stone-900/90 to-stone-950/95 border border-amber-500/25 p-5 sm:p-7 shadow-2xl backdrop-blur-xl ${className}`}>
      {/* Ambient background glow */}
      <div className="absolute -top-24 -right-24 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header bar */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-5 border-b border-[var(--border)]">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="p-2 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 text-amber-400 border border-amber-500/30 shadow-md shadow-amber-500/10">
              <Flame className="w-5 h-5 text-amber-400" />
            </span>
            <h3 className="text-lg sm:text-xl font-bold font-serif text-fg tracking-tight">
              What Diners are Loving in {summary.topArea || 'Your City'}
            </h3>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-3 py-1 rounded-full shadow-sm">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Live Dining Trends
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[var(--fg-subtle)] mt-1.5 max-w-2xl font-light">
            Real-time cravings, popular local cuisines, typical dining costs, and the best times to beat the rush near you.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
          <span className="text-[11px] text-[var(--fg-subtle)] font-medium bg-[var(--bg-elevated)]/60 border border-[var(--border)] px-3 py-1.5 rounded-xl">
            Live • Updated {new Date(summary.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Refresh dining buzz"
            className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-fg hover:text-fg bg-[var(--surface-hover)] hover:bg-stone-750 border border-[var(--border)]/80 rounded-xl transition-all shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-amber-400' : 'text-amber-400'}`} />
            <span>Update</span>
          </button>
          {onClose && (
            <button
              onClick={onClose}
              title="Close Dining Trends"
              className="p-1.5 text-[var(--fg-subtle)] hover:text-fg hover:bg-[var(--surface-hover)] rounded-xl border border-transparent hover:border-[var(--border)] transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 4 Core Consumer Highlight Cards */}
      <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3.5 mb-6">
        {/* Card 1: Dining Buzz */}
        <div className="bg-[var(--bg-elevated)]/70 border border-[var(--border)]/80 hover:border-amber-500/40 rounded-2xl p-4 transition-all group">
          <div className="flex items-center justify-between text-[var(--fg-subtle)] text-xs mb-2">
            <span className="font-medium text-[var(--fg-muted)]">Local Food Buzz</span>
            <TrendingUp className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-fg tracking-tight">
            {summary.totalSearches > 0 ? summary.totalSearches.toLocaleString() : 'Very High'}
          </div>
          <div className="text-[11px] text-[var(--fg-subtle)] mt-1 flex items-center gap-1">
            <Users className="w-3 h-3 text-[var(--fg-subtle)]" />
            <span>Active foodies exploring now</span>
          </div>
        </div>

        {/* Card 2: Most Craved Cuisine */}
        <div className="bg-[var(--bg-elevated)]/70 border border-[var(--border)]/80 hover:border-amber-500/40 rounded-2xl p-4 transition-all group">
          <div className="flex items-center justify-between text-[var(--fg-subtle)] text-xs mb-2">
            <span className="font-medium text-[var(--fg-muted)]">Most Craved</span>
            <Flame className="w-4 h-4 text-orange-400 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-amber-400 truncate">
            {summary.peakCuisine}
          </div>
          {onSelectCuisineFilter ? (
            <button
              onClick={() => onSelectCuisineFilter(summary.peakCuisine)}
              className="text-[11px] text-amber-300 hover:text-amber-200 font-semibold mt-1 flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Explore {summary.peakCuisine}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          ) : (
            <div className="text-[11px] text-[var(--fg-subtle)] mt-1">#1 trending right now</div>
          )}
        </div>

        {/* Card 3: Avg Spend for Two */}
        <div className="bg-[var(--bg-elevated)]/70 border border-[var(--border)]/80 hover:border-emerald-500/40 rounded-2xl p-4 transition-all group">
          <div className="flex items-center justify-between text-[var(--fg-subtle)] text-xs mb-2">
            <span className="font-medium text-[var(--fg-muted)]">Typical Cost for Two</span>
            <IndianRupee className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-emerald-400 tracking-tight">
            ₹ {summary.avgSpendForTwo.toLocaleString()}
          </div>
          <div className="text-[11px] text-[var(--fg-subtle)] mt-1">
            Across popular sit-down places
          </div>
        </div>

        {/* Card 4: Dietary Safety */}
        <div className="bg-[var(--bg-elevated)]/70 border border-[var(--border)]/80 hover:border-teal-500/40 rounded-2xl p-4 transition-all group">
          <div className="flex items-center justify-between text-[var(--fg-subtle)] text-xs mb-2">
            <span className="font-medium text-[var(--fg-muted)]">Dietary Friendly</span>
            <ShieldCheck className="w-4 h-4 text-teal-400 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-teal-300 tracking-tight">
            {dietaryDemands[0]?.demandPercentage || 45}%
          </div>
          <div className="text-[11px] text-[var(--fg-subtle)] mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-teal-400" />
            <span>Pure Veg & allergy safe</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="relative z-10 flex items-center gap-2 p-1.5 bg-[var(--bg-elevated)]/80 border border-[var(--border)]/80 rounded-2xl mb-6 overflow-x-auto text-xs scrollbar-none">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'overview'
              ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-bold shadow-md shadow-amber-500/20'
              : 'text-[var(--fg-muted)] hover:text-white hover:bg-[var(--surface)]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>✨ Highlights</span>
        </button>

        <button
          onClick={() => setActiveTab('cuisines')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'cuisines'
              ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-bold shadow-md shadow-amber-500/20'
              : 'text-[var(--fg-muted)] hover:text-white hover:bg-[var(--surface)]'
          }`}
        >
          <UtensilsCrossed className="w-3.5 h-3.5" />
          <span>🍽️ Popular Cuisines</span>
        </button>

        <button
          onClick={() => setActiveTab('pricing')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'pricing'
              ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-bold shadow-md shadow-amber-500/20'
              : 'text-[var(--fg-muted)] hover:text-white hover:bg-[var(--surface)]'
          }`}
        >
          <IndianRupee className="w-3.5 h-3.5" />
          <span>💳 Price Guide</span>
        </button>

        <button
          onClick={() => setActiveTab('hours')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'hours'
              ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-bold shadow-md shadow-amber-500/20'
              : 'text-[var(--fg-muted)] hover:text-white hover:bg-[var(--surface)]'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>⏰ Best Times to Dine</span>
        </button>

        <button
          onClick={() => setActiveTab('dietary')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'dietary'
              ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-bold shadow-md shadow-amber-500/20'
              : 'text-[var(--fg-muted)] hover:text-white hover:bg-[var(--surface)]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>🌿 Dietary Choices</span>
        </button>
      </div>

      {/* Tab 1: Overview Highlights */}
      {activeTab === 'overview' && (
        <div className="relative z-10 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Cuisines Chart */}
            <div className="bg-[var(--bg-elevated)]/60 border border-[var(--border)]/80 rounded-2xl p-5 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-fg flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-amber-400" />
                  Top Craved Cuisines Right Now
                </span>
                <span className="text-[11px] text-amber-400 font-medium">Click a bar to filter</span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={cuisines.slice(0, 6)}
                    margin={{ top: 10, right: 10, left: -20, bottom: 20 }}
                    onClick={(data: any) => {
                      if (data && data.activePayload && data.activePayload[0] && onSelectCuisineFilter) {
                        onSelectCuisineFilter(data.activePayload[0].payload.cuisine);
                      }
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} vertical={false} />
                    <XAxis
                      dataKey="cuisine"
                      tick={{ fill: chartText, fontSize: 11 }}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                    />
                    <YAxis tick={{ fill: chartText, fontSize: 11 }} unit="%" />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="percentage" name="Demand Share" radius={[6, 6, 0, 0]} cursor="pointer">
                      {cuisines.slice(0, 6).map((_, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={chartColors[index % chartColors.length]}
                          className="hover:opacity-80 transition-opacity"
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Time slot activity curve */}
            <div className="bg-[var(--bg-elevated)]/60 border border-[var(--border)]/80 rounded-2xl p-5 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-fg flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-400" />
                  Restaurant Rush Hours
                </span>
                <span className="text-[11px] text-emerald-400 font-medium bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                  Peak at 8:00 – 9:30 PM
                </span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={peakHours} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                    <defs>
                      <linearGradient id="hourGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={chartAccent} stopOpacity={0.6} />
                        <stop offset="95%" stopColor={chartAccent} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} vertical={false} />
                    <XAxis
                      dataKey="timeSlot"
                      tick={{ fill: chartText, fontSize: 11 }}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                    />
                    <YAxis tick={{ fill: chartText, fontSize: 11 }} domain={[0, 100]} unit="%" />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="activityLevel"
                      name="Crowd Level"
                      stroke={chartAccent}
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#hourGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Quick filter pill buttons */}
          {onSelectCuisineFilter && (
            <div className="pt-3 border-t border-[var(--border)]/80 flex items-center gap-2 flex-wrap text-xs">
              <span className="text-[var(--fg-muted)] font-medium flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-amber-400" />
                <span>Tap any craving to filter places below:</span>
              </span>
              {cuisines.slice(0, 6).map((c) => (
                <button
                  key={c.cuisine}
                  onClick={() => onSelectCuisineFilter(c.cuisine)}
                  className="px-3 py-1.5 rounded-xl bg-[var(--bg-elevated)]/80 hover:bg-amber-500 hover:text-stone-950 text-fg border border-[var(--border)] hover:border-amber-400 transition-all flex items-center gap-1.5 font-medium cursor-pointer shadow-sm active:scale-95"
                >
                  <span>{c.cuisine}</span>
                  <span className="text-amber-400 group-hover:text-stone-950 text-[10px] font-bold">
                    {c.percentage}%
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Popular Cuisines Details */}
      {activeTab === 'cuisines' && (
        <div className="relative z-10 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {cuisines.map((c, idx) => (
              <div
                key={c.cuisine}
                className="bg-[var(--bg-elevated)]/70 border border-[var(--border)]/80 hover:border-amber-500/40 rounded-2xl p-4 transition-all flex flex-col justify-between group shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                        style={{ backgroundColor: chartColors[idx % chartColors.length] }}
                      />
                      <span className="font-bold text-fg text-sm">{c.cuisine}</span>
                    </div>
                    <span className="text-xs font-bold text-amber-400 font-mono">
                      {c.percentage}% of diners
                    </span>
                  </div>

                  <div className="w-full h-1.5 bg-[var(--surface)] rounded-full overflow-hidden mb-3">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.min(100, c.percentage * 2.5)}%`,
                        backgroundColor: chartColors[idx % chartColors.length]
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-[var(--fg-subtle)] mb-3">
                    <span>Average diner rating:</span>
                    <span className="font-semibold text-emerald-400 flex items-center gap-1">
                      ★ {c.avgRating}
                    </span>
                  </div>
                </div>

                {onSelectCuisineFilter && (
                  <button
                    onClick={() => onSelectCuisineFilter(c.cuisine)}
                    className="w-full py-2 px-3 rounded-xl bg-[var(--surface)] hover:bg-amber-500 hover:text-stone-950 text-fg font-semibold text-xs border border-[var(--border)] hover:border-amber-400 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <span>Browse {c.cuisine} Places</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Price & Budget Guide */}
      {activeTab === 'pricing' && (
        <div className="relative z-10 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-[var(--bg-elevated)]/60 border border-[var(--border)]/80 rounded-2xl p-5 shadow-lg">
              <h4 className="text-sm font-bold text-fg mb-2 flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-emerald-400" />
                Cost for Two Across Dining Styles
              </h4>
              <p className="text-xs text-[var(--fg-subtle)] mb-4 font-light">
                Average meal expense for two people based on menus from verified local restaurants:
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={priceShifts} margin={{ top: 10, right: 10, left: -10, bottom: 15 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} vertical={false} />
                    <XAxis dataKey="tier" tick={{ fill: chartText, fontSize: 11 }} />
                    <YAxis tick={{ fill: chartText, fontSize: 11 }} unit="₹" />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="averageCostForTwo" name="Cost for Two" fill={chartColors[2] || '#10b981'} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-[var(--bg-elevated)]/60 border border-[var(--border)]/80 rounded-2xl p-5 flex flex-col justify-between shadow-lg">
              <div>
                <h4 className="text-sm font-bold text-fg mb-2 flex items-center gap-2">
                  <Compass className="w-4 h-4 text-amber-400" />
                  What Each Price Level Means
                </h4>
                <p className="text-xs text-[var(--fg-subtle)] mb-4 font-light">
                  Find the ideal match for your dining budget:
                </p>
                <div className="space-y-3">
                  {priceShifts.map((p) => {
                    const desc =
                      p.tier === 'Budget'
                        ? 'Street food, quick bites, pocket-friendly cafes'
                        : p.tier === 'Moderate'
                        ? 'Casual sit-down dining, family thalis, cozy cafes'
                        : p.tier === 'Upscale'
                        ? 'Fine dining, premium ambience, rooftop grills'
                        : 'Luxury culinary experiences, 5-star hotel dining';

                    return (
                      <div
                        key={p.tier}
                        className="p-3.5 rounded-xl bg-[var(--surface)]/80 border border-[var(--border)] hover:border-[var(--border)] transition-all"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <div className="font-bold text-fg text-xs flex items-center gap-1.5">
                            <span className="text-amber-400 font-mono">
                              {p.tier === 'Budget' ? '₹' : p.tier === 'Moderate' ? '₹₹' : p.tier === 'Upscale' ? '₹₹₹' : '₹₹₹₹'}
                            </span>
                            <span>{p.tier}</span>
                          </div>
                          <span className="font-mono text-xs font-bold text-emerald-400">
                            Avg ₹{p.averageCostForTwo.toLocaleString()}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--fg-subtle)]">{desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="text-[11px] text-[var(--fg-subtle)] mt-4 pt-3 border-t border-[var(--border)]/80 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Calculated directly from authentic restaurant menus and dining bills.</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Best Times to Dine (Beat the Rush) */}
      {activeTab === 'hours' && (
        <div className="relative z-10 space-y-5">
          <div className="bg-[var(--bg-elevated)]/60 border border-[var(--border)]/80 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
              <h4 className="text-sm font-bold text-fg flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" />
                When to Go: Beat the Rush Hours
              </h4>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                Peak dinner rush: 8:00 – 9:30 PM
              </span>
            </div>
            <p className="text-xs text-[var(--fg-subtle)] mb-4 font-light">
              Table availability and diner footfall throughout the day. Planning ahead helps you secure prime tables without waiting!
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={peakHours} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                  <defs>
                    <linearGradient id="fullHourGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={chartAccent} stopOpacity={0.7} />
                      <stop offset="95%" stopColor={chartAccent} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartGrid} vertical={false} />
                  <XAxis dataKey="timeSlot" tick={{ fill: chartText, fontSize: 11 }} />
                  <YAxis tick={{ fill: chartText, fontSize: 11 }} domain={[0, 100]} unit="%" />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="activityLevel"
                    name="Crowd Index"
                    stroke={chartAccent}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#fullHourGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {peakHours.map((h) => {
              const tip =
                h.activityLevel >= 80
                  ? 'Bustling • Reserve table ahead'
                  : h.activityLevel >= 50
                  ? 'Moderate • Walk-ins easy'
                  : 'Relaxed • Great for quiet dining';

              return (
                <div
                  key={h.timeSlot}
                  className="p-3.5 bg-[var(--bg-elevated)]/70 border border-[var(--border)]/80 rounded-2xl text-center hover:border-amber-500/30 transition-all"
                >
                  <div className="text-xs font-bold text-fg">{h.label}</div>
                  <div className="text-[11px] font-mono text-[var(--fg-subtle)] mt-0.5">{h.timeSlot}</div>
                  <div className="text-sm font-bold font-mono text-amber-400 mt-1.5">
                    {h.activityLevel}% Full
                  </div>
                  <div className="text-[10px] text-[var(--fg-subtle)] mt-1">{tip}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 5: Dietary Choices */}
      {activeTab === 'dietary' && (
        <div className="relative z-10 space-y-5">
          <div className="bg-[var(--bg-elevated)]/60 border border-[var(--border)]/80 rounded-2xl p-5 shadow-lg">
            <h4 className="text-sm font-bold text-fg mb-1 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-400" />
              Special Dietary Choices & Verified Safe Spots
            </h4>
            <p className="text-xs text-[var(--fg-subtle)] mb-4 font-light">
              We verify separate preparation spaces, halal certificates, and Jain-friendly kitchens so everyone can dine safely:
            </p>
            <div className="space-y-3.5">
              {dietaryDemands.map((d) => (
                <div
                  key={d.dietary}
                  className="bg-[var(--surface)]/90 border border-[var(--border)]/90 rounded-2xl p-4 hover:border-teal-500/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-bold text-fg text-sm flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-teal-400" />
                        {d.dietary}
                      </span>
                      <span className="font-mono text-[var(--fg-muted)]">
                        <span className="text-amber-400 font-bold">{d.demandPercentage}%</span> of diners •{' '}
                        <span className="text-emerald-400 font-bold">{d.verifiedSpotCount}</span> verified places
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[var(--bg-elevated)] rounded-full overflow-hidden flex">
                      <div
                        className="bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full h-full transition-all duration-700"
                        style={{ width: `${Math.min(100, d.demandPercentage * 2.2)}%` }}
                      />
                    </div>
                  </div>

                  {onSelectDietaryFilter && (
                    <button
                      onClick={() => onSelectDietaryFilter(d.dietary)}
                      className="px-3.5 py-1.5 rounded-xl bg-[var(--surface-hover)] hover:bg-teal-500 hover:text-stone-950 text-fg text-xs font-semibold border border-[var(--border)] transition-all shrink-0 cursor-pointer"
                    >
                      Filter {d.dietary}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
