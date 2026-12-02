import React, { useState } from 'react';
import {
  Sparkles,
  UtensilsCrossed,
  Search,
  SlidersHorizontal,
  Flame,
  Check,
  RotateCcw
} from 'lucide-react';
import { DishSearchResult, Restaurant } from '../types/index.js';
import { DishCard } from './DishCard.js';
import { DishDetailModal } from './DishDetailModal.js';

interface DishSearchResultsProps {
  results: DishSearchResult[];
  loading: boolean;
  totalCount: number;
  searchQuery: string;
  onSelectQuerySuggestion: (dishName: string) => void;
  onBookTable: (restaurant: Restaurant) => void;
  onSelectRestaurant: (restaurant: Restaurant) => void;
  favourites: string[];
  onToggleFavourite: (id: string) => void;
  stretchDishes?: DishSearchResult[];
  // Filter handlers
  activeVegOnly: boolean;
  onToggleVegOnly: () => void;
  activeMaxPrice: number | null;
  onSelectMaxPrice: (price: number | null) => void;
  activeSpicyOnly: boolean;
  onToggleSpicyOnly: () => void;
  activeOpenNow: boolean;
  onToggleOpenNow: () => void;
  activeMinRating: number;
  onSelectMinRating: (rating: number) => void;
  onResetFilters: () => void;
}

export const DishSearchResults: React.FC<DishSearchResultsProps> = ({
  results,
  loading,
  totalCount,
  searchQuery,
  onSelectQuerySuggestion,
  onBookTable,
  onSelectRestaurant,
  favourites,
  onToggleFavourite,
  stretchDishes,
  activeVegOnly,
  onToggleVegOnly,
  activeMaxPrice,
  onSelectMaxPrice,
  activeSpicyOnly,
  onToggleSpicyOnly,
  activeOpenNow,
  onToggleOpenNow,
  activeMinRating,
  onSelectMinRating,
  onResetFilters
}) => {
  const [selectedDishModal, setSelectedDishModal] = useState<DishSearchResult | null>(null);

  const popularDishShortcuts = [
    'Masala Dosa',
    'Butter Chicken',
    'Biryani',
    'Paneer Butter Masala',
    'Filter Coffee',
    'Momos',
    'Dal Makhani'
  ];

  return (
    <div className="space-y-5">
      {/* Quick Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs">
        <button
          onClick={onResetFilters}
          className="px-3 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] hover:border-amber-500/40 text-[var(--fg-muted)] hover:text-white flex items-center gap-1.5 font-medium transition-all shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3 text-[var(--fg-subtle)]" />
          <span>Reset</span>
        </button>

        <button
          onClick={onToggleVegOnly}
          className={`px-3.5 py-1.5 rounded-full border flex items-center gap-1.5 font-semibold transition-all shrink-0 cursor-pointer ${
            activeVegOnly
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60 shadow-sm'
              : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)] hover:text-white'
          }`}
        >
          <span>🌿 Pure Veg</span>
          {activeVegOnly && <Check className="w-3 h-3 text-emerald-400" />}
        </button>

        <button
          onClick={() => onSelectMaxPrice(activeMaxPrice === 300 ? null : 300)}
          className={`px-3.5 py-1.5 rounded-full border flex items-center gap-1.5 font-semibold transition-all shrink-0 cursor-pointer ${
            activeMaxPrice === 300
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/60 shadow-sm'
              : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)] hover:text-white'
          }`}
        >
          <span>💳 Under ₹300</span>
          {activeMaxPrice === 300 && <Check className="w-3 h-3 text-amber-400" />}
        </button>

        <button
          onClick={onToggleSpicyOnly}
          className={`px-3.5 py-1.5 rounded-full border flex items-center gap-1.5 font-semibold transition-all shrink-0 cursor-pointer ${
            activeSpicyOnly
              ? 'bg-orange-500/20 text-orange-300 border-orange-500/60 shadow-sm'
              : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)] hover:text-white'
          }`}
        >
          <span>🌶️ Spicy</span>
          {activeSpicyOnly && <Check className="w-3 h-3 text-orange-400" />}
        </button>

        <button
          onClick={onToggleOpenNow}
          className={`px-3.5 py-1.5 rounded-full border flex items-center gap-1.5 font-semibold transition-all shrink-0 cursor-pointer ${
            activeOpenNow
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/60 shadow-sm'
              : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)] hover:text-white'
          }`}
        >
          <span>● Open Now</span>
          {activeOpenNow && <Check className="w-3 h-3 text-emerald-400" />}
        </button>

        <button
          onClick={() => onSelectMinRating(activeMinRating === 4.5 ? 0 : 4.5)}
          className={`px-3.5 py-1.5 rounded-full border flex items-center gap-1.5 font-semibold transition-all shrink-0 cursor-pointer ${
            activeMinRating === 4.5
              ? 'bg-amber-500 text-stone-950 border-amber-400 font-bold shadow-sm'
              : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)] hover:text-white'
          }`}
        >
          <span>⭐ 4.5+ Rated</span>
          {activeMinRating === 4.5 && <Check className="w-3 h-3 text-stone-950" />}
        </button>
      </div>

      {/* Results Count & Shortcuts */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[var(--fg-subtle)] pb-1">
        <span className="font-semibold text-fg">
          {totalCount.toLocaleString()} {totalCount === 1 ? 'dish option' : 'dish options'} found
          {searchQuery && ` for "${searchQuery}"`}
        </span>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[var(--fg-subtle)] text-[11px]">Popular cravings:</span>
          {popularDishShortcuts.slice(0, 4).map((dish) => (
            <button
              key={dish}
              onClick={() => onSelectQuerySuggestion(dish)}
              className="text-[11px] text-amber-400 hover:text-amber-300 hover:underline cursor-pointer font-medium"
            >
              {dish}
            </button>
          ))}
        </div>
      </div>

      {/* Loading Bar */}
      {loading && (
        <div className="w-full h-1 bg-amber-500/20 overflow-hidden rounded-full">
          <div className="w-1/3 h-full bg-gradient-to-r from-amber-500 to-orange-500 animate-[pulse_1s_infinite] rounded-full" />
        </div>
      )}

      {/* Grid or Empty */}
      {results.length === 0 && !loading ? (
        <div className="p-10 text-center bg-[var(--surface)]/90 border border-[var(--border)] rounded-3xl space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 mx-auto flex items-center justify-center">
            <UtensilsCrossed className="w-7 h-7" />
          </div>
          <div>
            <h3 className="font-serif font-bold text-lg text-fg">No Matching Dishes Found</h3>
            <p className="text-xs text-[var(--fg-subtle)] max-w-md mx-auto mt-1 font-light">
              Try exploring popular dishes or adjusting your price and dietary filters.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {popularDishShortcuts.map((d) => (
              <button
                key={d}
                onClick={() => onSelectQuerySuggestion(d)}
                className="px-3 py-1.5 rounded-xl bg-stone-850 hover:bg-amber-500 hover:text-stone-950 text-[var(--fg-muted)] text-xs font-semibold border border-stone-750 transition-all cursor-pointer"
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {results.map((item) => (
            <DishCard
              key={item.dish.id}
              result={item}
              onSelectDish={(res) => setSelectedDishModal(res)}
              onBookTable={onBookTable}
              onSelectRestaurant={onSelectRestaurant}
              isFavourite={favourites.includes(item.restaurant.id)}
              onToggleFavourite={onToggleFavourite}
            />
          ))}
        </div>
      )}

      {/* Stretch Dishes (+15% budget) */}
      {results.length < 5 && stretchDishes && stretchDishes.length > 0 && (
        <div className="mt-8 pt-8 border-t border-[var(--border)]">
          <div className="mb-4">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <h3 className="text-base font-serif font-bold text-fg">
                Slightly above your budget (up to +15%)
              </h3>
            </div>
            <p className="text-xs text-[var(--fg-subtle)]">
              Delicious dish options just slightly above your active budget
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {stretchDishes.map((item) => (
              <DishCard
                key={`stretch-${item.dish.id}`}
                result={item}
                onSelectDish={(res) => setSelectedDishModal(res)}
                onBookTable={onBookTable}
                onSelectRestaurant={onSelectRestaurant}
                isFavourite={favourites.includes(item.restaurant.id)}
                onToggleFavourite={onToggleFavourite}
              />
            ))}
          </div>
        </div>
      )}

      {/* Dish Detail Sheet Modal */}
      {selectedDishModal && (
        <DishDetailModal
          initialResult={selectedDishModal}
          onClose={() => setSelectedDishModal(null)}
          onBookTable={onBookTable}
          onSelectRestaurant={onSelectRestaurant}
        />
      )}
    </div>
  );
};
