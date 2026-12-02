import React, { useState, useEffect } from 'react';
import {
  Star,
  MapPin,
  Clock,
  Heart,
  Scale,
  ExternalLink,
  Navigation,
  Phone,
  ShieldCheck,
  ChevronLeft,
  ChevronDown,
  UtensilsCrossed,
  Info,
  Share2,
  CalendarCheck,
  CheckCircle2,
  AlertTriangle,
  X,
  Search,
  Users,
  Receipt,
  Sparkles
} from 'lucide-react';
import { Restaurant, TableReservationConfirmation, Dish } from '../types/index.js';
import { api } from '../api/client.js';
import { useCompare } from '../context/CompareContext.js';
import { RestaurantCard } from '../components/RestaurantCard.js';
import { ReviewsSection } from '../components/ReviewsSection.js';
import { ShareRestaurantModal } from '../components/ShareRestaurantModal.js';
import { BookTableModal } from '../components/BookTableModal.js';
import { ReservationToast } from '../components/ReservationToast.js';
import { SplitBillModal } from '../components/SplitBillModal.js';
import { useTheme } from '../context/ThemeContext.js';
import { HeartRating } from '../components/romantic/index.js';

interface DetailPageProps {
  restaurant: Restaurant;
  onBack: () => void;
  onSelectRestaurant: (restaurant: Restaurant) => void;
  isFavourite: boolean;
  onToggleFavourite: (id: string) => void;
  favourites: string[];
  onNavigateToLogin?: () => void;
  onNavigateToReservations?: () => void;
  onPlanWithFriends?: (restaurant: Restaurant) => void;
}

const DAYS_OF_WEEK = [
  { key: 'sunday', label: 'Sunday' },
  { key: 'monday', label: 'Monday' },
  { key: 'tuesday', label: 'Tuesday' },
  { key: 'wednesday', label: 'Wednesday' },
  { key: 'thursday', label: 'Thursday' },
  { key: 'friday', label: 'Friday' },
  { key: 'saturday', label: 'Saturday' }
] as const;

export const DetailPage: React.FC<DetailPageProps> = ({
  restaurant,
  onBack,
  onSelectRestaurant,
  isFavourite,
  onToggleFavourite,
  favourites,
  onNavigateToLogin,
  onNavigateToReservations,
  onPlanWithFriends
}) => {
  const { addToCompare, isComparing } = useCompare();
  const { resolvedTheme } = useTheme();
  const [currentRestaurant, setCurrentRestaurant] = useState<Restaurant>(restaurant);
  const [activePhoto, setActivePhoto] = useState(0);
  const [similarList, setSimilarList] = useState<Restaurant[]>([]);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);
  const [activeReservation, setActiveReservation] = useState<TableReservationConfirmation | null>(null);
  const [toastReservation, setToastReservation] = useState<TableReservationConfirmation | null>(null);
  const [bookingAlert, setBookingAlert] = useState<{ title: string; message: string } | null>(null);
  const [menuDishes, setMenuDishes] = useState<Dish[]>([]);
  const [menuSearch, setMenuSearch] = useState<string>('');
  const [selectedMenuCategory, setSelectedMenuCategory] = useState<string>('all');
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [showAllHours, setShowAllHours] = useState(false);
  const [activeSection, setActiveSection] = useState<'menu' | 'overview' | 'dietary' | 'reviews' | 'similar'>('menu');
  const comparing = isComparing(currentRestaurant.id);

  useEffect(() => {
    api.getRestaurantMenu(currentRestaurant.id).then((dishes) => {
      setMenuDishes(dishes);
    }).catch(() => {});
  }, [currentRestaurant.id]);

  useEffect(() => {
    setCurrentRestaurant(restaurant);
    setActivePhoto(0);
  }, [restaurant]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.history) {
      const url = new URL(window.location.href);
      url.searchParams.set('restaurantId', currentRestaurant.id);
      window.history.replaceState({}, '', url.toString());
    }
  }, [currentRestaurant.id]);

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history) {
      const url = new URL(window.location.href);
      url.searchParams.delete('restaurantId');
      window.history.replaceState({}, '', url.toString());
    }
    onBack();
  };

  useEffect(() => {
    async function loadSimilar() {
      try {
        const res = await api.searchRestaurants({
          cuisines: currentRestaurant.cuisines.slice(0, 1),
          limit: 3
        });
        setSimilarList(res.restaurants.filter((r) => r.id !== currentRestaurant.id));
      } catch (e) {
        console.error('Failed to load similar restaurants', e);
      }
    }
    loadSimilar();
  }, [currentRestaurant.id]);

  const handleDirections = () => {
    const url = currentRestaurant.googleMapsUri || `https://www.google.com/maps/dir/?api=1&destination=${currentRestaurant.latitude},${currentRestaurant.longitude}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const photos = restaurant.photos.length > 0 ? restaurant.photos : [
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80'
  ];

  // Calculate day and hours
  const currentDayIndex = new Date().getDay();
  const currentDayInfo = DAYS_OF_WEEK[currentDayIndex];
  const todayHoursRaw = (currentRestaurant.openingHours as any)?.[currentDayInfo.key] || currentRestaurant.openingHours?.monday || '';
  const isUnverifiedHours = !todayHoursRaw || todayHoursRaw.toLowerCase().includes('unverified');
  const displayTodayHours = isUnverifiedHours ? 'Hours may vary' : todayHoursRaw;

  // Compile verified dietary tags (clean, positive list only)
  const verifiedDietary = [
    currentRestaurant.dietary?.pureVeg ? { label: '100% Pure Vegetarian Premises', tag: 'Pure Veg', color: 'emerald' } : null,
    currentRestaurant.dietary?.jain ? { label: 'Jain Food (No Onion/Garlic Available)', tag: 'Jain Friendly', color: 'purple' } : null,
    currentRestaurant.dietary?.halal ? { label: 'Halal Certified Food Prepared', tag: 'Halal Certified', color: 'teal' } : null,
    currentRestaurant.dietary?.vegan ? { label: 'Vegan Options Available', tag: 'Vegan Options', color: 'lime' } : null,
    currentRestaurant.dietary?.glutenFree ? { label: 'Gluten-Free Options Available', tag: 'Gluten-Free', color: 'amber' } : null,
    currentRestaurant.dietary?.nutFree ? { label: 'Nut-Free Kitchen Options', tag: 'Nut-Free', color: 'orange' } : null,
  ].filter(Boolean);

  return (
    <div className="space-y-6 text-left pb-16">
      {/* Top Navigation & Utility Bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <button
          onClick={handleBack}
          className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)] hover:border-[var(--accent)] text-xs font-semibold hover:bg-[var(--surface-hover)] active:scale-95 transition-all shadow-xs cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4 text-[var(--accent)]" />
          <span>Back to Explore</span>
        </button>

        <div className="flex items-center space-x-2 flex-wrap">
          {onPlanWithFriends && (
            <button
              onClick={() => onPlanWithFriends(currentRestaurant)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all bg-orange-600/10 hover:bg-orange-600/20 text-orange-600 dark:text-orange-300 border border-orange-500/30 active:scale-95 cursor-pointer shadow-xs"
              title="Start a group plan with friends for this restaurant"
            >
              <Users className="w-3.5 h-3.5 text-orange-500" />
              <span className="hidden sm:inline">Plan with Friends</span>
              <span className="sm:hidden">Plan</span>
            </button>
          )}

          <button
            onClick={() => setIsSplitModalOpen(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 active:scale-95 cursor-pointer shadow-xs"
            title="Estimate split bill with diners"
          >
            <Receipt className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden sm:inline">Split Bill</span>
            <span className="sm:hidden">Split</span>
          </button>

          <button
            onClick={() => addToCompare(restaurant)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all active:scale-95 cursor-pointer shadow-xs ${
              comparing
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold'
                : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)] hover:bg-[var(--surface-hover)]'
            }`}
            title={comparing ? 'Remove from comparison' : 'Compare restaurant'}
          >
            <Scale className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{comparing ? 'In Comparison' : 'Compare'}</span>
            <span className="sm:hidden">Compare</span>
          </button>

          <button
            onClick={() => setIsShareModalOpen(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)] hover:bg-[var(--surface-hover)] hover:border-[var(--accent)]/50 active:scale-95 cursor-pointer shadow-xs"
            title="Share this restaurant recommendation with friends"
          >
            <Share2 className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span className="hidden sm:inline">Share</span>
          </button>

          <button
            onClick={() => onToggleFavourite(restaurant.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all active:scale-95 cursor-pointer shadow-xs ${
              isFavourite
                ? 'bg-rose-600 text-white shadow-rose-600/30'
                : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)] hover:bg-[var(--surface-hover)]'
            }`}
            title={isFavourite ? 'Saved in favourites' : 'Save to favourites'}
          >
            <Heart className={`w-3.5 h-3.5 ${isFavourite ? 'fill-current' : ''}`} />
            <span>{isFavourite ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </div>

      {/* Booking Alert Banner */}
      {bookingAlert && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-950/80 border border-rose-500/50 text-rose-200 shadow-xl flex items-start justify-between gap-3 animate-fade-in"
        >
          <div className="flex items-start space-x-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-serif font-bold text-sm text-white">{bookingAlert.title}</h4>
              <p className="text-xs text-rose-200/90 leading-relaxed">{bookingAlert.message}</p>
              <p className="text-[11px] text-[var(--fg-subtle)]">
                Direct Venue Phone: <strong className="text-amber-400 font-mono">{restaurant.phone}</strong> · You can retry with an alternative time slot or party size.
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2 shrink-0">
            <button
              onClick={() => {
                setBookingAlert(null);
                setIsBookModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-rose-900/60 hover:bg-rose-800 text-rose-200 text-xs font-semibold border border-rose-700/60 transition-colors cursor-pointer"
            >
              Retry
            </button>
            <button
              onClick={() => setBookingAlert(null)}
              className="p-1.5 rounded-lg text-rose-400 hover:text-white hover:bg-rose-900/40 transition-colors cursor-pointer"
              aria-label="Dismiss alert"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Active Table Reservation Confirmed Banner */}
      {activeReservation && (
        <div className="p-5 rounded-3xl bg-[var(--surface)] border-2 border-emerald-500/60 shadow-xl space-y-3 animate-fade-in">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center space-x-2.5 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span className="font-serif font-bold text-base text-[var(--fg)]">Table Reservation Confirmed!</span>
              <span className="px-2.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                Guaranteed Table
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold">
                Code: {activeReservation.confirmationCode}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs py-3 border-y border-[var(--border)] text-[var(--fg-muted)]">
            <div>
              <span className="text-[10px] text-[var(--fg-subtle)] block uppercase font-medium">Date</span>
              <strong className="text-[var(--fg)] text-xs">{activeReservation.date}</strong>
            </div>
            <div>
              <span className="text-[10px] text-[var(--fg-subtle)] block uppercase font-medium">Reserved Time</span>
              <strong className="text-[var(--fg)] text-xs">{activeReservation.timeSlot}</strong>
            </div>
            <div>
              <span className="text-[10px] text-[var(--fg-subtle)] block uppercase font-medium">Party Size</span>
              <strong className="text-[var(--fg)] text-xs">{activeReservation.partySize} {activeReservation.partySize === 1 ? 'Guest' : 'Guests'}</strong>
            </div>
            <div>
              <span className="text-[10px] text-[var(--fg-subtle)] block uppercase font-medium">Table Assignment</span>
              <strong className="text-[var(--fg)] text-xs">{activeReservation.tableNumber}</strong>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[var(--fg-subtle)]">
            <span>
              Guest: <strong className="text-[var(--fg)]">{activeReservation.guestName}</strong>
              {activeReservation.guestPhone && ` (${activeReservation.guestPhone})`}
              {' · '}{activeReservation.instructions}
            </span>
            <div className="flex items-center space-x-3 shrink-0">
              {onNavigateToReservations && (
                <>
                  <button
                    onClick={onNavigateToReservations}
                    className="text-emerald-600 dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
                  >
                    View All Reservations
                  </button>
                  <span className="text-[var(--border)]">·</span>
                </>
              )}
              <button
                onClick={() => {
                  setBookingAlert(null);
                  setIsBookModalOpen(true);
                }}
                className="text-amber-500 hover:underline font-semibold cursor-pointer"
              >
                Book Another Table
              </button>
              <span className="text-[var(--border)]">·</span>
              <button
                onClick={async () => {
                  if (window.confirm('Are you sure you want to cancel your table reservation?')) {
                    try {
                      const targetId = activeReservation.reservationId || (activeReservation as any).id || activeReservation.confirmationCode;
                      await api.cancelReservation(targetId);
                    } catch (e) {
                      console.warn('Backend cancel failed, clearing locally:', e);
                    }
                    setActiveReservation(null);
                    setToastReservation(null);
                  }
                }}
                className="text-rose-500 hover:underline font-medium cursor-pointer"
              >
                Cancel Reservation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modern Hero Showcase (Side-by-Side on Desktop, Responsive on Mobile) */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-5 sm:p-6 shadow-[var(--shadow-sm)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Food & Ambience Photo Showcase (7 cols) */}
          <div className="lg:col-span-7 space-y-3">
            <div
              onClick={() => setIsLightboxOpen(true)}
              className="relative h-72 sm:h-80 md:h-[380px] w-full rounded-2xl overflow-hidden bg-[var(--surface-hover)] border border-[var(--border)] group cursor-pointer shadow-inner"
            >
              <img
                src={photos[activePhoto]}
                alt={restaurant.name}
                className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 pointer-events-none" />

              {/* Status Badges Overlay at Top Left of Photo */}
              <div className="absolute top-3 left-3 flex flex-wrap gap-2 z-10">
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold backdrop-blur-md bg-black/60 border border-amber-500/50 text-amber-400 flex items-center gap-1 shadow-sm">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified Partner
                </span>
                <span className={`px-2.5 py-1 rounded-lg text-xs font-semibold backdrop-blur-md flex items-center gap-1.5 shadow-sm ${
                  restaurant.openingHours?.isOpenNow
                    ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/50'
                    : 'bg-black/70 text-stone-200 border border-white/20'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${restaurant.openingHours?.isOpenNow ? 'bg-emerald-400 animate-pulse' : 'bg-stone-400'}`} />
                  {restaurant.openingHours?.isOpenNow ? 'Open Now' : 'Closed'}
                </span>
                {restaurant.dietary?.pureVeg && (
                  <span className="px-2.5 py-1 rounded-lg text-xs font-bold backdrop-blur-md bg-emerald-950/80 text-emerald-300 border border-emerald-500/50 shadow-sm">
                    🌿 100% Pure Veg
                  </span>
                )}
              </div>

              {/* Lightbox Badge at Bottom Right */}
              <div className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-black/80 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg group-hover:bg-black/95 transition-colors">
                <span>View all {photos.length} Photos</span>
              </div>

              {photos.length > 1 && (
                <div className="absolute bottom-3 left-3 px-3 py-1 rounded-lg bg-black/60 backdrop-blur-sm text-white/90 text-xs font-medium">
                  Photo {activePhoto + 1} of {photos.length}
                </div>
              )}
            </div>

            {/* Thumbnail Strip */}
            {photos.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-none">
                {photos.map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActivePhoto(idx)}
                    className={`w-20 h-14 sm:w-24 sm:h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                      activePhoto === idx
                        ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/30 scale-102'
                        : 'border-[var(--border)] opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={p} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Restaurant Identity, Key Details & Booking Hub (5 cols) */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              {/* Title & Rating */}
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--fg)] tracking-tight">
                    {currentRestaurant.name}
                  </h1>
                  {currentRestaurant.tagline && (
                    <p className="text-xs sm:text-sm text-[var(--fg-muted)] italic leading-relaxed">
                      &ldquo;{currentRestaurant.tagline}&rdquo;
                    </p>
                  )}
                </div>

                {/* Rating Badge */}
                <div className="flex flex-col items-end shrink-0">
                  <div className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl ${
                    resolvedTheme === 'romantic'
                      ? 'bg-rose-500/15 border border-rose-500/30 text-rose-300'
                      : 'bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300'
                  }`}>
                    {resolvedTheme === 'romantic' ? (
                      <HeartRating value={currentRestaurant.rating} size={15} showValue={false} />
                    ) : (
                      <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                    )}
                    <span className="text-sm font-bold font-mono">
                      {currentRestaurant.rating.toFixed(1)}
                    </span>
                  </div>
                  <span className="text-[10px] text-[var(--fg-subtle)] font-medium mt-1">
                    {currentRestaurant.reviewCount.toLocaleString()} reviews
                  </span>
                </div>
              </div>

              {/* Key Quick Facts Grid */}
              <div className="p-3.5 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border)] space-y-2.5 text-xs text-[var(--fg-muted)]">
                <div className="flex items-start gap-2">
                  <UtensilsCrossed className="w-3.5 h-3.5 text-[var(--accent)] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-medium text-[var(--fg)]">Cuisines: </span>
                    <span>{currentRestaurant.cuisines.join(' • ')}</span>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <span className="font-bold text-amber-500 shrink-0 text-xs">₹</span>
                  <div>
                    <span className="font-medium text-[var(--fg)]">Cost: </span>
                    <strong className="text-[var(--fg)]">{restaurant.priceRange}</strong>
                    <span className="text-[var(--fg-subtle)]"> (Approx {restaurant.currency}{restaurant.approxCostForTwo} for two)</span>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-medium text-[var(--fg)]">Area: </span>
                    <span>{restaurant.neighborhood}, {restaurant.city}</span>
                    {restaurant.distanceKm !== undefined && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold ml-1">
                        ({restaurant.distanceKm} km away)
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Clock className="w-3.5 h-3.5 text-blue-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-medium text-[var(--fg)]">Today ({currentDayInfo.label}): </span>
                    <span className="font-mono text-[11px]">{displayTodayHours}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions Section */}
            <div className="space-y-2.5 pt-2">
              {/* Primary Action Button */}
              <button
                onClick={() => {
                  setBookingAlert(null);
                  setIsBookModalOpen(true);
                }}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-orange-600 hover:from-amber-400 hover:via-amber-500 hover:to-orange-500 active:scale-[0.98] text-stone-950 font-bold text-sm shadow-lg shadow-amber-600/25 transition-all flex items-center justify-center space-x-2 cursor-pointer group"
              >
                <CalendarCheck className="w-4 h-4 text-stone-950 group-hover:scale-110 transition-transform" />
                <span>Reserve Table</span>
                <span className="text-[10px] font-normal text-stone-950/80 bg-black/10 px-2 py-0.5 rounded-full ml-1">
                  Guaranteed Seating
                </span>
              </button>

              {/* Secondary Utility Actions */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={handleDirections}
                  className="py-2.5 px-2 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] active:scale-95 text-[var(--fg)] font-semibold text-xs border border-[var(--border)] hover:border-[var(--accent)]/40 transition-all flex items-center justify-center space-x-1.5 cursor-pointer shadow-xs"
                  title="Open in Google Maps"
                >
                  <Navigation className="w-3.5 h-3.5 text-amber-500" />
                  <span>Directions</span>
                </button>

                <a
                  href={`tel:${restaurant.phone.replace(/[^0-9+]/g, '')}`}
                  className="py-2.5 px-2 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] active:scale-95 text-[var(--fg)] font-semibold text-xs border border-[var(--border)] hover:border-[var(--accent)]/40 transition-all flex items-center justify-center space-x-1.5 cursor-pointer shadow-xs"
                  title={`Call ${restaurant.phone}`}
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Call Venue</span>
                </a>

                <button
                  onClick={() => {
                    const el = document.getElementById('section-menu');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="py-2.5 px-2 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] active:scale-95 text-[var(--fg)] font-semibold text-xs border border-[var(--border)] hover:border-[var(--accent)]/40 transition-all flex items-center justify-center space-x-1.5 cursor-pointer shadow-xs"
                  title="Jump to menu"
                >
                  <UtensilsCrossed className="w-3.5 h-3.5 text-orange-500" />
                  <span>Menu</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Clean Section Navigation Tabs */}
      <div className="sticky top-16 z-20 bg-[var(--surface)]/95 backdrop-blur-md border border-[var(--border)] rounded-2xl p-1.5 flex items-center justify-between gap-2 shadow-xs overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          {[
            { id: 'menu', label: 'Menu & Prices' },
            { id: 'overview', label: 'Overview & Ambience' },
            { id: 'dietary', label: 'Dietary & Safety' },
            { id: 'reviews', label: `Reviews (${currentRestaurant.reviewCount})` },
            { id: 'similar', label: 'Similar Spots' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveSection(tab.id as any);
                const el = document.getElementById(`section-${tab.id}`);
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeSection === tab.id
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => {
            setBookingAlert(null);
            setIsBookModalOpen(true);
          }}
          className="hidden md:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-bold text-xs shadow-xs hover:opacity-95 cursor-pointer shrink-0"
        >
          <CalendarCheck className="w-3.5 h-3.5 text-stone-950" />
          <span>Book Table</span>
        </button>
      </div>

      {/* Section 1: Interactive Restaurant Menu (Prominent First Tab) */}
      <div id="section-menu" className="p-6 sm:p-7 rounded-3xl bg-[var(--surface)] border border-[var(--border)] space-y-5 shadow-[var(--shadow-sm)] scroll-mt-28">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
          <div>
            <div className="flex items-center gap-2">
              <UtensilsCrossed className="w-5 h-5 text-amber-500" />
              <h3 className="font-serif font-bold text-lg text-[var(--fg)]">Restaurant Menu</h3>
            </div>
            <p className="text-xs text-[var(--fg-muted)]">
              Explore authentic dishes, verified prices, and chef recommendations
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <input
              type="text"
              placeholder="Search in menu..."
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--bg-elevated)]/80 border border-[var(--border)] text-xs text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--accent)] transition-colors"
            />
            <Search className="w-3.5 h-3.5 text-[var(--fg-subtle)] absolute left-3 top-2.5 pointer-events-none" />
          </div>
        </div>

        {/* Menu Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
          {['all', 'starter', 'main', 'dessert', 'beverage', 'special'].map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedMenuCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full capitalize font-semibold transition-all cursor-pointer shrink-0 ${
                selectedMenuCategory === cat
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold shadow-xs'
                  : 'bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border)]'
              }`}
            >
              {cat === 'all' ? 'All Items' : cat === 'main' ? 'Mains' : cat}
            </button>
          ))}
        </div>

        {/* Menu Items Grid */}
        {(() => {
          const rawItems = menuDishes.length > 0
            ? menuDishes
            : (currentRestaurant.popularDishes || []).map((p: any, idx: number) => ({
                id: p.id || `dish-${currentRestaurant.id}-${idx}`,
                restaurantId: currentRestaurant.id,
                name: p.name,
                aliases: [],
                description: p.description,
                price: p.price,
                currency: '₹',
                category: p.category || (idx === 0 ? 'main' : 'starter'),
                isVeg: currentRestaurant.dietary.pureVeg || (p.dietary && p.dietary.includes('veg')),
                dietaryTags: p.dietary || [],
                photoUrl: currentRestaurant.photos?.[idx % currentRestaurant.photos.length],
                isSignature: idx === 0,
                mentionsCount: 2,
                popularityScore: 70,
                guestsLoveThis: p.isPopular || idx === 0
              }));

          const filtered = rawItems.filter((item) => {
            const matchesCategory = selectedMenuCategory === 'all' || item.category === selectedMenuCategory;
            const matchesSearch = !menuSearch.trim() ||
              item.name.toLowerCase().includes(menuSearch.toLowerCase()) ||
              item.description.toLowerCase().includes(menuSearch.toLowerCase());
            return matchesCategory && matchesSearch;
          });

          if (filtered.length === 0) {
            return (
              <div className="p-8 text-center bg-[var(--surface-hover)] rounded-2xl border border-[var(--border)] text-[var(--fg-subtle)] text-xs">
                No menu items found matching &ldquo;{menuSearch}&rdquo;.
              </div>
            );
          }

          return (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border)] hover:border-[var(--accent)]/40 transition-all flex gap-3.5 shadow-xs"
                >
                  {item.photoUrl && (
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-[var(--bg-elevated)] shrink-0 border border-[var(--border)]">
                      <img
                        src={item.photoUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=400&q=80';
                        }}
                      />
                    </div>
                  )}

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`w-3.5 h-3.5 rounded-xs border flex items-center justify-center p-0.5 shrink-0 ${
                              item.isVeg ? 'border-emerald-500' : 'border-rose-500'
                            }`}
                            title={item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${item.isVeg ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                          </span>
                          <span className="font-semibold text-xs sm:text-sm text-[var(--fg)] truncate">
                            {item.name}
                          </span>
                          {item.guestsLoveThis && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                              Popular
                            </span>
                          )}
                          {item.isSignature && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-orange-500/15 text-orange-600 dark:text-orange-300 border border-orange-500/30">
                              Chef&apos;s Special
                            </span>
                          )}
                        </div>
                        <span className="font-mono font-bold text-[var(--accent)] text-xs sm:text-sm shrink-0">
                          ₹{item.price}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--fg-muted)] line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    {item.dietaryTags && item.dietaryTags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {item.dietaryTags.map((d: string) => (
                          <span
                            key={d}
                            className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-[var(--surface)] text-[var(--fg-subtle)] border border-[var(--border)]"
                          >
                            {d}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          );
        })()}
      </div>

      {/* Section 2: Overview & Ambience */}
      <div id="section-overview" className="grid grid-cols-1 lg:grid-cols-3 gap-6 scroll-mt-28">
        <div className="lg:col-span-2 space-y-6">
          {/* About & Atmosphere */}
          <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--border)] space-y-4">
            <h3 className="font-serif font-bold text-base text-[var(--fg)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent)]" />
              <span>About {currentRestaurant.name}</span>
            </h3>
            <p className="text-xs sm:text-sm text-[var(--fg-muted)] leading-relaxed">
              {currentRestaurant.description ||
                `${currentRestaurant.name} offers an authentic culinary experience in ${currentRestaurant.neighborhood}, serving delicious ${currentRestaurant.cuisines.join(', ')} prepared with fresh local ingredients and signature culinary traditions.`}
            </p>

            {/* Ambience & Atmosphere Tags */}
            {currentRestaurant.ambience && currentRestaurant.ambience.length > 0 && (
              <div className="pt-2 border-t border-[var(--border)]">
                <span className="text-[11px] font-semibold text-[var(--fg-subtle)] block uppercase mb-2">
                  Ambience & Highlights
                </span>
                <div className="flex flex-wrap gap-2">
                  {currentRestaurant.ambience.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-xl text-xs font-medium bg-[var(--surface-hover)] text-[var(--fg-muted)] border border-[var(--border)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Quick Dietary Highlights Summary */}
          <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-base text-[var(--fg)] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>Dietary Highlights</span>
              </h3>
              <button
                onClick={() => {
                  const el = document.getElementById('section-dietary');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="text-xs text-[var(--accent)] hover:underline font-medium cursor-pointer"
              >
                View full details
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {verifiedDietary.length > 0 ? (
                verifiedDietary.map((item, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5"
                  >
                    <span>✓</span>
                    <span>{item?.tag}</span>
                  </span>
                ))
              ) : (
                <span className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[var(--surface-hover)] text-[var(--fg-muted)] border border-[var(--border)]">
                  Standard multi-cuisine dining options
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Operating Hours & Location Card */}
        <div className="space-y-6">
          {/* Operating Hours Card */}
          <div className="p-5 sm:p-6 rounded-3xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 text-amber-500" />
                <span className="font-serif font-bold text-sm text-[var(--fg)]">Operating Hours</span>
              </div>
              <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
                restaurant.openingHours?.isOpenNow
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/15 text-rose-500'
              }`}>
                {restaurant.openingHours?.isOpenNow ? 'Open Now' : 'Closed'}
              </span>
            </div>

            <div className="text-xs text-[var(--fg-muted)]">
              <div className="flex justify-between items-center py-1">
                <span className="font-semibold text-[var(--fg)] capitalize">Today ({currentDayInfo.label}):</span>
                <span className="font-mono text-xs">{displayTodayHours}</span>
              </div>
            </div>

            <button
              onClick={() => setShowAllHours(!showAllHours)}
              className="text-xs text-[var(--accent)] hover:underline font-medium flex items-center gap-1 cursor-pointer"
            >
              <span>{showAllHours ? 'Hide weekly schedule' : 'View full weekly schedule'}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAllHours ? 'rotate-180' : ''}`} />
            </button>

            {showAllHours && (
              <div className="pt-2 border-t border-[var(--border)] space-y-1.5 text-xs text-[var(--fg-muted)] animate-fade-in">
                {DAYS_OF_WEEK.map(({ key, label }) => {
                  const isToday = key === currentDayInfo.key;
                  const hours = (restaurant.openingHours as any)?.[key] || '11:00 AM - 11:00 PM';
                  return (
                    <div
                      key={key}
                      className={`flex justify-between items-center py-1 px-2 rounded-lg ${
                        isToday ? 'bg-[var(--accent)]/10 font-bold text-[var(--accent)]' : ''
                      }`}
                    >
                      <span>{label}</span>
                      <span className="font-mono text-[11px]">{hours}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Location & Contact Card */}
          <div className="p-5 sm:p-6 rounded-3xl bg-[var(--surface)] border border-[var(--border)] space-y-3">
            <div className="flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-amber-500" />
              <span className="font-serif font-bold text-sm text-[var(--fg)]">Location & Contact</span>
            </div>

            <div className="text-xs text-[var(--fg-muted)] space-y-2">
              <div>
                <p className="font-medium text-[var(--fg)]">{restaurant.address}</p>
                <p className="text-[11px] text-[var(--fg-subtle)]">
                  {restaurant.neighborhood}, {restaurant.city}, {restaurant.country}
                  {restaurant.distanceKm !== undefined && ` • ${restaurant.distanceKm} km from you`}
                </p>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-[var(--border)]">
                <span className="text-[var(--fg-subtle)]">Phone:</span>
                <a
                  href={`tel:${restaurant.phone.replace(/[^0-9+]/g, '')}`}
                  className="font-mono font-medium text-[var(--fg)] hover:text-[var(--accent)] transition-colors"
                >
                  {restaurant.phone}
                </a>
              </div>

              {restaurant.website && (
                <div className="flex items-center justify-between">
                  <span className="text-[var(--fg-subtle)]">Website:</span>
                  <a
                    href={restaurant.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[var(--accent)] hover:underline inline-flex items-center gap-1 font-medium"
                  >
                    <span>Visit website</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>

            <button
              onClick={handleDirections}
              className="w-full py-2.5 px-3 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--fg)] font-semibold text-xs border border-[var(--border)] transition-all flex items-center justify-center space-x-1.5 cursor-pointer shadow-xs"
            >
              <Navigation className="w-3.5 h-3.5 text-amber-500" />
              <span>Get Turn-by-Turn Directions</span>
            </button>
          </div>
        </div>
      </div>

      {/* Section 3: Dietary & Safety Details */}
      <div id="section-dietary" className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--border)] space-y-4 scroll-mt-28">
        <div className="flex items-center space-x-2">
          <ShieldCheck className="w-5 h-5 text-emerald-500" />
          <h3 className="font-serif font-bold text-base text-[var(--fg)]">
            Dietary Standards & Allergen Details
          </h3>
        </div>
        <p className="text-xs text-[var(--fg-muted)]">
          Kitchen safety standards, vegetarian certifications, and dietary availability verified for {currentRestaurant.name}:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { label: 'Pure Veg Premises', status: currentRestaurant.dietary.pureVeg, desc: 'Entire restaurant is exclusively vegetarian' },
            { label: 'Jain Options', status: currentRestaurant.dietary.jain, desc: 'Dishes prepared without onion or garlic' },
            { label: 'Halal Certified', status: currentRestaurant.dietary.halal, desc: 'Halal certified kitchen and meat sourcing' },
            { label: 'Vegan Friendly', status: currentRestaurant.dietary.vegan, desc: 'Dairy-free plant-based options available' },
            { label: 'Gluten-Free Options', status: currentRestaurant.dietary.glutenFree, desc: 'Kitchen accommodates gluten-sensitive diners' },
            { label: 'Nut-Free Kitchen Options', status: currentRestaurant.dietary.nutFree, desc: 'Nut-free meal preparation available' }
          ].map((item, idx) => (
            <div
              key={idx}
              className={`p-4 rounded-2xl border flex items-start gap-3 transition-all ${
                item.status
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-[var(--surface-hover)]/60 border-[var(--border)] text-[var(--fg-muted)]'
              }`}
            >
              <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold ${
                item.status ? 'bg-emerald-500 text-white' : 'bg-[var(--border)] text-[var(--fg-subtle)]'
              }`}>
                {item.status ? '✓' : '—'}
              </span>
              <div>
                <div className="text-xs font-bold text-[var(--fg)]">{item.label}</div>
                <div className="text-[11px] text-[var(--fg-subtle)] leading-relaxed">{item.desc}</div>
                <div className="text-[10px] font-semibold mt-1">
                  {item.status ? (
                    <span className="text-emerald-600 dark:text-emerald-400">Verified Available</span>
                  ) : (
                    <span className="text-[var(--fg-subtle)]">Not explicitly certified</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {currentRestaurant.dietary.unsupportedNotes && (
          <div className="p-3.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg-muted)] text-xs flex items-start space-x-2.5">
            <Info className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed">
              <strong className="text-amber-500 font-semibold">Catalog Kitchen Notes:</strong> {currentRestaurant.dietary.unsupportedNotes}
            </p>
          </div>
        )}
      </div>

      {/* Section 4: Reviews */}
      <div id="section-reviews" className="scroll-mt-28">
        <ReviewsSection
          restaurant={currentRestaurant}
          onReviewUpdated={(updated) => {
            setCurrentRestaurant(updated);
          }}
        />
      </div>

      {/* Section 5: Similar Restaurants */}
      {similarList.length > 0 && (
        <div id="section-similar" className="space-y-4 pt-6 border-t border-[var(--border)] scroll-mt-28">
          <h3 className="font-serif font-bold text-lg text-[var(--fg)]">Similar Dining Alternatives</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {similarList.map((sim) => (
              <RestaurantCard
                key={sim.id}
                restaurant={sim}
                isFavourite={favourites.includes(sim.id)}
                onToggleFavourite={onToggleFavourite}
                onSelect={onSelectRestaurant}
                showMatchScore={false}
              />
            ))}
          </div>
        </div>
      )}

      {/* Photo Lightbox Modal */}
      {isLightboxOpen && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <button
            onClick={() => setIsLightboxOpen(false)}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Close Lightbox"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="relative max-w-4xl max-h-[85vh] w-full flex flex-col items-center">
            <img
              src={photos[activePhoto]}
              alt={currentRestaurant.name}
              className="max-h-[75vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl"
            />
            <div className="mt-4 flex items-center justify-between w-full text-white text-xs px-2">
              <span className="font-medium">{currentRestaurant.name} — Photo {activePhoto + 1} of {photos.length}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActivePhoto((p) => (p > 0 ? p - 1 : photos.length - 1))}
                  className="px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer font-medium"
                >
                  Prev
                </button>
                <button
                  onClick={() => setActivePhoto((p) => (p < photos.length - 1 ? p + 1 : 0))}
                  className="px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer font-medium"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Sticky Reservation Bar */}
      <div className="md:hidden fixed bottom-16 left-0 right-0 p-3 bg-[var(--surface)]/95 backdrop-blur-md border-t border-[var(--border)] z-30 flex items-center justify-between gap-3 shadow-lg">
        <div className="min-w-0">
          <span className="text-[10px] uppercase font-bold text-[var(--accent)] block truncate">
            {currentRestaurant.priceRange} · {currentRestaurant.openingHours.isOpenNow ? '🟢 Open Now' : '🔴 Closed'}
          </span>
          <span className="text-xs font-bold text-[var(--fg)] truncate block max-w-[180px]">
            {currentRestaurant.name}
          </span>
        </div>
        <button
          onClick={() => {
            setBookingAlert(null);
            setIsBookModalOpen(true);
          }}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 active:scale-95 text-stone-950 font-bold text-xs shadow-md shadow-amber-500/25 flex items-center space-x-1.5 cursor-pointer shrink-0"
        >
          <CalendarCheck className="w-3.5 h-3.5 text-stone-950" />
          <span>Reserve Table</span>
        </button>
      </div>

      <ShareRestaurantModal
        restaurant={currentRestaurant}
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
      />

      <BookTableModal
        restaurant={currentRestaurant}
        isOpen={isBookModalOpen}
        onClose={() => setIsBookModalOpen(false)}
        onNavigateToLogin={onNavigateToLogin}
        onSuccess={(confirmation) => {
          setActiveReservation(confirmation);
          setToastReservation(confirmation);
          setBookingAlert(null);
        }}
        onError={(err) => {
          setBookingAlert({
            title: 'Reservation Request Could Not Be Completed',
            message: err
          });
        }}
      />

      <ReservationToast
        reservation={toastReservation}
        onClose={() => setToastReservation(null)}
      />

      <SplitBillModal
        isOpen={isSplitModalOpen}
        onClose={() => setIsSplitModalOpen(false)}
        restaurant={currentRestaurant}
      />
    </div>
  );
};
