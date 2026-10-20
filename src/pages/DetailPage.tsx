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
  UtensilsCrossed,
  Info,
  Share2,
  CalendarCheck,
  CheckCircle2,
  AlertTriangle,
  X
} from 'lucide-react';
import { Restaurant, TableReservationConfirmation } from '../types/index.js';
import { api } from '../api/client.js';
import { useCompare } from '../context/CompareContext.js';
import { RestaurantCard } from '../components/RestaurantCard.js';
import { ReviewsSection } from '../components/ReviewsSection.js';
import { ShareRestaurantModal } from '../components/ShareRestaurantModal.js';
import { BookTableModal } from '../components/BookTableModal.js';
import { ReservationToast } from '../components/ReservationToast.js';

interface DetailPageProps {
  restaurant: Restaurant;
  onBack: () => void;
  onSelectRestaurant: (restaurant: Restaurant) => void;
  isFavourite: boolean;
  onToggleFavourite: (id: string) => void;
  favourites: string[];
  onNavigateToLogin?: () => void;
}

export const DetailPage: React.FC<DetailPageProps> = ({
  restaurant,
  onBack,
  onSelectRestaurant,
  isFavourite,
  onToggleFavourite,
  favourites,
  onNavigateToLogin
}) => {
  const { addToCompare, isComparing } = useCompare();
  const [currentRestaurant, setCurrentRestaurant] = useState<Restaurant>(restaurant);
  const [activePhoto, setActivePhoto] = useState(0);
  const [similarList, setSimilarList] = useState<Restaurant[]>([]);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);
  const [activeReservation, setActiveReservation] = useState<TableReservationConfirmation | null>(null);
  const [toastReservation, setToastReservation] = useState<TableReservationConfirmation | null>(null);
  const [bookingAlert, setBookingAlert] = useState<{ title: string; message: string } | null>(null);
  const comparing = isComparing(currentRestaurant.id);

  useEffect(() => {
    setCurrentRestaurant(restaurant);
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
    const url = `https://www.google.com/maps/dir/?api=1&destination=${restaurant.latitude},${restaurant.longitude}`;
    window.open(url, '_blank');
  };

  const photos = restaurant.photos.length > 0 ? restaurant.photos : [
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80'
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex items-center justify-between">
        <button
          onClick={handleBack}
          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-300 hover:text-white text-xs font-medium hover:bg-stone-850 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to Results</span>
        </button>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => {
              setBookingAlert(null);
              setIsBookModalOpen(true);
            }}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white shadow-md shadow-orange-950/40"
            title="Book a table at this restaurant"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Book Table</span>
          </button>

          <button
            onClick={() => setIsShareModalOpen(true)}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all bg-stone-900 border border-stone-800 text-stone-200 hover:text-white hover:bg-stone-850"
            title="Share this restaurant recommendation with friends"
          >
            <Share2 className="w-3.5 h-3.5 text-amber-500" />
            <span>Share</span>
          </button>

          <button
            onClick={() => addToCompare(restaurant)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all ${
              comparing
                ? 'bg-amber-500 text-stone-950 shadow-md'
                : 'bg-stone-900 border border-stone-800 text-stone-200 hover:bg-stone-850'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>{comparing ? 'In Comparison' : 'Compare'}</span>
          </button>

          <button
            onClick={() => onToggleFavourite(restaurant.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all ${
              isFavourite
                ? 'bg-rose-600 text-white shadow-md'
                : 'bg-stone-900 border border-stone-800 text-stone-200 hover:bg-stone-850'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isFavourite ? 'fill-current' : ''}`} />
            <span>{isFavourite ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </div>

      {bookingAlert && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-950/70 border border-rose-500/50 text-rose-200 shadow-xl flex items-start justify-between gap-3 animate-fade-in"
        >
          <div className="flex items-start space-x-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-serif font-bold text-sm text-white">{bookingAlert.title}</h4>
              <p className="text-xs text-rose-200/90 leading-relaxed">{bookingAlert.message}</p>
              <p className="text-[11px] text-stone-400">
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
              className="px-3 py-1.5 rounded-xl bg-rose-900/60 hover:bg-rose-800 text-rose-200 text-xs font-semibold border border-rose-700/60 transition-colors"
            >
              Retry
            </button>
            <button
              onClick={() => setBookingAlert(null)}
              className="p-1.5 rounded-lg text-rose-400 hover:text-white hover:bg-rose-900/40 transition-colors"
              aria-label="Dismiss alert"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {activeReservation && (
        <div className="p-5 rounded-3xl bg-gradient-to-r from-emerald-950/40 via-stone-900 to-stone-900 border border-emerald-500/50 shadow-xl space-y-3 animate-fade-in">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center space-x-2.5 text-emerald-400">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span className="font-serif font-bold text-base text-white">Table Reservation Confirmed!</span>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Guaranteed Booking
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs px-3 py-1 rounded-xl bg-emerald-900/60 border border-emerald-500/40 text-emerald-300 font-bold">
                Confirmation: {activeReservation.confirmationCode}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs py-3 border-y border-stone-800/80 text-stone-300">
            <div>
              <span className="text-[10px] text-stone-500 block uppercase font-medium">Date</span>
              <strong className="text-white text-xs">{activeReservation.date}</strong>
            </div>
            <div>
              <span className="text-[10px] text-stone-500 block uppercase font-medium">Reserved Time</span>
              <strong className="text-white text-xs">{activeReservation.timeSlot}</strong>
            </div>
            <div>
              <span className="text-[10px] text-stone-500 block uppercase font-medium">Party Size</span>
              <strong className="text-white text-xs">{activeReservation.partySize} {activeReservation.partySize === 1 ? 'Guest' : 'Guests'}</strong>
            </div>
            <div>
              <span className="text-[10px] text-stone-500 block uppercase font-medium">Table Assignment</span>
              <strong className="text-white text-xs">{activeReservation.tableNumber}</strong>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-stone-400">
            <span>
              Guest: <strong className="text-stone-200">{activeReservation.guestName}</strong>
              {activeReservation.guestPhone && ` (${activeReservation.guestPhone})`}
              {' · '}{activeReservation.instructions}
            </span>
            <div className="flex items-center space-x-3 shrink-0">
              <button
                onClick={() => {
                  setBookingAlert(null);
                  setIsBookModalOpen(true);
                }}
                className="text-amber-400 hover:text-amber-300 font-semibold underline"
              >
                Book Another Table
              </button>
              <span className="text-stone-600">·</span>
              <button
                onClick={() => {
                  if (window.confirm('Are you sure you want to cancel your table reservation?')) {
                    setActiveReservation(null);
                    setToastReservation(null);
                  }
                }}
                className="text-rose-400 hover:text-rose-300 font-medium"
              >
                Cancel Reservation
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          <div className="relative h-80 sm:h-96 w-full rounded-3xl overflow-hidden bg-stone-950 border border-stone-800 shadow-xl">
            <img
              src={photos[activePhoto]}
              alt={restaurant.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute top-4 left-4 flex flex-wrap gap-2">
              <span className={`px-2.5 py-1 rounded-lg text-xs font-bold backdrop-blur-sm ${
                restaurant.source === 'live'
                  ? 'bg-emerald-950/80 border border-emerald-500/50 text-emerald-300'
                  : 'bg-stone-900/80 border border-amber-500/50 text-amber-300'
              }`}>
                {restaurant.source === 'live' ? 'GOOGLE PLACES API (NEW) LIVE' : 'VERIFIED SMARTDINE CATALOG'}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-stone-900/80 border border-stone-700 text-stone-200 text-xs font-medium backdrop-blur-sm">
                Freshness: {new Date(restaurant.retrievedAt).toLocaleDateString()} {new Date(restaurant.retrievedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>

          {photos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {photos.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => setActivePhoto(idx)}
                  className={`w-24 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                    activePhoto === idx ? 'border-amber-500 scale-105' : 'border-stone-800 opacity-60 hover:opacity-100'
                  }`}
                >
                  <img src={p} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-500">
                {currentRestaurant.cuisines.join(' • ')}
              </span>
              <div className="flex items-center space-x-1 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-lg">
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                <span className="text-xs font-bold text-amber-300">{currentRestaurant.rating.toFixed(1)}</span>
                <span className="text-[10px] text-stone-400">({currentRestaurant.reviewCount} reviews)</span>
              </div>
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white mb-2">
              {currentRestaurant.name}
            </h1>
            <p className="text-xs text-stone-300 leading-relaxed italic mb-4">
              &ldquo;{currentRestaurant.tagline}&rdquo;
            </p>

            <div className="space-y-2.5 text-xs text-stone-300 border-t border-b border-stone-800 py-4">
              <div className="flex items-start space-x-2">
                <MapPin className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-white font-medium">{restaurant.address}</p>
                  <p className="text-[11px] text-stone-400">
                    {restaurant.neighborhood}, {restaurant.city}, {restaurant.country}
                    {restaurant.distanceKm !== undefined && ` • ${restaurant.distanceKm} km from you`}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                <div className="flex items-center space-x-2">
                  {restaurant.openingHours.monday === 'Hours unverified' ? (
                    <span className="font-semibold text-stone-400">Hours unverified via external provider</span>
                  ) : (
                    <>
                      <span
                        className={`font-semibold ${
                          restaurant.openingHours.isOpenNow ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {restaurant.openingHours.isOpenNow ? 'Open Now' : 'Closed'}
                      </span>
                      <span className="text-stone-400 text-[11px]">(Mon-Sun: {restaurant.openingHours.monday})</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <UtensilsCrossed className="w-4 h-4 text-amber-500 shrink-0" />
                <span>
                  Pricing: <strong className="text-white">{restaurant.priceRange}</strong> (Approx {restaurant.currency}{restaurant.approxCostForTwo} for two)
                </span>
              </div>

              <div className="flex items-center space-x-2">
                <Phone className="w-4 h-4 text-amber-500 shrink-0" />
                <span>{restaurant.phone}</span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              onClick={() => {
                setBookingAlert(null);
                setIsBookModalOpen(true);
              }}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-600 to-orange-600 hover:from-amber-400 hover:via-amber-500 hover:to-orange-500 text-stone-950 font-bold text-sm shadow-xl shadow-amber-600/25 transition-all flex items-center justify-center space-x-2 active:scale-[0.99] group cursor-pointer"
            >
              <CalendarCheck className="w-4 h-4 text-stone-950 group-hover:scale-110 transition-transform" />
              <span>Book a Table</span>
              <span className="text-[11px] font-normal text-stone-950/80 bg-stone-950/15 px-2 py-0.5 rounded-full ml-1">
                Instant Confirm
              </span>
            </button>

            <button
              onClick={handleDirections}
              className="w-full py-2.5 px-4 rounded-xl bg-stone-850 hover:bg-stone-800 text-stone-200 font-semibold text-xs border border-stone-750 transition-colors flex items-center justify-center space-x-2"
            >
              <Navigation className="w-4 h-4 text-amber-500" />
              <span>Get Turn-by-Turn Directions</span>
            </button>
            {restaurant.website && (
              <a
                href={restaurant.website}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 px-4 rounded-xl bg-stone-850 hover:bg-stone-800 text-stone-200 font-semibold text-xs border border-stone-750 transition-colors flex items-center justify-center space-x-2"
              >
                <span>Visit Official Website</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 space-y-4">
        <div className="flex items-center space-x-2">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <h3 className="font-serif font-bold text-base text-white">
            Dietary Suitability & Allergen Verification Audit
          </h3>
        </div>
        <p className="text-xs text-stone-400">
          SmartDine AI verifies dietary suitability strictly from catalog documentation. Unknown items are explicitly identified.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {[
            { label: 'Pure Veg Premises', status: restaurant.dietary.pureVeg },
            { label: 'Non-Veg Options', status: restaurant.dietary.nonveg ?? !restaurant.dietary.pureVeg },
            { label: 'Jain (No Onion/Garlic)', status: restaurant.dietary.jain },
            { label: 'Halal Certified', status: restaurant.dietary.halal },
            { label: 'Vegan Options', status: restaurant.dietary.vegan },
            { label: 'Gluten-Free Available', status: restaurant.dietary.glutenFree },
            { label: 'Nut-Free Options', status: restaurant.dietary.nutFree }
          ].map((item, idx) => (
            <div
              key={idx}
              className={`p-3 rounded-2xl border text-center ${
                item.status
                  ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                  : 'bg-stone-850 border-stone-800 text-stone-500'
              }`}
            >
              <div className="text-base font-bold mb-0.5">{item.status ? '✓ Verified' : '✕ Unverified'}</div>
              <div className="text-[11px] font-medium">{item.label}</div>
            </div>
          ))}
        </div>

        {restaurant.dietary.unsupportedNotes && (
          <div className="p-3 rounded-xl bg-stone-850 border border-stone-800 text-stone-300 text-xs flex items-start space-x-2">
            <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed">
              <strong className="text-amber-300">Catalog Kitchen Notes:</strong> {restaurant.dietary.unsupportedNotes}
            </p>
          </div>
        )}
      </div>

      <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-serif font-bold text-base text-white">Signature Dishes & Pricing</h3>
            <p className="text-xs text-stone-400">Item-level catalog records with verified prices and dietary markers</p>
          </div>
          <span className="text-xs text-amber-500 font-semibold">{restaurant.popularDishes.length} Items Listed</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {restaurant.popularDishes.map((dish) => (
            <div
              key={dish.id}
              className="p-4 rounded-2xl bg-stone-850 border border-stone-800 hover:border-amber-500/30 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-xs sm:text-sm text-white">{dish.name}</span>
                    {dish.isPopular && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                        Popular
                      </span>
                    )}
                  </div>
                  <span className="font-mono font-bold text-amber-400 text-xs shrink-0">
                    {dish.currency}{dish.price}
                  </span>
                </div>
                <p className="text-xs text-stone-400 leading-relaxed mb-3">{dish.description}</p>
              </div>

              <div className="flex flex-wrap gap-1">
                {dish.dietary.map((d, dIdx) => (
                  <span
                    key={dIdx}
                    className="px-2 py-0.5 rounded text-[10px] font-medium bg-stone-800 text-stone-300 border border-stone-700/60"
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <ReviewsSection
        restaurant={currentRestaurant}
        onReviewUpdated={(updated) => {
          setCurrentRestaurant(updated);
        }}
      />

      {similarList.length > 0 && (
        <div className="space-y-4 pt-4 border-t border-stone-850">
          <h3 className="font-serif font-bold text-lg text-white">Similar Dining Alternatives</h3>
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
    </div>
  );
};
