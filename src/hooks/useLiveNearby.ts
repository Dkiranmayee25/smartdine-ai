import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  LiveRestaurant,
  LiveTravelMode,
  LiveDiscoveryResponse,
  PriceLevel,
  DietaryOptions
} from '../types/index.js';
import { api } from '../api/client.js';
import { getLiveCache, setLiveCache } from '../utils/offlineCache.js';

export interface UseLiveNearbyOptions {
  coords?: { lat: number; lng: number } | null;
  accuracy?: number | null;
  speedKmh?: number | null;
  travelMode?: LiveTravelMode;
  query?: string;
  cuisines?: string[];
  dietary?: (keyof DietaryOptions)[];
  priceLevels?: PriceLevel[];
  minRating?: number;
  openNow?: boolean;
  excludeClosingSoon?: boolean;
  sortBy?: 'distance' | 'rating' | 'recommended' | 'cost_asc' | 'cost_desc';
  radiusOverride?: number;
  batterySaver?: boolean;
  liveUpdatesEnabled?: boolean;
}

export interface UseLiveNearbyReturn {
  restaurants: LiveRestaurant[];
  isLoading: boolean;
  isBackgroundRefreshing: boolean;
  error: string | null;
  cellId: string | null;
  effectiveRadiusKm: number;
  total: number;
  ageLabel: string;
  isOffline: boolean;
  announcement: string;
  refresh: () => Promise<void>;
  staleCount: number;
}

// Distance helper in meters
function computeHaversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function useLiveNearby(options: UseLiveNearbyOptions): UseLiveNearbyReturn {
  const {
    coords,
    accuracy,
    speedKmh,
    travelMode = 'walk',
    query = '',
    cuisines,
    dietary,
    priceLevels,
    minRating,
    openNow = false,
    excludeClosingSoon = false,
    sortBy = 'distance',
    radiusOverride,
    batterySaver = false,
    liveUpdatesEnabled = true
  } = options;

  const [restaurants, setRestaurants] = useState<LiveRestaurant[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isBackgroundRefreshing, setIsBackgroundRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [cellId, setCellId] = useState<string | null>(null);
  const [effectiveRadiusKm, setEffectiveRadiusKm] = useState<number>(radiusOverride || 2);
  const [total, setTotal] = useState<number>(0);
  const [lastFetchedAt, setLastFetchedAt] = useState<number>(Date.now());
  const [ageSeconds, setAgeSeconds] = useState<number>(0);
  const [isOffline, setIsOffline] = useState<boolean>(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  const [announcement, setAnnouncement] = useState<string>('');

  // Refs for tracking state without re-triggering effects
  const lastFetchedCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastFetchTimeRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const previousRestaurantIdsRef = useRef<Set<string>>(new Set());

  // Determine movement threshold based on travel mode & speed (C1)
  const movementThresholdMeters = useMemo(() => {
    let base = travelMode === 'drive' ? 400 : travelMode === 'bike' ? 250 : 150;
    if (speedKmh && speedKmh > 20) {
      base = 400; // Speed-aware: vehicle movement uses higher distance threshold
    }
    return batterySaver ? base * 2 : base;
  }, [travelMode, speedKmh, batterySaver]);

  // Unique cache key for instant stale-while-revalidate recall (C2)
  const cacheKey = useMemo(() => {
    if (!coords) return 'live_nearby_none';
    const latR = coords.lat.toFixed(3);
    const lngR = coords.lng.toFixed(3);
    return `live_${latR}_${lngR}_${travelMode}_${query}_${(cuisines || []).join(',')}_${(dietary || []).join(',')}_${(priceLevels || []).join(',')}_${minRating || 0}_${openNow}_${excludeClosingSoon}_${sortBy}_${radiusOverride || 0}`;
  }, [coords, travelMode, query, cuisines, dietary, priceLevels, minRating, openNow, excludeClosingSoon, sortBy, radiusOverride]);

  /**
   * Main fetch execution with AbortController and polite smart diffing (C1, C2, C3).
   */
  const executeFetch = useCallback(
    async (isBackground = false) => {
      if (!coords || !coords.lat || !coords.lng) return;

      // Abort any in-flight request so older responses never overwrite newer ones (C1)
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      if (!isBackground) {
        setIsLoading(true);
      } else {
        setIsBackgroundRefreshing(true);
      }
      setError(null);

      const fetchStart = Date.now();
      lastFetchTimeRef.current = fetchStart;

      try {
        const res = await api.getLiveNearbyRestaurants({
          lat: coords.lat,
          lng: coords.lng,
          radius: radiusOverride,
          mode: travelMode,
          query: query || undefined,
          cuisines: cuisines && cuisines.length > 0 ? cuisines : undefined,
          dietary: dietary && dietary.length > 0 ? dietary : undefined,
          priceLevels: priceLevels && priceLevels.length > 0 ? priceLevels : undefined,
          minRating: minRating && minRating > 0 ? minRating : undefined,
          openNow,
          excludeClosingSoon,
          sortBy,
          limit: 35,
          signal: controller.signal
        });

        if (!isMountedRef.current) return;

        // Smart diffing: identify newly discovered places (C3)
        const prevIds = previousRestaurantIdsRef.current;
        const newIds = new Set<string>();

        const diffed = res.restaurants.map((r) => {
          newIds.add(r.id);
          const isNewlyArrived = prevIds.size > 0 && !prevIds.has(r.id);
          return {
            ...r,
            isNewNearby: isNewlyArrived
          };
        });

        previousRestaurantIdsRef.current = newIds;
        setRestaurants(diffed);
        setCellId(res.cellId);
        setEffectiveRadiusKm(res.effectiveRadiusKm);
        setTotal(res.total);
        setLastFetchedAt(Date.now());
        setAgeSeconds(0);
        lastFetchedCoordsRef.current = { lat: coords.lat, lng: coords.lng };

        // Save into IndexedDB / localStorage for instant offline/swr retrieval
        setLiveCache(cacheKey, {
          restaurants: diffed,
          cellId: res.cellId,
          effectiveRadiusKm: res.effectiveRadiusKm,
          total: res.total
        }).catch(() => {});

        // Screen reader announcement (C3 polite aria-live)
        setAnnouncement(`Live nearby discovery updated: ${res.restaurants.length} restaurants found.`);

        // Subscribe to public geo-cell topic via SSE (R1)
        if (res.cellId) {
          api.subscribeRealtimeCells([res.cellId]).catch(() => {});
        }
      } catch (err: any) {
        if (err.name === 'AbortError') return;
        if (!isMountedRef.current) return;

        // Graceful offline fallback (C7)
        console.warn('[useLiveNearby] Fetch failed, checking offline cache:', err);
        const cached = await getLiveCache<any>(cacheKey);
        if (cached && cached.data && cached.data.restaurants) {
          setRestaurants(cached.data.restaurants);
          setCellId(cached.data.cellId);
          setEffectiveRadiusKm(cached.data.effectiveRadiusKm || 2);
          setTotal(cached.data.total || cached.data.restaurants.length);
          setAnnouncement('Showing offline cached restaurants.');
        } else {
          setError(
            navigator.onLine
              ? 'Unable to refresh restaurants nearby right now.'
              : 'You are currently offline. Showing saved restaurants.'
          );
        }
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
          setIsBackgroundRefreshing(false);
        }
      }
    },
    [coords, radiusOverride, travelMode, query, cuisines, dietary, priceLevels, minRating, openNow, excludeClosingSoon, sortBy, cacheKey]
  );

  /**
   * Initial mount: instant recall from offline cache, then background fetch (C2).
   */
  useEffect(() => {
    isMountedRef.current = true;
    let isCancelled = false;

    async function initialLoad() {
      const cached = await getLiveCache<any>(cacheKey);
      if (!isCancelled && cached && cached.data && cached.data.restaurants) {
        setRestaurants(cached.data.restaurants);
        setCellId(cached.data.cellId);
        setEffectiveRadiusKm(cached.data.effectiveRadiusKm || 2);
        setTotal(cached.data.total || cached.data.restaurants.length);
        setIsLoading(false);
        // Refresh in background
        executeFetch(true);
      } else {
        // Direct fetch
        executeFetch(false);
      }
    }

    initialLoad();

    return () => {
      isCancelled = true;
      isMountedRef.current = false;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [cacheKey]); // Re-evaluates when query filters or coordinates change

  /**
   * Moving Experience & GPS Jitter Suppression (C1, C4, C7):
   * When user moves, check if distance > threshold.
   * If under threshold, smoothly update distance & ETA locally without making a network request!
   */
  useEffect(() => {
    if (!coords || !lastFetchedCoordsRef.current) return;

    // GPS accuracy jitter suppression: ignore movement smaller than accuracy radius (C7)
    const distMeters = computeHaversineMeters(
      lastFetchedCoordsRef.current.lat,
      lastFetchedCoordsRef.current.lng,
      coords.lat,
      coords.lng
    );

    if (accuracy && distMeters < accuracy && distMeters < 50) {
      // Considered GPS jitter, do not trigger network refresh
      return;
    }

    // Local distance & ETA re-computation without network fetch (C4)
    if (distMeters < movementThresholdMeters) {
      setRestaurants((prevList) => {
        const updated = prevList.map((r) => {
          const newDistKm = computeHaversineMeters(coords.lat, coords.lng, r.coordinates.lat, r.coordinates.lng) / 1000;
          return {
            ...r,
            distanceKm: Number(newDistKm.toFixed(1)),
            distanceMeters: Math.round(newDistKm * 1000),
            walkingEtaMinutes: Math.max(1, Math.round((newDistKm / 4.5) * 60)),
            cyclingEtaMinutes: Math.max(1, Math.round((newDistKm / 15) * 60)),
            drivingEtaMinutes: Math.max(1, Math.round((newDistKm / 30) * 60))
          };
        });
        if (sortBy === 'distance') {
          updated.sort((a, b) => a.distanceMeters - b.distanceMeters);
        }
        return updated;
      });
      return;
    }

    // Movement exceeded threshold: trigger debounced network refresh (5s debounce, C1)
    if (!liveUpdatesEnabled) return;

    const timeSinceLast = Date.now() - lastFetchTimeRef.current;
    const debounceMs = Math.max(5000 - timeSinceLast, 300);

    const timer = setTimeout(() => {
      executeFetch(true);
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [coords, accuracy, movementThresholdMeters, liveUpdatesEnabled, executeFetch]);

  /**
   * Periodic 3-minute refresh timer (C1) + 60-second ticker for local countdowns (C4).
   */
  useEffect(() => {
    // 60-second ticker: increments age seconds and recalculates closesInMinutes / closingSoon
    const tickerInterval = setInterval(() => {
      setAgeSeconds((prev) => prev + 1);

      // Locally tick countdowns
      setRestaurants((prev) =>
        prev.map((r) => {
          if (r.closesInMinutes !== undefined && r.closesInMinutes !== null && r.closesInMinutes > 0) {
            const nextClosesIn = Math.max(0, r.closesInMinutes - 1);
            return {
              ...r,
              closesInMinutes: nextClosesIn,
              closingSoon: nextClosesIn <= 30 && nextClosesIn > 0,
              openNow: nextClosesIn > 0
            };
          }
          return r;
        })
      );
    }, 60000);

    // Periodic network re-query (3 min normal, 6 min battery saver, C1)
    const periodicMs = batterySaver ? 6 * 60 * 1000 : 3 * 60 * 1000;
    const periodicInterval = setInterval(() => {
      if (document.visibilityState === 'visible' && liveUpdatesEnabled && navigator.onLine) {
        executeFetch(true);
      }
    }, periodicMs);

    return () => {
      clearInterval(tickerInterval);
      clearInterval(periodicInterval);
    };
  }, [batterySaver, liveUpdatesEnabled, executeFetch]);

  /**
   * Re-query when tab becomes visible and when network returns (C1).
   */
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        const timeSince = Date.now() - lastFetchTimeRef.current;
        if (timeSince > 30000) {
          executeFetch(true);
        }
      }
    };

    const handleOnline = () => {
      setIsOffline(false);
      executeFetch(true);
    };

    const handleOffline = () => {
      setIsOffline(true);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [executeFetch]);

  /**
   * Formatted freshness age label (C2).
   */
  const ageLabel = useMemo(() => {
    if (ageSeconds < 1) return 'Updated just now';
    if (ageSeconds === 1) return 'Updated 1 min ago';
    if (ageSeconds < 60) return `Updated ${ageSeconds} mins ago`;
    return 'Updated over an hour ago';
  }, [ageSeconds]);

  const manualRefresh = useCallback(async () => {
    await executeFetch(false);
  }, [executeFetch]);

  return {
    restaurants,
    isLoading,
    isBackgroundRefreshing,
    error,
    cellId,
    effectiveRadiusKm,
    total,
    ageLabel,
    isOffline,
    announcement,
    refresh: manualRefresh,
    staleCount: restaurants.length
  };
}
