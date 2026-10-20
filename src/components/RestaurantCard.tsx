import React from 'react';
import {
  Star,
  MapPin,
  Clock,
  Heart,
  Scale,
  ExternalLink,
  ChevronRight,
  Sparkles,
  ShieldCheck,
  Navigation
} from 'lucide-react';
import { Restaurant, ScoredRestaurant } from '../types/index.js';
import { useCompare } from '../context/CompareContext.js';

interface RestaurantCardProps {
  restaurant: Restaurant | ScoredRestaurant;
  isFavourite?: boolean;
  onToggleFavourite?: (id: string) => void;
  onSelect: (restaurant: Restaurant) => void;
  showMatchScore?: boolean;
}

export const RestaurantCard: React.FC<RestaurantCardProps> = ({
  restaurant,
  isFavourite = false,
  onToggleFavourite,
  onSelect,
  showMatchScore = true
}) => {
  const { addToCompare, isComparing } = useCompare();
  const comparing = isComparing(restaurant.id);
  const scored = restaurant as ScoredRestaurant;
  const hasScore = scored.scoreBreakdown !== undefined;

  const photo = restaurant.photos?.[0] || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80';

  const handleDirections = (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = restaurant.googleMapsUri || `https://www.google.com/maps/dir/?api=1&destination=${restaurant.latitude},${restaurant.longitude}`;
    window.open(url, '_blank');
  };

  return (
    <div
      onClick={() => onSelect(restaurant)}
      className="group relative bg-stone-900 border border-stone-800 hover:border-amber-500/50 rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl hover:shadow-amber-500/5 transition-all duration-300 flex flex-col cursor-pointer"
    >
      <div className="relative h-48 w-full overflow-hidden bg-stone-950">
        <img
          src={photo}
          alt={restaurant.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-stone-900 via-transparent to-black/30" />

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
              restaurant.source === 'live'
                ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40 backdrop-blur-sm'
                : 'bg-stone-900/80 text-amber-300 border border-amber-500/40 backdrop-blur-sm'
            }`}
          >
            {restaurant.source === 'live' ? '• Google Places Live' : '• Verified Catalog'}
          </span>
          {restaurant.openingHours.monday === 'Hours unverified' ? (
            <span className="px-2 py-0.5 rounded text-[10px] font-bold backdrop-blur-sm bg-stone-900/80 text-stone-300 border border-stone-750">
              Hours Unverified
            </span>
          ) : (
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold backdrop-blur-sm ${
                restaurant.openingHours.isOpenNow
                  ? 'bg-emerald-900/80 text-emerald-200 border border-emerald-700/50'
                  : 'bg-rose-900/80 text-rose-200 border border-rose-700/50'
              }`}
            >
              {restaurant.openingHours.isOpenNow ? 'Open Now' : 'Closed'}
            </span>
          )}
        </div>

        <div className="absolute top-3 right-3 flex items-center space-x-1.5">
          <button
            onClick={(e) => {
              e.stopPropagation();
              addToCompare(restaurant);
            }}
            title={comparing ? 'Remove from comparison' : 'Add to comparison'}
            className={`p-2 rounded-xl backdrop-blur-md transition-all ${
              comparing
                ? 'bg-amber-500 text-stone-950 font-bold shadow-md'
                : 'bg-stone-900/80 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-700/60'
            }`}
          >
            <Scale className="w-4 h-4" />
          </button>

          {onToggleFavourite && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavourite(restaurant.id);
              }}
              title={isFavourite ? 'Remove from favourites' : 'Save to favourites'}
              className={`p-2 rounded-xl backdrop-blur-md transition-all ${
                isFavourite
                  ? 'bg-rose-600 text-white shadow-md'
                  : 'bg-stone-900/80 hover:bg-stone-800 text-stone-300 hover:text-rose-400 border border-stone-700/60'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavourite ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        {showMatchScore && hasScore && (
          <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-xl bg-amber-500/95 text-stone-950 font-bold text-xs shadow-lg flex items-center space-x-1 backdrop-blur-sm">
            <Sparkles className="w-3.5 h-3.5 fill-current" />
            <span>{scored.scoreBreakdown.totalScore}% Match</span>
          </div>
        )}

        {restaurant.distanceKm !== undefined && (
          <div className="absolute bottom-3 left-3 px-2 py-0.5 rounded-lg bg-stone-900/90 text-stone-200 text-xs flex items-center space-x-1 border border-stone-700 backdrop-blur-sm">
            <MapPin className="w-3 h-3 text-amber-500" />
            <span>{restaurant.distanceKm} km away</span>
          </div>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className="font-serif font-bold text-base text-white group-hover:text-amber-400 transition-colors line-clamp-1">
              {restaurant.name}
            </h3>
            <div className="flex items-center space-x-1 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-lg shrink-0">
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span className="text-xs font-bold text-amber-300">{restaurant.rating.toFixed(1)}</span>
              <span className="text-[10px] text-stone-400">({restaurant.reviewCount})</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-stone-400 mb-2.5">
            <span className="truncate">{restaurant.neighborhood}, {restaurant.city}</span>
            <span className="font-semibold text-stone-300 shrink-0 ml-2">{restaurant.priceRange}</span>
          </div>

          <div className="flex flex-wrap gap-1 mb-3">
            {restaurant.cuisines.slice(0, 3).map((cuisine) => (
              <span
                key={cuisine}
                className="px-2 py-0.5 rounded-md bg-stone-800 text-stone-300 text-[11px] font-medium border border-stone-700/50"
              >
                {cuisine}
              </span>
            ))}
            {restaurant.cuisines.length > 3 && (
              <span className="px-1.5 py-0.5 rounded-md bg-stone-800/60 text-stone-400 text-[10px]">
                +{restaurant.cuisines.length - 3}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1 mb-3">
            {restaurant.dietary.pureVeg && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-950 text-emerald-300 border border-emerald-600/50">
                Pure Veg
              </span>
            )}
            {restaurant.dietary.jain && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-950 text-purple-300 border border-purple-600/50">
                Jain Compliant
              </span>
            )}
            {restaurant.dietary.halal && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-teal-950 text-teal-300 border border-teal-600/50">
                Halal Certified
              </span>
            )}
            {restaurant.dietary.vegan && !restaurant.dietary.pureVeg && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-lime-950 text-lime-300 border border-lime-600/50">
                Vegan Options
              </span>
            )}
            {restaurant.dietary.glutenFree && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-950 text-amber-300 border border-amber-600/50">
                Gluten-Free
              </span>
            )}
          </div>

          {(scored.aiExplanation || restaurant.tagline) && (
            <div className="p-2.5 rounded-xl bg-stone-850/60 border border-stone-750 text-stone-300 text-xs mb-3 flex items-start space-x-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <p className="line-clamp-2 text-[11px] leading-relaxed">
                {scored.aiExplanation || restaurant.tagline}
              </p>
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-stone-800 flex items-center justify-between gap-2 text-xs">
          <button
            onClick={handleDirections}
            className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-750 text-stone-300 hover:text-white transition-colors flex items-center space-x-1"
            title="Open in Google Maps"
          >
            <Navigation className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden sm:inline">Directions</span>
          </button>
          <button
            onClick={() => onSelect(restaurant)}
            className="flex-1 py-1.5 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold flex items-center justify-center space-x-1 shadow-sm transition-colors"
          >
            <span>View Details</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
