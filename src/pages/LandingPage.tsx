import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Search,
  MapPin,
  ArrowRight,
  ShieldCheck,
  Compass,
  CheckCircle,
  Star,
  Mic,
  Coffee,
  Flame,
  Award,
  Sparkle,
  Loader2,
  AlertCircle,
  RotateCcw,
  CalendarCheck,
  UtensilsCrossed,
  Sun,
  Moon,
  Clock,
  Heart
} from 'lucide-react';
import { Restaurant, getPopularAreasForCity } from '../types/index.js';
import { api } from '../api/client.js';
import { RestaurantCard } from '../components/RestaurantCard.js';
import { VoiceSearchModal } from '../components/VoiceSearchModal.js';

interface LandingPageProps {
  onSearch: (
    query: string,
    source?: 'text' | 'voice',
    confidence?: number,
    initialResults?: { restaurants: Restaurant[]; total: number }
  ) => void;
  onSelectRestaurant: (restaurant: Restaurant) => void;
  onNavigate: (tab: string) => void;
  currentLocationLabel: string;
  currentCoords?: { lat: number; lng: number };
  currentRadius?: number;
  onOpenLocationModal: () => void;
  favourites: string[];
  onToggleFavourite: (id: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onSearch,
  onSelectRestaurant,
  onNavigate,
  currentLocationLabel,
  currentCoords,
  currentRadius = 15,
  onOpenLocationModal,
  favourites,
  onToggleFavourite
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [featuredRestaurants, setFeaturedRestaurants] = useState<Restaurant[]>([]);
  const [loadingFeatured, setLoadingFeatured] = useState(true);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [featuredFilter, setFeaturedFilter] = useState<'all' | 'pure_veg' | 'top_rated' | 'budget'>('all');
  const [openNowRestaurants, setOpenNowRestaurants] = useState<Restaurant[]>([]);
  const [loadingOpenNow, setLoadingOpenNow] = useState(true);
  const [timeOfDayRestaurants, setTimeOfDayRestaurants] = useState<Restaurant[]>([]);
  const [loadingTimeOfDay, setLoadingTimeOfDay] = useState(true);

  // Compute time-of-day dynamic greeting
  const mealtimeGreeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 6 && hour < 11) {
      return {
        tag: 'Morning Fresh',
        icon: Sun,
        title: 'Good Morning!',
        sub: 'Craving crispy dosas, fresh idlis, or a warm cup of filter coffee?'
      };
    }
    if (hour >= 11 && hour < 15) {
      return {
        tag: 'Lunch Hour',
        icon: UtensilsCrossed,
        title: 'Lunchtime Cravings',
        sub: 'Fragrant biryanis, executive thalis & fast quick-service dining nearby.'
      };
    }
    if (hour >= 15 && hour < 19) {
      return {
        tag: 'Tea & Snacks',
        icon: Coffee,
        title: 'Afternoon Tea Break',
        sub: 'Hot samosas, cutting chai, artisanal bakeries & street chaat.'
      };
    }
    if (hour >= 19 && hour < 23) {
      return {
        tag: 'Dinner & Vibes',
        icon: Moon,
        title: 'Dinner & Celebrations',
        sub: 'Candlelight dining, rooftop grills & top family tables tonight.'
      };
    }
    return {
      tag: 'Late Night',
      icon: Sparkles,
      title: 'Late-Night Eats',
      sub: 'Open past midnight — warm rolls, midnight desserts & comforting bites.'
    };
  }, []);

  useEffect(() => {
    async function loadFeatured() {
      try {
        const res = await api.searchRestaurants({ limit: 9, sortBy: 'rating' });
        setFeaturedRestaurants(res.restaurants);
      } catch (e) {
        console.error('Failed to load featured restaurants', e);
      } finally {
        setLoadingFeatured(false);
      }
    }

    async function loadOpenNow() {
      try {
        const res = await api.searchRestaurants({
          openNow: true,
          limit: 6,
          lat: currentCoords?.lat,
          lng: currentCoords?.lng,
          radius: currentRadius
        });
        setOpenNowRestaurants(res.restaurants);
      } catch (e) {
        console.error('Failed to load open now restaurants', e);
      } finally {
        setLoadingOpenNow(false);
      }
    }

    async function loadTimeOfDay() {
      try {
        const res = await api.searchRestaurants({
          limit: 6,
          sortBy: 'recommended',
          lat: currentCoords?.lat,
          lng: currentCoords?.lng
        });
        setTimeOfDayRestaurants(res.restaurants);
      } catch (e) {
        console.error('Failed to load time of day restaurants', e);
      } finally {
        setLoadingTimeOfDay(false);
      }
    }

    loadFeatured();
    loadOpenNow();
    loadTimeOfDay();
  }, [currentCoords?.lat, currentCoords?.lng, currentRadius]);

  const executeSearch = async (
    queryToRun: string,
    source: 'text' | 'voice' = 'text',
    confidence?: number
  ) => {
    const trimmed = queryToRun.trim();
    if (isSearching) return;

    setValidationError(null);
    setSearchError(null);
    setIsSearching(true);

    try {
      const res = await api.searchRestaurants({
        query: trimmed ? trimmed : undefined,
        lat: currentCoords?.lat,
        lng: currentCoords?.lng,
        radius: currentRadius,
        limit: 18,
        sortBy: 'recommended'
      });

      onSearch(trimmed, source, confidence, {
        restaurants: res.restaurants,
        total: res.total
      });
    } catch (err: unknown) {
      console.error('Failed to execute search from landing', err);
      const msg = err instanceof Error ? err.message : 'Unable to connect to restaurant discovery service.';
      setSearchError(msg);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(searchInput, 'text');
  };

  const quickFilterChips = [
    { label: 'Open Now', icon: '🟢', query: 'Open now restaurants near me' },
    { label: 'Near Me', icon: '📍', query: 'Restaurants within 5 km' },
    { label: 'Pure Veg', icon: '🌿', query: 'Pure vegetarian restaurants' },
    { label: 'Under ₹400', icon: '💳', query: 'Affordable restaurants under 400 rupees' },
    { label: 'Date Night', icon: '🍷', query: 'Romantic rooftop restaurant for date night' },
    { label: 'Family Dining', icon: '👨‍👩‍👧', query: 'Family friendly casual dining restaurant' },
    { label: 'Top Rated', icon: '⭐', query: 'Highest rated restaurants 4.5 and above' }
  ];

  const whatsOnYourMind = [
    { name: 'Biryani', image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=240&auto=format&fit=crop&q=80', query: 'Biryani' },
    { name: 'Dosa & Idli', image: 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=240&auto=format&fit=crop&q=80', query: 'Crispy Dosa and Idli' },
    { name: 'Pizzas', image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=240&auto=format&fit=crop&q=80', query: 'Wood-fired Pizza' },
    { name: 'Burgers & Rolls', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=240&auto=format&fit=crop&q=80', query: 'Burgers and Rolls' },
    { name: 'Chai & Cafe', image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=240&auto=format&fit=crop&q=80', query: 'Filter coffee and tea snacks' },
    { name: 'Veg Thali', image: 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?w=240&auto=format&fit=crop&q=80', query: 'Pure veg executive thali' },
    { name: 'Desserts', image: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=240&auto=format&fit=crop&q=80', query: 'Artisanal ice cream and desserts' },
    { name: 'Pan-Asian', image: 'https://images.unsplash.com/photo-1496116218417-1a781b1c416c?w=240&auto=format&fit=crop&q=80', query: 'Dim sums and noodles' }
  ];

  const curatedCollections = [
    {
      title: 'Romantic Rooftops',
      desc: 'Candlelight dinners & panoramic city views',
      count: '34 Places',
      query: 'Romantic rooftop restaurant with wine and great view for date night',
      image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=480&auto=format&fit=crop&q=80'
    },
    {
      title: 'Iconic South Indian Cafes',
      desc: 'Crispy dosas, fluffy idlis & steaming filter coffee',
      count: '28 Places',
      query: 'Authentic South Indian breakfast with filter coffee',
      image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=480&auto=format&fit=crop&q=80'
    },
    {
      title: 'Pocket-Friendly Feasts',
      desc: 'Hearty satisfying meals under ₹400 per person',
      count: '52 Places',
      query: 'Affordable pure veg under 400 rupees',
      image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=480&auto=format&fit=crop&q=80'
    },
    {
      title: 'Celebrations & Family Dining',
      desc: 'Large tables, multi-cuisine spreads & party vibes',
      count: '41 Places',
      query: 'Family friendly casual dining buffet',
      image: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=480&auto=format&fit=crop&q=80'
    }
  ];

  // Curated category icons
  const popularCuisines = [
    { label: 'Biryani & Kebabs', query: 'Authentic biryani and kebabs', emoji: '🥘' },
    { label: 'Crispy Dosa & Idli', query: 'South Indian breakfast with filter coffee', emoji: '🥞' },
    { label: 'Wood-Fired Pizza', query: 'Wood-fired Italian pizza and pasta', emoji: '🍕' },
    { label: '100% Pure Veg', query: 'Pure vegetarian restaurants', emoji: '🌿' },
    { label: 'Cozy Cafes', query: 'Quiet cozy cafe with coffee and wifi', emoji: '☕' },
    { label: 'Rooftop & Romance', query: 'Romantic rooftop restaurant for date night', emoji: '🍷' },
    { label: 'Pan-Asian & Dim Sum', query: 'Asian dim sum and noodles', emoji: '🍜' },
    { label: 'Live Grills & BBQ', query: 'Barbeque buffet and grills', emoji: '🍢' }
  ];

  const sampleQueries = [
    { label: 'Affordable Pure Veg under ₹400', query: 'Find highly rated vegetarian restaurants within 5 km under 400 rupees.' },
    { label: 'Authentic South Indian & Filter Coffee', query: 'Authentic South Indian breakfast with filter coffee' },
    { label: 'Romantic Rooftop Italian for Date Night', query: 'Romantic rooftop Italian restaurant with wine for date night' },
    { label: 'Halal Biryani & Kebabs', query: 'Authentic Halal biryani and tandoor kebabs within 10 km' },
    { label: 'Quiet Work Cafe with Vegan Options', query: 'Quiet cozy cafe with Wi-Fi and vegan bowls for work' }
  ];

  // Client filtered featured list
  const filteredFeatured = useMemo(() => {
    if (featuredFilter === 'pure_veg') {
      return featuredRestaurants.filter((r) => r.dietary?.pureVeg);
    }
    if (featuredFilter === 'top_rated') {
      return featuredRestaurants.filter((r) => r.rating >= 4.5);
    }
    if (featuredFilter === 'budget') {
      return featuredRestaurants.filter((r) => r.priceLevel === 'budget' || (r.approxCostForTwo && r.approxCostForTwo <= 600));
    }
    return featuredRestaurants;
  }, [featuredRestaurants, featuredFilter]);

  const cityData = useMemo(() => getPopularAreasForCity(currentLocationLabel || ''), [currentLocationLabel]);

  const GreetingIcon = mealtimeGreeting.icon;

  return (
    <div className="space-y-16 sm:space-y-24 pb-24">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-8 pb-16 md:pt-16 md:pb-24 border-b border-[var(--border-subtle)]">
        {/* Ambient atmospheric glows */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] bg-amber-500/10 rounded-full blur-[140px] pointer-events-none" />
        <div className="absolute top-1/3 left-1/4 w-[350px] h-[250px] bg-orange-600/8 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-10 right-1/4 w-[300px] h-[200px] bg-amber-600/5 rounded-full blur-[90px] pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          {/* Header Title Block */}
          <div className="text-center max-w-3xl mx-auto mb-10">
            {/* Dynamic Local Mealtime Banner */}
            <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--accent)]/30 text-[var(--accent)] text-xs font-semibold mb-6 shadow-sm backdrop-blur-md">
              <GreetingIcon className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>{mealtimeGreeting.title}</span>
              <span className="text-[var(--fg-subtle)]">·</span>
              <span className="text-[var(--fg-muted)] font-normal hidden sm:inline">{mealtimeGreeting.sub}</span>
              <span className="text-[var(--fg-muted)] font-normal sm:hidden">{mealtimeGreeting.tag}</span>
            </div>

            <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-fg mb-6 leading-[1.14]">
              Where Great Food Meets{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-300 to-orange-400 drop-shadow-sm">
                Good Times.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[var(--fg-muted)] font-sans leading-relaxed max-w-2xl mx-auto font-light">
              Tell us what you're craving. We match you with top verified restaurants near{' '}
              <button
                type="button"
                onClick={onOpenLocationModal}
                className="inline-flex items-center space-x-1 text-[var(--accent)] font-medium underline underline-offset-4 decoration-[var(--accent)]/60 hover:opacity-85 cursor-pointer"
              >
                <span>{currentLocationLabel || 'your location'}</span>
              </button>
              , complete with exact dietary safety and instant table reservations.
            </p>
          </div>

          {/* Luxury Floating Search Bar */}
          <div className="max-w-3xl mx-auto mb-8">
            <form
              onSubmit={handleSearchSubmit}
              className={`relative p-2 bg-[var(--surface)] backdrop-blur-2xl border rounded-2xl sm:rounded-3xl shadow-[var(--shadow-lg)] transition-all flex flex-col sm:flex-row gap-2 ${
                validationError
                  ? 'border-[var(--accent)]/80 ring-2 ring-[var(--accent)]/30'
                  : searchError
                  ? 'border-rose-500/80 ring-2 ring-rose-500/30'
                  : 'border-[var(--border)] hover:border-[var(--accent)]/70 focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/20'
              }`}
            >
              <div className="flex-1 flex items-center px-3.5 gap-3">
                <Search className="w-5 h-5 text-[var(--accent)] shrink-0" />
                <input
                  type="text"
                  placeholder="Ask anything: e.g. 'Rooftop Italian in Indiranagar under ₹1500' or 'Authentic Biryani'"
                  value={searchInput}
                  disabled={isSearching}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    if (validationError) setValidationError(null);
                    if (searchError) setSearchError(null);
                  }}
                  className="w-full bg-transparent text-sm sm:text-base text-fg placeholder:text-fg-subtle focus:outline-none py-2 disabled:opacity-60 font-sans"
                  aria-label="Natural language dining search query"
                />
                <button
                  type="button"
                  disabled={isSearching}
                  onClick={() => setIsVoiceModalOpen(true)}
                  title="Search with Voice"
                  aria-label="Voice search modal"
                  className="p-2.5 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--accent)]/15 text-[var(--fg-muted)] hover:text-[var(--accent)] border border-[var(--border)] hover:border-[var(--accent)]/40 transition-colors shrink-0 disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>

              {/* Location Pill */}
              <button
                type="button"
                onClick={onOpenLocationModal}
                className="flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-xs text-[var(--fg)] shrink-0 border border-[var(--border)] transition-colors cursor-pointer"
                aria-label={`Change current location: ${currentLocationLabel || 'Bengaluru'}`}
              >
                <MapPin className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span className="max-w-[120px] truncate font-medium">{currentLocationLabel || 'Bengaluru'}</span>
                <span className="text-[10px] text-[var(--accent)] font-bold ml-1">Change</span>
              </button>

              {/* Submit CTA */}
              <button
                type="submit"
                disabled={isSearching}
                className="px-6 py-3 rounded-xl sm:rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-stone-950 font-bold text-xs sm:text-sm shadow-lg shadow-amber-500/25 transition-all flex items-center justify-center space-x-2 shrink-0 active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                {isSearching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-stone-950" />
                    <span>Finding Places...</span>
                  </>
                ) : (
                  <>
                    <span>Search Food</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Error Message with Retry */}
            {searchError && (
              <div className="mt-3 p-3.5 rounded-xl bg-rose-950/70 border border-rose-800 text-rose-200 text-xs flex items-center justify-between gap-3 animate-fade-in shadow-lg">
                <div className="flex items-center space-x-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <div>
                    <span className="font-semibold block text-fg">Search couldn't connect</span>
                    <span className="text-rose-300">{searchError}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => executeSearch(searchInput, 'text')}
                  className="px-3 py-1.5 rounded-lg bg-rose-900 hover:bg-rose-800 text-white font-semibold text-xs transition-colors flex items-center space-x-1 shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              </div>
            )}

            <VoiceSearchModal
              isOpen={isVoiceModalOpen}
              onClose={() => setIsVoiceModalOpen(false)}
              onConfirmQuery={(spokenQuery, confidence) => {
                setSearchInput(spokenQuery);
                executeSearch(spokenQuery, 'voice', confidence);
              }}
              contextHint={currentLocationLabel}
            />

            {/* Quick Filter Chips (Zomato / Swiggy Discovery Pattern) */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {quickFilterChips.map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setSearchInput(chip.query);
                    executeSearch(chip.query, 'text');
                  }}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border)] hover:border-[var(--accent)] text-xs text-[var(--fg)] font-medium transition-all shadow-xs cursor-pointer active:scale-95"
                >
                  <span>{chip.icon}</span>
                  <span>{chip.label}</span>
                </button>
              ))}
            </div>

            {/* Prompt Pills */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="text-[11px] font-medium text-[var(--fg-subtle)] flex items-center space-x-1">
                <Sparkle className="w-3 h-3 text-[var(--accent)]" />
                <span>Popular searches:</span>
              </span>
              {sampleQueries.map((item, idx) => (
                <button
                  key={idx}
                  disabled={isSearching}
                  onClick={() => {
                    setSearchInput(item.query);
                    executeSearch(item.query, 'text');
                  }}
                  className="px-3 py-1.5 rounded-full bg-[var(--surface)] hover:bg-[var(--surface-hover)] active:scale-95 border border-[var(--border)] hover:border-[var(--accent)]/50 text-[var(--fg-muted)] hover:text-[var(--accent)] transition-all text-[11px] shadow-xs flex items-center space-x-1 disabled:opacity-50 cursor-pointer"
                >
                  <span>{item.label}</span>
                </button>
              ))}
            </div>

            {/* Dynamic Popular Dining Areas for Active City */}
            {cityData.areas.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 text-xs">
                <span className="text-[11px] font-medium text-[var(--fg-subtle)] flex items-center space-x-1">
                  <MapPin className="w-3 h-3 text-[var(--accent)]" />
                  <span>Popular in {cityData.cityName}:</span>
                </span>
                {cityData.areas.map((area) => (
                  <button
                    key={area.name}
                    type="button"
                    disabled={isSearching}
                    onClick={() => {
                      setSearchInput(area.query);
                      executeSearch(area.query, 'text');
                    }}
                    className="px-2.5 py-1 rounded-full bg-[var(--surface)] hover:bg-[var(--surface-hover)] active:scale-95 border border-[var(--border)] hover:border-[var(--accent)]/50 text-[var(--fg-muted)] hover:text-[var(--accent)] transition-all text-[11px] shadow-xs flex items-center space-x-1 disabled:opacity-50 cursor-pointer"
                  >
                    <span>{area.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Circular Category / Dish Carousel ("What's on your mind?") */}
          <div className="max-w-6xl mx-auto pt-6 text-left">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-serif text-lg sm:text-xl font-bold text-fg">What&apos;s on your mind?</h3>
                <p className="text-xs text-[var(--fg-subtle)] font-light">Explore top cravings and iconic dishes near you</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('discovery')}
                className="text-xs font-semibold text-[var(--accent)] hover:underline flex items-center space-x-1 cursor-pointer"
              >
                <span>Browse All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-4 sm:gap-6 overflow-x-auto pb-3 pt-1 scroll-smooth snap-x snap-mandatory scrollbar-thin">
              {whatsOnYourMind.map((dish, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setSearchInput(dish.query);
                    executeSearch(dish.query, 'text');
                  }}
                  className="flex flex-col items-center group cursor-pointer snap-start shrink-0 focus:outline-none"
                >
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-2 border-[var(--border)] group-hover:border-[var(--accent)] shadow-sm group-hover:shadow-md transition-all duration-300 group-hover:scale-105 bg-[var(--surface-hover)]">
                    <img
                      src={dish.image}
                      alt={dish.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      loading="lazy"
                    />
                  </div>
                  <span className="text-xs font-medium text-[var(--fg)] group-hover:text-[var(--accent)] mt-2 text-center transition-colors">
                    {dish.name}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Core Feature Gateways */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 max-w-4xl mx-auto pt-10">
            <div
              onClick={() => onNavigate('discovery')}
              className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)]/50 hover:-translate-y-1 hover:shadow-md active:scale-98 cursor-pointer transition-all duration-300 flex items-start space-x-3.5 group shadow-xs"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onNavigate('discovery')}
            >
              <div className="w-10 h-10 rounded-xl bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-[var(--accent)]/20 transition-all duration-300 shadow-xs">
                <Compass className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-semibold text-xs text-fg group-hover:text-[var(--accent)] transition-colors">
                  Explore Dining Catalog
                </h4>
                <p className="text-[11px] text-[var(--fg-subtle)] mt-0.5 leading-relaxed">
                  Filter 9,700+ restaurants by dietary, budget, ratings, and exact distance.
                </p>
              </div>
            </div>

            <div
              onClick={() => onNavigate('ai-assistant')}
              className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)]/50 hover:-translate-y-1 hover:shadow-md active:scale-98 cursor-pointer transition-all duration-300 flex items-start space-x-3.5 group shadow-xs"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onNavigate('ai-assistant')}
            >
              <div className="w-10 h-10 rounded-xl bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-[var(--accent)]/20 transition-all duration-300 shadow-xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-semibold text-xs text-fg group-hover:text-[var(--accent)] transition-colors">
                  Smart Dining Assistant
                </h4>
                <p className="text-[11px] text-[var(--fg-subtle)] mt-0.5 leading-relaxed">
                  Chat naturally to get personalized dishes and restaurant recommendations.
                </p>
              </div>
            </div>

            <div
              onClick={() => onNavigate('reservations')}
              className="p-5 rounded-2xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)]/50 hover:-translate-y-1 hover:shadow-md active:scale-98 cursor-pointer transition-all duration-300 flex items-start space-x-3.5 group shadow-xs"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onNavigate('reservations')}
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex items-center justify-center shrink-0 group-hover:scale-110 group-hover:bg-emerald-500/20 transition-all duration-300 shadow-xs">
                <CalendarCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-semibold text-xs text-fg group-hover:text-emerald-500 transition-colors">
                  Table Reservations
                </h4>
                <p className="text-[11px] text-[var(--fg-subtle)] mt-0.5 leading-relaxed">
                  Instant confirmations with custom seating preferences and party sizes.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Open Now Near You Carousel */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-left">
        <div className="flex items-end justify-between mb-6 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-emerald-500 mb-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Available Right Now</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-fg tracking-tight">
              Open Now Near You
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('discovery')}
            className="text-xs font-semibold text-[var(--accent)] hover:underline flex items-center space-x-1.5 cursor-pointer"
          >
            <span>See All Open Spots</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loadingOpenNow ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 rounded-3xl border border-[var(--border)] bg-[var(--surface-hover)] skeleton-shimmer" />
            ))}
          </div>
        ) : openNowRestaurants.length === 0 ? (
          <div className="text-center py-10 rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-6">
            <p className="text-xs text-[var(--fg-subtle)]">Looking up open places in {currentLocationLabel || 'your area'}...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {openNowRestaurants.slice(0, 3).map((r) => (
              <RestaurantCard
                key={r.id}
                restaurant={r}
                isFavourite={favourites.includes(r.id)}
                onToggleFavourite={onToggleFavourite}
                onSelect={onSelectRestaurant}
                showMatchScore={false}
              />
            ))}
          </div>
        )}
      </section>

      {/* Top Picks For This Time of Day */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-left">
        <div className="flex items-end justify-between mb-6 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[var(--accent)] mb-1">
              <GreetingIcon className="w-4 h-4 text-[var(--accent)]" />
              <span>{mealtimeGreeting.tag}</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-fg tracking-tight">
              Top Picks For This Time of Day
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('discovery')}
            className="text-xs font-semibold text-[var(--accent)] hover:underline flex items-center space-x-1.5 cursor-pointer"
          >
            <span>See All Recommendations</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loadingTimeOfDay ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 rounded-3xl border border-[var(--border)] bg-[var(--surface-hover)] skeleton-shimmer" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {timeOfDayRestaurants.slice(0, 3).map((r) => (
              <RestaurantCard
                key={r.id}
                restaurant={r}
                isFavourite={favourites.includes(r.id)}
                onToggleFavourite={onToggleFavourite}
                onSelect={onSelectRestaurant}
                showMatchScore={false}
              />
            ))}
          </div>
        )}
      </section>

      {/* Curated Collections Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-left">
        <div className="flex items-end justify-between mb-6 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[var(--accent)] mb-1">
              <Flame className="w-4 h-4 text-[var(--accent)]" />
              <span>Curated City Guides</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-fg tracking-tight">
              Trending Collections in {currentLocationLabel || 'Bengaluru'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('discovery')}
            className="text-xs font-semibold text-[var(--accent)] hover:underline flex items-center space-x-1.5 cursor-pointer"
          >
            <span>All Collections</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {curatedCollections.map((col, idx) => (
            <div
              key={idx}
              onClick={() => {
                setSearchInput(col.query);
                executeSearch(col.query, 'text');
              }}
              className="group relative h-72 rounded-2xl overflow-hidden cursor-pointer shadow-sm hover:shadow-xl transition-all duration-300 border border-[var(--border)]"
            >
              <img
                src={col.image}
                alt={col.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent flex flex-col justify-end p-5 text-left">
                <span className="text-[11px] font-semibold text-amber-300 uppercase tracking-wider mb-1">
                  {col.count}
                </span>
                <h3 className="font-serif text-lg font-bold text-white group-hover:text-amber-300 transition-colors">
                  {col.title}
                </h3>
                <p className="text-xs text-white/80 line-clamp-1 mt-0.5">
                  {col.desc}
                </p>
                <div className="mt-3 flex items-center text-xs font-semibold text-amber-400 group-hover:translate-x-1 transition-transform">
                  <span>Explore collection</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Recommendations Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-left">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div>
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-[var(--accent)] mb-1.5">
              <Star className="w-4 h-4 fill-[var(--accent)]" />
              <span>Handpicked Destinations</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-fg tracking-tight">
              Top-Rated Spots in {currentLocationLabel || 'Your Area'}
            </h2>
          </div>

          {/* Quick Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFeaturedFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                featuredFilter === 'all'
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs'
                  : 'bg-[var(--surface)] text-[var(--fg-muted)] hover:text-fg border border-[var(--border)]'
              }`}
            >
              All Top Rated
            </button>
            <button
              type="button"
              onClick={() => setFeaturedFilter('pure_veg')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                featuredFilter === 'pure_veg'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-[var(--surface)] text-[var(--fg-muted)] hover:text-fg border border-[var(--border)]'
              }`}
            >
              🌿 Pure Veg
            </button>
            <button
              type="button"
              onClick={() => setFeaturedFilter('top_rated')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                featuredFilter === 'top_rated'
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs'
                  : 'bg-[var(--surface)] text-[var(--fg-muted)] hover:text-fg border border-[var(--border)]'
              }`}
            >
              ⭐ 4.5+ Rating
            </button>
            <button
              type="button"
              onClick={() => setFeaturedFilter('budget')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                featuredFilter === 'budget'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-[var(--surface)] text-[var(--fg-muted)] hover:text-fg border border-[var(--border)]'
              }`}
            >
              💳 Budget-Friendly
            </button>

            <button
              type="button"
              onClick={() => onNavigate('discovery')}
              className="text-xs font-semibold text-[var(--accent)] hover:underline flex items-center space-x-1.5 group ml-2 cursor-pointer"
            >
              <span>View All 9,700+</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        </div>

        {loadingFeatured ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-80 rounded-3xl border border-[var(--border)] bg-[var(--surface-hover)] skeleton-shimmer" />
            ))}
          </div>
        ) : filteredFeatured.length === 0 ? (
          <div className="text-center py-12 rounded-3xl bg-[var(--surface)] border border-[var(--border)] p-8">
            <p className="text-[var(--fg-subtle)] text-sm">No restaurants match the selected filter right now.</p>
            <button
              type="button"
              onClick={() => setFeaturedFilter('all')}
              className="mt-3 px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredFeatured.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                restaurant={restaurant}
                isFavourite={favourites.includes(restaurant.id)}
                onToggleFavourite={onToggleFavourite}
                onSelect={onSelectRestaurant}
                showMatchScore={false}
              />
            ))}
          </div>
        )}
      </section>

      {/* How SmartDine Works Benefit Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-left">
        <div className="p-8 sm:p-14 rounded-3xl bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-md)] relative overflow-hidden">
          <div className="max-w-3xl mx-auto text-center mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--accent)] mb-2 block">
              Seamless Dining Experience
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-fg mb-3">
              How SmartDine Finds Your Next Great Meal
            </h2>
            <p className="text-xs sm:text-sm text-[var(--fg-muted)] leading-relaxed font-light">
              Tell us what you're craving, and we find the best nearby restaurants matching your exact preferences, budget, and dietary needs.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto mb-10">
            <div className="p-6 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border)] hover:border-[var(--accent)]/30 transition-all space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20 flex items-center justify-center font-bold text-sm">
                1
              </div>
              <h3 className="font-serif font-bold text-base text-fg">
                Tell Us What You Crave
              </h3>
              <p className="text-xs text-[var(--fg-subtle)] leading-relaxed">
                Search by specific dishes, favorite cuisines, dietary constraints (pure veg, halal, vegan), or budget tiers with text or voice.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border)] hover:border-[var(--accent)]/30 transition-all space-y-3">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-500 border border-sky-500/20 flex items-center justify-center font-bold text-sm">
                2
              </div>
              <h3 className="font-serif font-bold text-base text-fg">
                Discover Nearby Gems
              </h3>
              <p className="text-xs text-[var(--fg-subtle)] leading-relaxed">
                Explore verified places within your exact selected distance, complete with live opening status, popular dishes, and genuine ratings.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border)] hover:border-[var(--accent)]/30 transition-all space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 flex items-center justify-center font-bold text-sm">
                3
              </div>
              <h3 className="font-serif font-bold text-base text-fg">
                Reserve Your Table
              </h3>
              <p className="text-xs text-[var(--fg-subtle)] leading-relaxed">
                Book instantly with your preferred seating (rooftop, patio, window, or quiet corner) and receive an instant confirmation code.
              </p>
            </div>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-[var(--fg-subtle)]">
            <div className="flex items-center space-x-2">
              <CheckCircle className="w-4 h-4 text-emerald-500" />
              <span>Verified Restaurant Records</span>
            </div>
            <div className="flex items-center space-x-2">
              <CheckCircle className="w-4 h-4 text-emerald-500" />
              <span>Strict Dietary Compliance</span>
            </div>
            <div className="flex items-center space-x-2">
              <CheckCircle className="w-4 h-4 text-emerald-500" />
              <span>Precise Distance Bounds</span>
            </div>
            <div className="flex items-center space-x-2">
              <CheckCircle className="w-4 h-4 text-emerald-500" />
              <span>Smart Mealtime Suggestions</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
