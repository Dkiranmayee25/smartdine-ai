import React, { useState } from 'react';
import {
  Star,
  MapPin,
  Heart,
  Scale,
  ChevronRight,
  Sparkles,
  Navigation,
  Utensils,
  Receipt
} from 'lucide-react';
import { Restaurant, ScoredRestaurant } from '../types/index.js';
import { useCompare } from '../context/CompareContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useTheme } from '../context/ThemeContext.js';
import { SplitBillModal } from './SplitBillModal.js';
import { HeartRating } from './romantic/index.js';

interface RestaurantCardProps {
  restaurant: Restaurant | ScoredRestaurant;
  isFavourite?: boolean;
  onToggleFavourite?: (id: string) => void;
  onSelect: (restaurant: Restaurant) => void;
  showMatchScore?: boolean;
  viewMode?: 'grid' | 'list';
}

const DEFAULT_CUISINE_IMAGE = 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80';

export const RestaurantCard: React.FC<RestaurantCardProps> = ({
  restaurant,
  isFavourite = false,
  onToggleFavourite,
  onSelect,
  showMatchScore = true,
  viewMode = 'grid'
}) => {
  const { addToCompare, isComparing } = useCompare();
  const { t, formatCurrency } = useLanguage();
  const { resolvedTheme } = useTheme();
  const comparing = isComparing(restaurant.id);
  const scored = restaurant as ScoredRestaurant;
  const hasScore = scored.scoreBreakdown !== undefined;
  const [imgSrc, setImgSrc] = useState<string>(restaurant.photos?.[0] || DEFAULT_CUISINE_IMAGE);
  const [isSplitModalOpen, setIsSplitModalOpen] = useState<boolean>(false);

  let costPillText: string | null = null;
  if (restaurant.costPerPerson) {
    if (restaurant.isEstimatedPrice && restaurant.estimatedPriceRange) {
      costPillText = `≈ ${formatCurrency(restaurant.estimatedPriceRange[0])}-${formatCurrency(restaurant.estimatedPriceRange[1])} / person`;
    } else {
      costPillText = `≈ ${formatCurrency(restaurant.costPerPerson)} / person`;
    }
  }

  const handleDirections = (e: React.MouseEvent) => {
    e.stopPropagation();
    const destination = `${restaurant.latitude},${restaurant.longitude}`;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&destination_place_id=${encodeURIComponent(restaurant.id.replace(/^gplace-/, ''))}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const isList = viewMode === 'list';

  return (
    <article
      onClick={() => onSelect(restaurant)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(restaurant);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`${restaurant.name}, ${restaurant.rating} stars, ${restaurant.neighborhood}, ${restaurant.city}`}
      className={`group relative bg-[var(--surface)] backdrop-blur-md border border-[var(--border)] hover:border-[var(--accent)]/50 rounded-2xl overflow-hidden shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] hover:-translate-y-1 transition-all duration-300 cursor-pointer flex ${
        resolvedTheme === 'romantic' ? 'romantic-glass' : ''
      } ${
        isList ? 'flex-col sm:flex-row' : 'flex-col'
      }`}
    >
      {/* Media Box */}
      <div className={`relative overflow-hidden bg-[var(--surface-hover)] shrink-0 ${isList ? 'w-full sm:w-64 h-52 sm:h-auto' : 'w-full h-48 sm:h-52'}`}>
        <img
          src={imgSrc}
          alt={restaurant.name}
          onError={() => setImgSrc(DEFAULT_CUISINE_IMAGE)}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

        {/* Status Badges */}
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 z-10">
          {(restaurant as any).isNewNearby && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide shadow-sm bg-gradient-to-r from-emerald-500 to-teal-500 text-white animate-pulse">
              New Nearby
            </span>
          )}
          {restaurant.isFeatured && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase shadow-sm bg-[var(--accent)] text-[var(--accent-fg)] backdrop-blur-md">
              Featured
            </span>
          )}
          {(restaurant as any).closingSoon ? (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-950/90 text-amber-300 border border-amber-500/50 backdrop-blur-md shadow-sm">
              Closing in {(restaurant as any).closesInMinutes || 30}m
            </span>
          ) : restaurant.openingHours?.isOpenNow !== undefined || (restaurant as any).openNow !== undefined ? (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold backdrop-blur-md shadow-sm ${
                (restaurant as any).openNow ?? restaurant.openingHours?.isOpenNow
                  ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-500/40'
                  : 'bg-black/70 text-stone-200 border border-white/20'
              }`}
            >
              {(restaurant as any).openNow ?? restaurant.openingHours?.isOpenNow ? 'Open Now' : 'Closed'}
            </span>
          ) : null}
        </div>

        {/* Action Buttons Overlay */}
        <div className="absolute top-2.5 right-2.5 flex items-center space-x-1.5 z-10">
          <button
            onClick={(e) => {
              e.stopPropagation();
              addToCompare(restaurant);
            }}
            title={comparing ? 'Remove from comparison' : 'Compare restaurant'}
            aria-label={comparing ? 'Remove from comparison' : 'Add to comparison'}
            className={`p-2 rounded-xl backdrop-blur-md transition-all shadow-md ${
              comparing
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold ring-2 ring-[var(--accent)]'
                : 'bg-[var(--surface)]/85 hover:bg-[var(--surface)] text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border)]'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
          </button>

          {onToggleFavourite && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavourite(restaurant.id);
              }}
              title={isFavourite ? 'Saved in Favourites' : 'Save to Favourites'}
              aria-label={isFavourite ? 'Remove from favourites' : 'Add to favourites'}
              className={`p-2 rounded-xl backdrop-blur-md transition-all shadow-md ${
                isFavourite
                  ? 'bg-rose-600 text-white shadow-rose-600/30 ring-1 ring-rose-400'
                  : 'bg-[var(--surface)]/85 hover:bg-[var(--surface)] text-[var(--fg-muted)] hover:text-rose-500 border border-[var(--border)]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFavourite ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        {/* Match Score Badge */}
        {showMatchScore && hasScore && (
          <div className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-bold text-xs shadow-lg flex items-center space-x-1.5 backdrop-blur-sm z-10">
            <Sparkles className="w-3 h-3 fill-current text-[var(--accent-fg)]" />
            <span className="font-mono">{scored.scoreBreakdown.totalScore}% Match</span>
          </div>
        )}

        {/* Distance & ETA Badge */}
        {restaurant.distanceKm !== undefined && (
          <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-lg bg-black/75 text-white text-[11px] flex items-center space-x-1.5 border border-white/20 backdrop-blur-sm z-10">
            <MapPin className="w-3 h-3 text-[var(--accent)]" />
            <span>{restaurant.distanceKm.toFixed(1)} km</span>
            {(restaurant as any).walkingEtaMinutes && (
              <>
                <span className="text-white/40">•</span>
                <span className="text-emerald-400">{(restaurant as any).walkingEtaMinutes}m walk</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Details Box */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Header & Rating */}
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <h3 className="font-serif font-bold text-base text-[var(--fg)] group-hover:text-[var(--accent)] transition-colors line-clamp-1">
              {restaurant.name}
            </h3>
            {resolvedTheme === 'romantic' ? (
              <div className="flex items-center space-x-1.5 bg-rose-500/10 border border-rose-500/25 px-2 py-0.5 rounded-lg shrink-0 leading-none">
                <HeartRating value={restaurant.rating} size={11} showValue={false} />
                <span className="text-xs font-bold text-rose-400 font-mono leading-none">{restaurant.rating.toFixed(1)}</span>
                <span className="text-[10px] text-[var(--fg-subtle)] leading-none">({restaurant.reviewCount})</span>
              </div>
            ) : (
              <div className="flex items-center space-x-1 bg-[var(--accent)]/10 border border-[var(--accent)]/30 px-2 py-0.5 rounded-lg shrink-0 leading-none">
                <Star className="w-3 h-3 text-[var(--accent)] fill-[var(--accent)]" />
                <span className="text-xs font-bold text-[var(--accent)] font-mono leading-none">{restaurant.rating.toFixed(1)}</span>
                <span className="text-[10px] text-[var(--fg-subtle)] leading-none">({restaurant.reviewCount})</span>
              </div>
            )}
          </div>

          {/* Neighborhood & Price */}
          <div className="flex items-center justify-between text-xs text-[var(--fg-subtle)] mb-2.5">
            <span className="truncate max-w-[55%]">{restaurant.neighborhood || restaurant.city}</span>
            <div className="flex items-center space-x-1.5 shrink-0">
              <span className="font-medium text-[var(--fg)]">{restaurant.priceRange}</span>
              {costPillText && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsSplitModalOpen(true);
                  }}
                  className="px-2 py-0.5 rounded-lg bg-[var(--accent)]/10 hover:bg-[var(--accent)]/20 active:scale-95 border border-[var(--accent)]/30 text-[var(--accent)] text-[11px] font-medium transition-all flex items-center space-x-1 cursor-pointer group/splitpill shadow-xs"
                  title={`${t('budget.estimatedMealCostTooltip')} • ${t('splitBill.openCalculator')}`}
                  aria-label={`Split bill estimate: ${costPillText}`}
                >
                  <span>{costPillText}</span>
                  <Receipt className="w-2.5 h-2.5 text-[var(--accent)] group-hover/splitpill:scale-110 transition-transform" />
                </button>
              )}
            </div>
          </div>

          {/* Cuisines */}
          <div className="flex flex-wrap gap-1.5 mb-2.5">
            {restaurant.cuisines.slice(0, 3).map((cuisine) => (
              <span
                key={cuisine}
                className="px-2 py-0.5 rounded-lg bg-[var(--surface-hover)] text-[var(--fg-muted)] text-[10px] font-medium border border-[var(--border)]"
              >
                {cuisine}
              </span>
            ))}
            {restaurant.cuisines.length > 3 && (
              <span className="px-1.5 py-0.5 rounded-lg bg-[var(--surface-hover)]/70 text-[var(--fg-subtle)] text-[10px]">
                +{restaurant.cuisines.length - 3}
              </span>
            )}
          </div>

          {/* Dietary Badges */}
          <div className="flex flex-wrap gap-1 mb-3">
            {restaurant.dietary?.pureVeg && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                Pure Veg
              </span>
            )}
            {restaurant.dietary?.jain && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30">
                Jain
              </span>
            )}
            {restaurant.dietary?.halal && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30">
                Halal
              </span>
            )}
            {restaurant.dietary?.vegan && !restaurant.dietary?.pureVeg && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-lime-500/15 text-lime-600 dark:text-lime-400 border border-lime-500/30">
                Vegan
              </span>
            )}
            {restaurant.dietary?.glutenFree && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                Gluten-Free
              </span>
            )}
          </div>

          {/* AI Explanation / Tagline */}
          {(scored.aiExplanation || restaurant.tagline) && (
            <div className="p-2.5 rounded-xl bg-[var(--surface-hover)]/60 border border-[var(--border)] text-[var(--fg-muted)] text-xs mb-3 flex items-start space-x-2">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0 mt-0.5" />
              <p className="line-clamp-2 text-[11px] leading-relaxed text-[var(--fg-muted)]">
                {scored.aiExplanation || restaurant.tagline}
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={handleDirections}
            className="py-2 px-3 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--border)] active:scale-95 text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border)] transition-all flex items-center justify-center space-x-1.5 cursor-pointer text-xs shrink-0"
            title="Open directions in Google Maps"
            aria-label={`Get directions to ${restaurant.name}`}
          >
            <Navigation className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <span className="font-medium text-[11px]">Directions</span>
          </button>

          <button
            type="button"
            onClick={() => onSelect(restaurant)}
            className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-hover)] active:scale-95 text-[var(--accent-fg)] font-bold flex items-center justify-center space-x-1.5 shadow-sm transition-all hover:opacity-95 cursor-pointer text-xs"
            aria-label={`View restaurant details for ${restaurant.name}`}
          >
            <span>View &amp; Book</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>

      {isSplitModalOpen && (
        <div onClick={(e) => e.stopPropagation()}>
          <SplitBillModal
            isOpen={isSplitModalOpen}
            onClose={() => setIsSplitModalOpen(false)}
            restaurant={restaurant}
          />
        </div>
      )}
    </article>
  );
};
