import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Scale, X, ArrowRight, Trash2 } from 'lucide-react';
import { useCompare } from '../context/CompareContext.js';

export const CompareTray: React.FC = () => {
  const { compareList, removeFromCompare, clearCompare } = useCompare();
  const navigate = useNavigate();

  if (compareList.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Restaurant Comparison Tray"
      className="fixed bottom-18 sm:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-2xl bg-[var(--surface)]/95 backdrop-blur-xl border border-[var(--border)] rounded-2xl sm:rounded-3xl p-3 sm:p-4 shadow-[var(--shadow-lg)] animate-fade-in text-xs"
    >
      <div className="flex items-center justify-between gap-3">
        {/* Left Indicator & Count */}
        <div className="flex items-center space-x-2 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-[var(--accent)]/15 text-[var(--accent)] flex items-center justify-center font-bold">
            <Scale className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-fg flex items-center space-x-1.5">
              <span>Compare</span>
              <span className="px-1.5 py-0.2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-mono">
                {compareList.length}/4
              </span>
            </div>
            <p className="text-[10px] text-[var(--fg-subtle)] hidden sm:block">
              Side-by-side dietary & budget comparison
            </p>
          </div>
        </div>

        {/* Selected Restaurants Badges */}
        <div className="flex-1 flex items-center gap-1.5 overflow-x-auto py-1 scrollbar-none">
          {compareList.map((restaurant) => (
            <div
              key={restaurant.id}
              className="flex items-center space-x-1.5 px-2.5 py-1 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] shrink-0 text-[11px] group"
            >
              <span className="max-w-[100px] truncate font-medium text-fg">{restaurant.name}</span>
              <button
                type="button"
                onClick={() => removeFromCompare(restaurant.id)}
                className="text-[var(--fg-subtle)] hover:text-rose-500 transition-colors p-0.5 rounded cursor-pointer"
                title={`Remove ${restaurant.name} from comparison`}
                aria-label={`Remove ${restaurant.name}`}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>

        {/* Action Controls */}
        <div className="flex items-center space-x-2 shrink-0">
          <button
            type="button"
            onClick={clearCompare}
            className="p-2 text-[var(--fg-subtle)] hover:text-rose-500 rounded-xl hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
            title="Clear comparison list"
            aria-label="Clear all restaurants"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => navigate('/compare')}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] hover:opacity-95 text-[var(--accent-fg)] font-bold transition flex items-center space-x-1.5 shadow-sm active:scale-95 cursor-pointer text-xs shrink-0"
          >
            <span>Compare Now</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
