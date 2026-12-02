import React, { useState } from 'react';
import {
  MapPin,
  Navigation,
  X,
  Check,
  Loader2,
  AlertCircle,
  HelpCircle,
  Trash2,
  ShieldCheck,
  Compass
} from 'lucide-react';
import { CITY_COORDINATES, getPopularAreasForCity, PopularArea } from '../types/index.js';
import { api } from '../api/client.js';
import { useLocation } from '../context/LocationContext.js';

interface LocationModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  currentLabel?: string;
  currentCoords?: { lat: number; lng: number };
  currentRadius?: number;
  onSelectLocation?: (coords: { lat: number; lng: number }, label: string, radius: number) => void;
}

export const LocationModal: React.FC<LocationModalProps> = ({
  isOpen: propIsOpen,
  onClose: propOnClose,
  currentLabel: propCurrentLabel,
  currentCoords: propCurrentCoords,
  currentRadius: propCurrentRadius,
  onSelectLocation: propOnSelectLocation
}) => {
  const locationCtx = useLocation();

  const isOpen = propIsOpen !== undefined ? propIsOpen : locationCtx.isLocationModalOpen;
  const onClose = propOnClose || locationCtx.closeLocationModal;
  const currentLabel = propCurrentLabel || locationCtx.label;
  const currentCoords = propCurrentCoords || locationCtx.coords;
  const currentRadius = propCurrentRadius !== undefined ? propCurrentRadius : locationCtx.radiusKm;

  const [customInput, setCustomInput] = useState('');
  const [radius, setRadius] = useState(currentRadius || 15);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showBrowserHelp, setShowBrowserHelp] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteSuccess, setDeleteSuccess] = useState(false);

  const [selectedCityKey, setSelectedCityKey] = useState<string>(() => getPopularAreasForCity(currentLabel).cityKey);

  React.useEffect(() => {
    setSelectedCityKey(getPopularAreasForCity(currentLabel).cityKey);
  }, [currentLabel]);

  const activeCityData = getPopularAreasForCity(selectedCityKey || currentLabel);

  if (!isOpen) return null;

  const handleCurrentLocation = async () => {
    setIsDetecting(true);
    setErrorMsg(null);
    try {
      await locationCtx.refresh();
      setIsDetecting(false);
      onClose();
    } catch {
      setIsDetecting(false);
      setErrorMsg('Location request timed out. Please check browser permissions or select a city below.');
    }
  };

  const handlePresetCity = (name: string, lat: number, lng: number, cityLabel: string) => {
    if (propOnSelectLocation) {
      propOnSelectLocation({ lat, lng }, cityLabel, radius);
    } else {
      locationCtx.setManualLocation({ lat, lng }, cityLabel, radius);
    }
    onClose();
  };

  const handleCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = customInput.trim();
    if (!query) return;

    setIsGeocoding(true);
    setErrorMsg(null);

    const clean = query.toLowerCase();
    for (const [key, val] of Object.entries(CITY_COORDINATES)) {
      if (clean === key || clean.includes(key)) {
        setIsGeocoding(false);
        const cityLabel = `${val.city}, ${val.country}`;
        if (propOnSelectLocation) {
          propOnSelectLocation({ lat: val.lat, lng: val.lng }, cityLabel, radius);
        } else {
          locationCtx.setManualLocation({ lat: val.lat, lng: val.lng }, cityLabel, radius);
        }
        onClose();
        return;
      }
    }

    try {
      const geo = await api.geocodeLocation(query);
      setIsGeocoding(false);
      if (geo && typeof geo.lat === 'number' && typeof geo.lng === 'number') {
        const areaLabel = geo.label || query;
        if (propOnSelectLocation) {
          propOnSelectLocation({ lat: geo.lat, lng: geo.lng }, areaLabel, radius);
        } else {
          locationCtx.setManualLocation({ lat: geo.lat, lng: geo.lng }, areaLabel, radius);
        }
        onClose();
      } else {
        setErrorMsg(`Could not locate "${query}". Please enter a valid area, street, or city.`);
      }
    } catch {
      setIsGeocoding(false);
      setErrorMsg(`Unable to locate "${query}". Please check spelling or select a city below.`);
    }
  };

  const handleDeleteLocationData = async () => {
    setIsDeleting(true);
    try {
      await locationCtx.deleteLocationData();
      setDeleteSuccess(true);
      setTimeout(() => setDeleteSuccess(false), 3000);
    } catch {
      setErrorMsg('Failed to delete location data.');
    } finally {
      setIsDeleting(false);
    }
  };

  const presets = [
    { name: 'Bengaluru', sub: 'Koramangala, Indiranagar', key: 'bengaluru' },
    { name: 'Mumbai', sub: 'Bandra, Lower Parel', key: 'mumbai' },
    { name: 'New Delhi', sub: 'Connaught Place, CP', key: 'delhi' },
    { name: 'Hyderabad', sub: 'Gachibowli, Jubilee Hills', key: 'hyderabad' },
    { name: 'Chennai', sub: 'T. Nagar, Anna Nagar', key: 'chennai' },
    { name: 'Pune', sub: 'Koregaon Park, FC Road', key: 'pune' },
    { name: 'Kolkata', sub: 'Park Street, Salt Lake', key: 'kolkata' }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in overflow-y-auto">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-3xl w-full max-w-lg p-6 sm:p-7 shadow-2xl text-fg relative my-8">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 text-[var(--fg-subtle)] hover:text-white rounded-xl hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
          title="Close location modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center space-x-3 mb-5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shadow-md shadow-amber-500/10">
            <MapPin className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h3 className="font-serif font-bold text-lg text-white">Choose Your Dining Location</h3>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs text-[var(--fg-subtle)]">Current:</span>
              <span className="text-xs font-semibold text-amber-300 max-w-[200px] truncate">
                {currentLabel}
              </span>
              {locationCtx.isAutoDetected ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Live
                </span>
              ) : locationCtx.status === 'approximate' ? (
                <span className="text-[10px] font-medium text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full">
                  Approximate
                </span>
              ) : (
                <span className="text-[10px] font-medium text-[var(--fg-subtle)] bg-[var(--surface-hover)] px-2 py-0.5 rounded-full">
                  Manual
                </span>
              )}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3.5 rounded-2xl bg-rose-950/60 border border-rose-800/80 text-rose-200 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1">{errorMsg}</div>
          </div>
        )}

        {/* Browser Permission Blocked Alert */}
        {locationCtx.status === 'denied' && (
          <div className="mb-4 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs">
            <div className="flex items-center justify-between font-semibold text-amber-300 mb-1">
              <span className="flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-amber-400" />
                Browser Location Permission Blocked
              </span>
              <button
                type="button"
                onClick={() => setShowBrowserHelp(!showBrowserHelp)}
                className="text-[11px] underline hover:text-amber-200 cursor-pointer"
              >
                {showBrowserHelp ? 'Hide Help' : 'How to Unblock'}
              </button>
            </div>
            <p className="text-[var(--fg-muted)] font-light text-[11px]">
              Location access is blocked in your browser settings. You can pick an area below, or enable permissions.
            </p>
            {showBrowserHelp && (
              <div className="mt-2.5 pt-2.5 border-t border-amber-500/20 text-[11px] text-[var(--fg-muted)] space-y-1 font-mono">
                <div>• <strong>Chrome / Edge:</strong> Click the padlock 🔒 icon left of the URL → Site Settings → Set Location to &ldquo;Allow&rdquo;.</div>
                <div>• <strong>Safari:</strong> Safari menu → Settings for this Website → Location → Allow.</div>
                <div>• <strong>Firefox:</strong> Click the crossed-out pin 📍 in address bar → Clear Blocked permission.</div>
              </div>
            )}
          </div>
        )}

        {/* Use My Current Location Button */}
        <button
          onClick={handleCurrentLocation}
          disabled={isDetecting}
          className="w-full flex items-center justify-between p-3.5 mb-5 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-bold text-xs shadow-lg shadow-amber-500/20 transition-all disabled:opacity-50 cursor-pointer active:scale-98"
        >
          <div className="flex items-center space-x-3">
            <Navigation className={`w-4 h-4 ${isDetecting ? 'animate-spin' : ''}`} />
            <div className="text-left">
              <span className="block font-bold">
                {isDetecting ? 'Detecting Precise Location...' : 'Use My Current Location'}
              </span>
              <span className="text-[10px] text-stone-900/80 font-normal">
                Automatic high-accuracy GPS & neighborhood detection
              </span>
            </div>
          </div>
          <span className="text-[10px] bg-[var(--bg-elevated)]/20 text-stone-950 font-mono font-bold px-2.5 py-1 rounded-full">
            Auto
          </span>
        </button>

        {/* Search Radius Slider */}
        <div className="mb-5 p-4 rounded-2xl bg-[var(--bg-elevated)]/60 border border-[var(--border)]">
          <div className="flex justify-between items-center mb-2 text-xs">
            <span className="text-[var(--fg-muted)] font-semibold flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-amber-400" />
              Search Radius
            </span>
            <span className="text-amber-400 font-bold font-mono text-sm">{radius} km</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5 mb-2.5">
            {[1, 3, 5, 10, 25].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRadius(r);
                  locationCtx.setRadiusKm(r);
                }}
                className={`py-1.5 px-2 rounded-xl text-xs font-semibold transition-all text-center cursor-pointer ${
                  radius === r
                    ? 'bg-amber-500 text-stone-950 font-bold shadow-md shadow-amber-500/20'
                    : 'bg-stone-850 text-[var(--fg-muted)] hover:text-white hover:bg-[var(--surface-hover)]'
                }`}
              >
                {r} km
              </button>
            ))}
          </div>
          <input
            type="range"
            min="1"
            max="50"
            step="1"
            value={radius}
            onChange={(e) => {
              const val = Number(e.target.value);
              setRadius(val);
              locationCtx.setRadiusKm(val);
            }}
            className="w-full accent-amber-500 h-1.5 bg-[var(--surface-hover)] rounded-lg cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-[var(--fg-subtle)] mt-1.5 font-mono">
            <span>1 km (Walk)</span>
            <span>5 km (Local)</span>
            <span>25 km (District)</span>
            <span>50 km (Metro)</span>
          </div>
        </div>

        {/* Manual Search Form */}
        <form onSubmit={handleCustomSubmit} className="mb-5">
          <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1.5">
            Search Area, Locality or Landmark
          </label>
          <div className="flex space-x-2">
            <input
              type="text"
              placeholder={`e.g. ${activeCityData.areas.slice(0, 3).map((a) => a.name).join(', ')}...`}
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              disabled={isGeocoding}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)]/80 border border-[var(--border)] text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isGeocoding || !customInput.trim()}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 disabled:opacity-50 text-stone-950 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              {isGeocoding && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isGeocoding ? 'Finding...' : 'Set Area'}</span>
            </button>
          </div>
        </form>

        {/* Popular Hub Presets */}
        <div className="mb-5">
          <div className="flex items-center justify-between mb-2">
            <label className="block text-xs font-semibold text-[var(--fg-muted)]">
              Select City or Dining Hub
            </label>
            <span className="text-[11px] text-[var(--fg-subtle)]">
              Active: <strong className="text-amber-400">{activeCityData.cityName}</strong>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-3">
            {presets.map((p) => {
              const isSelected = activeCityData.cityKey === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setSelectedCityKey(p.key)}
                  className={`text-left p-2 rounded-xl border text-xs transition-all flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/20 border-amber-500 text-amber-300 font-bold shadow-sm'
                      : 'bg-[var(--bg-elevated)]/60 border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:border-[var(--border)]'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="truncate">{p.name}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0 ml-1" />}
                  </div>
                  <span className="text-[10px] text-[var(--fg-subtle)] truncate mt-0.5">{p.sub}</span>
                </button>
              );
            })}
          </div>

          {/* Dynamic Popular Areas for Selected City */}
          <div className="p-3.5 rounded-2xl bg-[var(--bg-elevated)]/70 border border-amber-500/25 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-fg">
                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                <span>Popular Areas in {activeCityData.cityName}</span>
              </div>
              {CITY_COORDINATES[activeCityData.cityKey] && (
                <button
                  type="button"
                  onClick={() => {
                    const coords = CITY_COORDINATES[activeCityData.cityKey];
                    handlePresetCity(activeCityData.cityKey, coords.lat, coords.lng, `${coords.city}, ${coords.country}`);
                  }}
                  className="text-[11px] font-semibold text-amber-400 hover:text-amber-300 hover:underline cursor-pointer"
                >
                  Select Entire City ({activeCityData.cityName})
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {activeCityData.areas.map((area) => (
                <button
                  key={area.name}
                  type="button"
                  onClick={() => {
                    const areaLabel = `${area.name}, ${activeCityData.cityName}`;
                    if (propOnSelectLocation) {
                      propOnSelectLocation({ lat: area.lat, lng: area.lng }, areaLabel, radius);
                    } else {
                      locationCtx.setManualLocation({ lat: area.lat, lng: area.lng }, areaLabel, radius);
                    }
                    onClose();
                  }}
                  className="text-left px-2.5 py-2 rounded-xl bg-[var(--surface)] hover:bg-amber-500/15 border border-[var(--border)] hover:border-amber-500/40 text-xs text-[var(--fg-muted)] hover:text-amber-300 transition-all flex items-center space-x-1.5 cursor-pointer group"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400/70 group-hover:bg-amber-400 shrink-0" />
                  <span className="truncate">{area.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Privacy Section */}
        <div className="pt-4 border-t border-[var(--border)]/80 flex items-center justify-between text-xs text-[var(--fg-subtle)]">
          <span className="flex items-center gap-1 text-[11px]">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Privacy protected & rounded</span>
          </span>
          <button
            type="button"
            onClick={handleDeleteLocationData}
            disabled={isDeleting}
            className="text-[11px] text-[var(--fg-subtle)] hover:text-rose-400 flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3 h-3" />
            <span>{isDeleting ? 'Deleting...' : deleteSuccess ? 'Deleted ✓' : 'Delete my location data'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
