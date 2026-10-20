import React, { useState } from 'react';
import { MapPin, Navigation, X, Check, Globe, Loader2, AlertCircle } from 'lucide-react';
import { CITY_COORDINATES } from '../types/index.js';
import { api } from '../api/client.js';

interface LocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLabel: string;
  currentCoords?: { lat: number; lng: number };
  currentRadius: number;
  onSelectLocation: (coords: { lat: number; lng: number }, label: string, radius: number) => void;
}

export const LocationModal: React.FC<LocationModalProps> = ({
  isOpen,
  onClose,
  currentLabel,
  currentCoords,
  currentRadius,
  onSelectLocation
}) => {
  const [customInput, setCustomInput] = useState('');
  const [radius, setRadius] = useState(currentRadius || 5);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCurrentLocation = () => {
    setIsDetecting(true);
    setErrorMsg(null);

    if (!navigator.geolocation) {
      setErrorMsg('Geolocation is not supported by your browser environment.');
      setIsDetecting(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsDetecting(false);
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        onSelectLocation(
          { lat, lng },
          `Current Location (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
          radius
        );
        onClose();
      },
      (error) => {
        setIsDetecting(false);
        if (error.code === error.PERMISSION_DENIED) {
          setErrorMsg('Location access was denied. Please select a city below or search manually.');
        } else if (error.code === error.TIMEOUT) {
          setErrorMsg('Location request timed out. Please retry or enter an area manually.');
        } else {
          setErrorMsg('Device location is unavailable. Please select a dining hub below.');
        }
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  const handlePresetCity = (name: string, lat: number, lng: number, label: string) => {
    onSelectLocation({ lat, lng }, label, radius);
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
        onSelectLocation({ lat: val.lat, lng: val.lng }, `${val.city}, ${val.country}`, radius);
        onClose();
        return;
      }
    }

    try {
      const geo = await api.geocodeLocation(query);
      setIsGeocoding(false);
      if (geo && typeof geo.lat === 'number' && typeof geo.lng === 'number') {
        onSelectLocation({ lat: geo.lat, lng: geo.lng }, geo.label || query, radius);
        onClose();
      } else {
        setErrorMsg(`Could not locate "${query}". Please enter a valid area, street, or city.`);
      }
    } catch {
      setIsGeocoding(false);
      setErrorMsg(`Unable to locate "${query}". Please check spelling or select a city below.`);
    }
  };

  const presets = [
    { name: 'Bengaluru (Koramangala / Indiranagar)', key: 'bengaluru' },
    { name: 'Mumbai (Lower Parel / Bandra)', key: 'mumbai' },
    { name: 'New Delhi (Chanakyapuri / CP)', key: 'delhi' },
    { name: 'Hyderabad (Secunderabad / Banjara)', key: 'hyderabad' },
    { name: 'New York City (Manhattan)', key: 'new york' },
    { name: 'San Francisco (Bay Area)', key: 'san francisco' }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div className="bg-stone-900 border border-stone-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl text-stone-100 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 flex items-center justify-center">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-serif font-bold text-lg text-white">Choose Your Dining Location</h3>
            <p className="text-xs text-stone-400">Search radius and distance will be calculated from this point</p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-200 text-xs">
            {errorMsg}
          </div>
        )}

        <button
          onClick={handleCurrentLocation}
          disabled={isDetecting}
          className="w-full flex items-center justify-between p-3.5 mb-5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-medium text-xs shadow-lg shadow-orange-600/20 transition-all disabled:opacity-50"
        >
          <div className="flex items-center space-x-3">
            <Navigation className={`w-4 h-4 ${isDetecting ? 'animate-spin' : ''}`} />
            <div className="text-left">
              <span className="block font-semibold">
                {isDetecting ? 'Detecting Precise Location...' : 'Use Current Device Location'}
              </span>
              <span className="text-[11px] text-amber-100/80">Requires browser GPS permission</span>
            </div>
          </div>
          <span className="text-[11px] bg-black/20 px-2 py-0.5 rounded">Auto</span>
        </button>

        <div className="mb-5 p-3 rounded-xl bg-stone-800/50 border border-stone-800">
          <div className="flex justify-between items-center mb-2 text-xs">
            <span className="text-stone-300 font-medium">Search Radius</span>
            <span className="text-amber-400 font-bold font-mono">{radius} km</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5 mb-2.5">
            {[1, 3, 5, 10].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRadius(r)}
                className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-colors text-center ${
                  radius === r
                    ? 'bg-amber-600 text-white font-bold'
                    : 'bg-stone-800 text-stone-300 hover:text-white hover:bg-stone-750'
                }`}
              >
                {r} km
              </button>
            ))}
          </div>
          <input
            type="range"
            min="1"
            max="25"
            step="1"
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            className="w-full accent-amber-500 h-1.5 bg-stone-700 rounded-lg cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-stone-400 mt-1 font-mono">
            <span>1 km (Walk)</span>
            <span>5 km (Local)</span>
            <span>10 km (District)</span>
            <span>25 km (City)</span>
          </div>
        </div>

        <form onSubmit={handleCustomSubmit} className="mb-5">
          <label className="block text-xs font-semibold text-stone-300 mb-1.5">
            Manual Search by Neighborhood, Landmark or City
          </label>
          <div className="flex space-x-2">
            <input
              type="text"
              placeholder="e.g. Koramangala, Indiranagar, Bandra, Connaught Place..."
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              disabled={isGeocoding}
              className="flex-1 px-3.5 py-2 rounded-xl bg-stone-800 border border-stone-700 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isGeocoding || !customInput.trim()}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
            >
              {isGeocoding && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isGeocoding ? 'Finding...' : 'Set Area'}</span>
            </button>
          </div>
        </form>

        <div>
          <label className="block text-xs font-semibold text-stone-300 mb-2">
            Popular Dining Cities
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {presets.map((p) => {
              const coords = CITY_COORDINATES[p.key];
              const isSelected = currentLabel.toLowerCase().includes(p.key);
              return (
                <button
                  key={p.key}
                  onClick={() => handlePresetCity(p.key, coords.lat, coords.lng, `${coords.city}, ${coords.country}`)}
                  className={`text-left p-2.5 rounded-xl border text-xs transition-all flex items-center justify-between ${
                    isSelected
                      ? 'bg-amber-500/10 border-amber-500/50 text-amber-300'
                      : 'bg-stone-850 border-stone-800 text-stone-300 hover:bg-stone-800 hover:border-stone-700'
                  }`}
                >
                  <span className="truncate">{p.name}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0 ml-1" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
