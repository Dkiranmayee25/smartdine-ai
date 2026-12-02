import React, { useState, useRef, useEffect } from 'react';
import { Search, MapPin, X, TrendingUp, History, Compass, Utensils, Navigation } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLocation as useAppLocation } from '../context/LocationContext.js';

export interface HeaderSearchBarProps {
  onOpenLocationModal: () => void;
  className?: string;
}

const TRENDING_SUGGESTIONS = [
  { label: 'Biryani', type: 'dish', query: 'biryani' },
  { label: 'Masala Dosa', type: 'dish', query: 'masala dosa' },
  { label: 'Pure Veg', type: 'filter', query: 'pure veg' },
  { label: 'Rooftop Cafe', type: 'ambience', query: 'rooftop' },
  { label: 'Craft Burgers', type: 'cuisine', query: 'burger' },
  { label: 'South Indian', type: 'cuisine', query: 'south indian' }
];

export const HeaderSearchBar: React.FC<HeaderSearchBarProps> = ({ onOpenLocationModal, className = '' }) => {
  const navigate = useNavigate();
  const locationCtx = useAppLocation();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('smartdine_recent_searches');
      if (saved) {
        setRecentSearches(JSON.parse(saved).slice(0, 5));
      }
    } catch {}
  }, []);

  const saveRecentSearch = (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    try {
      const updated = [trimmed, ...recentSearches.filter((s) => s.toLowerCase() !== trimmed.toLowerCase())].slice(0, 5);
      setRecentSearches(updated);
      localStorage.setItem('smartdine_recent_searches', JSON.stringify(updated));
    } catch {}
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearch = (searchTerm: string) => {
    const clean = searchTerm.trim();
    if (!clean) return;
    saveRecentSearch(clean);
    setIsOpen(false);
    navigate(`/explore?q=${encodeURIComponent(clean)}`);
  };

  const clearRecentSearches = (e: React.MouseEvent) => {
    e.stopPropagation();
    setRecentSearches([]);
    try {
      localStorage.removeItem('smartdine_recent_searches');
    } catch {}
  };

  const displayLocation = locationCtx.label || 'Bengaluru, India';
  const isAuto = locationCtx.isAutoDetected;

  return (
    <div ref={containerRef} className={`relative w-full max-w-2xl ${className}`}>
      <div className="flex items-center h-11 w-full bg-[var(--surface)] text-[var(--fg)] border border-[var(--border)] rounded-full shadow-xs hover:border-[var(--accent)]/50 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/20 transition-all duration-200">
        {/* Location selector pill on the left */}
        <button
          type="button"
          onClick={onOpenLocationModal}
          className="flex items-center gap-1.5 pl-3.5 pr-3 py-1 text-xs font-semibold text-[var(--fg)] hover:text-[var(--accent)] border-r border-[var(--border)] shrink-0 cursor-pointer transition-colors max-w-[140px] sm:max-w-[170px]"
          title="Change location"
          aria-label={`Location: ${displayLocation}. Click to change.`}
        >
          <MapPin className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          <span className="truncate">{displayLocation}</span>
        </button>

        {/* Search input field */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearch(query);
          }}
          className="flex-1 flex items-center relative pl-3 pr-2 min-w-0"
        >
          <Search className="w-4 h-4 text-[var(--fg-subtle)] shrink-0" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setIsOpen(true)}
            placeholder="Search for restaurant, cuisine, or dish..."
            className="w-full bg-transparent text-xs sm:text-sm text-[var(--fg)] placeholder:text-[var(--fg-subtle)] outline-none px-2.5 h-full truncate"
            aria-label="Search restaurants and dishes"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 text-[var(--fg-subtle)] hover:text-[var(--fg)] rounded-full"
              aria-label="Clear search query"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
      </div>

      {/* Auto-suggestions dropdown */}
      {isOpen && (
        <div
          role="region"
          aria-label="Search suggestions"
          className="absolute top-full left-0 right-0 mt-2 z-50 bg-[var(--surface)] text-[var(--fg)] border border-[var(--border)] rounded-2xl shadow-[var(--shadow-lg)] overflow-hidden animate-in fade-in zoom-in-95 duration-150 divide-y divide-[var(--border-subtle)]"
        >
          {/* Quick Location Action */}
          <div className="p-3 bg-[var(--surface-hover)]/40 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                locationCtx.promptLocationAccess();
                setIsOpen(false);
              }}
              className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Use my exact current location</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenLocationModal();
                setIsOpen(false);
              }}
              className="text-[11px] text-[var(--fg-subtle)] hover:text-[var(--fg)] font-medium"
            >
              Select neighborhood
            </button>
          </div>

          {/* Recent searches */}
          {recentSearches.length > 0 && (
            <div className="p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] flex items-center gap-1.5">
                  <History className="w-3 h-3" /> Recent Searches
                </span>
                <button
                  type="button"
                  onClick={clearRecentSearches}
                  className="text-[10px] text-[var(--fg-subtle)] hover:text-[var(--danger)] transition-colors"
                >
                  Clear all
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recentSearches.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSearch(item)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border)] transition-colors cursor-pointer"
                  >
                    <span>{item}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Trending suggestions */}
          <div className="p-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] flex items-center gap-1.5 mb-2.5">
              <TrendingUp className="w-3 h-3 text-[var(--accent)]" /> Popular & Trending
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {TRENDING_SUGGESTIONS.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSearch(s.query)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-left text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer group"
                >
                  <Utensils className="w-3.5 h-3.5 text-[var(--fg-subtle)] group-hover:text-[var(--accent)] transition-colors" />
                  <span className="font-medium truncate">{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
