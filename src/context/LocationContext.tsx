import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../api/client.js';
import { useAuth } from './AuthContext.js';

export type LocationStatus = 'detecting' | 'granted' | 'denied' | 'unavailable' | 'manual' | 'approximate';

export interface LocationContextType {
  coords: { lat: number; lng: number } | null;
  accuracy: number | null;
  label: string;
  status: LocationStatus;
  isAutoDetected: boolean;
  radiusKm: number;
  setRadiusKm: (r: number) => void;
  refresh: () => Promise<void>;
  setManualLocation: (coords: { lat: number; lng: number }, label: string, radiusKm?: number) => void;
  promptLocationAccess: () => void;
  showInAppPrompt: boolean;
  dismissInAppPrompt: () => void;
  isLocationModalOpen: boolean;
  openLocationModal: () => void;
  closeLocationModal: () => void;
  distanceMovedToast: {
    show: boolean;
    newCoords: { lat: number; lng: number };
    newLabel: string;
  } | null;
  confirmMovedLocation: () => void;
  dismissMovedToast: () => void;
  deleteLocationData: () => Promise<void>;
}

const LocationContext = createContext<LocationContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'smartdine_manual_location';
const IN_APP_PROMPT_DISMISSED_KEY = 'smartdine_loc_prompt_dismissed';

// Haversine distance in meters
function getHaversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371e3; // metres
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export const LocationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.coords) return parsed.coords;
      }
    } catch {}
    return { lat: 12.9716, lng: 77.5946 };
  });

  const [label, setLabel] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.label) return parsed.label;
      }
    } catch {}
    return 'Bengaluru, India';
  });

  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [status, setStatus] = useState<LocationStatus>('approximate');
  const [isAutoDetected, setIsAutoDetected] = useState<boolean>(false);
  const [radiusKm, setRadiusKm] = useState<number>(15);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState<boolean>(false);
  const [showInAppPrompt, setShowInAppPrompt] = useState<boolean>(false);
  const [distanceMovedToast, setDistanceMovedToast] = useState<{
    show: boolean;
    newCoords: { lat: number; lng: number };
    newLabel: string;
  } | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const lastResolvedCoordsRef = useRef<{ lat: number; lng: number } | null>(coords);
  const lastAccuracyRef = useRef<number | null>(null);

  const openLocationModal = useCallback(() => setIsLocationModalOpen(true), []);
  const closeLocationModal = useCallback(() => setIsLocationModalOpen(false), []);

  const dismissInAppPrompt = useCallback(() => {
    setShowInAppPrompt(false);
    try {
      sessionStorage.setItem(IN_APP_PROMPT_DISMISSED_KEY, 'true');
    } catch {}
  }, []);

  const dismissMovedToast = useCallback(() => {
    setDistanceMovedToast(null);
  }, []);

  const confirmMovedLocation = useCallback(() => {
    if (distanceMovedToast) {
      setCoords(distanceMovedToast.newCoords);
      setLabel(distanceMovedToast.newLabel);
      lastResolvedCoordsRef.current = distanceMovedToast.newCoords;
      setDistanceMovedToast(null);
    }
  }, [distanceMovedToast]);

  const setManualLocation = useCallback(
    (newCoords: { lat: number; lng: number }, newLabel: string, newRadius?: number) => {
      // Manual selection overrides auto-detection
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setCoords(newCoords);
      setLabel(newLabel);
      setAccuracy(null);
      setStatus('manual');
      setIsAutoDetected(false);
      lastResolvedCoordsRef.current = newCoords;
      if (typeof newRadius === 'number') {
        setRadiusKm(newRadius);
      }
      try {
        localStorage.setItem(
          LOCAL_STORAGE_KEY,
          JSON.stringify({ coords: newCoords, label: newLabel, isManual: true })
        );
      } catch {}
    },
    []
  );

  const deleteLocationData = useCallback(async () => {
    try {
      await api.deleteLocationData();
    } catch {}
    try {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch {}
    setCoords({ lat: 12.9716, lng: 77.5946 });
    setLabel('Bengaluru, India (Default)');
    setStatus('approximate');
    setIsAutoDetected(false);
    setAccuracy(null);
  }, []);

  // Update server if user logged in and permits storeLocationHistory
  const syncCoarseLocationToServer = useCallback(
    (latitude: number, longitude: number) => {
      if (!user) return;
      if (user.preferences?.storeLocationHistory === false) return;
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
        api.updateUserLocation(latitude, longitude, tz).catch(() => {});
      } catch {}
    },
    [user]
  );

  // Reverse geocode lat/lng to human label
  const resolveHumanLabel = useCallback(
    async (lat: number, lng: number, acc: number | null): Promise<string> => {
      try {
        const geo = await api.reverseGeocode(lat, lng);
        if (geo && geo.label) {
          if (acc && acc > 1000) {
            return `${geo.label} (Approximate)`;
          }
          return geo.label;
        }
      } catch {}
      if (acc && acc > 1000) {
        return `Area near (${lat.toFixed(2)}, ${lng.toFixed(2)})`;
      }
      return `Near (${lat.toFixed(3)}, ${lng.toFixed(3)})`;
    },
    []
  );

  // Stop watching
  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  // Start watching position with throttle
  const startWatchingPosition = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    stopWatching();

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const newLat = pos.coords.latitude;
        const newLng = pos.coords.longitude;
        const newAcc = pos.coords.accuracy;

        const prev = lastResolvedCoordsRef.current;
        if (!prev) {
          lastResolvedCoordsRef.current = { lat: newLat, lng: newLng };
          lastAccuracyRef.current = newAcc;
          const newLabel = await resolveHumanLabel(newLat, newLng, newAcc);
          setCoords({ lat: newLat, lng: newLng });
          setLabel(newLabel);
          setAccuracy(newAcc);
          setIsAutoDetected(true);
          setStatus(newAcc > 1000 ? 'approximate' : 'granted');
          syncCoarseLocationToServer(newLat, newLng);
          return;
        }

        const distanceM = getHaversineDistanceMeters(prev.lat, prev.lng, newLat, newLng);

        // If moved > 1000 m (1 km), show gentle toast: "You're now near X - refresh results?"
        if (distanceM > 1000) {
          const freshLabel = await resolveHumanLabel(newLat, newLng, newAcc);
          setDistanceMovedToast({
            show: true,
            newCoords: { lat: newLat, lng: newLng },
            newLabel: freshLabel
          });
          return;
        }

        // Only update state if user moved > 200 m or accuracy improved meaningfully (> 50m improvement)
        const accuracyImproved = lastAccuracyRef.current !== null && lastAccuracyRef.current - newAcc > 50;
        if (distanceM > 200 || accuracyImproved) {
          lastResolvedCoordsRef.current = { lat: newLat, lng: newLng };
          lastAccuracyRef.current = newAcc;
          const freshLabel = await resolveHumanLabel(newLat, newLng, newAcc);
          setCoords({ lat: newLat, lng: newLng });
          setLabel(freshLabel);
          setAccuracy(newAcc);
          setIsAutoDetected(true);
          setStatus(newAcc > 1000 ? 'approximate' : 'granted');
          syncCoarseLocationToServer(newLat, newLng);
        }
      },
      (err) => {
        console.warn('Geolocation watch error:', err.message);
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 10000 }
    );
  }, [resolveHumanLabel, stopWatching, syncCoarseLocationToServer]);

  // Request browser location permission with quick fix
  const executeGeolocationFix = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable');
      return;
    }

    setStatus('detecting');
    setShowInAppPrompt(false);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = pos.coords.accuracy;

        lastResolvedCoordsRef.current = { lat, lng };
        lastAccuracyRef.current = acc;

        const humanLabel = await resolveHumanLabel(lat, lng, acc);

        setCoords({ lat, lng });
        setLabel(humanLabel);
        setAccuracy(acc);
        setStatus(acc > 1000 ? 'approximate' : 'granted');
        setIsAutoDetected(true);

        try {
          localStorage.removeItem(LOCAL_STORAGE_KEY);
        } catch {}

        syncCoarseLocationToServer(lat, lng);
        startWatchingPosition();
      },
      async (err) => {
        console.warn('Geolocation prompt error:', err.message);
        if (err.code === err.PERMISSION_DENIED) {
          setStatus('denied');
        } else {
          setStatus('unavailable');
        }

        // Fall back to server approximate location (city-level)
        try {
          const approx = await api.getApproximateLocation();
          setCoords({ lat: approx.lat, lng: approx.lng });
          setLabel(approx.label || 'Bengaluru (Approximate - tap to set exact location)');
          setAccuracy(approx.accuracy || 10000);
          setStatus('approximate');
          setIsAutoDetected(false);
        } catch {
          // Fall back to last saved home or hardcoded default
          const home = user?.preferences?.savedLocations?.home;
          if (home) {
            setCoords({ lat: home.latitude, lng: home.longitude });
            setLabel(home.address || 'Saved Home Location');
          } else {
            setCoords({ lat: 12.9716, lng: 77.5946 });
            setLabel('Bengaluru (Default)');
          }
          setStatus('approximate');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 }
    );
  }, [resolveHumanLabel, startWatchingPosition, syncCoarseLocationToServer, user]);

  const promptLocationAccess = useCallback(() => {
    executeGeolocationFix();
  }, [executeGeolocationFix]);

  const refresh = useCallback(async () => {
    await executeGeolocationFix();
  }, [executeGeolocationFix]);

  // Handle visibilitychange: stop watch when tab hidden, resume when tab visible
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        stopWatching();
      } else if (document.visibilityState === 'visible' && isAutoDetected) {
        startWatchingPosition();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      stopWatching();
    };
  }, [isAutoDetected, startWatchingPosition, stopWatching]);

  // Initial detection order
  useEffect(() => {
    let isCancelled = false;

    async function checkInitialPermission() {
      // 1. Check if user already chose a manual location
      try {
        const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.isManual && parsed.coords) {
            setStatus('manual');
            setIsAutoDetected(false);
            return;
          }
        }
      } catch {}

      // 2. Check navigator.permissions
      if (typeof navigator !== 'undefined' && navigator.permissions && navigator.permissions.query) {
        try {
          const perm = await navigator.permissions.query({ name: 'geolocation' });
          if (isCancelled) return;

          if (perm.state === 'granted') {
            // Permission already granted: start immediately!
            executeGeolocationFix();
            return;
          }

          if (perm.state === 'denied') {
            setStatus('denied');
            // Load approximate location silently
            api.getApproximateLocation().then((approx) => {
              if (isCancelled) return;
              setCoords({ lat: approx.lat, lng: approx.lng });
              setLabel(approx.label);
              setStatus('approximate');
            }).catch(() => {});
            return;
          }

          // perm.state === 'prompt'
          // Show friendly in-app prompt BEFORE triggering browser prompt
          const dismissed = sessionStorage.getItem(IN_APP_PROMPT_DISMISSED_KEY);
          if (!dismissed) {
            setShowInAppPrompt(true);
          }
          // Seed approximate location while waiting
          api.getApproximateLocation().then((approx) => {
            if (isCancelled) return;
            setCoords({ lat: approx.lat, lng: approx.lng });
            setLabel(approx.label);
            setStatus('approximate');
          }).catch(() => {});
          return;
        } catch {
          // Browser does not support querying geolocation permission
        }
      }

      // Fallback if permissions.query unsupported
      const dismissed = sessionStorage.getItem(IN_APP_PROMPT_DISMISSED_KEY);
      if (!dismissed) {
        setShowInAppPrompt(true);
      }
      api.getApproximateLocation().then((approx) => {
        if (isCancelled) return;
        setCoords({ lat: approx.lat, lng: approx.lng });
        setLabel(approx.label);
        setStatus('approximate');
      }).catch(() => {});
    }

    checkInitialPermission();

    return () => {
      isCancelled = true;
    };
  }, [executeGeolocationFix]);

  return (
    <LocationContext.Provider
      value={{
        coords,
        accuracy,
        label,
        status,
        isAutoDetected,
        radiusKm,
        setRadiusKm,
        refresh,
        setManualLocation,
        promptLocationAccess,
        showInAppPrompt,
        dismissInAppPrompt,
        isLocationModalOpen,
        openLocationModal,
        closeLocationModal,
        distanceMovedToast,
        confirmMovedLocation,
        dismissMovedToast,
        deleteLocationData
      }}
    >
      {children}
    </LocationContext.Provider>
  );
};

export const useLocation = (): LocationContextType => {
  const context = useContext(LocationContext);
  if (!context) {
    throw new Error('useLocation must be used within a LocationProvider');
  }
  return context;
};
