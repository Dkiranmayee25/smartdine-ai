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
  Columns2,
  Sparkles,
  Check,
  Star,
  Mic,
  ShieldCheck,
  TrendingUp,
  Flame,
  Radio,
  RefreshCw,
  Sliders,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Loader2,
  UtensilsCrossed,
  Receipt,
  LocateFixed,
  Footprints,
  Bike,
  Car,
  Battery,
  Activity,
  Compass
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useLocation } from '../context/LocationContext.js';
import {
  Restaurant,
  LiveRestaurant,
  LiveTravelMode,
  PriceLevel,
  DietaryOptions,
  RAGRecommendationResult,
  RAGStageEvent,
  DishSearchResult,
  BudgetBasis,
  getPopularAreasForCity
} from '../types/index.js';
import { api } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useLiveNearby } from '../hooks/useLiveNearby.js';
import { motionSimulator, SimulationMode } from '../utils/motionSimulator.js';
import { RestaurantCard } from '../components/RestaurantCard.js';
import { RestaurantMapView } from '../components/RestaurantMapView.js';
import { RAGVisualizer } from '../components/RAGVisualizer.js';
import { VoiceSearchModal } from '../components/VoiceSearchModal.js';
import { DiningTrendsDashboard } from '../components/DiningTrendsDashboard.js';
import { DishSearchResults } from '../components/DishSearchResults.js';
import { BudgetFilterControl } from '../components/BudgetFilterControl.js';
import { SplitBillModal } from '../components/SplitBillModal.js';
import { CompareTray } from '../components/CompareTray.js';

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
  preloadedData?: { query: string; restaurants: Restaurant[]; total: number } | null;
  onClearPreloadedData?: () => void;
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
  initialQuerySource = 'text',
  preloadedData,
  onClearPreloadedData
}) => {
  const { user } = useAuth();
  const { t } = useLanguage();

  const userBudgetPrefs = user?.preferences?.budget;
  const initialBudgetMax = React.useMemo(() => {
    if (!userBudgetPrefs || userBudgetPrefs.length === 0) return null;
    if (userBudgetPrefs.includes('luxury')) return 4000;
    if (userBudgetPrefs.includes('expensive')) return 1600;
    if (userBudgetPrefs.includes('moderate')) return 700;
    if (userBudgetPrefs.includes('budget')) return 300;
    return null;
  }, [userBudgetPrefs]);

  const [budgetMin, setBudgetMin] = useState<number | null>(null);
  const [budgetMax, setBudgetMax] = useState<number | null>(initialBudgetMax);
  const [budgetBasis, setBudgetBasis] = useState<BudgetBasis>('perPerson');
  const [budgetGroupSize, setBudgetGroupSize] = useState<number>(4);
  const [stretchRestaurants, setStretchRestaurants] = useState<Restaurant[]>([]);
  const [stretchDishes, setStretchDishes] = useState<DishSearchResult[]>([]);
  const [isSplitBillModalOpen, setIsSplitBillModalOpen] = useState<boolean>(false);

  const [restaurants, setRestaurants] = useState<Restaurant[]>(
    preloadedData && preloadedData.restaurants ? preloadedData.restaurants : []
  );
  const [totalCount, setTotalCount] = useState(
    preloadedData ? preloadedData.total : 0
  );
  const [loading, setLoading] = useState(
    !(preloadedData && preloadedData.restaurants)
  );
  const [searchError, setSearchError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 18;
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'split' | 'map'>('grid');
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>([]);
  const [selectedBudgets, setSelectedBudgets] = useState<PriceLevel[]>([]);
  const [selectedDietary, setSelectedDietary] = useState<Array<keyof DietaryOptions>>([]);
  const [minRating, setMinRating] = useState<number>(0);
  const [openNowOnly, setOpenNowOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<string>('recommended');
  const [radiusKm, setRadiusKm] = useState<number>(currentRadius || 25);
  const [searchMode, setSearchMode] = useState<'restaurants' | 'dishes'>('restaurants');
  const [dishResults, setDishResults] = useState<DishSearchResult[]>([]);
  const [dishTotalCount, setDishTotalCount] = useState<number>(0);
  const [dishLoading, setDishLoading] = useState<boolean>(false);
  const [dishMaxPrice, setDishMaxPrice] = useState<number | null>(null);
  const [dishVegOnly, setDishVegOnly] = useState<boolean>(false);
  const [dishSpicyOnly, setDishSpicyOnly] = useState<boolean>(false);
  const [dishOpenNow, setDishOpenNow] = useState<boolean>(false);
  const [dishMinRating, setDishMinRating] = useState<number>(0);
  const [autocompleteSuggestions, setAutocompleteSuggestions] = useState<Array<{ text: string; type: 'dish' | 'cuisine' }>>([]);
  const [showAutocomplete, setShowAutocomplete] = useState<boolean>(false);

  useEffect(() => {
    if (currentRadius) {
      setRadiusKm(currentRadius);
    }
  }, [currentRadius]);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [showDiningTrends, setShowDiningTrends] = useState(false);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [filterModalTab, setFilterModalTab] = useState<'dietary' | 'cuisines' | 'distance' | 'budget' | 'rating'>('dietary');
  const [cuisineFilterQuery, setCuisineFilterQuery] = useState('');
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    dietary: true,
    distance: true,
    budget: false,
    cuisines: false,
    rating: false
  });

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };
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
  const hasPreloadConsumedRef = useRef<boolean>(Boolean(preloadedData));
  const recommendationsRef = useRef<HTMLDivElement>(null);

  const lastScrolledQueryRef = useRef<string | null>(null);

  const scrollToRecommendations = useCallback((queryKey?: string) => {
    if (queryKey !== undefined && queryKey !== '') {
      if (lastScrolledQueryRef.current === queryKey) {
        return;
      }
      lastScrolledQueryRef.current = queryKey;
    }
    setTimeout(() => {
      if (recommendationsRef.current) {
        recommendationsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 120);
  }, []);

  // Sync preloaded data if passed from Landing Page search
  useEffect(() => {
    if (preloadedData && preloadedData.restaurants) {
      setRestaurants(preloadedData.restaurants);
      setTotalCount(preloadedData.total);
      setSearchQuery(preloadedData.query);
      setDebouncedQuery(preloadedData.query);
      setLoading(false);
      hasPreloadConsumedRef.current = true;
      if (preloadedData.query) {
        scrollToRecommendations(preloadedData.query);
      }
      if (onClearPreloadedData) {
        onClearPreloadedData();
      }
    }
  }, [preloadedData, onClearPreloadedData, scrollToRecommendations]);

  useEffect(() => {
    if (initialQuery !== undefined && initialQuery !== '') {
      setSearchQuery(initialQuery);
      scrollToRecommendations(initialQuery);
      // Only execute auto-RAG if it looks like a long natural language query (>3 words) or came from voice
      // and NOT when preloadedData is already handling the search results
      if (!preloadedData && (initialQuery.split(' ').length > 3 || initialQuerySource === 'voice')) {
        const trimmed = initialQuery.trim();
        setRagActiveQuery(trimmed);
        executeRAGSearch(trimmed, initialQuerySource);
      }
    }
  }, [initialQuery, initialQuerySource, scrollToRecommendations, preloadedData]);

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
    if (!searchQuery.trim()) {
      setDebouncedQuery('');
      setCurrentPage(1);
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
      setCurrentPage(1);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const locationCtx = useLocation();
  const [isLiveNearbyActive, setIsLiveNearbyActive] = useState<boolean>(true);
  const [liveTravelMode, setLiveTravelMode] = useState<LiveTravelMode>('walk');
  const [liveUpdatesEnabled, setLiveUpdatesEnabled] = useState<boolean>(true);
  const [batterySaver, setBatterySaver] = useState<boolean>(false);
  const [excludeClosingSoon, setExcludeClosingSoon] = useState<boolean>(false);
  const [simulationMode, setSimulationMode] = useState<SimulationMode>('off');
  const [simulatedCoords, setSimulatedCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Motion simulation listener (P4)
  useEffect(() => {
    if (simulationMode === 'off') {
      motionSimulator.setMode('off');
      setSimulatedCoords(null);
      return;
    }
    const anchor = currentCoords || locationCtx?.coords || { lat: 12.9352, lng: 77.6245 };
    motionSimulator.setAnchor(anchor.lat, anchor.lng);
    motionSimulator.setMode(simulationMode);
    const unsub = motionSimulator.subscribe((pos) => {
      setSimulatedCoords({ lat: pos.lat, lng: pos.lng });
    });
    return () => {
      unsub();
      motionSimulator.setMode('off');
    };
  }, [simulationMode, currentCoords, locationCtx?.coords]);

  const activeLiveCoords = simulatedCoords || currentCoords || locationCtx?.coords || { lat: 12.9716, lng: 77.5946 };

  // useLiveNearby Hook (C1, C2, C3, C4, C7)
  const liveNearby = useLiveNearby({
    coords: activeLiveCoords,
    accuracy: locationCtx?.accuracy,
    travelMode: liveTravelMode,
    query: debouncedQuery,
    cuisines: selectedCuisines,
    dietary: selectedDietary,
    priceLevels: selectedBudgets,
    minRating: minRating > 0 ? minRating : undefined,
    openNow: openNowOnly,
    excludeClosingSoon,
    sortBy: sortBy as any,
    radiusOverride: radiusKm,
    batterySaver,
    liveUpdatesEnabled: liveUpdatesEnabled && isLiveNearbyActive
  });

  // Synchronize URL with active search query so refreshing preserves search results
  useEffect(() => {
    if (typeof window !== 'undefined' && window.history) {
      const url = new URL(window.location.href);
      const tab = url.searchParams.get('tab');
      if (tab === 'discovery' || !tab) {
        if (debouncedQuery && debouncedQuery.trim()) {
          url.searchParams.set('q', debouncedQuery.trim());
        } else {
          url.searchParams.delete('q');
        }
        window.history.replaceState({ tab: 'discovery', q: debouncedQuery.trim() }, '', url.toString());
      }
    }
  }, [debouncedQuery]);

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    handleClearRAGResult();
    setCurrentPage(1);
    setDebouncedQuery(searchQuery.trim());
    scrollToRecommendations();
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setDebouncedQuery('');
    setCurrentPage(1);
    handleClearRAGResult();
    scrollToRecommendations();
  };

  const fetchRestaurants = useCallback(async () => {
    const hasManualFilters =
      selectedCuisines.length > 0 ||
      selectedBudgets.length > 0 ||
      selectedDietary.length > 0 ||
      budgetMin !== null ||
      budgetMax !== initialBudgetMax ||
      minRating > 0 ||
      openNowOnly ||
      sortBy !== 'recommended';

    // If preloaded backend data was passed on initial render, preserve it and skip duplicate network fetch
    if (hasPreloadConsumedRef.current && debouncedQuery === initialQuery && !hasManualFilters && currentPage === 1 && restaurants.length > 0) {
      hasPreloadConsumedRef.current = false;
      return;
    }
    hasPreloadConsumedRef.current = false;

    // Only skip if RAG stream is actively in-flight on the exact initial query and no manual filters have been touched
    if (isRAGLoading && debouncedQuery === ragActiveQuery && !hasManualFilters) return;

    if (searchAbortRef.current) {
      searchAbortRef.current.abort();
    }
    const controller = new AbortController();
    searchAbortRef.current = controller;
    setLoading(true);
    setSearchError(null);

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
        minPrice: budgetMin ?? undefined,
        maxPrice: budgetMax ?? undefined,
        basis: budgetBasis,
        groupSize: budgetBasis === 'forGroup' ? budgetGroupSize : undefined,
        page: currentPage,
        limit: pageSize,
        signal: controller.signal
      });
      setRestaurants(res.restaurants);
      setStretchRestaurants(res.stretchResults || []);
      setTotalCount(res.total);
      if (res.providerProvenance) {
        setProviderProvenance(res.providerProvenance);
      }
    } catch (e: any) {
      if (e.name !== 'AbortError') {
        console.error('Error fetching restaurants', e);
        setSearchError(e.message || 'Unable to retrieve restaurants. Please check your connection and try again.');
      }
    } finally {
      if (searchAbortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [
    debouncedQuery,
    currentCoords?.lat,
    currentCoords?.lng,
    radiusKm,
    selectedCuisines,
    selectedBudgets,
    selectedDietary,
    minRating,
    openNowOnly,
    sortBy,
    budgetMin,
    budgetMax,
    budgetBasis,
    budgetGroupSize,
    currentPage,
    isRAGLoading,
    ragActiveQuery
  ]);

  useEffect(() => {
    fetchRestaurants();
  }, [fetchRestaurants]);

  const fetchDishes = useCallback(async () => {
    setDishLoading(true);
    try {
      const effectiveMaxPrice = budgetMax ?? (dishMaxPrice ?? undefined);
      const res = await api.searchDishes({
        q: debouncedQuery,
        lat: currentCoords?.lat,
        lng: currentCoords?.lng,
        radiusKm,
        minPrice: budgetMin ?? undefined,
        maxPrice: effectiveMaxPrice,
        basis: budgetBasis,
        groupSize: budgetBasis === 'forGroup' ? budgetGroupSize : undefined,
        veg: dishVegOnly ? true : undefined,
        spicy: dishSpicyOnly ? true : undefined,
        openNow: dishOpenNow ? true : undefined,
        sortBy: sortBy === 'best_value' ? 'best_value' : sortBy === 'cost_asc' ? 'price_asc' : sortBy === 'cost_desc' ? 'price_desc' : sortBy === 'rating' ? 'rating' : sortBy === 'distance' ? 'distance' : 'relevance'
      });
      setDishResults(res.dishes);
      setStretchDishes(res.stretchDishes || []);
      setDishTotalCount(res.total);
    } catch (err) {
      console.error('Failed to search dishes:', err);
    } finally {
      setDishLoading(false);
    }
  }, [
    debouncedQuery,
    currentCoords?.lat,
    currentCoords?.lng,
    radiusKm,
    budgetMin,
    budgetMax,
    budgetBasis,
    budgetGroupSize,
    dishMaxPrice,
    dishVegOnly,
    dishSpicyOnly,
    dishOpenNow,
    sortBy
  ]);

  useEffect(() => {
    if (searchMode === 'dishes') {
      fetchDishes();
    }
  }, [searchMode, fetchDishes]);

  useEffect(() => {
    if (searchMode === 'dishes' && searchQuery.trim().length >= 2) {
      const timer = setTimeout(() => {
        api.getDishAutocomplete(searchQuery).then((suggs) => {
          setAutocompleteSuggestions(suggs);
          setShowAutocomplete(suggs.length > 0);
        }).catch(() => {});
      }, 150);
      return () => clearTimeout(timer);
    } else {
      setShowAutocomplete(false);
    }
  }, [searchMode, searchQuery]);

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
    scrollToRecommendations();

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
    setBudgetMin(null);
    setBudgetMax(initialBudgetMax);
    setBudgetBasis('perPerson');
    setBudgetGroupSize(4);
    setStretchRestaurants([]);
    setStretchDishes([]);
    setCurrentPage(1);
    setSearchError(null);
    handleClearRAGResult();
  };

  const applyUserPreferences = () => {
    if (!user?.preferences) return;
    handleClearRAGResult();
    setCurrentPage(1);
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
    setCurrentPage(1);
    setSelectedCuisines((prev) =>
      prev.includes(c) ? prev.filter((item) => item !== c) : [...prev, c]
    );
  };

  const toggleBudget = (b: PriceLevel) => {
    setRagResult(null);
    setCurrentPage(1);
    setSelectedBudgets((prev) =>
      prev.includes(b) ? prev.filter((item) => item !== b) : [...prev, b]
    );
  };

  const toggleDietary = (d: keyof DietaryOptions) => {
    setRagResult(null);
    setCurrentPage(1);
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

  const isDisplayingLive = isLiveNearbyActive && searchMode === 'restaurants' && !ragResult && currentPage === 1;
  const activeRestaurants = isDisplayingLive ? (liveNearby.restaurants as any as Restaurant[]) : restaurants;
  const activeTotalCount = isDisplayingLive ? liveNearby.total : totalCount;
  const activeLoading = isDisplayingLive ? (liveNearby.isLoading && liveNearby.restaurants.length === 0) : loading;

  const totalPages = Math.ceil(activeTotalCount / pageSize);

  const getPaginationPages = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | string)[] = [];
    pages.push(1);
    if (currentPage > 3) {
      pages.push('...');
    }
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    if (currentPage < totalPages - 2) {
      pages.push('...');
    }
    pages.push(totalPages);
    return pages;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <div className="flex items-center space-x-2.5">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-fg tracking-tight">
              Explore Dining
            </h1>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/25">
              9,700+ Verified Places
            </span>
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-1 font-light">
            Discover restaurants near <strong className="text-[var(--fg)] font-medium">{currentLocationLabel || 'Bengaluru'}</strong> with strict dietary filters and instant table reservations.
          </p>
        </div>

        <div className="flex items-center space-x-2.5 flex-wrap">
          <button
            onClick={onOpenLocationModal}
            className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)]/50 text-xs text-[var(--fg)] transition-colors shadow-xs cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span className="font-medium max-w-[130px] truncate">{currentLocationLabel || 'Bengaluru, India'}</span>
            <span className="text-[var(--accent)] text-[10px] font-semibold">({radiusKm} km)</span>
          </button>

          <div className="flex items-center bg-[var(--surface)] border border-[var(--border)] rounded-xl p-1 shadow-xs">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                viewMode === 'grid' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs' : 'text-[var(--fg-subtle)] hover:text-fg'
              }`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                viewMode === 'list' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs' : 'text-[var(--fg-subtle)] hover:text-fg'
              }`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('split')}
              className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer hidden lg:inline-flex ${
                viewMode === 'split' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs' : 'text-[var(--fg-subtle)] hover:text-fg'
              }`}
              title="Split View (List + Sticky Radar Map)"
            >
              <Columns2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('map')}
              className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                viewMode === 'map' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs' : 'text-[var(--fg-subtle)] hover:text-fg'
              }`}
              title="Interactive Radar Map View"
            >
              <Map className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => setShowDiningTrends(!showDiningTrends)}
            className={`flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all shadow-xs cursor-pointer ${
              showDiningTrends
                ? 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/40 shadow-xs'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)] hover:text-fg hover:border-[var(--border-subtle)]'
            }`}
            title="Toggle What's Trending in Dining"
          >
            <Flame className={`w-3.5 h-3.5 ${showDiningTrends ? 'text-[var(--accent)]' : 'text-[var(--fg-subtle)]'}`} />
            <span className="hidden sm:inline">{showDiningTrends ? 'Hide Trends' : "What's Trending"}</span>
            <span className="sm:hidden">Trends</span>
          </button>

          <button
            onClick={() => setShowFiltersMobile(!showFiltersMobile)}
            className="md:hidden px-3.5 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)] text-xs flex items-center space-x-1 cursor-pointer font-medium"
          >
            <Filter className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Filters</span>
          </button>
        </div>
      </div>

      {/* Search Mode Selector: Restaurants vs Dishes */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setSearchMode('restaurants');
            setShowAutocomplete(false);
          }}
          className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer ${
            searchMode === 'restaurants'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs'
              : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)] hover:text-fg hover:border-[var(--accent)]/50'
          }`}
        >
          <span>🍽️ Restaurants</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSearchMode('dishes');
            if (dishResults.length === 0) fetchDishes();
          }}
          className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer ${
            searchMode === 'dishes'
              ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs'
              : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)] hover:text-fg hover:border-[var(--accent)]/50'
          }`}
        >
          <UtensilsCrossed className="w-3.5 h-3.5" />
          <span>🍲 Dishes & Menus</span>
        </button>
      </div>

      {/* Live Discovery & Moving Experience Bar (P1, C6, C7) */}
      <div className="p-3.5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsLiveNearbyActive(!isLiveNearbyActive)}
            className={`px-3 py-1.5 rounded-xl font-bold flex items-center space-x-2 transition-all cursor-pointer ${
              isLiveNearbyActive
                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-xs'
                : 'bg-[var(--surface-hover)] text-[var(--fg-muted)] border border-[var(--border)]'
            }`}
          >
            <span>{t('discovery.liveNearbyTitle')}</span>
          </button>

          {isLiveNearbyActive && (
            <>
              {/* Travel Mode Toggle (C6) */}
              <div className="flex items-center bg-[var(--surface-hover)] p-0.5 rounded-xl border border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => {
                    setLiveTravelMode('walk');
                    setRadiusKm(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg flex items-center space-x-1 transition-all ${
                    liveTravelMode === 'walk' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs' : 'text-[var(--fg-muted)] hover:text-fg'
                  }`}
                  title="Walk Mode (1 km radius)"
                >
                  <Footprints className="w-3.5 h-3.5" />
                  <span>{t('discovery.travelModeWalk')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLiveTravelMode('bike');
                    setRadiusKm(3);
                  }}
                  className={`px-2.5 py-1 rounded-lg flex items-center space-x-1 transition-all ${
                    liveTravelMode === 'bike' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs' : 'text-[var(--fg-muted)] hover:text-fg'
                  }`}
                  title="Bike Mode (3 km radius)"
                >
                  <Bike className="w-3.5 h-3.5" />
                  <span>{t('discovery.travelModeBike')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLiveTravelMode('drive');
                    setRadiusKm(8);
                  }}
                  className={`px-2.5 py-1 rounded-lg flex items-center space-x-1 transition-all ${
                    liveTravelMode === 'drive' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs' : 'text-[var(--fg-muted)] hover:text-fg'
                  }`}
                  title="Drive Mode (8 km radius)"
                >
                  <Car className="w-3.5 h-3.5" />
                  <span>{t('discovery.travelModeDrive')}</span>
                </button>
              </div>

              {/* Exclude Closing Soon Quick Filter (C6) */}
              <button
                type="button"
                onClick={() => setExcludeClosingSoon(!excludeClosingSoon)}
                className={`px-2.5 py-1.5 rounded-xl border flex items-center space-x-1 transition-all cursor-pointer ${
                  excludeClosingSoon
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 font-bold'
                    : 'bg-[var(--surface-hover)] text-[var(--fg-muted)] border-[var(--border)]'
                }`}
              >
                <span>{t('discovery.excludeClosingSoon')}</span>
              </button>

              {/* Update As I Move Toggle (P1) */}
              <button
                type="button"
                onClick={() => setLiveUpdatesEnabled(!liveUpdatesEnabled)}
                className={`px-2.5 py-1.5 rounded-xl border flex items-center space-x-1 transition-all cursor-pointer ${
                  liveUpdatesEnabled
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : 'bg-[var(--surface-hover)] text-[var(--fg-subtle)] border-[var(--border)]'
                }`}
                title="Continuous background refresh when moving"
              >
                <Activity className="w-3 h-3 text-emerald-400" />
                <span>{t('discovery.updateAsIMove')}: {liveUpdatesEnabled ? 'ON' : 'OFF'}</span>
              </button>

              {/* Battery Saver Mode Toggle (P1) */}
              <button
                type="button"
                onClick={() => setBatterySaver(!batterySaver)}
                className={`px-2.5 py-1.5 rounded-xl border flex items-center space-x-1 transition-all cursor-pointer ${
                  batterySaver
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                    : 'bg-[var(--surface-hover)] text-[var(--fg-subtle)] border-[var(--border)]'
                }`}
                title="Save battery by doubling movement thresholds and halving update frequency"
              >
                <Battery className="w-3 h-3 text-amber-400" />
                <span>{t('discovery.batterySaver')}</span>
              </button>
            </>
          )}
        </div>

        {/* Right side: Freshness, Refresh button & Dev motion simulation */}
        <div className="flex flex-wrap items-center gap-2 self-end md:self-center shrink-0">
          {isLiveNearbyActive && (
            <div className="flex items-center space-x-1.5 text-[11px] text-[var(--fg-subtle)]">
              <span className="font-mono">{liveNearby.ageLabel}</span>
              <button
                type="button"
                onClick={() => liveNearby.refresh()}
                disabled={liveNearby.isBackgroundRefreshing}
                title="Refresh nearby live"
                className="p-1 rounded-lg hover:bg-[var(--surface-hover)] text-amber-400 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${liveNearby.isBackgroundRefreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          )}

          {/* Dev Motion Simulation Dropdown (P4) */}
          <div className="flex items-center space-x-1 bg-[var(--surface-hover)] px-2 py-1 rounded-xl border border-[var(--border)] text-[10px]">
            <Compass className="w-3 h-3 text-amber-400" />
            <span className="text-[var(--fg-subtle)] hidden sm:inline">{t('discovery.motionSimulation')}:</span>
            <select
              value={simulationMode}
              onChange={(e) => setSimulationMode(e.target.value as SimulationMode)}
              className="bg-transparent text-[var(--fg)] outline-none cursor-pointer font-medium"
            >
              <option value="off" className="bg-stone-900">{t('discovery.motionOff')}</option>
              <option value="walking" className="bg-stone-900">{t('discovery.motionWalking')}</option>
              <option value="driving" className="bg-stone-900">{t('discovery.motionDriving')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Non-blocking approximate location banner (P3) */}
      {(locationCtx?.status === 'approximate' || locationCtx?.status === 'denied') && (
        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center space-x-2">
            <LocateFixed className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{t('discovery.approximateBanner')}</span>
          </div>
          <button
            type="button"
            onClick={() => locationCtx.promptLocationAccess()}
            className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs shrink-0 transition-colors cursor-pointer"
          >
            Enable Live GPS
          </button>
        </div>
      )}

      {/* Polite Screen Reader Live Region (C3) */}
      <div aria-live="polite" className="sr-only">
        {liveNearby.announcement}
      </div>

      <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3 relative">
        <div className="flex-1 relative flex items-center bg-[var(--surface)] backdrop-blur-xl border border-[var(--border)] hover:border-[var(--accent)]/60 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/20 rounded-2xl shadow-[var(--shadow-md)] transition-all">
          <Search className="w-4 h-4 text-[var(--accent)] absolute left-4 pointer-events-none" />
          <input
            type="text"
            placeholder={
              searchMode === 'dishes'
                ? "Search dishes (e.g. 'Butter Chicken under 300', 'Masala Dosa', 'Paneer Tikka')..."
                : "Search by restaurant name, dish, cuisine, locality (e.g. 'Biryani in Koramangala', 'Cozy Italian')..."
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-28 py-3 bg-transparent text-xs sm:text-sm text-fg placeholder:text-[var(--fg-subtle)] focus:outline-none"
          />
          <div className="absolute right-2.5 flex items-center space-x-1.5">
            {(loading || dishLoading) && (
              <Loader2 className="w-3.5 h-3.5 text-[var(--accent)] animate-spin mr-1" />
            )}
            {searchQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                title="Clear query"
                className="p-1.5 text-[var(--fg-subtle)] hover:text-fg transition-colors rounded-lg hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsVoiceModalOpen(true)}
              title="Search by Voice"
              aria-label="Voice Search"
              className="p-1.5 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--accent)]/15 text-[var(--fg-muted)] hover:text-[var(--accent)] border border-[var(--border)] hover:border-[var(--accent)]/40 transition-colors cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
            </button>
            <button
              type="submit"
              title="Execute search"
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-stone-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all flex items-center space-x-1 shrink-0 cursor-pointer"
            >
              <span>Search</span>
            </button>
          </div>

          {/* Autocomplete Dropdown */}
          {showAutocomplete && autocompleteSuggestions.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-[var(--surface)] border border-[var(--border)] rounded-2xl shadow-[var(--shadow-lg)] p-2 z-50 backdrop-blur-xl">
              <span className="text-[10px] text-[var(--fg-subtle)] font-mono px-3 py-1 block uppercase tracking-wider">
                Matching Dishes & Cuisines
              </span>
              {autocompleteSuggestions.map((sugg) => (
                <button
                  key={sugg.text}
                  type="button"
                  onClick={() => {
                    setSearchQuery(sugg.text);
                    setDebouncedQuery(sugg.text);
                    setShowAutocomplete(false);
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-[var(--surface-hover)] rounded-xl text-xs text-[var(--fg)] hover:text-[var(--accent)] flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <UtensilsCrossed className="w-3.5 h-3.5 text-[var(--accent)]/70" />
                    <span>{sugg.text}</span>
                  </span>
                  <span className="text-[10px] text-[var(--fg-subtle)] capitalize">{sugg.type}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            const q = searchQuery.trim() || `Top restaurants in ${currentLocationLabel || 'Bengaluru'}`;
            executeRAGSearch(q, 'text');
          }}
          disabled={isRAGLoading}
          className="px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-600 via-amber-700 to-orange-600 hover:from-amber-500 hover:to-orange-500 active:scale-95 disabled:opacity-50 text-white font-bold text-xs transition-all flex items-center justify-center space-x-2 shadow-lg shadow-amber-900/30 shrink-0 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>Ask AI</span>
        </button>

        <div className="sm:w-60 shrink-0">
          <select
            value={sortBy}
            onChange={(e) => {
              setRagResult(null);
              setCurrentPage(1);
              setSortBy(e.target.value);
            }}
            className="w-full py-3 px-3.5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--fg)] focus:outline-none focus:border-[var(--accent)] shadow-xs cursor-pointer"
          >
            <option value="recommended">Sort: Recommended</option>
            <option value="best_value">{t('budget.bestValue')}</option>
            <option value="distance">Sort: Nearest Distance</option>
            <option value="rating">Sort: Highest Rating</option>
            <option value="cost_asc">{t('budget.priceLowToHigh')}</option>
            <option value="cost_desc">{t('budget.priceHighToLow')}</option>
          </select>
        </div>
      </form>

      {/* Dynamic Popular Areas for Active City */}
      {(() => {
        const cityData = getPopularAreasForCity(currentLocationLabel || '');
        if (!cityData.areas || cityData.areas.length === 0) return null;
        return (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
            <span className="text-[11px] font-semibold text-[var(--fg-subtle)] shrink-0 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-amber-500" />
              Popular in {cityData.cityName}:
            </span>
            {cityData.areas.map((area) => {
              const isSelected = searchQuery.toLowerCase().includes(area.name.toLowerCase());
              return (
                <button
                  key={area.name}
                  type="button"
                  onClick={() => {
                    if (isSelected) {
                      setSearchQuery('');
                      setDebouncedQuery('');
                    } else {
                      setSearchQuery(area.query);
                      setDebouncedQuery(area.query);
                    }
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1 rounded-xl text-xs whitespace-nowrap transition-all cursor-pointer font-medium ${
                    isSelected
                      ? 'bg-amber-500 text-stone-950 font-bold shadow-xs'
                      : 'bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg-muted)] hover:text-fg'
                  }`}
                >
                  {area.name}
                </button>
              );
            })}
          </div>
        );
      })()}

      {searchError && (
        <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-800/60 text-rose-200 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-2.5">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            <div>
              <p className="font-semibold text-rose-200">Search Error</p>
              <p className="text-rose-300/80">{searchError}</p>
            </div>
          </div>
          <button
            onClick={() => fetchRestaurants()}
            className="px-3 py-1.5 rounded-xl bg-rose-850 hover:bg-rose-800 text-white font-medium text-xs transition-colors shrink-0"
          >
            Retry Search
          </button>
        </div>
      )}

      {isRAGLoading && (
        <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex items-center space-x-3 text-xs text-amber-300 animate-pulse">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>Searching for the best places matching your taste...</span>
        </div>
      )}

      {ragResult && (
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300">
          <div className="flex items-center space-x-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>
              Showing {ragResult.recommendations.length} recommendations for &ldquo;{ragResult.query}&rdquo;
            </span>
          </div>
          <button
            onClick={handleClearRAGResult}
            className="px-3 py-1.5 rounded-lg bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--fg-muted)] hover:text-fg border border-[var(--border)] text-[11px] transition-colors cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      )}

      {showDiningTrends && (
        <DiningTrendsDashboard
          onClose={() => setShowDiningTrends(false)}
          onSelectCuisineFilter={(cuisine) => {
            if (!selectedCuisines.includes(cuisine)) {
              setSelectedCuisines((prev) => [...prev, cuisine]);
              scrollToRecommendations();
            }
          }}
          onSelectDietaryFilter={(dietaryName) => {
            const lower = dietaryName.toLowerCase();
            let targetKey: keyof DietaryOptions | null = null;
            if (lower.includes('pure veg') || lower.includes('vegetarian')) targetKey = 'pureVeg';
            else if (lower.includes('jain')) targetKey = 'jain';
            else if (lower.includes('halal')) targetKey = 'halal';
            else if (lower.includes('vegan')) targetKey = 'vegan';
            else if (lower.includes('gluten')) targetKey = 'glutenFree';
            else if (lower.includes('nut')) targetKey = 'nutFree';

            if (targetKey && !selectedDietary.includes(targetKey)) {
              toggleDietary(targetKey);
              scrollToRecommendations();
            }
          }}
        />
      )}

      <div className="p-3.5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center space-x-2 text-[var(--fg-muted)]">
          <MapPin className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Showing restaurants near <strong className="text-fg">{currentLocationLabel || 'Bengaluru'}</strong> (within {radiusKm} km)</span>
        </div>

        <div className="flex items-center space-x-2 self-end sm:self-center shrink-0">
          {/* Mobile Filter Toggle Button */}
          <button
            type="button"
            onClick={() => setShowFiltersMobile(!showFiltersMobile)}
            className="md:hidden flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[var(--surface-hover)] border border-[var(--border)] text-fg text-[11px] font-semibold cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>{showFiltersMobile ? 'Hide Filters' : 'Filters'}</span>
            {(selectedDietary.length + selectedCuisines.length + (minRating > 0 ? 1 : 0) + (openNowOnly ? 1 : 0)) > 0 && (
              <span className="w-4 h-4 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-bold flex items-center justify-center">
                {selectedDietary.length + selectedCuisines.length + (minRating > 0 ? 1 : 0) + (openNowOnly ? 1 : 0)}
              </span>
            )}
          </button>

          {/* View Mode Switcher in Control Bar */}
          <div className="flex items-center bg-[var(--surface-hover)] border border-[var(--border)] rounded-lg p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                viewMode === 'grid' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs' : 'text-[var(--fg-subtle)] hover:text-fg'
              }`}
              title="Grid View"
              aria-label="Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                viewMode === 'list' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs' : 'text-[var(--fg-subtle)] hover:text-fg'
              }`}
              title="List View"
              aria-label="List View"
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`p-1.5 rounded-md text-xs transition-colors cursor-pointer hidden lg:inline-flex ${
                viewMode === 'split' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs' : 'text-[var(--fg-subtle)] hover:text-fg'
              }`}
              title="Split View (List + Sticky Radar Map)"
              aria-label="Split View"
            >
              <Columns2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`p-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                viewMode === 'map' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs' : 'text-[var(--fg-subtle)] hover:text-fg'
              }`}
              title="Radar Map View"
              aria-label="Radar Map View"
            >
              <Map className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsSplitBillModalOpen(true)}
            title={t('splitBill.openCalculator')}
            className="p-1.5 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 hover:border-emerald-500/60 transition-all flex items-center space-x-1.5 text-[11px] font-semibold cursor-pointer shadow-xs group"
          >
            <Receipt className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 group-hover:rotate-6 transition-transform" />
            <span>{t('splitBill.openCalculator')}</span>
          </button>
          <span className="text-[10px] text-[var(--fg-subtle)] bg-[var(--surface-hover)] px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] hidden sm:inline-block">
            Updated just now
          </span>
          <button
            onClick={() => fetchRestaurants()}
            title="Refresh nearby places"
            className="p-1.5 rounded-lg bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--fg-muted)] hover:text-fg border border-[var(--border)] transition-colors flex items-center space-x-1 text-[11px] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-amber-500' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Sticky Horizontal Quick Filters Bar (Eliminates having to scroll down) */}
      <div className="sticky top-16 z-20 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-2.5 bg-[var(--surface)]/95 backdrop-blur-md border-y border-[var(--border)] flex items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none py-0.5">
          {/* All Filters Button (Opens Comprehensive Modal) */}
          <button
            type="button"
            onClick={() => setIsFilterModalOpen(true)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 shrink-0 transition-all cursor-pointer shadow-xs ${
              (selectedDietary.length + selectedCuisines.length + (minRating > 0 ? 1 : 0) + (openNowOnly ? 1 : 0) + (budgetMax !== null ? 1 : 0)) > 0
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold'
                : 'bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg)]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>All Filters</span>
            {(selectedDietary.length + selectedCuisines.length + (minRating > 0 ? 1 : 0) + (openNowOnly ? 1 : 0) + (budgetMax !== null ? 1 : 0)) > 0 && (
              <span className="w-4 h-4 rounded-full bg-white text-stone-950 text-[10px] font-bold flex items-center justify-center">
                {selectedDietary.length + selectedCuisines.length + (minRating > 0 ? 1 : 0) + (openNowOnly ? 1 : 0) + (budgetMax !== null ? 1 : 0)}
              </span>
            )}
          </button>

          {/* Quick Toggle 1: Pure Veg */}
          <button
            type="button"
            onClick={() => toggleDietary('pureVeg')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 shrink-0 transition-all cursor-pointer ${
              selectedDietary.includes('pureVeg')
                ? 'bg-emerald-600 text-white shadow-xs font-bold'
                : 'bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg)]'
            }`}
          >
            <span>🌿 Pure Veg</span>
            {selectedDietary.includes('pureVeg') && <Check className="w-3 h-3 text-white" />}
          </button>

          {/* Quick Toggle 2: Open Now */}
          <button
            type="button"
            onClick={() => {
              setRagResult(null);
              setOpenNowOnly(!openNowOnly);
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 shrink-0 transition-all cursor-pointer ${
              openNowOnly
                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 font-bold'
                : 'bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg)]'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${openNowOnly ? 'bg-emerald-500 animate-pulse' : 'bg-emerald-500/60'}`} />
            <span>Open Now</span>
          </button>

          {/* Quick Toggle 3: Rating 4.0+ */}
          <button
            type="button"
            onClick={() => {
              setRagResult(null);
              setMinRating(minRating === 4.0 ? 0 : 4.0);
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 shrink-0 transition-all cursor-pointer ${
              minRating >= 4.0
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs'
                : 'bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg)]'
            }`}
          >
            <Star className="w-3 h-3 fill-current" />
            <span>Rating 4.0+</span>
          </button>

          {/* Quick Toggle 4: Distance < 5km */}
          <button
            type="button"
            onClick={() => {
              setRagResult(null);
              setRadiusKm(radiusKm === 5 ? (currentRadius || 25) : 5);
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 shrink-0 transition-all cursor-pointer ${
              radiusKm === 5
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs'
                : 'bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg)]'
            }`}
          >
            <MapPin className="w-3 h-3" />
            <span>Within 5 km</span>
          </button>

          {/* Quick Toggle 5: Under ₹400 */}
          <button
            type="button"
            onClick={() => {
              setRagResult(null);
              if (budgetMax === 400) {
                setBudgetMax(null);
              } else {
                setBudgetMax(400);
                setBudgetMin(null);
              }
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 shrink-0 transition-all cursor-pointer ${
              budgetMax === 400
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs'
                : 'bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg)]'
            }`}
          >
            <span>Under ₹400</span>
          </button>

          {/* Quick Cuisines */}
          {['Biryani', 'South Indian', 'North Indian', 'Italian'].map((cuisine) => {
            const active = selectedCuisines.includes(cuisine);
            return (
              <button
                key={cuisine}
                type="button"
                onClick={() => toggleCuisine(cuisine)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs'
                    : 'bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg-muted)] hover:text-fg'
                }`}
              >
                <span>{cuisine}</span>
                {active && <Check className="w-3 h-3" />}
              </button>
            );
          })}
        </div>

        {/* Right side: Results count & Reset */}
        <div className="hidden lg:flex items-center gap-3 shrink-0 text-xs">
          <span className="text-[var(--fg-subtle)] font-medium">
            <strong className="text-fg">{totalCount}</strong> places
          </span>
          {(selectedDietary.length > 0 || selectedCuisines.length > 0 || minRating > 0 || openNowOnly || budgetMax !== null) && (
            <button
              onClick={resetAllFilters}
              className="text-[var(--accent)] hover:underline font-semibold cursor-pointer text-xs"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
        <aside className={`${showFiltersMobile ? 'block' : 'hidden'} md:block md:sticky md:top-28 space-y-4 self-start max-h-[calc(100vh-8rem)] overflow-y-auto scrollbar-thin pr-1`}>
          <div className="p-4 sm:p-5 rounded-3xl bg-[var(--surface)] backdrop-blur-xl border border-[var(--border)] shadow-[var(--shadow-md)] space-y-4 text-xs text-[var(--fg-muted)]">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <span className="font-bold text-fg flex items-center space-x-2">
                <SlidersHorizontal className="w-4 h-4 text-[var(--accent)]" />
                <span className="text-sm">Filter & Refine</span>
                {(selectedDietary.length + selectedCuisines.length + (minRating > 0 ? 1 : 0) + (openNowOnly ? 1 : 0) + (budgetMax !== null ? 1 : 0)) > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-bold">
                    {selectedDietary.length + selectedCuisines.length + (minRating > 0 ? 1 : 0) + (openNowOnly ? 1 : 0) + (budgetMax !== null ? 1 : 0)}
                  </span>
                )}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const allOpen = Object.values(openSections).every(Boolean);
                    setOpenSections({
                      dietary: !allOpen,
                      distance: !allOpen,
                      budget: !allOpen,
                      cuisines: !allOpen,
                      rating: !allOpen
                    });
                  }}
                  className="text-[10px] text-[var(--fg-subtle)] hover:text-fg font-medium cursor-pointer"
                >
                  {Object.values(openSections).every(Boolean) ? 'Collapse All' : 'Expand All'}
                </button>
                <span className="text-[var(--border)]">|</span>
                <button
                  onClick={resetAllFilters}
                  className="text-[var(--fg-subtle)] hover:text-[var(--accent)] flex items-center space-x-1 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {user?.preferences && (
              <button
                onClick={applyUserPreferences}
                title="Populate dietary restrictions, budget, and cuisines from your saved profile"
                className="w-full py-2 px-3 rounded-xl bg-[var(--accent)]/10 hover:bg-[var(--accent)]/20 text-[var(--accent)] border border-[var(--accent)]/30 text-[11px] font-semibold flex items-center justify-center space-x-1.5 transition-all shadow-xs cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Apply Saved Preferences</span>
              </button>
            )}

            {/* Accordion 1: Dietary Hard Filters */}
            <div className="border border-[var(--border-subtle)] rounded-2xl overflow-hidden bg-[var(--surface-hover)]/30">
              <button
                type="button"
                onClick={() => toggleSection('dietary')}
                className="w-full p-3 flex items-center justify-between text-xs font-semibold text-[var(--fg)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <span>Dietary Hard Filters</span>
                  {selectedDietary.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-bold">
                      {selectedDietary.length}
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-emerald-500 font-mono font-medium">100% Strict</span>
                  {openSections.dietary ? <ChevronUp className="w-3.5 h-3.5 text-[var(--fg-subtle)]" /> : <ChevronDown className="w-3.5 h-3.5 text-[var(--fg-subtle)]" />}
                </div>
              </button>
              {openSections.dietary && (
                <div className="p-3 pt-0 space-y-1.5">
                  {dietaryOptions.map((opt) => {
                    const active = selectedDietary.includes(opt.key);
                    return (
                      <button
                        key={opt.key}
                        onClick={() => toggleDietary(opt.key)}
                        className={`w-full p-2 rounded-xl text-left border flex items-center justify-between transition-all cursor-pointer ${
                          active
                            ? 'bg-[var(--accent)]/15 border-[var(--accent)]/50 text-[var(--accent)] font-semibold shadow-xs'
                            : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <span className="text-xs">{opt.label}</span>
                        {active ? (
                          <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                        ) : (
                          <div className="w-3.5 h-3.5 rounded-full border border-[var(--border)]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Accordion 2: Max Distance */}
            <div className="border border-[var(--border-subtle)] rounded-2xl overflow-hidden bg-[var(--surface-hover)]/30">
              <button
                type="button"
                onClick={() => toggleSection('distance')}
                className="w-full p-3 flex items-center justify-between text-xs font-semibold text-[var(--fg)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <span>Max Distance</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[var(--accent)] font-mono font-bold text-xs">{radiusKm} km</span>
                  {openSections.distance ? <ChevronUp className="w-3.5 h-3.5 text-[var(--fg-subtle)]" /> : <ChevronDown className="w-3.5 h-3.5 text-[var(--fg-subtle)]" />}
                </div>
              </button>
              {openSections.distance && (
                <div className="p-3 pt-0 space-y-2">
                  <div className="grid grid-cols-5 gap-1 mb-1">
                    {[1, 3, 5, 10, 25].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setRagResult(null);
                          setCurrentPage(1);
                          setRadiusKm(r);
                        }}
                        className={`py-1 rounded-lg text-xs font-semibold transition-all text-center border cursor-pointer ${
                          radiusKm === r
                            ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)] shadow-xs'
                            : 'bg-[var(--surface)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--surface-hover)] hover:text-fg'
                        }`}
                      >
                        {r}k
                      </button>
                    ))}
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="50"
                    step="1"
                    value={radiusKm}
                    onChange={(e) => {
                      setRagResult(null);
                      setCurrentPage(1);
                      setRadiusKm(parseInt(e.target.value, 10));
                    }}
                    className="w-full accent-[var(--accent)] bg-[var(--surface-hover)] rounded-lg cursor-pointer h-1.5"
                  />
                  <div className="flex justify-between text-[10px] text-[var(--fg-subtle)]">
                    <span>1 km</span>
                    <span>25 km</span>
                    <span>50 km</span>
                  </div>
                </div>
              )}
            </div>

            {/* Accordion 3: Budget & Price */}
            <div className="border border-[var(--border-subtle)] rounded-2xl overflow-hidden bg-[var(--surface-hover)]/30">
              <button
                type="button"
                onClick={() => toggleSection('budget')}
                className="w-full p-3 flex items-center justify-between text-xs font-semibold text-[var(--fg)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <span>Budget & Pricing</span>
                <div className="flex items-center gap-1.5">
                  {budgetMax !== null && (
                    <span className="text-[var(--accent)] font-mono font-bold text-xs">&le; ₹{budgetMax}</span>
                  )}
                  {openSections.budget ? <ChevronUp className="w-3.5 h-3.5 text-[var(--fg-subtle)]" /> : <ChevronDown className="w-3.5 h-3.5 text-[var(--fg-subtle)]" />}
                </div>
              </button>
              {openSections.budget && (
                <div className="p-3 pt-0">
                  <BudgetFilterControl
                    minPrice={budgetMin}
                    maxPrice={budgetMax}
                    basis={budgetBasis}
                    groupSize={budgetGroupSize}
                    onChange={({ minPrice, maxPrice, basis, groupSize }) => {
                      setRagResult(null);
                      setCurrentPage(1);
                      setBudgetMin(minPrice);
                      setBudgetMax(maxPrice);
                      setBudgetBasis(basis);
                      setBudgetGroupSize(groupSize);
                    }}
                    onClear={() => {
                      setRagResult(null);
                      setCurrentPage(1);
                      setBudgetMin(null);
                      setBudgetMax(null);
                    }}
                  />
                </div>
              )}
            </div>

            {/* Accordion 4: Cuisines (Compact Scroll + Quick Search) */}
            <div className="border border-[var(--border-subtle)] rounded-2xl overflow-hidden bg-[var(--surface-hover)]/30">
              <button
                type="button"
                onClick={() => toggleSection('cuisines')}
                className="w-full p-3 flex items-center justify-between text-xs font-semibold text-[var(--fg)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <span>Cuisines</span>
                  {selectedCuisines.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-bold">
                      {selectedCuisines.length}
                    </span>
                  )}
                </span>
                {openSections.cuisines ? <ChevronUp className="w-3.5 h-3.5 text-[var(--fg-subtle)]" /> : <ChevronDown className="w-3.5 h-3.5 text-[var(--fg-subtle)]" />}
              </button>
              {openSections.cuisines && (
                <div className="p-3 pt-0 space-y-2">
                  <input
                    type="text"
                    placeholder="Search cuisines..."
                    value={cuisineFilterQuery}
                    onChange={(e) => setCuisineFilterQuery(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs text-fg placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <div className="max-h-40 overflow-y-auto scrollbar-thin pr-1 flex flex-wrap gap-1.5">
                    {cuisineOptions
                      .filter((c) => !cuisineFilterQuery.trim() || c.toLowerCase().includes(cuisineFilterQuery.toLowerCase()))
                      .map((cuisine) => {
                        const active = selectedCuisines.includes(cuisine);
                        return (
                          <button
                            key={cuisine}
                            onClick={() => toggleCuisine(cuisine)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                              active
                                ? 'bg-[var(--accent)]/20 border-[var(--accent)]/50 text-[var(--accent)] font-semibold shadow-xs'
                                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-fg'
                            }`}
                          >
                            {cuisine}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            {/* Accordion 5: Minimum Rating & Open Status */}
            <div className="border border-[var(--border-subtle)] rounded-2xl overflow-hidden bg-[var(--surface-hover)]/30">
              <button
                type="button"
                onClick={() => toggleSection('rating')}
                className="w-full p-3 flex items-center justify-between text-xs font-semibold text-[var(--fg)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <span>Rating & Hours</span>
                <div className="flex items-center gap-1.5">
                  {minRating > 0 && (
                    <span className="text-[var(--accent)] font-bold text-xs">{minRating}★+</span>
                  )}
                  {openNowOnly && (
                    <span className="text-emerald-500 font-bold text-xs">Open</span>
                  )}
                  {openSections.rating ? <ChevronUp className="w-3.5 h-3.5 text-[var(--fg-subtle)]" /> : <ChevronDown className="w-3.5 h-3.5 text-[var(--fg-subtle)]" />}
                </div>
              </button>
              {openSections.rating && (
                <div className="p-3 pt-0 space-y-3">
                  <div>
                    <label className="text-[11px] text-[var(--fg-subtle)] block mb-1.5">Minimum Star Rating</label>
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
                            className={`p-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                              active
                                ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)] shadow-xs'
                                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-fg'
                            }`}
                          >
                            {r === 0 ? 'Any' : `${r} ★+`}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--fg-muted)]">Open Now Only</span>
                    <button
                      onClick={() => {
                        setRagResult(null);
                        setOpenNowOnly(!openNowOnly);
                      }}
                      className={`w-10 h-5 rounded-full transition-colors relative cursor-pointer ${
                        openNowOnly ? 'bg-[var(--accent)]' : 'bg-[var(--surface-hover)] border border-[var(--border)]'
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
              )}
            </div>
          </div>

          {/* Quick Bill Splitter Card in Sidebar */}
          <div className="p-5 rounded-3xl bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-sm)] space-y-3.5 text-xs">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/25 shadow-xs">
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-fg flex items-center gap-1.5">
                  <span>{t('splitBill.title')}</span>
                </h3>
                <p className="text-[10px] text-[var(--fg-subtle)]">Equal, custom, treat & UPI</p>
              </div>
            </div>
            <p className="text-[11px] text-[var(--fg-muted)] leading-relaxed font-light">
              {t('splitBill.subtitle')}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setIsSplitBillModalOpen(true)}
                className="w-full py-2.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95 border border-emerald-600 text-xs font-bold flex items-center justify-center space-x-2 transition-all shadow-sm cursor-pointer group"
              >
                <Receipt className="w-3.5 h-3.5 text-white group-hover:scale-110 transition-transform" />
                <span>{t('splitBill.openCalculator')}</span>
              </button>
            </div>
          </div>
        </aside>

        <div
          ref={recommendationsRef}
          id="recommendations-container"
          className="md:col-span-3 space-y-4 scroll-mt-24"
        >
          {searchMode === 'dishes' ? (
            <DishSearchResults
              results={dishResults}
              loading={dishLoading}
              totalCount={dishTotalCount}
              searchQuery={debouncedQuery}
              onSelectQuerySuggestion={(dish) => {
                setSearchQuery(dish);
                setDebouncedQuery(dish);
              }}
              onBookTable={(r) => onSelectRestaurant(r)}
              onSelectRestaurant={onSelectRestaurant}
              favourites={favourites}
              onToggleFavourite={onToggleFavourite}
              stretchDishes={stretchDishes}
              activeVegOnly={dishVegOnly}
              onToggleVegOnly={() => setDishVegOnly(!dishVegOnly)}
              activeMaxPrice={dishMaxPrice}
              onSelectMaxPrice={(p) => setDishMaxPrice(p)}
              activeSpicyOnly={dishSpicyOnly}
              onToggleSpicyOnly={() => setDishSpicyOnly(!dishSpicyOnly)}
              activeOpenNow={dishOpenNow}
              onToggleOpenNow={() => setDishOpenNow(!dishOpenNow)}
              activeMinRating={dishMinRating}
              onSelectMinRating={(r) => setDishMinRating(r)}
              onResetFilters={() => {
                setDishVegOnly(false);
                setDishMaxPrice(null);
                setDishSpicyOnly(false);
                setDishOpenNow(false);
                setDishMinRating(0);
              }}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-subtle)] pb-1">
            <span className="font-semibold text-[var(--fg)] bg-[var(--surface)] border border-[var(--border)] px-3 py-1 rounded-full text-xs shadow-xs">
              {activeTotalCount.toLocaleString()} {activeTotalCount === 1 ? 'place' : 'places'} found
            </span>
            {searchQuery.trim().length > 0 && (
              <span
                onClick={() => {
                  setSearchQuery('');
                  setDebouncedQuery('');
                  handleClearRAGResult();
                }}
                title="Remove search query"
                className="px-2.5 py-1 rounded-full bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--fg)] border border-[var(--border)] hover:border-[var(--accent)]/50 cursor-pointer flex items-center space-x-1.5 transition-all text-[11px]"
              >
                <span>&ldquo;{searchQuery}&rdquo;</span>
                <X className="w-3 h-3 text-[var(--fg-subtle)] hover:text-[var(--accent)]" />
              </span>
            )}
            {selectedDietary.map((d) => {
              const label = dietaryOptions.find((opt) => opt.key === d)?.label || d;
              return (
                <span
                  key={d}
                  onClick={() => toggleDietary(d)}
                  title={`Remove ${label} filter`}
                  className="px-2.5 py-1 rounded-full bg-[var(--accent)]/15 hover:bg-[var(--accent)]/25 text-[var(--accent)] border border-[var(--accent)]/40 cursor-pointer flex items-center space-x-1.5 transition-all text-[11px] font-medium"
                >
                  <span>{label}</span>
                  <X className="w-3 h-3 text-[var(--accent)] hover:opacity-80" />
                </span>
              );
            })}
            {selectedCuisines.map((c) => (
              <span
                key={c}
                onClick={() => toggleCuisine(c)}
                title={`Remove ${c} filter`}
                className="px-2.5 py-1 rounded-full bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--fg)] border border-[var(--border)] hover:border-[var(--accent)]/50 cursor-pointer flex items-center space-x-1.5 transition-all text-[11px]"
              >
                <span>{c}</span>
                <X className="w-3 h-3 text-[var(--fg-subtle)] hover:text-[var(--accent)]" />
              </span>
            ))}
            {selectedBudgets.map((b) => {
              const label = budgetOptions.find((opt) => opt.value === b)?.label || b;
              return (
                <span
                  key={b}
                  onClick={() => toggleBudget(b)}
                  title={`Remove ${label} filter`}
                  className="px-2.5 py-1 rounded-full bg-[var(--accent)]/15 hover:bg-[var(--accent)]/25 text-[var(--accent)] border border-[var(--accent)]/40 cursor-pointer flex items-center space-x-1.5 transition-all text-[11px] font-medium"
                >
                  <span>{label}</span>
                  <X className="w-3 h-3 text-[var(--accent)] hover:opacity-80" />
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
                className="px-2.5 py-1 rounded-full bg-[var(--accent)]/15 hover:bg-[var(--accent)]/25 text-[var(--accent)] border border-[var(--accent)]/40 cursor-pointer flex items-center space-x-1.5 transition-all text-[11px] font-medium"
              >
                <span>{minRating} ★+</span>
                <X className="w-3 h-3 text-[var(--accent)] hover:opacity-80" />
              </span>
            )}
            {openNowOnly && (
              <span
                onClick={() => {
                  setRagResult(null);
                  setOpenNowOnly(false);
                }}
                title="Remove Open Now filter"
                className="px-2.5 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 cursor-pointer flex items-center space-x-1.5 transition-all text-[11px] font-medium"
              >
                <span>● Open Now</span>
                <X className="w-3 h-3 text-emerald-600 dark:text-emerald-400 hover:opacity-80" />
              </span>
            )}
            {radiusKm !== (currentRadius || 25) && (
              <span
                onClick={() => {
                  setRagResult(null);
                  setRadiusKm(currentRadius || 25);
                }}
                title="Reset distance"
                className="px-2.5 py-1 rounded-full bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--accent)] border border-[var(--border)] hover:border-[var(--accent)]/50 cursor-pointer flex items-center space-x-1.5 transition-all text-[11px]"
              >
                <span>Within {radiusKm} km</span>
                <X className="w-3 h-3 text-[var(--accent)] hover:opacity-80" />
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
                className="ml-1 text-[11px] text-[var(--accent)] hover:underline underline-offset-2 transition-colors cursor-pointer font-medium"
              >
                Clear all filters
              </button>
            )}
          </div>

          {activeLoading && (
            <div className="w-full h-1 bg-amber-500/20 overflow-hidden rounded-full mb-3">
              <div className="w-1/3 h-full bg-gradient-to-r from-amber-500 to-orange-500 animate-[pulse_1s_infinite] rounded-full" />
            </div>
          )}

          {activeLoading && activeRestaurants.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-80 rounded-2xl border border-[var(--border)] bg-[var(--surface-hover)] skeleton-shimmer" />
              ))}
            </div>
          ) : activeRestaurants.length === 0 ? (
            <div className="p-10 sm:p-12 text-center bg-[var(--surface)] border border-[var(--border)] rounded-3xl space-y-5 shadow-[var(--shadow-md)]">
              <div className="w-16 h-16 rounded-3xl bg-[var(--accent)]/10 text-[var(--accent)] mx-auto flex items-center justify-center border border-[var(--accent)]/20 shadow-sm">
                <Search className="w-8 h-8 text-[var(--accent)]" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-serif font-bold text-xl text-fg">No Restaurants Found</h3>
                <p className="text-xs sm:text-sm text-[var(--fg-subtle)] max-w-md mx-auto font-light">
                  {debouncedQuery
                    ? `No dining spots matched "${debouncedQuery}" with your active filters.`
                    : `No places met all your selected dietary or budget criteria within ${radiusKm} km.`}
                </p>
              </div>

              {/* Diner Discovery Shortcuts */}
              <div className="pt-2">
                <p className="text-xs text-[var(--fg)] font-medium mb-3">Popular cravings you might love nearby:</p>
                <div className="flex flex-wrap items-center justify-center gap-2 max-w-lg mx-auto">
                  {['Biryani', 'South Indian', 'North Indian', 'Continental', 'Cafe', 'Pizza'].map((craving) => (
                    <button
                      key={craving}
                      onClick={() => {
                        resetAllFilters();
                        setSearchQuery(craving);
                        setDebouncedQuery(craving);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] text-[var(--fg)] border border-[var(--border)] hover:border-[var(--accent)] transition-all text-xs font-semibold cursor-pointer shadow-xs active:scale-95"
                    >
                      {craving}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-3 border-t border-[var(--border-subtle)]">
                {radiusKm < 50 && (
                  <button
                    onClick={() => {
                      setRadiusKm(50);
                      fetchRestaurants();
                    }}
                    className="px-4 py-2 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--accent)] border border-[var(--border)] text-xs font-semibold transition-all cursor-pointer"
                  >
                    Expand Search to 50 km
                  </button>
                )}
                {debouncedQuery && (
                  <button
                    onClick={handleClearSearch}
                    className="px-4 py-2 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--fg)] text-xs font-semibold border border-[var(--border)] transition-all cursor-pointer"
                  >
                    Clear Search Query
                  </button>
                )}
                <button
                  onClick={resetAllFilters}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-bold text-xs shadow-md shadow-amber-500/20 transition-all cursor-pointer"
                >
                  Reset All Filters
                </button>
              </div>
            </div>
          ) : viewMode === 'map' ? (
            <RestaurantMapView
              restaurants={activeRestaurants}
              onSelectRestaurant={onSelectRestaurant}
              userCoords={activeLiveCoords}
              accuracy={locationCtx?.accuracy}
              radiusKm={radiusKm}
              locationLabel={currentLocationLabel}
              onOpenLocationModal={onOpenLocationModal}
              onSearchThisArea={(panCoords) => {
                setSimulatedCoords(panCoords);
              }}
              onBackToMyLocation={() => {
                setSimulatedCoords(null);
              }}
            />
          ) : viewMode === 'split' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-4">
                {activeRestaurants.map((r) => (
                  <RestaurantCard
                    key={r.id}
                    restaurant={r}
                    isFavourite={favourites.includes(r.id)}
                    onToggleFavourite={onToggleFavourite}
                    onSelect={onSelectRestaurant}
                    showMatchScore={ragResult !== null || (r as any).scoreBreakdown !== undefined}
                    viewMode="list"
                  />
                ))}
                {totalPages > 1 && !ragResult && (
                  <div className="flex items-center justify-between gap-4 pt-4 border-t border-[var(--border-subtle)] text-xs text-[var(--fg-subtle)]">
                    <span>
                      Page <strong className="text-fg">{currentPage}</strong> of {totalPages}
                    </span>
                    <div className="flex items-center space-x-1">
                      <button
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="px-3 py-1.5 rounded-lg bg-[var(--surface-hover)] border border-[var(--border)] disabled:opacity-40 cursor-pointer"
                      >
                        Prev
                      </button>
                      <button
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="px-3 py-1.5 rounded-lg bg-[var(--surface-hover)] border border-[var(--border)] disabled:opacity-40 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <div className="hidden lg:block lg:col-span-5 sticky top-24 h-[calc(100vh-8rem)] rounded-3xl overflow-hidden border border-[var(--border)] shadow-[var(--shadow-md)]">
                <RestaurantMapView
                  restaurants={activeRestaurants}
                  onSelectRestaurant={onSelectRestaurant}
                  userCoords={activeLiveCoords}
                  accuracy={locationCtx?.accuracy}
                  radiusKm={radiusKm}
                  locationLabel={currentLocationLabel}
                  onOpenLocationModal={onOpenLocationModal}
                  onSearchThisArea={(panCoords) => {
                    setSimulatedCoords(panCoords);
                  }}
                  onBackToMyLocation={() => {
                    setSimulatedCoords(null);
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div
                className={
                  viewMode === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5'
                    : 'space-y-4'
                }
              >
                {activeRestaurants.map((r) => (
                  <RestaurantCard
                    key={r.id}
                    restaurant={r}
                    isFavourite={favourites.includes(r.id)}
                    onToggleFavourite={onToggleFavourite}
                    onSelect={onSelectRestaurant}
                    showMatchScore={ragResult !== null || (r as any).scoreBreakdown !== undefined}
                    viewMode={viewMode}
                  />
                ))}
              </div>

              {/* Stretch Suggestions (+15% budget) */}
              {restaurants.length < 5 && stretchRestaurants && stretchRestaurants.length > 0 && (
                <div className="mt-8 pt-8 border-t border-[var(--border-subtle)]">
                  <div className="mb-4">
                    <div className="flex items-center space-x-2">
                      <Sparkles className="w-5 h-5 text-amber-400" />
                      <h3 className="text-base font-serif font-bold text-fg">
                        {t('budget.stretchSectionTitle')}
                      </h3>
                    </div>
                    <p className="text-xs text-[var(--fg-subtle)]">
                      {t('budget.stretchSectionSubtitle')}
                    </p>
                  </div>
                  <div
                    className={
                      viewMode === 'grid'
                        ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5'
                        : 'space-y-4'
                    }
                  >
                    {stretchRestaurants.map((r) => (
                      <RestaurantCard
                        key={`stretch-${r.id}`}
                        restaurant={r}
                        isFavourite={favourites.includes(r.id)}
                        onToggleFavourite={onToggleFavourite}
                        onSelect={onSelectRestaurant}
                        showMatchScore={false}
                        viewMode={viewMode}
                      />
                    ))}
                  </div>
                </div>
              )}

              {totalPages > 1 && !ragResult && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-[var(--border-subtle)] text-xs text-[var(--fg-subtle)]">
                  <div>
                    Showing <span className="font-semibold text-fg">{(currentPage - 1) * pageSize + 1}</span> to{' '}
                    <span className="font-semibold text-fg">{Math.min(currentPage * pageSize, totalCount).toLocaleString()}</span> of{' '}
                    <span className="font-semibold text-fg">{totalCount.toLocaleString()}</span> restaurants
                  </div>

                  <div className="flex items-center space-x-1.5 flex-wrap justify-center">
                    <button
                      onClick={() => {
                        setCurrentPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 200, behavior: 'smooth' });
                      }}
                      disabled={currentPage === 1 || loading}
                      className="px-3 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)]/50 disabled:opacity-40 disabled:hover:border-[var(--border)] text-[var(--fg)] transition-colors flex items-center space-x-1 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>

                    {getPaginationPages().map((pg, idx) => {
                      if (pg === '...') {
                        return (
                          <span key={`dots-${idx}`} className="px-2 py-1 text-[var(--fg-subtle)]">
                            ...
                          </span>
                        );
                      }
                      const isCurrent = pg === currentPage;
                      return (
                        <button
                          key={pg}
                          onClick={() => {
                            setCurrentPage(Number(pg));
                            window.scrollTo({ top: 200, behavior: 'smooth' });
                          }}
                          className={`w-8 h-8 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs'
                              : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)] hover:border-[var(--accent)]/50 hover:text-fg'
                          }`}
                        >
                          {pg}
                        </button>
                      );
                    })}

                    <button
                      onClick={() => {
                        setCurrentPage((p) => Math.min(totalPages, p + 1));
                        window.scrollTo({ top: 200, behavior: 'smooth' });
                      }}
                      disabled={currentPage === totalPages || loading}
                      className="px-3 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)]/50 disabled:opacity-40 disabled:hover:border-[var(--border)] text-[var(--fg)] transition-colors flex items-center space-x-1 cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
          </>
        )}
        </div>
      </div>

      <VoiceSearchModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        onConfirmQuery={handleVoiceQueryConfirmed}
        contextHint={currentLocationLabel}
      />

      {isSplitBillModalOpen && (
        <SplitBillModal
          isOpen={isSplitBillModalOpen}
          onClose={() => setIsSplitBillModalOpen(false)}
          initialPartySize={budgetGroupSize || 2}
        />
      )}

      {/* Persistent Compare Tray when restaurants are queued */}
      <CompareTray />

      {/* Comprehensive All Filters Modal (Zero-scroll focused interface) */}
      {isFilterModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-3xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden text-left">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-[var(--accent)]" />
                <h3 className="font-serif font-bold text-lg text-fg">Filter & Refine Dining</h3>
                {(selectedDietary.length + selectedCuisines.length + (minRating > 0 ? 1 : 0) + (openNowOnly ? 1 : 0) + (budgetMax !== null ? 1 : 0)) > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-bold">
                    {selectedDietary.length + selectedCuisines.length + (minRating > 0 ? 1 : 0) + (openNowOnly ? 1 : 0) + (budgetMax !== null ? 1 : 0)} Active
                  </span>
                )}
              </div>
              <button
                onClick={() => setIsFilterModalOpen(false)}
                className="p-1.5 rounded-lg text-[var(--fg-subtle)] hover:text-fg hover:bg-[var(--surface-hover)] cursor-pointer"
                aria-label="Close filters modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body with 2-Pane Navigation */}
            <div className="flex-1 flex overflow-hidden">
              {/* Left Category Tabs */}
              <div className="w-1/3 sm:w-44 border-r border-[var(--border-subtle)] bg-[var(--surface-hover)] p-2 space-y-1">
                {[
                  { id: 'dietary', label: 'Dietary', count: selectedDietary.length },
                  { id: 'cuisines', label: 'Cuisines', count: selectedCuisines.length },
                  { id: 'distance', label: 'Distance', count: radiusKm !== (currentRadius || 25) ? 1 : 0 },
                  { id: 'budget', label: 'Budget', count: budgetMax !== null ? 1 : 0 },
                  { id: 'rating', label: 'Rating & Hours', count: (minRating > 0 ? 1 : 0) + (openNowOnly ? 1 : 0) }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setFilterModalTab(tab.id as any)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                      filterModalTab === tab.id
                        ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs font-bold border border-[var(--border)]'
                        : 'text-[var(--fg-muted)] hover:text-fg hover:bg-[var(--border-subtle)]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count > 0 && (
                      <span className="w-4 h-4 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-bold flex items-center justify-center">
                        {tab.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* Right Options Panel */}
              <div className="flex-1 p-5 overflow-y-auto scrollbar-thin space-y-4">
                {filterModalTab === 'dietary' && (
                  <div className="space-y-3">
                    <p className="text-xs text-[var(--fg-subtle)] font-medium">Select strict dietary requirements:</p>
                    <div className="space-y-2">
                      {dietaryOptions.map((opt) => {
                        const active = selectedDietary.includes(opt.key);
                        return (
                          <button
                            key={opt.key}
                            onClick={() => toggleDietary(opt.key)}
                            className={`w-full p-3 rounded-xl text-left border flex items-center justify-between cursor-pointer transition-all ${
                              active
                                ? 'bg-[var(--accent)]/15 border-[var(--accent)]/50 text-[var(--accent)] font-semibold shadow-xs'
                                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg)] hover:bg-[var(--surface-hover)]'
                            }`}
                          >
                            <span className="text-xs">{opt.label}</span>
                            {active ? <Check className="w-4 h-4 text-[var(--accent)]" /> : <div className="w-4 h-4 rounded-full border border-[var(--border)]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {filterModalTab === 'cuisines' && (
                  <div className="space-y-3">
                    <input
                      type="text"
                      placeholder="Search cuisines..."
                      value={cuisineFilterQuery}
                      onChange={(e) => setCuisineFilterQuery(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs text-fg focus:outline-none focus:border-[var(--accent)]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      {cuisineOptions
                        .filter((c) => !cuisineFilterQuery.trim() || c.toLowerCase().includes(cuisineFilterQuery.toLowerCase()))
                        .map((cuisine) => {
                          const active = selectedCuisines.includes(cuisine);
                          return (
                            <button
                              key={cuisine}
                              onClick={() => toggleCuisine(cuisine)}
                              className={`p-2.5 rounded-xl text-left border text-xs font-medium flex items-center justify-between cursor-pointer transition-all ${
                                active
                                  ? 'bg-[var(--accent)]/15 border-[var(--accent)]/50 text-[var(--accent)] font-bold'
                                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg)] hover:bg-[var(--surface-hover)]'
                              }`}
                            >
                              <span>{cuisine}</span>
                              {active && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {filterModalTab === 'distance' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--fg)]">Maximum Search Radius</span>
                      <span className="font-mono text-xs font-bold text-[var(--accent)]">{radiusKm} km</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 3, 5, 10, 25].map((r) => (
                        <button
                          key={r}
                          onClick={() => {
                            setRagResult(null);
                            setCurrentPage(1);
                            setRadiusKm(r);
                          }}
                          className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                            radiusKm === r
                              ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)] shadow-xs'
                              : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          {r} km
                        </button>
                      ))}
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="50"
                      step="1"
                      value={radiusKm}
                      onChange={(e) => {
                        setRagResult(null);
                        setCurrentPage(1);
                        setRadiusKm(parseInt(e.target.value, 10));
                      }}
                      className="w-full accent-[var(--accent)] h-2 rounded-lg cursor-pointer"
                    />
                  </div>
                )}

                {filterModalTab === 'budget' && (
                  <BudgetFilterControl
                    minPrice={budgetMin}
                    maxPrice={budgetMax}
                    basis={budgetBasis}
                    groupSize={budgetGroupSize}
                    onChange={({ minPrice, maxPrice, basis, groupSize }) => {
                      setRagResult(null);
                      setCurrentPage(1);
                      setBudgetMin(minPrice);
                      setBudgetMax(maxPrice);
                      setBudgetBasis(basis);
                      setBudgetGroupSize(groupSize);
                    }}
                    onClear={() => {
                      setRagResult(null);
                      setCurrentPage(1);
                      setBudgetMin(null);
                      setBudgetMax(null);
                    }}
                  />
                )}

                {filterModalTab === 'rating' && (
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-semibold text-[var(--fg)] block mb-2">Minimum Star Rating</label>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        {[0, 4.0, 4.5].map((r) => (
                          <button
                            key={r}
                            onClick={() => {
                              setRagResult(null);
                              setMinRating(r);
                            }}
                            className={`p-2.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                              minRating === r
                                ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)] shadow-xs'
                                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg)] hover:bg-[var(--surface-hover)]'
                            }`}
                          >
                            {r === 0 ? 'Any Rating' : `${r} ★ and above`}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border)] flex items-center justify-between">
                      <div>
                        <span className="text-xs font-semibold text-[var(--fg)] block">Open Now Only</span>
                        <span className="text-[11px] text-[var(--fg-subtle)]">Hide restaurants currently closed</span>
                      </div>
                      <button
                        onClick={() => {
                          setRagResult(null);
                          setOpenNowOnly(!openNowOnly);
                        }}
                        className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
                          openNowOnly ? 'bg-[var(--accent)]' : 'bg-[var(--surface)] border border-[var(--border)]'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${openNowOnly ? 'left-6' : 'left-1'}`} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--surface)] flex items-center justify-between gap-3">
              <button
                onClick={resetAllFilters}
                className="text-xs font-semibold text-[var(--fg-subtle)] hover:text-[var(--accent)] cursor-pointer"
              >
                Clear all filters
              </button>
              <button
                onClick={() => setIsFilterModalOpen(false)}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-orange-500 text-stone-950 font-bold text-xs shadow-md shadow-amber-500/25 cursor-pointer active:scale-95"
              >
                Apply Filters ({totalCount} places)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
