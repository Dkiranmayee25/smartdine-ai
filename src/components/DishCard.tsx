import React from 'react';
import {
  Star,
  MapPin,
  Calendar,
  Sparkles,
  Flame,
  Heart,
  Navigation,
  ChevronRight
} from 'lucide-react';
import { DishSearchResult, Restaurant } from '../types/index.js';
import { useTheme } from '../context/ThemeContext.js';
import { HeartRating } from './romantic/index.js';

interface DishCardProps {
  result: DishSearchResult;
  onSelectDish: (result: DishSearchResult) => void;
  onBookTable: (restaurant: Restaurant) => void;
  onSelectRestaurant: (restaurant: Restaurant) => void;
  isFavourite?: boolean;
  onToggleFavourite?: (id: string) => void;
}

export const DishCard: React.FC<DishCardProps> = ({
  result,
  onSelectDish,
  onBookTable,
  onSelectRestaurant,
  isFavourite = false,
  onToggleFavourite
}) => {
  const { dish, restaurant } = result;
  const { resolvedTheme } = useTheme();

  return (
    <div className={`group bg-[var(--surface)]/90 border border-[var(--border)] hover:border-amber-500/40 rounded-3xl overflow-hidden shadow-xl hover:shadow-2xl hover:shadow-amber-500/5 transition-all duration-300 flex flex-col justify-between ${
      resolvedTheme === 'romantic' ? 'romantic-glass' : ''
    }`}>
      <div>
        {/* Photo Container */}
        <div
          onClick={() => onSelectDish(result)}
          className="relative h-48 w-full overflow-hidden cursor-pointer bg-[var(--bg-elevated)]"
        >
          <img
            src={dish.photoUrl || 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80'}
            alt={dish.name}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/90 via-stone-950/20 to-transparent" />

          {/* Veg / Non-Veg Indicator */}
          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            <span
              className={`w-4 h-4 rounded-sm border flex items-center justify-center p-0.5 shadow-md ${
                dish.isVeg ? 'border-emerald-500 bg-[var(--bg-elevated)]/80' : 'border-rose-500 bg-[var(--bg-elevated)]/80'
              }`}
              title={dish.isVeg ? 'Pure Vegetarian' : 'Non-Vegetarian'}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  dish.isVeg ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
            </span>

            {dish.guestsLoveThis && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 bg-[var(--bg-elevated)]/85 border border-amber-500/40 px-2 py-0.5 rounded-full shadow-md backdrop-blur-sm">
                <Sparkles className="w-3 h-3 text-amber-400" />
                Guests Love This
              </span>
            )}
            {dish.isSignature && !dish.guestsLoveThis && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-300 bg-[var(--bg-elevated)]/85 border border-orange-500/40 px-2 py-0.5 rounded-full shadow-md backdrop-blur-sm">
                <Flame className="w-3 h-3 text-orange-400" />
                Signature
              </span>
            )}
          </div>

          {/* Favourite Button */}
          {onToggleFavourite && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavourite(restaurant.id);
              }}
              className="absolute top-3 right-3 p-2 rounded-xl bg-[var(--bg-elevated)]/70 hover:bg-[var(--bg-elevated)] border border-[var(--border)] text-[var(--fg-muted)] hover:text-rose-400 transition-colors shadow-md backdrop-blur-sm cursor-pointer"
              title="Save to favourites"
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  isFavourite ? 'fill-rose-500 text-rose-500' : 'text-[var(--fg-muted)]'
                }`}
              />
            </button>
          )}

          {/* Price Tag */}
          <div className="absolute bottom-3 left-3 flex items-baseline gap-1">
            <span className="font-mono text-xl font-extrabold text-white tracking-tight drop-shadow-md">
              ₹ {dish.price}
            </span>
          </div>

          {/* Rating */}
          <div className={`absolute bottom-3 right-3 flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[var(--bg-elevated)]/85 border shadow-md backdrop-blur-sm font-mono text-xs font-bold leading-none ${
            resolvedTheme === 'romantic'
              ? 'border-rose-500/30 text-rose-300'
              : 'border-[var(--border)] text-emerald-400'
          }`}>
            {resolvedTheme === 'romantic' ? (
              <HeartRating value={restaurant.rating} size={11} showValue={false} />
            ) : (
              <Star className="w-3 h-3 fill-emerald-400" />
            )}
            <span className="leading-none">{restaurant.rating.toFixed(1)}</span>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5">
          <div
            onClick={() => onSelectDish(result)}
            className="cursor-pointer"
          >
            <h4 className="font-serif font-bold text-base text-fg hover:text-amber-400 transition-colors line-clamp-1 mb-1">
              {dish.name}
            </h4>
            <p className="text-xs text-[var(--fg-subtle)] line-clamp-2 font-light leading-relaxed mb-3">
              {dish.description}
            </p>
          </div>

          {/* Restaurant Venue Strip */}
          <div
            onClick={() => onSelectRestaurant(restaurant as unknown as Restaurant)}
            className="pt-3 border-t border-[var(--border)]/80 flex items-center justify-between gap-2 cursor-pointer group/venue hover:opacity-90"
          >
            <div className="min-w-0">
              <span className="text-xs font-semibold text-fg group-hover/venue:text-amber-400 transition-colors truncate block">
                {restaurant.name}
              </span>
              <span className="text-[11px] text-[var(--fg-subtle)] flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 text-[var(--fg-subtle)] shrink-0" />
                <span>{restaurant.neighborhood || restaurant.address.split(',')[0]}</span>
                {restaurant.distanceKm !== undefined && (
                  <>
                    <span>•</span>
                    <span className="font-mono text-amber-400 font-medium">{restaurant.distanceKm} km</span>
                  </>
                )}
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-[var(--fg-subtle)] group-hover/venue:text-amber-400 transition-colors shrink-0" />
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-4 sm:p-5 pt-0 flex items-center gap-2">
        <button
          onClick={() => onBookTable(restaurant as unknown as Restaurant)}
          className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-stone-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 transition-all cursor-pointer"
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Book Table</span>
        </button>
        <button
          onClick={() => onSelectDish(result)}
          className="py-2 px-3 rounded-xl bg-[var(--surface-hover)] hover:bg-stone-750 text-fg text-xs font-semibold border border-[var(--border)]/80 transition-colors cursor-pointer"
        >
          Details
        </button>
      </div>
    </div>
  );
};
