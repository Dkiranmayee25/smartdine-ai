import React, { useState, useEffect } from 'react';
import {
  X,
  Star,
  MapPin,
  Calendar,
  Sparkles,
  Flame,
  ArrowRight,
  ShieldCheck,
  UtensilsCrossed,
  Loader2
} from 'lucide-react';
import { DishSearchResult, Dish, Restaurant } from '../types/index.js';
import { api } from '../api/client.js';

interface DishDetailModalProps {
  initialResult: DishSearchResult | null;
  onClose: () => void;
  onBookTable: (restaurant: Restaurant) => void;
  onSelectRestaurant: (restaurant: Restaurant) => void;
}

export const DishDetailModal: React.FC<DishDetailModalProps> = ({
  initialResult,
  onClose,
  onBookTable,
  onSelectRestaurant
}) => {
  const [details, setDetails] = useState<{
    dish: Dish;
    restaurant: Restaurant;
    similarDishes: Dish[];
    otherPlacesServing: DishSearchResult[];
  } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!initialResult) {
      setDetails(null);
      return;
    }

    setLoading(true);
    api.getDishById(initialResult.dish.id)
      .then((data) => {
        setDetails(data);
      })
      .catch(() => {
        // Fallback to initial result
        setDetails({
          dish: initialResult.dish,
          restaurant: initialResult.restaurant as unknown as Restaurant,
          similarDishes: [],
          otherPlacesServing: []
        });
      })
      .finally(() => {
        setLoading(false);
      });
  }, [initialResult]);

  if (!initialResult) return null;

  const currentDish = details ? details.dish : initialResult.dish;
  const currentRestaurant = details ? details.restaurant : (initialResult.restaurant as unknown as Restaurant);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in overflow-y-auto">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl text-fg relative my-8">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 p-2 text-[var(--fg-muted)] hover:text-white rounded-full bg-[var(--bg-elevated)]/70 hover:bg-[var(--bg-elevated)] border border-[var(--border)]/80 transition-colors cursor-pointer"
          title="Close details"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Hero Photo Header */}
        <div className="relative h-64 sm:h-72 w-full bg-[var(--bg-elevated)]">
          <img
            src={currentDish.photoUrl || 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80'}
            alt={currentDish.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-900 via-stone-900/40 to-transparent" />

          {/* Top Badges */}
          <div className="absolute top-4 left-4 flex items-center gap-2">
            <span
              className={`w-5 h-5 rounded-md border flex items-center justify-center p-0.5 shadow-lg ${
                currentDish.isVeg ? 'border-emerald-500 bg-[var(--bg-elevated)]/85' : 'border-rose-500 bg-[var(--bg-elevated)]/85'
              }`}
            >
              <span className={`w-2.5 h-2.5 rounded-full ${currentDish.isVeg ? 'bg-emerald-500' : 'bg-rose-500'}`} />
            </span>
            {currentDish.guestsLoveThis && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 bg-[var(--bg-elevated)]/85 border border-amber-500/40 px-3 py-1 rounded-full shadow-lg backdrop-blur-sm">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Guests Love This
              </span>
            )}
            {currentDish.spiceLevel && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-orange-300 bg-[var(--bg-elevated)]/85 border border-orange-500/40 px-2.5 py-1 rounded-full shadow-lg backdrop-blur-sm capitalize">
                🌶️ {currentDish.spiceLevel.replace('_', ' ')}
              </span>
            )}
          </div>

          {/* Title & Price overlay */}
          <div className="absolute bottom-4 left-6 right-6 flex items-end justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-wider text-amber-400 font-semibold font-mono">
                {currentDish.category}
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-white tracking-tight drop-shadow-sm">
                {currentDish.name}
              </h2>
            </div>
            <div className="text-right">
              <span className="font-mono text-2xl sm:text-3xl font-extrabold text-amber-400 drop-shadow-sm">
                ₹ {currentDish.price}
              </span>
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 sm:p-7 space-y-6 max-h-[60vh] overflow-y-auto">
          {/* Description & Dietary */}
          <div>
            <p className="text-sm text-[var(--fg-muted)] font-light leading-relaxed">
              {currentDish.description}
            </p>
            {currentDish.dietaryTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-3">
                {currentDish.dietaryTags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-xl bg-[var(--surface-hover)] text-[var(--fg-muted)] border border-[var(--border)]"
                  >
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    <span>{tag}</span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Restaurant Venue Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[var(--bg-elevated)]/70 border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div
              onClick={() => {
                onClose();
                onSelectRestaurant(currentRestaurant);
              }}
              className="cursor-pointer group flex-1"
            >
              <span className="text-[11px] text-[var(--fg-subtle)] uppercase tracking-wider font-mono">Served At</span>
              <h4 className="font-serif font-bold text-lg text-fg group-hover:text-amber-300 transition-colors">
                {currentRestaurant.name}
              </h4>
              <div className="flex items-center gap-3 text-xs text-[var(--fg-subtle)] mt-1">
                <span className="flex items-center gap-1 text-emerald-400 font-bold font-mono">
                  <Star className="w-3.5 h-3.5 fill-emerald-400" />
                  {currentRestaurant.rating.toFixed(1)}
                </span>
                <span className="flex items-center gap-1 truncate">
                  <MapPin className="w-3.5 h-3.5 text-[var(--fg-subtle)]" />
                  {currentRestaurant.neighborhood || currentRestaurant.address}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                onClose();
                onBookTable(currentRestaurant);
              }}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-amber-500/20 transition-all cursor-pointer shrink-0"
            >
              <Calendar className="w-4 h-4" />
              <span>Book Table Here</span>
            </button>
          </div>

          {/* Other Places Serving This Dish */}
          {details && details.otherPlacesServing.length > 0 && (
            <div>
              <h4 className="font-serif font-bold text-sm text-fg mb-3 flex items-center gap-1.5">
                <UtensilsCrossed className="w-4 h-4 text-amber-400" />
                <span>Other Places Serving {currentDish.name}</span>
              </h4>
              <div className="space-y-2">
                {details.otherPlacesServing.map((item) => (
                  <div
                    key={item.dish.id}
                    className="p-3 rounded-xl bg-[var(--bg-elevated)]/50 border border-[var(--border)] hover:border-amber-500/30 flex items-center justify-between gap-3 transition-all"
                  >
                    <div>
                      <span className="font-semibold text-xs text-fg block">
                        {item.restaurant.name}
                      </span>
                      <span className="text-[11px] text-[var(--fg-subtle)] flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[var(--fg-subtle)]" />
                        {item.restaurant.neighborhood || item.restaurant.address}
                        {item.restaurant.distanceKm !== undefined && ` • ${item.restaurant.distanceKm} km`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-amber-400">
                        ₹ {item.dish.price}
                      </span>
                      <button
                        onClick={() => {
                          onClose();
                          onBookTable(item.restaurant as unknown as Restaurant);
                        }}
                        className="p-1.5 rounded-lg bg-[var(--surface-hover)] hover:bg-amber-500 hover:text-stone-950 text-[var(--fg-muted)] text-xs transition-colors cursor-pointer"
                        title="Book at this restaurant"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Similar Dishes */}
          {details && details.similarDishes.length > 0 && (
            <div>
              <h4 className="font-serif font-bold text-sm text-fg mb-3">
                More in {currentDish.category} at {currentRestaurant.name}
              </h4>
              <div className="grid grid-cols-2 gap-2.5">
                {details.similarDishes.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl bg-[var(--bg-elevated)]/50 border border-[var(--border)] text-xs"
                  >
                    <span className="font-semibold text-fg block truncate">{s.name}</span>
                    <span className="font-mono text-amber-400 font-bold block mt-1">₹ {s.price}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
