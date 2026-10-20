import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  Filter,
  SlidersHorizontal,
  MapPin,
  X,
  RotateCcw,
  LayoutGrid,
  List,
  Map,
  Sparkles,
  Check,
  Star,
  Mic,
  ShieldCheck,
  TrendingUp,
  Radio,
  RefreshCw,
  Sliders
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import {
  Restaurant,
  PriceLevel,
  DietaryOptions,
  RAGRecommendationResult,
  RAGStageEvent
} from '../types/index.js';
import { api } from '../api/client.js';
import { RestaurantCard } from '../components/RestaurantCard.js';
import { RestaurantMapView } from '../components/RestaurantMapView.js';
import { RAGVisualizer } from '../components/RAGVisualizer.js';
import { VoiceSearchModal } from '../components/VoiceSearchModal.js';
import { DiningTrendsDashboard } from '../components/DiningTrendsDashboard.js';

interface DiscoveryPageProps {
  onSelectRestaurant: (restaurant: Restaurant) => void;
  currentLocationLabel: string;
  currentCoords?: { lat: number; lng: number };
  currentRadius: number;
  onOpenLocationModal: () => void;
  favourites: string[];
  onToggleFavourite: (id: string) => void;
  initialQuery?: string;
  initialQuerySource?: 'text' | 'voice';
}

export const DiscoveryPage: React.FC<DiscoveryPageProps> = ({
  onSelectRestaurant,
  currentLocationLabel,
  currentCoords,
  currentRadius,
  onOpenLocationModal,
  favourites,
  onToggleFavourite,
  initialQuery = '',
  initialQuerySource = 'text'
}) => {
  const { user } = useAuth();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'map'>('grid');
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>([]);
  const [selectedBudgets, setSelectedBudgets] = useState<PriceLevel[]>([]);
  const [selectedDietary, setSelectedDietary] = useState<Array<keyof DietaryOptions>>([]);
  const [minRating, setMinRating] = useState<number>(0);
  const [openNowOnly, setOpenNowOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<string>('recommended');
  const [radiusKm, setRadiusKm] = useState<number>(currentRadius || 25);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [showDiningTrends, setShowDiningTrends] = useState(true);
  const [providerProvenance, setProviderProvenance] = useState<{
    isLiveProvider: boolean;
    providerName: string;
    dataFreshness: string;
    note?: string;
  } | null>(null);

  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [ragResult, setRagResult] = useState<RAGRecommendationResult | null>(null);
  const [isRAGLoading, setIsRAGLoading] = useState(false);
  const [ragLiveStages, setRagLiveStages] = useState<RAGStageEvent[]>([]);
  const [ragError, setRagError] = useState<string | null>(null);
  const [ragActiveQuery, setRagActiveQuery] = useState<string>('');
  const [ragActiveSource, setRagActiveSource] = useState<'text' | 'voice'>('text');
  const cancelRAGStreamRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (initialQuery !== undefined && initialQuery !== '') {
      setSearchQuery(initialQuery);
      if (initialQuery.split(' ').length > 3 || initialQuerySource === 'voice') {
        const trimmed = initialQuery.trim();
        setRagActiveQuery(trimmed);
        executeRAGSearch(trimmed, initialQuerySource);
      }
    }
  }, [initialQuery, initialQuerySource]);

  const cuisineOptions = [
    'South Indian',
    'North Indian',
    'Continental',
    'Italian',
    'Pan-Asian',
    'Biryani',
    'Healthy Food',
    'European',
    'American',
    'Cafe',
    'Pizza',
    'Seafood',
    'Desserts',
    'Mediterranean'
  ];

  const budgetOptions: Array<{ label: string; value: PriceLevel; desc: string }> = [
    { label: '₹ Budget', value: 'budget', desc: '< ₹ 400 for two' },
    { label: '₹₹ Mid-Range', value: 'moderate', desc: '₹ 700 - ₹ 1,500' },
    { label: '₹₹₹ Premium', value: 'expensive', desc: '₹ 2,000 - ₹ 3,000' },
    { label: '₹₹₹₹ Luxury', value: 'luxury', desc: '> ₹ 3,500' }
  ];

  const dietaryOptions: Array<{ label: string; key: keyof DietaryOptions; badgeClass: string }> = [
    { label: 'Pure Veg', key: 'pureVeg', badgeClass: 'bg-emerald-950 text-emerald-300 border-emerald-600/50' },
    { label: 'Non Veg', key: 'nonveg', badgeClass: 'bg-amber-950 text-amber-300 border-amber-600/50' },
    { label: 'Jain (No Onion/Garlic)', key: 'jain', badgeClass: 'bg-purple-950 text-purple-300 border-purple-600/50' },
    { label: 'Halal Certified', key: 'halal', badgeClass: 'bg-teal-950 text-teal-300 border-teal-600/50' },
    { label: 'Vegan Options', key: 'vegan', badgeClass: 'bg-lime-950 text-lime-300 border-lime-600/50' },
    { label: 'Gluten-Free', key: 'glutenFree', badgeClass: 'bg-amber-950 text-amber-300 border-amber-600/50' },
    { label: 'Nut-Free Safety', key: 'nutFree', badgeClass: 'bg-rose-950 text-rose-300 border-rose-600/50' }
  ];

  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const searchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchRestaurants = useCallback(async () => {
    const hasManualFilters =
      selectedCuisines.length > 0 ||
      selectedBudgets.length > 0 ||
      selectedDietary.length > 0 ||
      minRating > 0 ||
      openNowOnly ||
      sortBy !== 'recommended';

    // Only skip if RAG stream is actively in-flight on the exact initial query and no manual filters have been touched
    if (isRAGLoading && debouncedQuery === ragActiveQuery && !hasManualFilters) return;

    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }
    const controller = new AbortController();
    searchAbortRef.current = controller;
    setLoading(true);

    try {
      const res = await api.searchRestaurants({
        query: debouncedQuery,
        lat: currentCoords?.lat,
        lng: currentCoords?.lng,
        radius: radiusKm,
        cuisines: selectedCuisines,
        priceLevels: selectedBudgets,
        dietary: selectedDietary,
        minRating: minRating > 0 ? minRating : undefined,
        openNow: openNowOnly,
        sortBy,
        limit: 50,
        signal: controller.signal
      });
      setRestaurants(res.restaurants);
      setTotalCount(res.total);
      if (res.providerProvenance) {
        setProviderProvenance(res.providerProvenance);
      }
    } catch (e: any) {
      if (e.name !== 'AbortError') {
        console.error('Error fetching restaurants', e);
      }
    } finally {
      if (searchAbortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [
    debouncedQuery,
    currentCoords,
    radiusKm,
    selectedCuisines,
    selectedBudgets,
    selectedDietary,
    minRating,
    openNowOnly,
    sortBy,
    isRAGLoading,
    ragActiveQuery
  ]);

  useEffect(() => {
    fetchRestaurants();
  }, [fetchRestaurants]);

  useEffect(() => {
    return () => {
      if (cancelRAGStreamRef.current) {
        cancelRAGStreamRef.current();
        cancelRAGStreamRef.current = null;
      }
    };
  }, []);

  const executeRAGSearch = async (
    queryText: string,
    source: 'text' | 'voice' = 'text',
    confidence?: number
  ) => {
    if (!queryText.trim()) return;
    const trimmed = queryText.trim();
    setRagActiveQuery(trimmed);
    setRagActiveSource(source);
    setIsRAGLoading(true);
    setRagLiveStages([]);
    setRagError(null);

    try {
      const cancel = await api.executeRAGStream(
        {
          query: trimmed,
          querySource: source,
          voiceConfidence: confidence,
          latitude: currentCoords?.lat,
          longitude: currentCoords?.lng,
          topK: 6,
          cuisines: selectedCuisines.length > 0 ? selectedCuisines : undefined,
          dietary: selectedDietary.length > 0 ? selectedDietary : undefined,
          budget: selectedBudgets.length > 0 ? selectedBudgets : undefined,
          minRating: minRating > 0 ? minRating : undefined,
          openNow: openNowOnly || undefined,
          radiusKm: radiusKm
        },
        {
          onCandidatesReady: (candidates) => {
            setRestaurants(candidates);
            setTotalCount(candidates.length);
            setIsRAGLoading(false);
          },
          onStage: (ev) => {
            setRagLiveStages((prev) => {
              const idx = prev.findIndex((s) => s.stage === ev.stage);
              if (idx >= 0) {
                const updated = [...prev];
                updated[idx] = ev;
                return updated;
              }
              return [...prev, ev];
            });
          },
          onComplete: (result) => {
            setRagResult(result);
            setIsRAGLoading(false);
            setRestaurants(result.recommendations);
            setTotalCount(result.recommendations.length);
          },
          onError: (errMsg) => {
            setRagError(errMsg);
            setIsRAGLoading(false);
          }
        }
      );
      cancelRAGStreamRef.current = cancel;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Live RAG execution failed.';
      setRagError(message);
      setIsRAGLoading(false);
    }
  };

  const handleClearRAGResult = () => {
    setRagResult(null);
    setRagLiveStages([]);
    setRagError(null);
    setRagActiveQuery('');
  };

  const handleVoiceQueryConfirmed = (spokenQuery: string, confidence: number) => {
    setSearchQuery(spokenQuery);
    executeRAGSearch(spokenQuery, 'voice', confidence);
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setSelectedCuisines([]);
    setSelectedBudgets([]);
    setSelectedDietary([]);
    setMinRating(0);
    setOpenNowOnly(false);
    setSortBy('recommended');
    setRadiusKm(currentRadius || 25);
    handleClearRAGResult();
  };

  const applyUserPreferences = () => {
    if (!user?.preferences) return;
    handleClearRAGResult();
    setSelectedCuisines(user.preferences.cuisines || []);
    setSelectedBudgets(user.preferences.budget || []);
    setSelectedDietary(user.preferences.dietaryRestrictions || []);
    setMinRating(user.preferences.minRating || 0);
    if (user.preferences.maxDistanceKm) {
      setRadiusKm(user.preferences.maxDistanceKm);
    }
  };

  const toggleCuisine = (c: string) => {
    setRagResult(null);
    setSelectedCuisines((prev) =>
      prev.includes(c) ? prev.filter((item) => item !== c) : [...prev, c]
    );
  };

  const toggleBudget = (b: PriceLevel) => {
    setRagResult(null);
    setSelectedBudgets((prev) =>
      prev.includes(b) ? prev.filter((item) => item !== b) : [...prev, b]
    );
  };

  const toggleDietary = (d: keyof DietaryOptions) => {
    setRagResult(null);
    setSelectedDietary((prev) => {
      if (prev.includes(d)) {
        return prev.filter((item) => item !== d);
      }
      let next = [...prev, d];
      // Pure Veg and Non Veg are mutually exclusive
      if (d === 'pureVeg') {
        next = next.filter((item) => item !== 'nonveg');
      } else if (d === 'nonveg') {
        next = next.filter((item) => item !== 'pureVeg');
      }
      return next;
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white flex items-center space-x-2">
            <span>Discover Verified Dining</span>
            {ragResult && (
              <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                RAG Active
              </span>
            )}
          </h1>
          <p className="text-xs text-stone-400 mt-1">
            Grounded location-aware discovery with deterministic dietary & budget validation
          </p>
        </div>

        <div className="flex items-center space-x-2.5">
          <button
            onClick={onOpenLocationModal}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-stone-900 border border-stone-800 hover:border-amber-500/50 text-xs text-stone-200 transition-colors shadow-sm"
          >
            <MapPin className="w-3.5 h-3.5 text-amber-500" />
            <span className="font-medium max-w-[130px] truncate">{currentLocationLabel || 'Bengaluru, India'}</span>
            <span className="text-amber-400 text-[10px]">({radiusKm} km)</span>
          </button>

          <div className="flex items-center bg-stone-900 border border-stone-800 rounded-xl p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg text-xs transition-colors ${
                viewMode === 'grid' ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-white'
              }`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg text-xs transition-colors ${
                viewMode === 'list' ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-white'
              }`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('map')}
              className={`p-1.5 rounded-lg text-xs transition-colors ${
                viewMode === 'map' ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-white'
              }`}
              title="Interactive Radar Map View"
            >
              <Map className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => setShowDiningTrends(!showDiningTrends)}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors shadow-sm ${
              showDiningTrends
                ? 'bg-amber-500/15 text-amber-400 border-amber-500/40'
                : 'bg-stone-900 border-stone-800 text-stone-300 hover:text-white hover:border-stone-750'
            }`}
            title="Toggle Local Dining Trends Dashboard"
          >
            <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Dining Trends</span>
          </button>

          <button
            onClick={() => setShowFiltersMobile(!showFiltersMobile)}
            className="md:hidden px-3 py-1.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-200 text-xs flex items-center space-x-1"
          >
            <Filter className="w-3.5 h-3.5 text-amber-500" />
            <span>Filters</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative flex items-center">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by restaurant name, cuisine, dietary need, or say 'Find pure veg under 500'..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                const q = searchQuery.trim() || `Top restaurants in ${currentLocationLabel || 'Bengaluru'}`;
                executeRAGSearch(q, 'text');
              }
            }}
            className="w-full pl-10 pr-24 py-2.5 rounded-xl bg-stone-900 border border-stone-800 focus:border-amber-500/80 text-xs sm:text-sm text-white placeholder-stone-500 focus:outline-none transition-colors"
          />
          <div className="absolute right-2 flex items-center space-x-1">
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  if (ragResult) handleClearRAGResult();
                }}
                title="Clear query"
                className="p-1 text-stone-400 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsVoiceModalOpen(true)}
              title="Search by Voice (Web Speech API)"
              aria-label="Voice Search"
              className="p-1.5 rounded-lg bg-stone-850 hover:bg-amber-500/20 text-stone-300 hover:text-amber-400 border border-stone-750 hover:border-amber-500/40 transition-colors"
            >
              <Mic className="w-4 h-4" />
            </button>
          </div>
        </div>

        <button
          onClick={() => {
            const q = searchQuery.trim() || `Top restaurants in ${currentLocationLabel || 'Bengaluru'}`;
            executeRAGSearch(q, 'text');
          }}
          disabled={isRAGLoading}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 disabled:opacity-50 text-white font-semibold text-xs transition-all flex items-center justify-center space-x-1.5 shadow-md shadow-orange-950/40 shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ask RAG Engine</span>
        </button>

        <div className="sm:w-56 shrink-0">
          <select
            value={sortBy}
            onChange={(e) => {
              setRagResult(null);
              setSortBy(e.target.value);
            }}
            className="w-full py-2.5 px-3 rounded-xl bg-stone-900 border border-stone-800 text-xs text-stone-200 focus:outline-none focus:border-amber-500 cursor-pointer"
          >
            <option value="recommended">Sort: SmartDine Recommended</option>
            <option value="distance">Sort: Nearest Distance</option>
            <option value="rating">Sort: Highest Rating</option>
            <option value="cost_asc">Sort: Price (Low to High)</option>
            <option value="cost_desc">Sort: Price (High to Low)</option>
          </select>
        </div>
      </div>

      {(isRAGLoading || ragResult || ragLiveStages.length > 0) && (
        <div className="space-y-3">
          <RAGVisualizer
            result={ragResult}
            isLoading={isRAGLoading}
            liveEvents={ragLiveStages}
            queryText={ragActiveQuery}
            querySource={ragActiveSource}
            error={ragError}
            onRetry={() => executeRAGSearch(ragActiveQuery, ragActiveSource)}
          />

          {ragResult && (
            <div className="flex items-center justify-between p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>
                  Showing {ragResult.recommendations.length} grounded recommendations for &ldquo;{ragResult.query}&rdquo;
                </span>
              </div>
              <button
                onClick={handleClearRAGResult}
                className="px-3 py-1 rounded-lg bg-stone-900 hover:bg-stone-850 text-stone-300 hover:text-white border border-stone-750 text-[11px] transition-colors"
              >
                Clear RAG Filter & Browse Catalog
              </button>
            </div>
          )}
        </div>
      )}

      {showDiningTrends && (
        <DiningTrendsDashboard
          onSelectCuisineFilter={(cuisine) => {
            if (!selectedCuisines.includes(cuisine)) {
              setSelectedCuisines((prev) => [...prev, cuisine]);
            }
          }}
        />
      )}

      <div className="p-3.5 rounded-2xl bg-stone-900 border border-stone-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-start sm:items-center space-x-3">
          <div className={`p-2 rounded-xl shrink-0 ${
            providerProvenance?.isLiveProvider
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
              : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
          }`}>
            <Radio className={`w-4 h-4 ${providerProvenance?.isLiveProvider ? 'animate-pulse' : ''}`} />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-white text-xs">
                {providerProvenance?.isLiveProvider ? 'Google Places API (New) — Live' : (providerProvenance?.providerName || 'SmartDine Catalog')}
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                providerProvenance?.isLiveProvider
                  ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-600/40'
                  : 'bg-stone-800 text-stone-300 border border-stone-700'
              }`}>
                {providerProvenance?.isLiveProvider ? 'Live Retrieval Active' : 'Verified Catalog'}
              </span>
            </div>
            <p className="text-[11px] text-stone-400 mt-0.5">
              {providerProvenance?.note || 'Real-time location-aware restaurant discovery.'}
              <span className="text-stone-500 ml-1.5 hidden md:inline">
                • Spatial anchor: {currentLocationLabel} ({radiusKm} km radius)
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 self-end sm:self-center shrink-0">
          <span className="text-[10px] font-mono text-stone-400 bg-stone-850 px-2 py-1 rounded-lg border border-stone-750">
            Freshness: {providerProvenance?.dataFreshness ? new Date(providerProvenance.dataFreshness).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Live'}
          </span>
          <button
            onClick={() => fetchRestaurants()}
            title="Refresh nearby places from provider"
            className="p-1.5 rounded-lg bg-stone-850 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-750 transition-colors flex items-center space-x-1 text-[11px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-400' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className={`${showFiltersMobile ? 'block' : 'hidden'} md:block space-y-5`}>
          <div className="p-4 rounded-2xl bg-stone-900 border border-stone-800 space-y-5 text-xs text-stone-300">
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <span className="font-semibold text-white flex items-center space-x-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-500" />
                <span>Filters & Constraints</span>
              </span>
              <button
                onClick={resetAllFilters}
                className="text-stone-400 hover:text-amber-400 flex items-center space-x-1 text-[11px]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>

            {user?.preferences && (
              <button
                onClick={applyUserPreferences}
                title="Populate dietary restrictions, budget, and cuisines from your saved profile"
                className="w-full py-1.5 px-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-medium flex items-center justify-center space-x-1.5 transition-colors"
              >
                <Sliders className="w-3 h-3" />
                <span>Apply Saved Profile Preferences</span>
              </button>
            )}

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="font-medium text-stone-200">
                  Dietary Hard Filters
                </label>
                <span className="text-[10px] text-emerald-400 font-mono">100% Strictly Enforced</span>
              </div>
              <div className="space-y-1.5">
                {dietaryOptions.map((opt) => {
                  const active = selectedDietary.includes(opt.key);
                  return (
                    <button
                      key={opt.key}
                      onClick={() => toggleDietary(opt.key)}
                      className={`w-full p-2 rounded-xl text-left border flex items-center justify-between transition-all ${
                        active
                          ? 'bg-amber-500/15 border-amber-500/50 text-amber-300 font-semibold'
                          : 'bg-stone-855 border-stone-750 text-stone-300 hover:bg-stone-800'
                      }`}
                    >
                      <span className="text-xs">{opt.label}</span>
                      {active ? (
                        <Check className="w-3.5 h-3.5 text-amber-400" />
                      ) : (
                        <div className="w-3.5 h-3.5 rounded-full border border-stone-600" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-medium text-stone-200">Max Distance</label>
                <span className="text-amber-400 font-mono text-xs">{radiusKm} km</span>
              </div>
              <input
                type="range"
                min="1"
                max="50"
                step="1"
                value={radiusKm}
                onChange={(e) => {
                  setRagResult(null);
                  setRadiusKm(parseInt(e.target.value, 10));
                }}
                className="w-full accent-amber-500 bg-stone-800 rounded-lg cursor-pointer h-1.5"
              />
              <div className="flex justify-between text-[10px] text-stone-500 mt-1">
                <span>1 km</span>
                <span>25 km</span>
                <span>50 km</span>
              </div>
            </div>

            <div>
              <label className="font-medium text-stone-200 block mb-2">
                Price Level Tiers
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {budgetOptions.map((b) => {
                  const active = selectedBudgets.includes(b.value);
                  return (
                    <button
                      key={b.value}
                      onClick={() => toggleBudget(b.value)}
                      className={`p-2 rounded-xl text-left border transition-all ${
                        active
                          ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                          : 'bg-stone-850 border-stone-750 text-stone-300 hover:bg-stone-800'
                      }`}
                    >
                      <span className="block">{b.label}</span>
                      <span className="block text-[9px] text-stone-400 mt-0.5">{b.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="font-medium text-stone-200 block mb-2">
                Cuisine Preferences
              </label>
              <div className="flex flex-wrap gap-1.5">
                {cuisineOptions.map((cuisine) => {
                  const active = selectedCuisines.includes(cuisine);
                  return (
                    <button
                      key={cuisine}
                      onClick={() => toggleCuisine(cuisine)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                        active
                          ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                          : 'bg-stone-850 border-stone-750 text-stone-300 hover:bg-stone-800'
                      }`}
                    >
                      {cuisine}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="font-medium text-stone-200 block mb-2">
                Minimum Rating
              </label>
              <div className="grid grid-cols-3 gap-1.5 text-center">
                {[0, 4.0, 4.5].map((r) => {
                  const active = minRating === r;
                  return (
                    <button
                      key={r}
                      onClick={() => {
                        setRagResult(null);
                        setMinRating(r);
                      }}
                      className={`p-1.5 rounded-lg text-xs font-medium border transition-all ${
                        active
                          ? 'bg-amber-600 border-amber-500 text-white'
                          : 'bg-stone-850 border-stone-750 text-stone-300 hover:bg-stone-800'
                      }`}
                    >
                      {r === 0 ? 'Any' : `${r} ★+`}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-stone-800 flex items-center justify-between">
              <span className="text-xs text-stone-300">Open Now Only</span>
              <button
                onClick={() => {
                  setRagResult(null);
                  setOpenNowOnly(!openNowOnly);
                }}
                className={`w-10 h-5 rounded-full transition-colors relative ${
                  openNowOnly ? 'bg-amber-600' : 'bg-stone-700'
                }`}
              >
                <div
                  className={`w-3.5 h-3.5 rounded-full bg-white absolute top-0.5 transition-transform ${
                    openNowOnly ? 'left-5' : 'left-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        <div className="md:col-span-3 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-400">
            <span className="text-stone-300 font-semibold">{totalCount} restaurants found</span>
            {searchQuery.trim().length > 0 && (
              <span
                onClick={() => {
                  setSearchQuery('');
                  setDebouncedQuery('');
                  handleClearRAGResult();
                }}
                title="Remove search query"
                className="px-2 py-0.5 rounded-md bg-stone-800 text-stone-200 border border-stone-750 cursor-pointer hover:bg-stone-750 hover:border-amber-500/50 flex items-center space-x-1"
              >
                <span>Search: &ldquo;{searchQuery}&rdquo;</span>
                <X className="w-3 h-3 text-stone-400 hover:text-amber-300" />
              </span>
            )}
            {selectedDietary.map((d) => {
              const label = dietaryOptions.find((opt) => opt.key === d)?.label || d;
              return (
                <span
                  key={d}
                  onClick={() => toggleDietary(d)}
                  title={`Remove ${label} filter`}
                  className="px-2 py-0.5 rounded-md bg-stone-800 text-amber-400 border border-stone-750 cursor-pointer hover:bg-stone-750 hover:border-amber-500/50 flex items-center space-x-1"
                >
                  <span>{label}</span>
                  <X className="w-3 h-3 text-stone-400 hover:text-amber-300" />
                </span>
              );
            })}
            {selectedCuisines.map((c) => (
              <span
                key={c}
                onClick={() => toggleCuisine(c)}
                title={`Remove ${c} filter`}
                className="px-2 py-0.5 rounded-md bg-stone-800 text-stone-300 border border-stone-750 cursor-pointer hover:bg-stone-750 hover:border-amber-500/50 flex items-center space-x-1"
              >
                <span>{c}</span>
                <X className="w-3 h-3 text-stone-400 hover:text-amber-300" />
              </span>
            ))}
            {selectedBudgets.map((b) => {
              const label = budgetOptions.find((opt) => opt.value === b)?.label || b;
              return (
                <span
                  key={b}
                  onClick={() => toggleBudget(b)}
                  title={`Remove ${label} filter`}
                  className="px-2 py-0.5 rounded-md bg-stone-800 text-amber-300 border border-stone-750 cursor-pointer hover:bg-stone-750 hover:border-amber-500/50 flex items-center space-x-1"
                >
                  <span>{label}</span>
                  <X className="w-3 h-3 text-stone-400 hover:text-amber-300" />
                </span>
              );
            })}
            {minRating > 0 && (
              <span
                onClick={() => {
                  setRagResult(null);
                  setMinRating(0);
                }}
                title="Remove rating filter"
                className="px-2 py-0.5 rounded-md bg-stone-800 text-amber-400 border border-stone-750 cursor-pointer hover:bg-stone-750 hover:border-amber-500/50 flex items-center space-x-1"
              >
                <span>Rating: {minRating} ★+</span>
                <X className="w-3 h-3 text-stone-400 hover:text-amber-300" />
              </span>
            )}
            {openNowOnly && (
              <span
                onClick={() => {
                  setRagResult(null);
                  setOpenNowOnly(false);
                }}
                title="Remove Open Now filter"
                className="px-2 py-0.5 rounded-md bg-emerald-950/80 text-emerald-300 border border-emerald-700/50 cursor-pointer hover:bg-emerald-900/80 flex items-center space-x-1"
              >
                <span>Open Now</span>
                <X className="w-3 h-3 text-stone-400 hover:text-emerald-200" />
              </span>
            )}
            {radiusKm !== (currentRadius || 25) && (
              <span
                onClick={() => {
                  setRagResult(null);
                  setRadiusKm(currentRadius || 25);
                }}
                title="Reset distance to default"
                className="px-2 py-0.5 rounded-md bg-stone-800 text-amber-400 border border-stone-750 cursor-pointer hover:bg-stone-750 hover:border-amber-500/50 flex items-center space-x-1"
              >
                <span>Radius: {radiusKm} km</span>
                <X className="w-3 h-3 text-stone-400 hover:text-amber-300" />
              </span>
            )}
            {sortBy !== 'recommended' && (
              <span
                onClick={() => {
                  setRagResult(null);
                  setSortBy('recommended');
                }}
                title="Reset sort order to recommended"
                className="px-2 py-0.5 rounded-md bg-stone-800 text-stone-300 border border-stone-750 cursor-pointer hover:bg-stone-750 hover:border-amber-500/50 flex items-center space-x-1"
              >
                <span>Sort: {sortBy}</span>
                <X className="w-3 h-3 text-stone-400 hover:text-amber-300" />
              </span>
            )}
            {(selectedDietary.length > 0 ||
              selectedCuisines.length > 0 ||
              selectedBudgets.length > 0 ||
              minRating > 0 ||
              openNowOnly ||
              searchQuery.trim().length > 0 ||
              radiusKm !== (currentRadius || 25) ||
              sortBy !== 'recommended') && (
              <button
                onClick={resetAllFilters}
                className="ml-1 text-[11px] text-stone-400 hover:text-amber-400 underline underline-offset-2 transition-colors"
              >
                Clear all filters
              </button>
            )}
          </div>

          {loading && (
            <div className="w-full h-1 bg-amber-500/20 overflow-hidden rounded-full mb-3">
              <div className="w-1/3 h-full bg-gradient-to-r from-amber-500 to-orange-500 animate-[pulse_1s_infinite] rounded-full" />
            </div>
          )}

          {loading && restaurants.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-80 bg-stone-900 rounded-2xl animate-pulse border border-stone-800" />
              ))}
            </div>
          ) : restaurants.length === 0 ? (
            <div className="p-12 text-center bg-stone-900 border border-stone-800 rounded-2xl space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 mx-auto flex items-center justify-center">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="font-serif font-bold text-lg text-white">No Matching Restaurants Found</h3>
              <p className="text-xs text-stone-400 max-w-md mx-auto">
                No catalog records satisfied all your mandatory dietary or budget constraints within {radiusKm} km.
              </p>
              <button
                onClick={resetAllFilters}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-medium text-xs transition-colors"
              >
                Reset All Filters
              </button>
            </div>
          ) : viewMode === 'map' ? (
            <RestaurantMapView
              restaurants={restaurants}
              onSelectRestaurant={onSelectRestaurant}
              userCoords={currentCoords}
              radiusKm={radiusKm}
              locationLabel={currentLocationLabel}
              onOpenLocationModal={onOpenLocationModal}
            />
          ) : (
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
                  : 'space-y-4'
              }
            >
              {restaurants.map((r) => (
                <RestaurantCard
                  key={r.id}
                  restaurant={r}
                  isFavourite={favourites.includes(r.id)}
                  onToggleFavourite={onToggleFavourite}
                  onSelect={onSelectRestaurant}
                  showMatchScore={ragResult !== null || (r as any).scoreBreakdown !== undefined}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <VoiceSearchModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        onConfirmQuery={handleVoiceQueryConfirmed}
        contextHint={currentLocationLabel}
      />
    </div>
  );
};
