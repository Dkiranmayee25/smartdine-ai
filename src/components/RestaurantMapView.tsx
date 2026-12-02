import React, { useState, useMemo, useRef, useCallback } from 'react';
import {
  Navigation,
  Star,
  ChevronRight,
  X,
  ZoomIn,
  ZoomOut,
  Compass,
  LocateFixed,
  Search,
  Clock,
  Sparkles
} from 'lucide-react';
import { Restaurant, ScoredRestaurant, LiveRestaurant } from '../types/index.js';
import { useTheme } from '../context/ThemeContext.js';

interface RestaurantMapViewProps {
  restaurants: (Restaurant | ScoredRestaurant | LiveRestaurant)[];
  userCoords?: { lat: number; lng: number };
  accuracy?: number | null;
  radiusKm: number;
  locationLabel: string;
  onSelectRestaurant: (restaurant: any) => void;
  onOpenLocationModal: () => void;
  onSearchThisArea?: (coords: { lat: number; lng: number }) => void;
  onBackToMyLocation?: () => void;
}

const MAP_THEME_TOKENS: Record<string, {
  grid: string;
  radarCircles: string;
  labels: string;
  accent: string;
  pinBg: string;
  labelFill: string;
}> = {
  daylight: {
    grid: '#e7e3dc',
    radarCircles: '#d6d1c7',
    labels: '#78716c',
    accent: '#c2410c',
    pinBg: '#ffffff',
    labelFill: '#1c1917'
  },
  night: {
    grid: '#292524',
    radarCircles: '#44403c',
    labels: '#78716c',
    accent: '#f59e0b',
    pinBg: '#1c1917',
    labelFill: '#f7f6f4'
  },
  cozy: {
    grid: '#ded2c1',
    radarCircles: '#cbbda9',
    labels: '#766352',
    accent: '#b44315',
    pinBg: '#fffcf7',
    labelFill: '#2c2118'
  },
  romantic: {
    grid: '#3a2444',
    radarCircles: '#4c3059',
    labels: '#a68ba2',
    accent: '#e27b9b',
    pinBg: '#25182b',
    labelFill: '#fbf5fa'
  }
};

export const RestaurantMapView: React.FC<RestaurantMapViewProps> = ({
  restaurants,
  userCoords = { lat: 12.9716, lng: 77.5946 },
  accuracy = null,
  radiusKm,
  locationLabel,
  onSelectRestaurant,
  onOpenLocationModal,
  onSearchThisArea,
  onBackToMyLocation
}) => {
  const [selectedPin, setSelectedPin] = useState<(Restaurant | ScoredRestaurant | LiveRestaurant) | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isFollowMe, setIsFollowMe] = useState(true);

  const { resolvedTheme } = useTheme();
  const mapTokens = MAP_THEME_TOKENS[resolvedTheme] || MAP_THEME_TOKENS.night;

  const viewBoxSize = 600;
  const center = viewBoxSize / 2;
  const maxRadiusPx = (viewBoxSize * 0.4) * zoomLevel;
  const pxPerKm = maxRadiusPx / Math.max(5, radiusKm);

  // Check if map is panned away from user center (C5)
  const isPannedAway = useMemo(() => {
    return Math.abs(panOffset.x) > 40 || Math.abs(panOffset.y) > 40;
  }, [panOffset]);

  // Compute the geographic coordinate corresponding to the center of the panned map
  const pannedCenterCoords = useMemo(() => {
    const latRad = (userCoords.lat * Math.PI) / 180;
    const dLatKm = -panOffset.y / pxPerKm;
    const dLngKm = panOffset.x / (pxPerKm * Math.cos(latRad));
    return {
      lat: Number((userCoords.lat + dLatKm / 110.574).toFixed(5)),
      lng: Number((userCoords.lng + dLngKm / 111.32).toFixed(5))
    };
  }, [userCoords, panOffset, pxPerKm]);

  // Mouse pan event handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
  }, [panOffset]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return;
    const newX = e.clientX - dragStart.x;
    const newY = e.clientY - dragStart.y;
    setPanOffset({ x: newX, y: newY });
    setIsFollowMe(false);
  }, [isDragging, dragStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleResetPan = useCallback(() => {
    setPanOffset({ x: 0, y: 0 });
    setIsFollowMe(true);
    if (onBackToMyLocation) onBackToMyLocation();
  }, [onBackToMyLocation]);

  // Calculate pixel positions for restaurants relative to center + panOffset
  const plottedRestaurants = useMemo(() => {
    const latRad = (userCoords.lat * Math.PI) / 180;
    return restaurants.map((r) => {
      const coords = (r as any).coordinates || { lat: (r as any).latitude, lng: (r as any).longitude };
      const dxKm = (coords.lng - userCoords.lng) * Math.cos(latRad) * 111.32;
      const dyKm = (coords.lat - userCoords.lat) * 110.574;
      const x = center + dxKm * pxPerKm + panOffset.x;
      const y = center - dyKm * pxPerKm + panOffset.y;
      return {
        ...r,
        mapX: x,
        mapY: y,
        inRadius: Math.sqrt(dxKm * dxKm + dyKm * dyKm) <= radiusKm
      };
    });
  }, [restaurants, userCoords, center, pxPerKm, radiusKm, panOffset]);

  // Pixel radius for GPS accuracy circle (C5)
  const accuracyPx = useMemo(() => {
    if (!accuracy || accuracy <= 0) return 0;
    const accKm = accuracy / 1000;
    return Math.max(10, Math.min(80, accKm * pxPerKm));
  }, [accuracy, pxPerKm]);

  return (
    <div
      className="relative w-full h-[600px] bg-[var(--bg-elevated)] border border-[var(--border)] rounded-3xl overflow-hidden shadow-2xl flex flex-col justify-between"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Top Map Controls Overlay */}
      <div className="absolute top-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center space-x-2 bg-[var(--surface)]/90 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-[var(--border)] text-xs shadow-lg">
          <Navigation className="w-4 h-4 text-amber-500 animate-pulse shrink-0" />
          <span className="text-[var(--fg-main)] font-medium truncate max-w-[180px]">{locationLabel}</span>
          <span className="text-[10px] text-[var(--fg-subtle)]">({radiusKm} km)</span>
          <button
            onClick={onOpenLocationModal}
            className="text-[11px] text-amber-500 hover:underline font-semibold ml-1 shrink-0"
          >
            Change
          </button>
        </div>

        <div className="pointer-events-auto flex items-center space-x-1.5 bg-[var(--surface)]/90 backdrop-blur-md p-1.5 rounded-2xl border border-[var(--border)] shadow-lg">
          {/* Follow Me Toggle */}
          <button
            onClick={() => {
              if (isFollowMe) {
                setIsFollowMe(false);
              } else {
                handleResetPan();
              }
            }}
            className={`p-1.5 rounded-lg transition-colors ${
              isFollowMe
                ? 'bg-amber-500/20 text-amber-400 font-bold'
                : 'text-[var(--fg-muted)] hover:text-white hover:bg-[var(--surface-hover)]'
            }`}
            title={isFollowMe ? 'Following location' : 'Follow me'}
          >
            <LocateFixed className="w-4 h-4" />
          </button>

          <div className="w-[1px] h-4 bg-[var(--border)]" />

          <button
            onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.25))}
            className="p-1.5 text-[var(--fg-muted)] hover:text-white rounded-lg hover:bg-[var(--surface-hover)] transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <span className="text-[10px] text-[var(--fg-subtle)] px-1 font-mono">{Math.round(zoomLevel * 100)}%</span>
          <button
            onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.25))}
            className="p-1.5 text-[var(--fg-muted)] hover:text-white rounded-lg hover:bg-[var(--surface-hover)] transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setZoomLevel(1);
              setPanOffset({ x: 0, y: 0 });
              setIsFollowMe(true);
            }}
            className="p-1.5 text-[var(--fg-muted)] hover:text-white rounded-lg hover:bg-[var(--surface-hover)] transition-colors"
            title="Reset Map View"
          >
            <Compass className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Floating "Search This Area" / "Back to My Location" banner when user pans (C5) */}
      {isPannedAway && (
        <div className="absolute top-18 left-1/2 -translate-x-1/2 z-20 flex items-center space-x-2 animate-fade-in pointer-events-auto">
          {onSearchThisArea && (
            <button
              onClick={() => onSearchThisArea(pannedCenterCoords)}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs rounded-full shadow-2xl flex items-center space-x-1.5 transition-all hover:scale-105"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search this area</span>
            </button>
          )}
          <button
            onClick={handleResetPan}
            className="px-3.5 py-2 bg-[var(--surface)]/95 hover:bg-[var(--surface-hover)] text-[var(--fg-main)] text-xs rounded-full border border-[var(--border)] shadow-xl flex items-center space-x-1 transition-all"
          >
            <LocateFixed className="w-3.5 h-3.5 text-amber-500" />
            <span>Back to my location</span>
          </button>
        </div>
      )}

      {/* Interactive Radar SVG Canvas */}
      <svg
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        className={`w-full h-full select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onMouseDown={handleMouseDown}
      >
        <defs>
          <radialGradient id="radarGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={mapTokens.accent} stopOpacity="0.14" />
            <stop offset="70%" stopColor={mapTokens.accent} stopOpacity="0.04" />
            <stop offset="100%" stopColor={mapTokens.accent} stopOpacity="0" />
          </radialGradient>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke={mapTokens.grid} strokeWidth="0.75" />
          </pattern>
        </defs>

        <rect width={viewBoxSize} height={viewBoxSize} fill="url(#grid)" />

        {/* Concentric Distance Rings with Radar Projection */}
        {[0.25, 0.5, 0.75, 1.0].map((ratio, i) => (
          <g key={i}>
            <circle
              cx={center + panOffset.x}
              cy={center + panOffset.y}
              r={maxRadiusPx * ratio}
              fill={ratio === 1.0 ? 'url(#radarGlow)' : 'none'}
              stroke={mapTokens.radarCircles}
              strokeDasharray={ratio === 1.0 ? '4 4' : '2 3'}
              strokeWidth={ratio === 1.0 ? '1.5' : '1'}
            />
            <text
              x={center + panOffset.x + maxRadiusPx * ratio - 4}
              y={center + panOffset.y - 6}
              fill={mapTokens.labels}
              fontSize="9"
              textAnchor="end"
              className="font-mono select-none"
            >
              {Math.round(radiusKm * ratio)} km
            </text>
          </g>
        ))}

        {/* Crosshair Center Lines */}
        <line
          x1={center + panOffset.x}
          y1={20}
          x2={center + panOffset.x}
          y2={viewBoxSize - 20}
          stroke={mapTokens.grid}
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <line
          x1={20}
          y1={center + panOffset.y}
          x2={viewBoxSize - 20}
          y2={center + panOffset.y}
          stroke={mapTokens.grid}
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* User Geolocation Dot & Accuracy Circle (C5) */}
        <g transform={`translate(${center + panOffset.x}, ${center + panOffset.y})`}>
          {accuracyPx > 0 && (
            <circle
              r={accuracyPx}
              fill="#3b82f6"
              fillOpacity="0.08"
              stroke="#3b82f6"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
          )}
          <circle r="18" fill="#3b82f6" fillOpacity="0.18" className="animate-ping" />
          <circle r="9" fill="#3b82f6" fillOpacity="0.35" />
          <circle r="5" fill="#3b82f6" stroke="#ffffff" strokeWidth="1.5" />
          <text y="18" fill={mapTokens.accent} fontSize="10" textAnchor="middle" fontWeight="bold">
            You Are Here
          </text>
        </g>

        {/* Dynamic Restaurant Pins with Open/Closed/Closing-Soon styling (C5) */}
        {plottedRestaurants.map((r) => {
          const isSelected = selectedPin?.id === r.id;
          const isClosingSoon = Boolean((r as any).closingSoon);
          const isOpenNow = (r as any).openNow !== undefined ? (r as any).openNow : ((r as any).openingHours?.isOpenNow ?? true);

          let pinColor = '#f59e0b';
          if (!isOpenNow) {
            pinColor = '#78716c';
          } else if (isClosingSoon) {
            pinColor = '#f97316';
          } else if (r.dietary.pureVeg) {
            pinColor = '#10b981';
          } else if (r.dietary.halal) {
            pinColor = '#14b8a6';
          } else if (r.priceLevel === 'luxury') {
            pinColor = '#a855f7';
          }

          return (
            <g
              key={r.id}
              transform={`translate(${r.mapX}, ${r.mapY})`}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedPin(r);
              }}
              className="cursor-pointer transition-transform hover:scale-125"
            >
              {isSelected && (
                <circle r="18" fill={pinColor} fillOpacity="0.25" className="animate-pulse" />
              )}
              {isClosingSoon && (
                <circle r="15" fill="#f97316" fillOpacity="0.2" className="animate-ping" />
              )}
              <circle
                r={isSelected ? 11 : 9}
                fill={mapTokens.pinBg}
                stroke={pinColor}
                strokeWidth={isSelected ? 3 : 2}
                strokeOpacity={isOpenNow ? 1 : 0.6}
                className="shadow-lg"
              />
              <circle r="3.5" fill={pinColor} opacity={isOpenNow ? 1 : 0.6} />
              <text
                y={-14}
                fill={isSelected ? mapTokens.accent : mapTokens.labelFill}
                fontSize="10"
                fontWeight={isSelected ? 'bold' : 'normal'}
                opacity={isOpenNow ? 1 : 0.65}
                textAnchor="middle"
                className="drop-shadow-md select-none pointer-events-none"
              >
                {r.name.length > 16 ? r.name.substring(0, 14) + '...' : r.name}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Selected Restaurant Detail Popup Overlay */}
      {selectedPin ? (
        <div className="absolute bottom-4 left-4 right-4 z-30 bg-[var(--surface)]/95 backdrop-blur-md border border-amber-500/40 rounded-2xl p-4 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-center space-x-3.5 w-full sm:w-auto">
            {selectedPin.photos && selectedPin.photos[0] ? (
              <img
                src={selectedPin.photos[0]}
                alt={selectedPin.name}
                className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[var(--border)]"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-stone-800 flex items-center justify-center shrink-0 border border-[var(--border)]">
                <Navigation className="w-6 h-6 text-amber-500" />
              </div>
            )}
            <div className="space-y-1 min-w-0">
              <div className="flex items-center space-x-2">
                <h4 className="font-serif font-bold text-sm text-[var(--fg-main)] truncate">{selectedPin.name}</h4>
                <div className="flex items-center space-x-1 bg-amber-500/10 px-1.5 py-0.2 rounded text-amber-400 font-bold text-xs shrink-0">
                  <Star className="w-3 h-3 fill-current text-amber-400" />
                  <span>{selectedPin.rating.toFixed(1)}</span>
                </div>
              </div>
              <p className="text-xs text-[var(--fg-muted)] truncate">
                {selectedPin.cuisines.join(', ')} • {selectedPin.priceRange}
              </p>
              <div className="flex items-center space-x-2 text-[11px] text-[var(--fg-subtle)]">
                <span className="text-amber-500 font-semibold">
                  {(selectedPin as any).distanceKm || (selectedPin as any).distanceMeters
                    ? `${(selectedPin as any).distanceKm || (((selectedPin as any).distanceMeters || 0) / 1000).toFixed(1)} km away`
                    : ''}
                </span>
                {(selectedPin as any).walkingEtaMinutes && (
                  <>
                    <span>•</span>
                    <span className="text-emerald-500 font-medium">{(selectedPin as any).walkingEtaMinutes} min walk</span>
                  </>
                )}
                <span>•</span>
                <span className="truncate">{selectedPin.neighborhood}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2 w-full sm:w-auto shrink-0 justify-end">
            <button
              onClick={() => setSelectedPin(null)}
              className="p-2 text-[var(--fg-subtle)] hover:text-[var(--fg-main)] rounded-xl bg-[var(--surface-hover)] transition-colors"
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
        <div className="p-3 bg-[var(--surface)]/80 backdrop-blur-sm border-t border-[var(--border)] flex items-center justify-between text-xs text-[var(--fg-subtle)]">
          <div className="flex items-center space-x-3 overflow-x-auto py-0.5">
            <span className="flex items-center space-x-1 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              <span>Pure Veg</span>
            </span>
            <span className="flex items-center space-x-1 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-500 inline-block" />
              <span>Halal</span>
            </span>
            <span className="flex items-center space-x-1 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-500 inline-block" />
              <span>Luxury</span>
            </span>
            <span className="flex items-center space-x-1 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
              <span>Open</span>
            </span>
            <span className="flex items-center space-x-1 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-stone-500 inline-block" />
              <span>Closed</span>
            </span>
          </div>
          <span className="hidden sm:inline text-[11px] shrink-0">Drag to pan map • Click pin to view details</span>
        </div>
      )}
    </div>
  );
};
