import React, { useState, useEffect } from 'react';
import {
  Scale,
  Trash2,
  Sparkles,
  Star,
  ChevronRight,
  Plus
} from 'lucide-react';
import { Restaurant } from '../types/index.js';
import { useCompare } from '../context/CompareContext.js';
import { api } from '../api/client.js';

interface ComparisonPageProps {
  onSelectRestaurant: (restaurant: Restaurant) => void;
  onNavigateToDiscovery: () => void;
}

export const ComparisonPage: React.FC<ComparisonPageProps> = ({
  onSelectRestaurant,
  onNavigateToDiscovery
}) => {
  const { compareList, removeFromCompare, clearCompare } = useCompare();
  const [aiSummary, setAiSummary] = useState<{
    summary: string;
    bestForBudget: string;
    bestForOccasion: string;
    dietaryOverview: Array<{
      name: string;
      pureVeg: boolean;
      vegan: boolean;
      halal: boolean;
      glutenFree: boolean;
      notes: string;
    }>;
  } | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    async function loadComparisonAnalysis() {
      if (compareList.length < 2) {
        setAiSummary(null);
        return;
      }
      setLoadingAi(true);
      try {
        const res = await api.compareRestaurants(compareList.map((r) => r.id));
        setAiSummary(res.aiComparisonSummary);
      } catch (err) {
        console.error('Failed to analyze comparison', err);
      } finally {
        setLoadingAi(false);
      }
    }
    loadComparisonAnalysis();
  }, [compareList]);

  if (compareList.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-amber-500/10 text-amber-500 mx-auto flex items-center justify-center">
          <Scale className="w-8 h-8" />
        </div>
        <h2 className="font-serif text-2xl font-bold text-fg">No Restaurants in Comparison</h2>
        <p className="text-xs text-[var(--fg-subtle)] max-w-md mx-auto">
          Select up to 4 restaurants from Discovery or AI Assistant by clicking the scale icon on their card to evaluate side-by-side trade-offs.
        </p>
        <button
          onClick={onNavigateToDiscovery}
          className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs shadow-md transition-colors inline-flex items-center space-x-1.5"
        >
          <span>Explore Restaurants to Compare</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-amber-500 mb-1">
            <Scale className="w-4 h-4" />
            <span>Side-by-Side Evaluation</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-fg">
            Restaurant Comparison Matrix ({compareList.length}/4)
          </h1>
          <p className="text-xs text-[var(--fg-subtle)] mt-1">
            Compare verified prices, dietary compliance, distance, and AI trade-offs
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {compareList.length < 4 && (
            <button
              onClick={onNavigateToDiscovery}
              className="px-3 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-amber-500/50 active:scale-95 text-fg text-xs font-medium flex items-center space-x-1.5 transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-amber-400" />
              <span>Add More</span>
            </button>
          )}
          <button
            onClick={clearCompare}
            className="px-3 py-1.5 rounded-xl bg-rose-950/40 border border-rose-800/60 text-rose-300 hover:bg-rose-900/50 active:scale-95 text-xs font-medium flex items-center space-x-1.5 transition-all cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear All</span>
          </button>
        </div>
      </div>

      {compareList.length >= 2 && (
        <div className="p-6 rounded-3xl bg-[var(--surface)] border border-amber-500/30 space-y-3 shadow-xl">
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 className="font-serif font-bold text-sm text-fg">Grounded AI Trade-off Analysis</h3>
          </div>
          {loadingAi ? (
            <div className="p-4 bg-stone-850 rounded-xl animate-pulse text-xs text-[var(--fg-subtle)]">
              Analyzing trade-offs across ratings, budget, distance, and dietary constraints...
            </div>
          ) : aiSummary ? (
            <div className="space-y-3 text-xs">
              <p className="text-[var(--fg-muted)] leading-relaxed bg-stone-850 p-3.5 rounded-xl border border-[var(--border)]">
                {aiSummary.summary}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <div className="p-3 rounded-xl bg-stone-850 border border-[var(--border)]">
                  <span className="font-bold text-amber-400 block mb-0.5">Best Budget Fit:</span>
                  <span className="text-[var(--fg-muted)]">{aiSummary.bestForBudget}</span>
                </div>
                <div className="p-3 rounded-xl bg-stone-850 border border-[var(--border)]">
                  <span className="font-bold text-emerald-400 block mb-0.5">Top Experience & Rating:</span>
                  <span className="text-[var(--fg-muted)]">{aiSummary.bestForOccasion}</span>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <div className="overflow-x-auto rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--bg-elevated)]/60">
              <th className="p-4 w-44 text-[var(--fg-subtle)] font-semibold uppercase tracking-wider text-[11px]">
                Attribute
              </th>
              {compareList.map((rest) => (
                <th key={rest.id} className="p-4 min-w-[220px] align-top">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span
                      onClick={() => onSelectRestaurant(rest)}
                      className="font-serif font-bold text-sm text-fg hover:text-amber-400 cursor-pointer transition-colors"
                    >
                      {rest.name}
                    </span>
                    <button
                      onClick={() => removeFromCompare(rest.id)}
                      className="text-[var(--fg-subtle)] hover:text-rose-400 p-1"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <img
                    src={rest.photos[0]}
                    alt={rest.name}
                    className="w-full h-24 object-cover rounded-xl mb-2"
                  />
                  <button
                    onClick={() => onSelectRestaurant(rest)}
                    className="w-full py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold text-[11px] transition-colors"
                  >
                    View Details
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-800 text-[var(--fg-muted)]">
            <tr>
              <td className="p-4 font-semibold text-[var(--fg-subtle)]">Verified Rating</td>
              {compareList.map((r) => (
                <td key={r.id} className="p-4">
                  <div className="flex items-center space-x-1">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    <span className="font-bold text-fg text-xs">{r.rating.toFixed(1)}</span>
                    <span className="text-[10px] text-[var(--fg-subtle)]">({r.reviewCount} reviews)</span>
                  </div>
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-[var(--fg-subtle)]">Budget / Price Range</td>
              {compareList.map((r) => (
                <td key={r.id} className="p-4">
                  <span className="font-semibold text-fg block">{r.priceRange}</span>
                  <span className="text-[10px] text-[var(--fg-subtle)]">Approx {r.currency}{r.approxCostForTwo} for two</span>
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-[var(--fg-subtle)]">Distance</td>
              {compareList.map((r) => (
                <td key={r.id} className="p-4">
                  {r.distanceKm !== undefined ? (
                    <span className="font-semibold text-amber-400">{r.distanceKm} km away</span>
                  ) : (
                    <span className="text-[var(--fg-subtle)]">Enable location to calculate</span>
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-[var(--fg-subtle)]">Cuisines</td>
              {compareList.map((r) => (
                <td key={r.id} className="p-4">
                  <div className="flex flex-wrap gap-1">
                    {r.cuisines.map((c) => (
                      <span key={c} className="px-1.5 py-0.5 rounded bg-[var(--surface-hover)] text-[10px] text-[var(--fg-muted)]">
                        {c}
                      </span>
                    ))}
                  </div>
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-[var(--fg-subtle)]">Dietary Badges</td>
              {compareList.map((r) => (
                <td key={r.id} className="p-4 space-y-1">
                  <div className="flex flex-wrap gap-1">
                    {r.dietary.pureVeg && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-600/40">
                        Pure Veg
                      </span>
                    )}
                    {r.dietary.jain && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-purple-950 text-purple-300 border border-purple-600/40">
                        Jain
                      </span>
                    )}
                    {r.dietary.halal && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-teal-950 text-teal-300 border border-teal-600/40">
                        Halal
                      </span>
                    )}
                    {r.dietary.vegan && !r.dietary.pureVeg && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-lime-950 text-lime-300 border border-lime-600/40">
                        Vegan
                      </span>
                    )}
                    {r.dietary.glutenFree && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-950 text-amber-300 border border-amber-600/40">
                        Gluten-Free
                      </span>
                    )}
                  </div>
                  {r.dietary.unsupportedNotes && (
                    <p className="text-[10px] text-[var(--fg-subtle)] italic mt-1">{r.dietary.unsupportedNotes}</p>
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-[var(--fg-subtle)]">Opening Status</td>
              {compareList.map((r) => (
                <td key={r.id} className="p-4">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      r.openingHours.isOpenNow ? 'bg-emerald-900/60 text-emerald-300' : 'bg-rose-900/60 text-rose-300'
                    }`}
                  >
                    {r.openingHours.isOpenNow ? 'Open Now' : 'Closed'}
                  </span>
                  <div className="text-[10px] text-[var(--fg-subtle)] mt-1">{r.openingHours.monday}</div>
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-[var(--fg-subtle)]">Signature Dishes</td>
              {compareList.map((r) => (
                <td key={r.id} className="p-4 space-y-1">
                  {r.popularDishes.slice(0, 2).map((d) => (
                    <div key={d.id} className="text-[11px]">
                      <span className="font-medium text-fg">{d.name}</span>
                      <span className="text-amber-400 font-mono ml-1">({d.currency}{d.price})</span>
                    </div>
                  ))}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-4 font-semibold text-[var(--fg-subtle)]">Location</td>
              {compareList.map((r) => (
                <td key={r.id} className="p-4 text-xs">
                  <span className="text-fg block font-medium">{r.neighborhood}</span>
                  <span className="text-[var(--fg-subtle)] text-[10px]">{r.city}, {r.country}</span>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
