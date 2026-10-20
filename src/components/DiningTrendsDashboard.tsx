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
  ArrowUpRight,
  ArrowDownRight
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

interface DiningTrendsDashboardProps {
  className?: string;
  onSelectCuisineFilter?: (cuisine: string) => void;
}

const CUISINE_COLORS = [
  '#f59e0b',
  '#10b981',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#f97316',
  '#14b8a6'
];

export const DiningTrendsDashboard: React.FC<DiningTrendsDashboardProps> = ({
  className = '',
  onSelectCuisineFilter
}) => {
  const [trends, setTrends] = useState<DiningTrendsData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'cuisines' | 'pricing' | 'hours' | 'dietary'>('overview');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const fetchTrends = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);
    try {
      const res = await fetch('/api/analytics/trends');
      if (!res.ok) {
        throw new Error(`Failed to load trends (HTTP ${res.status})`);
      }
      const data: DiningTrendsData = await res.json();
      setTrends(data);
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
        <div className="bg-stone-950/95 border border-stone-700/80 rounded-lg p-2.5 shadow-xl backdrop-blur-md text-xs">
          <p className="font-semibold text-stone-200 mb-1">{label}</p>
          {payload.map((entry: any, index: number) => (
            <div key={`tooltip-${index}`} className="flex items-center gap-2 text-stone-300">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || entry.fill || '#f59e0b' }}
              />
              <span className="capitalize">{entry.name}:</span>
              <span className="font-mono tabular-nums font-bold text-white">
                {entry.name.toLowerCase().includes('shift') || entry.name.toLowerCase().includes('change')
                  ? `${entry.value > 0 ? '+' : ''}${entry.value}%`
                  : entry.name.toLowerCase().includes('cost') || entry.name.toLowerCase().includes('spend')
                  ? `₹ ${Number(entry.value).toLocaleString()}`
                  : entry.name.toLowerCase().includes('percent') || entry.name.toLowerCase().includes('share')
                  ? `${entry.value}%`
                  : Number(entry.value).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  if (isLoading) {
    return (
      <div className={`bg-stone-900 border border-stone-800 rounded-2xl p-6 ${className}`}>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-stone-800 animate-pulse" />
            <div>
              <div className="h-5 w-48 bg-stone-800 rounded animate-pulse mb-1.5" />
              <div className="h-3 w-32 bg-stone-800/60 rounded animate-pulse" />
            </div>
          </div>
          <div className="h-8 w-24 bg-stone-800 rounded animate-pulse" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 bg-stone-950/60 border border-stone-800/50 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-64 bg-stone-950/40 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !trends) {
    return (
      <div className={`bg-stone-900 border border-stone-800 rounded-2xl p-6 text-center ${className}`}>
        <TrendingUp className="w-8 h-8 text-stone-500 mx-auto mb-2" />
        <p className="text-stone-300 font-medium mb-1">Local Dining Trends Currently Unavailable</p>
        <p className="text-stone-500 text-xs mb-4">{error || 'Aggregated dining metrics could not be retrieved.'}</p>
        <button
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium rounded-lg transition-colors"
        >
          <RotateCw className="w-3.5 h-3.5" />
          Retry Sync
        </button>
      </div>
    );
  }

  const { summary, cuisines, priceShifts, peakHours, dietaryDemands } = trends;

  if (summary.hasSufficientData === false || (cuisines.length === 0 && priceShifts.length === 0)) {
    return (
      <div className={`bg-stone-900/90 border border-stone-800/80 rounded-2xl p-6 text-center shadow-xl ${className}`}>
        <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 mx-auto flex items-center justify-center mb-3">
          <TrendingUp className="w-5 h-5" />
        </div>
        <h3 className="text-base font-bold text-stone-100 mb-1">Insufficient Dining Data Recorded</h3>
        <p className="text-stone-400 text-xs max-w-md mx-auto mb-4">
          No restaurant records or search queries have been recorded yet. As users discover restaurants, run searches, and log visits, aggregated metrics will populate automatically.
        </p>
        <button
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium rounded-lg transition-colors"
        >
          <RotateCw className="w-3.5 h-3.5" />
          Check for New Records
        </button>
      </div>
    );
  }

  const isSimulated = summary.dataSourceType === 'simulated';

  return (
    <div className={`bg-stone-900/90 border border-stone-800/80 rounded-2xl p-5 sm:p-6 shadow-xl backdrop-blur-sm ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-stone-800">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <TrendingUp className="w-4 h-4" />
            </span>
            <h3 className="text-base font-bold text-stone-100 flex items-center gap-2">
              Local Dining Trends & Search Analytics
            </h3>
            {isSimulated ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-normal text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" /> Reference Model (Simulated)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-normal text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" /> Observed Catalog & Search Data
              </span>
            )}
          </div>
          <p className="text-xs text-stone-400 mt-1">
            Aggregated search patterns, catalog price distribution, and cuisine demand across {summary.topArea}
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">
            Source: {summary.dataSourceLabel || summary.aggregationPeriod}
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-[11px] text-stone-500 font-mono tabular-nums">
            Updated {new Date(summary.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Refresh dining trend metrics"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-300 hover:text-white bg-stone-800 hover:bg-stone-700 rounded-lg transition-colors disabled:opacity-50"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-amber-400' : ''}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <div className="bg-stone-950/60 border border-stone-800/70 rounded-xl p-3">
          <div className="flex items-center justify-between text-stone-400 text-xs mb-1">
            <span>Recorded Searches</span>
            <BarChart3 className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-white">
            {summary.totalSearches.toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">
            {summary.totalSearches > 0 ? `${summary.activeDinersSampled} active/unique diners` : 'Awaiting queries'}
          </div>
        </div>

        <div className="bg-stone-950/60 border border-stone-800/70 rounded-xl p-3">
          <div className="flex items-center justify-between text-stone-400 text-xs mb-1">
            <span>Peak Demand Cuisine</span>
            <Flame className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-lg font-bold text-amber-400 truncate">
            {summary.peakCuisine}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">Top demand in catalog/search</div>
        </div>

        <div className="bg-stone-950/60 border border-stone-800/70 rounded-xl p-3">
          <div className="flex items-center justify-between text-stone-400 text-xs mb-1">
            <span>Average Spend for Two</span>
            <IndianRupee className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-emerald-400">
            ₹ {summary.avgSpendForTwo.toLocaleString()}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">Across catalog spots</div>
        </div>

        <div className="bg-stone-950/60 border border-stone-800/70 rounded-xl p-3">
          <div className="flex items-center justify-between text-stone-400 text-xs mb-1">
            <span>Dietary Safety Awareness</span>
            <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-teal-400">
            {dietaryDemands[0]?.demandPercentage || 0}%
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">Pure Veg & Safe queries</div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 p-1 bg-stone-950 rounded-xl mb-5 overflow-x-auto text-xs scrollbar-none">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
            activeTab === 'overview'
              ? 'bg-stone-800 text-white shadow-sm'
              : 'text-stone-400 hover:text-stone-200'
          }`}
        >
          Overview Insights
        </button>
        <button
          onClick={() => setActiveTab('cuisines')}
          className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
            activeTab === 'cuisines'
              ? 'bg-stone-800 text-white shadow-sm'
              : 'text-stone-400 hover:text-stone-200'
          }`}
        >
          Cuisine Popularity
        </button>
        <button
          onClick={() => setActiveTab('pricing')}
          className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
            activeTab === 'pricing'
              ? 'bg-stone-800 text-white shadow-sm'
              : 'text-stone-400 hover:text-stone-200'
          }`}
        >
          Price Shifts
        </button>
        <button
          onClick={() => setActiveTab('hours')}
          className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
            activeTab === 'hours'
              ? 'bg-stone-800 text-white shadow-sm'
              : 'text-stone-400 hover:text-stone-200'
          }`}
        >
          Peak Hours
        </button>
        <button
          onClick={() => setActiveTab('dietary')}
          className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
            activeTab === 'dietary'
              ? 'bg-stone-800 text-white shadow-sm'
              : 'text-stone-400 hover:text-stone-200'
          }`}
        >
          Dietary Demands
        </button>
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-stone-950/50 border border-stone-800/60 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-stone-200 flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-amber-400" />
                  Popular Cuisines Demand Share (%)
                </span>
                <span className="text-[11px] text-stone-500 font-mono">Sample: {summary.totalSearches}</span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cuisines.slice(0, 6)} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#292524" vertical={false} />
                    <XAxis
                      dataKey="cuisine"
                      tick={{ fill: '#a8a29e', fontSize: 10 }}
                      interval={0}
                      angle={-20}
                      textAnchor="end"
                    />
                    <YAxis tick={{ fill: '#78716c', fontSize: 10 }} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="percentage" name="Demand Share" radius={[4, 4, 0, 0]}>
                      {cuisines.slice(0, 6).map((_, index) => (
                        <Cell key={`cell-${index}`} fill={CUISINE_COLORS[index % CUISINE_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-stone-950/50 border border-stone-800/60 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-stone-200 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  Peak Dining Interest by Time Slot
                </span>
                <span className="text-[11px] text-emerald-400 font-mono">Dinner Rush (100% Index)</span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={peakHours} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                    <defs>
                      <linearGradient id="hourGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.6} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#292524" vertical={false} />
                    <XAxis
                      dataKey="timeSlot"
                      tick={{ fill: '#a8a29e', fontSize: 10 }}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                    />
                    <YAxis tick={{ fill: '#78716c', fontSize: 10 }} domain={[0, 100]} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="activityLevel"
                      name="Activity Index"
                      stroke="#818cf8"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#hourGradient)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {onSelectCuisineFilter && (
            <div className="pt-2 border-t border-stone-800/60 flex items-center gap-2 flex-wrap text-xs">
              <span className="text-stone-400 font-medium">Filter catalog by trending:</span>
              {cuisines.slice(0, 5).map((c) => (
                <button
                  key={c.cuisine}
                  onClick={() => onSelectCuisineFilter(c.cuisine)}
                  className="px-2.5 py-1 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition-colors flex items-center gap-1 font-mono text-[11px]"
                >
                  <span>{c.cuisine}</span>
                  <span className="text-amber-400">({c.percentage}%)</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'cuisines' && (
        <div className="space-y-4">
          <div className="h-64 w-full bg-stone-950/50 border border-stone-800/60 rounded-xl p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cuisines} margin={{ top: 10, right: 10, left: -10, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#292524" vertical={false} />
                <XAxis dataKey="cuisine" tick={{ fill: '#a8a29e', fontSize: 11 }} interval={0} angle={-25} textAnchor="end" />
                <YAxis tick={{ fill: '#78716c', fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="percentage" name="Demand Share %" radius={[4, 4, 0, 0]}>
                  {cuisines.map((_, index) => (
                    <Cell key={`c-${index}`} fill={CUISINE_COLORS[index % CUISINE_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto rounded-xl border border-stone-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-950 text-stone-400 uppercase text-[10px] tracking-wider border-b border-stone-800">
                <tr>
                  <th className="py-2.5 px-3">Cuisine Category</th>
                  <th className="py-2.5 px-3 text-right">Search Volume</th>
                  <th className="py-2.5 px-3 text-right">Share of Demand</th>
                  <th className="py-2.5 px-3 text-right">Avg Rating</th>
                  {onSelectCuisineFilter && <th className="py-2.5 px-3 text-center">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/60 bg-stone-900/50">
                {cuisines.map((c, idx) => (
                  <tr key={c.cuisine} className="hover:bg-stone-800/30 transition-colors">
                    <td className="py-2.5 px-3 font-medium text-stone-200 flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: CUISINE_COLORS[idx % CUISINE_COLORS.length] }}
                      />
                      {c.cuisine}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-stone-300">
                      {c.count} queries
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-400 font-semibold">
                      {c.percentage}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-400">
                      {c.avgRating} ★
                    </td>
                    {onSelectCuisineFilter && (
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => onSelectCuisineFilter(c.cuisine)}
                          className="px-2 py-0.5 text-[11px] bg-stone-800 hover:bg-amber-500 hover:text-stone-950 text-stone-300 rounded font-medium transition-colors"
                        >
                          Filter
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'pricing' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-stone-950/50 border border-stone-800/60 rounded-xl p-4">
              <h4 className="text-xs font-semibold text-stone-200 mb-2">Cost for Two by Tier (₹)</h4>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={priceShifts} margin={{ top: 10, right: 10, left: -10, bottom: 15 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#292524" vertical={false} />
                    <XAxis dataKey="tier" tick={{ fill: '#a8a29e', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#78716c', fontSize: 11 }} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="averageCostForTwo" name="Avg Cost for Two" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-stone-950/50 border border-stone-800/60 rounded-xl p-4 flex flex-col justify-between">
              <div>
                <h4 className="text-xs font-semibold text-stone-200 mb-2">Price Tier Market Share & Costs</h4>
                <p className="text-xs text-stone-400 mb-4">
                  Distribution of dining venues and average cost for two across verified catalog restaurants:
                </p>
                <div className="space-y-3">
                  {priceShifts.map((p) => (
                    <div
                      key={p.tier}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-stone-900 border border-stone-800"
                    >
                      <div>
                        <div className="font-semibold text-stone-200 text-xs">{p.tier}</div>
                        <div className="text-[11px] text-stone-500 font-mono">
                          Avg ₹{p.averageCostForTwo.toLocaleString()} • {p.percentage}% catalog share
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-stone-800 text-stone-300 border border-stone-700">
                          {p.percentage}% Share
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-[11px] text-stone-500 mt-4 pt-3 border-t border-stone-800/80">
                Calculated from verified catalog menu prices. Multi-month menu price shift tracking requires periodic longitudinal snapshots.
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'hours' && (
        <div className="space-y-4">
          <div className="bg-stone-950/50 border border-stone-800/60 rounded-xl p-4">
            <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
              <h4 className="text-xs font-semibold text-stone-200">
                Hourly Dining Search & Table Footfall Curve
              </h4>
              {peakHours[0]?.isSimulated ? (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  Hospitality Benchmark (Simulated)
                </span>
              ) : (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  Observed Query Volume ({summary.totalSearches} searches)
                </span>
              )}
            </div>
            <p className="text-xs text-stone-400 mb-4">
              {peakHours[0]?.isSimulated
                ? 'Standard hospitality footfall model. Live search activity index activates automatically when at least 5 user queries are recorded.'
                : 'Observed dining search volume distribution across meal times and evening peaks.'}
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={peakHours} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                  <defs>
                    <linearGradient id="fullHourGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.7} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#292524" vertical={false} />
                  <XAxis dataKey="timeSlot" tick={{ fill: '#a8a29e', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#78716c', fontSize: 11 }} domain={[0, 100]} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="activityLevel"
                    name="Activity Index"
                    stroke="#f59e0b"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#fullHourGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {peakHours.map((h) => (
              <div key={h.timeSlot} className="p-2.5 bg-stone-950/70 border border-stone-800 rounded-lg text-center">
                <div className="text-[11px] font-semibold text-stone-300">{h.label}</div>
                <div className="text-xs font-mono text-stone-400">{h.timeSlot}</div>
                <div className="text-sm font-bold font-mono text-amber-400 mt-1">
                  {h.activityLevel}% Index
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'dietary' && (
        <div className="space-y-4">
          <div className="bg-stone-950/50 border border-stone-800/60 rounded-xl p-4">
            <h4 className="text-xs font-semibold text-stone-200 mb-1">
              Dietary Preference Demand vs. Verified Restaurant Availability
            </h4>
            <p className="text-xs text-stone-400 mb-4">
              Breakdown of dietary filters searched by diners and the count of verified safe spots available in the catalog:
            </p>
            <div className="space-y-3">
              {dietaryDemands.map((d) => (
                <div key={d.dietary} className="bg-stone-900 border border-stone-800/80 rounded-xl p-3">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-stone-200">{d.dietary}</span>
                    <span className="font-mono text-stone-400">
                      <span className="text-amber-400 font-bold">{d.demandPercentage}%</span> search interest •{' '}
                      <span className="text-emerald-400 font-bold">{d.verifiedSpotCount}</span> verified places
                    </span>
                  </div>
                  <div className="w-full h-2 bg-stone-950 rounded-full overflow-hidden flex">
                    <div
                      className="bg-amber-500 rounded-full h-full transition-all duration-500"
                      style={{ width: `${Math.min(100, d.demandPercentage * 2)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
