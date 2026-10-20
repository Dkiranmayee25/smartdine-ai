import React, { useState, useMemo } from 'react';
import { Navigation, Star, ChevronRight, X, ZoomIn, ZoomOut, Compass } from 'lucide-react';
import { Restaurant, ScoredRestaurant } from '../types/index.js';

interface RestaurantMapViewProps {
  restaurants: (Restaurant | ScoredRestaurant)[];
  userCoords?: { lat: number; lng: number };
  radiusKm: number;
  locationLabel: string;
  onSelectRestaurant: (restaurant: Restaurant) => void;
  onOpenLocationModal: () => void;
}

export const RestaurantMapView: React.FC<RestaurantMapViewProps> = ({
  restaurants,
  userCoords = { lat: 12.9716, lng: 77.5946 },
  radiusKm,
  locationLabel,
  onSelectRestaurant,
  onOpenLocationModal
}) => {
  const [selectedPin, setSelectedPin] = useState<(Restaurant | ScoredRestaurant) | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);

  const viewBoxSize = 600;
  const center = viewBoxSize / 2;
  const maxRadiusPx = (viewBoxSize * 0.4) * zoomLevel;
  const pxPerKm = maxRadiusPx / Math.max(5, radiusKm);

  const plottedRestaurants = useMemo(() => {
    const latRad = (userCoords.lat * Math.PI) / 180;
    return restaurants.map((r) => {
      const dxKm = (r.longitude - userCoords.lng) * Math.cos(latRad) * 111.32;
      const dyKm = (r.latitude - userCoords.lat) * 110.574;
      const x = center + dxKm * pxPerKm;
      const y = center - dyKm * pxPerKm;
      return {
        ...r,
        mapX: x,
        mapY: y,
        inRadius: Math.sqrt(dxKm * dxKm + dyKm * dyKm) <= radiusKm
      };
    });
  }, [restaurants, userCoords, center, pxPerKm, radiusKm]);

  return (
    <div className="relative w-full h-[600px] bg-stone-950 border border-stone-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col justify-between">
      <div className="absolute top-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center space-x-2 bg-stone-900/90 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-stone-800 text-xs shadow-lg">
          <Navigation className="w-4 h-4 text-amber-500 animate-pulse" />
          <span className="text-white font-medium">{locationLabel}</span>
          <span className="text-[10px] text-stone-400">({radiusKm} km radius)</span>
          <button
            onClick={onOpenLocationModal}
            className="text-[11px] text-amber-400 hover:underline font-semibold ml-1"
          >
            Change
          </button>
        </div>

        <div className="pointer-events-auto flex items-center space-x-1.5 bg-stone-900/90 backdrop-blur-md p-1.5 rounded-2xl border border-stone-800 shadow-lg">
          <button
            onClick={() => setZoomLevel((z) => Math.min(2.0, z + 0.25))}
            className="p-1.5 text-stone-300 hover:text-white rounded-lg hover:bg-stone-800 transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <span className="text-[10px] text-stone-400 px-1 font-mono">{Math.round(zoomLevel * 100)}%</span>
          <button
            onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.25))}
            className="p-1.5 text-stone-300 hover:text-white rounded-lg hover:bg-stone-800 transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={() => setZoomLevel(1)}
            className="p-1.5 text-stone-300 hover:text-white rounded-lg hover:bg-stone-800 transition-colors"
            title="Reset Zoom"
          >
            <Compass className="w-4 h-4" />
          </button>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        className="w-full h-full cursor-crosshair select-none"
      >
        <defs>
          <radialGradient id="radarGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#d97706" stopOpacity="0.12" />
            <stop offset="70%" stopColor="#d97706" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#d97706" stopOpacity="0" />
          </radialGradient>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#292524" strokeWidth="0.75" />
          </pattern>
        </defs>

        <rect width={viewBoxSize} height={viewBoxSize} fill="url(#grid)" />

        {[0.25, 0.5, 0.75, 1.0].map((ratio, i) => (
          <g key={i}>
            <circle
              cx={center}
              cy={center}
              r={maxRadiusPx * ratio}
              fill={ratio === 1.0 ? 'url(#radarGlow)' : 'none'}
              stroke="#44403c"
              strokeDasharray={ratio === 1.0 ? '4 4' : '2 3'}
              strokeWidth={ratio === 1.0 ? '1.5' : '1'}
            />
            <text
              x={center + maxRadiusPx * ratio - 4}
              y={center - 6}
              fill="#78716c"
              fontSize="9"
              textAnchor="end"
              className="font-mono"
            >
              {Math.round(radiusKm * ratio)} km
            </text>
          </g>
        ))}

        <line x1={center} y1={20} x2={center} y2={viewBoxSize - 20} stroke="#292524" strokeWidth="1" strokeDasharray="3 3" />
        <line x1={20} y1={center} x2={viewBoxSize - 20} y2={center} stroke="#292524" strokeWidth="1" strokeDasharray="3 3" />

        <g transform={`translate(${center}, ${center})`}>
          <circle r="16" fill="#f59e0b" fillOpacity="0.15" className="animate-ping" />
          <circle r="8" fill="#f59e0b" fillOpacity="0.3" />
          <circle r="4" fill="#f59e0b" />
          <text y="18" fill="#f59e0b" fontSize="10" textAnchor="middle" fontWeight="bold">
            You Are Here
          </text>
        </g>

        {plottedRestaurants.map((r) => {
          const isSelected = selectedPin?.id === r.id;
          let pinColor = '#f59e0b';
          if (r.dietary.pureVeg) pinColor = '#10b981';
          else if (r.dietary.halal) pinColor = '#14b8a6';
          else if (r.priceLevel === 'luxury') pinColor = '#a855f7';

          return (
            <g
              key={r.id}
              transform={`translate(${r.mapX}, ${r.mapY})`}
              onClick={() => setSelectedPin(r)}
              className="cursor-pointer transition-transform hover:scale-125"
            >
              {isSelected && (
                <circle r="18" fill={pinColor} fillOpacity="0.25" className="animate-pulse" />
              )}
              <circle
                r={isSelected ? 11 : 9}
                fill="#1c1917"
                stroke={pinColor}
                strokeWidth={isSelected ? 3 : 2}
                className="shadow-lg"
              />
              <circle r="3.5" fill={pinColor} />
              <text
                y={-14}
                fill={isSelected ? '#ffffff' : '#d6d3d1'}
                fontSize="10"
                fontWeight={isSelected ? 'bold' : 'normal'}
                textAnchor="middle"
                className="drop-shadow-md select-none pointer-events-none"
              >
                {r.name.length > 16 ? r.name.substring(0, 14) + '...' : r.name}
              </text>
            </g>
          );
        })}
      </svg>

      {selectedPin ? (
        <div className="absolute bottom-4 left-4 right-4 z-30 bg-stone-900/95 backdrop-blur-md border border-amber-500/40 rounded-2xl p-4 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-center space-x-3.5 w-full sm:w-auto">
            <img
              src={selectedPin.photos[0]}
              alt={selectedPin.name}
              className="w-16 h-16 rounded-xl object-cover shrink-0 border border-stone-800"
            />
            <div className="space-y-1 min-w-0">
              <div className="flex items-center space-x-2">
                <h4 className="font-serif font-bold text-sm text-white truncate">{selectedPin.name}</h4>
                <div className="flex items-center space-x-1 bg-amber-500/10 px-1.5 py-0.2 rounded text-amber-300 font-bold text-xs shrink-0">
                  <Star className="w-3 h-3 fill-current text-amber-400" />
                  <span>{selectedPin.rating.toFixed(1)}</span>
                </div>
              </div>
              <p className="text-xs text-stone-300 truncate">
                {selectedPin.cuisines.join(', ')} • {selectedPin.priceRange}
              </p>
              <div className="flex items-center space-x-2 text-[11px] text-stone-400">
                <span className="text-amber-400 font-semibold">{selectedPin.distanceKm} km away</span>
                <span>•</span>
                <span className="truncate">{selectedPin.neighborhood}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2 w-full sm:w-auto shrink-0 justify-end">
            <button
              onClick={() => setSelectedPin(null)}
              className="p-2 text-stone-400 hover:text-white rounded-xl bg-stone-850 hover:bg-stone-800 transition-colors"
              title="Close Popup"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              onClick={() => onSelectRestaurant(selectedPin)}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs transition-colors flex items-center space-x-1 shadow-md"
            >
              <span>View Full Details</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="p-3 bg-stone-900/60 border-t border-stone-850 flex items-center justify-between text-xs text-stone-400">
          <div className="flex items-center space-x-3">
            <span className="flex items-center space-x-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              <span>Pure Veg</span>
            </span>
            <span className="flex items-center space-x-1">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-500 inline-block" />
              <span>Halal</span>
            </span>
            <span className="flex items-center space-x-1">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-500 inline-block" />
              <span>Luxury</span>
            </span>
            <span className="flex items-center space-x-1">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
              <span>Standard / Cafe</span>
            </span>
          </div>
          <span className="hidden sm:inline text-[11px]">Click any pin to inspect restaurant card</span>
        </div>
      )}
    </div>
  );
};
