import { db } from '../db.js';
import {
  Restaurant,
  LiveRestaurant,
  LiveTravelMode,
  LiveDiscoveryConfig,
  PriceLevel,
  DietaryOptions,
  OpeningHours
} from '../types.js';
import { placesService, calculateHaversineDistanceKm } from './placesService.js';
import { googlePlacesAdapter } from './googlePlacesAdapter.js';
import { realtimeService } from './realtimeService.js';

export interface LiveDiscoveryParams {
  latitude: number;
  longitude: number;
  radiusKm?: number;
  travelMode?: LiveTravelMode;
  query?: string;
  cuisines?: string[];
  dietary?: (keyof DietaryOptions)[];
  priceLevels?: PriceLevel[];
  minRating?: number;
  openNow?: boolean;
  excludeClosingSoon?: boolean;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: 'distance' | 'rating' | 'recommended' | 'cost_asc' | 'cost_desc';
  limit?: number;
  cellId?: string;
}

export interface LiveDiscoveryResponse {
  restaurants: LiveRestaurant[];
  cellId: string;
  travelMode: LiveTravelMode;
  effectiveRadiusKm: number;
  densityAdjustment: 'widened' | 'narrowed' | 'none';
  adaptedMessage?: string;
  total: number;
  dataFreshness: string;
  isLiveProvider: boolean;
  providerName: string;
  cacheStatus: 'hit' | 'miss' | 'stale_revalidated';
  ageSeconds: number;
}

interface CellCacheEntry {
  timestamp: number;
  cellId: string;
  restaurants: Restaurant[];
  isLive: boolean;
  providerName: string;
}

export class LiveDiscoveryService {
  private cellCache: Map<string, CellCacheEntry> = new Map();
  private inFlightCellRequests: Map<string, Promise<{ restaurants: Restaurant[]; isLive: boolean; providerName: string }>> = new Map();

  // Telemetry for Admin / Dev view (A1)
  private metrics = {
    totalRequests: 0,
    cacheHits: 0,
    cacheMisses: 0,
    upstreamCallsToday: 0,
    lastCallDate: new Date().toISOString().slice(0, 10),
    evictionsCount: 0
  };

  /**
   * Computes a privacy-preserving ~500m spatial grid cell and its centroid.
   */
  public computeGeoCell(lat: number, lng: number): { cellId: string; centerLat: number; centerLng: number } {
    // 0.005 degrees is approx 550m lat x 500m lng (in Indian latitudes)
    const step = 0.005;
    const latIndex = Math.floor(lat / step);
    const lngIndex = Math.floor(lng / step);

    const centerLat = Number(((latIndex + 0.5) * step).toFixed(5));
    const centerLng = Number(((lngIndex + 0.5) * step).toFixed(5));
    const cellId = `cell_${centerLat.toFixed(3)}_${centerLng.toFixed(3)}`;

    return { cellId, centerLat, centerLng };
  }

  /**
   * Returns surrounding 8 cells + current cell (9 cells total) for R1 SSE room subscriptions.
   */
  public getSurroundingCells(lat: number, lng: number): string[] {
    const step = 0.005;
    const latIndex = Math.floor(lat / step);
    const lngIndex = Math.floor(lng / step);

    const cells: string[] = [];
    for (let dLat = -1; dLat <= 1; dLat++) {
      for (let dLng = -1; dLng <= 1; dLng++) {
        const cLat = Number(((latIndex + dLat + 0.5) * step).toFixed(5));
        const cLng = Number(((lngIndex + dLng + 0.5) * step).toFixed(5));
        cells.push(`cell_${cLat.toFixed(3)}_${cLng.toFixed(3)}`);
      }
    }
    return Array.from(new Set(cells));
  }

  /**
   * Resolves appropriate travel mode default radius.
   * Walk: 1 km, Bike: 3 km, Drive: 8 km.
   */
  public getTravelModeRadius(mode: LiveTravelMode, userRadius?: number): number {
    if (userRadius && userRadius > 0) return userRadius;
    switch (mode) {
      case 'walk':
        return 1.0;
      case 'bike':
        return 3.0;
      case 'drive':
        return 8.0;
      default:
        return 5.0;
    }
  }

  /**
   * Computes accurate ETAs for all travel modes given a distance in kilometers.
   */
  public computeEtas(distanceKm: number): {
    walkingEtaMinutes: number;
    cyclingEtaMinutes: number;
    drivingEtaMinutes: number;
  } {
    // Speeds: Walk 4.5 km/h, Bike 15 km/h, Drive 30 km/h (urban average)
    return {
      walkingEtaMinutes: Math.max(1, Math.round((distanceKm / 4.5) * 60)),
      cyclingEtaMinutes: Math.max(1, Math.round((distanceKm / 15) * 60)),
      drivingEtaMinutes: Math.max(1, Math.round((distanceKm / 30) * 60))
    };
  }

  /**
   * Resolves venue timezone based on geographic coordinates or city.
   */
  public resolveTimezone(restaurant: Restaurant): string {
    const city = (restaurant.city || '').toLowerCase();
    const country = (restaurant.country || '').toLowerCase();

    if (city.includes('makati') || city.includes('mandaluyong') || country.includes('philippines')) {
      return 'Asia/Manila';
    }
    if (city.includes('albany') || country.includes('usa') || country.includes('united states')) {
      return 'America/New_York';
    }
    if (country.includes('uk') || city.includes('london')) {
      return 'Europe/London';
    }
    // Default to Indian Standard Time for the core SmartDine locations
    return 'Asia/Kolkata';
  }

  /**
   * Parses time string (e.g. "11:00 AM", "23:00", "7:30 PM") into minutes from midnight (0 - 1439).
   */
  private parseTimeToMinutes(timeStr: string): number | null {
    if (!timeStr) return null;
    const clean = timeStr.trim().toLowerCase();
    if (clean === 'closed' || clean === 'none') return null;
    if (clean.includes('24 hours') || clean.includes('open 24')) return 0;

    // Check 12-hour AM/PM format
    const match12 = clean.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/);
    if (match12) {
      let hours = parseInt(match12[1], 10);
      const minutes = parseInt(match12[2], 10);
      const meridiem = match12[3];
      if (meridiem === 'pm' && hours < 12) hours += 12;
      if (meridiem === 'am' && hours === 12) hours = 0;
      return hours * 60 + minutes;
    }

    // Check 24-hour format
    const match24 = clean.match(/^(\d{1,2}):(\d{2})$/);
    if (match24) {
      const hours = parseInt(match24[1], 10);
      const minutes = parseInt(match24[2], 10);
      return hours * 60 + minutes;
    }

    return null;
  }

  /**
   * Computes open/closed accuracy, closesAt, opensAt, and closingSoon in the venue's local timezone (S3).
   */
  public computeVenueHoursState(restaurant: Restaurant, now: Date = new Date()): {
    openNow: boolean;
    closesAt: string | null;
    opensAt: string | null;
    closingSoon: boolean;
    closesInMinutes: number | null;
    opensInMinutes: number | null;
  } {
    const tz = this.resolveTimezone(restaurant);
    const dayNames: Array<keyof Omit<OpeningHours, 'isOpenNow'>> = [
      'sunday',
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday'
    ];

    // Format current date/time in venue timezone
    let localDayIndex = now.getDay();
    let currentMinutes = now.getHours() * 60 + now.getMinutes();

    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        weekday: 'short',
        hour: 'numeric',
        minute: 'numeric',
        hour12: false
      }).formatToParts(now);

      const weekdayStr = parts.find((p) => p.type === 'weekday')?.value.toLowerCase() || '';
      const hourVal = parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10);
      const minVal = parseInt(parts.find((p) => p.type === 'minute')?.value || '0', 10);

      const matchedDay = dayNames.findIndex((d) => d.startsWith(weekdayStr.slice(0, 3)));
      if (matchedDay !== -1) localDayIndex = matchedDay;
      currentMinutes = hourVal * 60 + minVal;
    } catch {
      // Fallback to server time if timezone is unrecognized
    }

    const currentDayKey = dayNames[localDayIndex];
    const prevDayKey = dayNames[(localDayIndex + 6) % 7];
    const hoursToday = (restaurant.openingHours?.[currentDayKey] || '').trim();
    const hoursYesterday = (restaurant.openingHours?.[prevDayKey] || '').trim();

    if (!hoursToday && restaurant.openingHours?.isOpenNow !== undefined) {
      return {
        openNow: restaurant.openingHours.isOpenNow,
        closesAt: null,
        opensAt: null,
        closingSoon: false,
        closesInMinutes: null,
        opensInMinutes: null
      };
    }

    if (hoursToday.toLowerCase() === 'closed') {
      return {
        openNow: false,
        closesAt: null,
        opensAt: null,
        closingSoon: false,
        closesInMinutes: null,
        opensInMinutes: null
      };
    }

    if (hoursToday.toLowerCase().includes('24 hours') || hoursToday.toLowerCase().includes('open 24')) {
      return {
        openNow: true,
        closesAt: '24 Hours',
        opensAt: null,
        closingSoon: false,
        closesInMinutes: null,
        opensInMinutes: null
      };
    }

    // Parse intervals for today (e.g. "11:00 AM - 3:00 PM, 6:30 PM - 11:00 PM" or "11:00 AM - 11:00 PM")
    const parseIntervals = (raw: string) => {
      const intervals: Array<{ start: number; end: number; endRaw: string; startRaw: string; spansMidnight: boolean }> = [];
      const parts = raw.split(/,\s*/);
      for (const part of parts) {
        const segs = part.split(/\s*-\s*|\s*to\s*/i);
        if (segs.length === 2) {
          const startM = this.parseTimeToMinutes(segs[0]);
          const endM = this.parseTimeToMinutes(segs[1]);
          if (startM !== null && endM !== null) {
            const spansMidnight = endM < startM;
            intervals.push({
              start: startM,
              end: endM,
              startRaw: segs[0].trim(),
              endRaw: segs[1].trim(),
              spansMidnight
            });
          }
        }
      }
      return intervals;
    };

    const todayIntervals = parseIntervals(hoursToday);
    const yestIntervals = parseIntervals(hoursYesterday);

    // Check if an overnight shift from yesterday is currently active past midnight
    for (const interval of yestIntervals) {
      if (interval.spansMidnight && currentMinutes < interval.end) {
        const closesInMinutes = interval.end - currentMinutes;
        return {
          openNow: true,
          closesAt: interval.endRaw,
          opensAt: null,
          closingSoon: closesInMinutes <= 30 && closesInMinutes > 0,
          closesInMinutes,
          opensInMinutes: null
        };
      }
    }

    // Check intervals for today
    for (const interval of todayIntervals) {
      if (interval.spansMidnight) {
        if (currentMinutes >= interval.start) {
          // Open now, closes after midnight
          const closesInMinutes = (1440 - currentMinutes) + interval.end;
          return {
            openNow: true,
            closesAt: interval.endRaw,
            opensAt: null,
            closingSoon: closesInMinutes <= 30 && closesInMinutes > 0,
            closesInMinutes,
            opensInMinutes: null
          };
        }
      } else {
        if (currentMinutes >= interval.start && currentMinutes < interval.end) {
          const closesInMinutes = interval.end - currentMinutes;
          return {
            openNow: true,
            closesAt: interval.endRaw,
            opensAt: null,
            closingSoon: closesInMinutes <= 30 && closesInMinutes > 0,
            closesInMinutes,
            opensInMinutes: null
          };
        }
      }
    }

    // Currently closed: check if opening later today
    for (const interval of todayIntervals) {
      if (currentMinutes < interval.start) {
        const opensInMinutes = interval.start - currentMinutes;
        return {
          openNow: false,
          closesAt: null,
          opensAt: interval.startRaw,
          closingSoon: false,
          closesInMinutes: null,
          opensInMinutes
        };
      }
    }

    return {
      openNow: false,
      closesAt: null,
      opensAt: null,
      closingSoon: false,
      closesInMinutes: null,
      opensInMinutes: null
    };
  }

  /**
   * String similarity metric (Dice's bigram coefficient) for deduplication.
   */
  private computeStringSimilarity(strA: string, strB: string): number {
    const a = strA.toLowerCase().replace(/[^a-z0-9]/g, '');
    const b = strB.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (a === b) return 1.0;
    if (a.length < 2 || b.length < 2) return 0.0;

    const bigramsA = new Set<string>();
    for (let i = 0; i < a.length - 1; i++) bigramsA.add(a.slice(i, i + 2));

    let intersection = 0;
    for (let i = 0; i < b.length - 1; i++) {
      if (bigramsA.has(b.slice(i, i + 2))) intersection++;
    }

    return (2.0 * intersection) / ((a.length - 1) + (b.length - 1));
  }

  /**
   * Deduplicates live Google Places with verified catalog places (S2).
   * Live data wins for hours/rating/status; catalog data wins for dishes/dietary.
   */
  public deduplicateAndMerge(livePlaces: Restaurant[], catalogPlaces: Restaurant[]): Restaurant[] {
    const mergedList: Restaurant[] = [];
    const matchedCatalogIds = new Set<string>();

    for (const live of livePlaces) {
      // Find matching catalog candidate
      let matchedCatalog: Restaurant | null = null;
      for (const cat of catalogPlaces) {
        if (cat.id === live.id || (cat.providerId && live.providerId && cat.providerId === live.providerId)) {
          matchedCatalog = cat;
          break;
        }

        const distanceM = calculateHaversineDistanceKm(live.latitude, live.longitude, cat.latitude, cat.longitude) * 1000;
        if (distanceM <= 65) {
          const sim = this.computeStringSimilarity(live.name, cat.name);
          const cleanLive = live.name.toLowerCase().replace(/[^a-z0-9]/g, '');
          const cleanCat = cat.name.toLowerCase().replace(/[^a-z0-9]/g, '');
          const isSubstr = cleanLive.includes(cleanCat) || cleanCat.includes(cleanLive);
          if (sim >= 0.60 || isSubstr) {
            matchedCatalog = cat;
            break;
          }
        }
      }

      if (matchedCatalog) {
        matchedCatalogIds.add(matchedCatalog.id);
        // Live data wins for ratings, hours, open status; catalog wins for curated dishes and tags
        const merged: Restaurant = {
          ...matchedCatalog,
          name: matchedCatalog.name || live.name,
          rating: live.rating > 0 ? live.rating : matchedCatalog.rating,
          reviewCount: Math.max(live.reviewCount || 0, matchedCatalog.reviewCount || 0),
          openingHours: {
            ...matchedCatalog.openingHours,
            isOpenNow: live.openingHours?.isOpenNow ?? matchedCatalog.openingHours?.isOpenNow ?? true
          },
          photos: live.photos && live.photos.length > 0 ? live.photos : matchedCatalog.photos,
          source: 'google_places_live',
          confidenceScore: 0.95,
          lastCheckedAt: new Date().toISOString()
        };
        mergedList.push(merged);
      } else {
        // Pure live restaurant from Google
        mergedList.push({
          ...live,
          confidenceScore: 0.88,
          lastCheckedAt: new Date().toISOString()
        });
      }
    }

    // Add unmatched catalog restaurants within the area
    for (const cat of catalogPlaces) {
      if (!matchedCatalogIds.has(cat.id)) {
        mergedList.push(cat);
      }
    }

    return mergedList;
  }

  /**
   * Filters out non-restaurants (ATMs, gas stations, lodging, etc.) (S6).
   */
  public filterNonRestaurants(places: Restaurant[]): Restaurant[] {
    const excludedKeywords = [
      'atm',
      'bank',
      'gas station',
      'petrol pump',
      'car rental',
      'hotel lodging',
      'hospital',
      'pharmacy',
      'clothing store'
    ];

    return places.filter((r) => {
      const nameLower = r.name.toLowerCase();
      const featuresLower = (r.features || []).map((f) => f.toLowerCase());
      for (const kw of excludedKeywords) {
        if (nameLower.includes(kw) && !nameLower.includes('cafe') && !nameLower.includes('restaurant')) {
          return false;
        }
      }
      return true;
    });
  }

  /**
   * Resets daily call budget if date changed.
   */
  private checkAndResetDailyBudget(config: LiveDiscoveryConfig): void {
    const today = new Date().toISOString().slice(0, 10);
    if (config.lastCallResetDate !== today) {
      config.callsToday = 0;
      config.lastCallResetDate = today;
      db.updateSettings({ liveDiscoveryConfig: config });
    }
  }

  /**
   * Fetches restaurants for a spatial geo-cell with in-flight coalescing and cell-level cache.
   */
  public async getRestaurantsForCell(
    cellId: string,
    centerLat: number,
    centerLng: number,
    radiusKm: number,
    query?: string
  ): Promise<{ restaurants: Restaurant[]; isLive: boolean; providerName: string; cacheStatus: 'hit' | 'miss' | 'stale_revalidated'; ageSeconds: number }> {
    this.metrics.totalRequests++;
    const settings = db.getSettings();
    const config: LiveDiscoveryConfig = settings.liveDiscoveryConfig || {
      enabled: true,
      listTtlSeconds: 180,
      detailTtlSeconds: 3600,
      cellGridSizeMeters: 500,
      forceCatalogueOnly: false,
      dailyBudgetCalls: 500,
      callsToday: 0,
      lastCallResetDate: new Date().toISOString().slice(0, 10),
      alertAtBudgetPercent: 80,
      costPer1kCallsUsd: 32.0
    };

    this.checkAndResetDailyBudget(config);

    const cacheKey = `${cellId}_${Math.round(radiusKm)}_${(query || '').trim().toLowerCase()}`;
    const now = Date.now();
    const cached = this.cellCache.get(cacheKey);
    const ttlMs = config.listTtlSeconds * 1000;

    if (cached) {
      const ageMs = now - cached.timestamp;
      if (ageMs < ttlMs) {
        this.metrics.cacheHits++;
        return {
          restaurants: cached.restaurants,
          isLive: cached.isLive,
          providerName: cached.providerName,
          cacheStatus: 'hit',
          ageSeconds: Math.round(ageMs / 1000)
        };
      }
    }

    // Check in-flight promise coalescing
    const inFlight = this.inFlightCellRequests.get(cacheKey);
    if (inFlight) {
      const res = await inFlight;
      return {
        ...res,
        cacheStatus: 'hit',
        ageSeconds: 0
      };
    }

    this.metrics.cacheMisses++;

    // Execution task
    const fetchTask = (async () => {
      let isLive = false;
      let providerName = 'SmartDine Catalog';
      let liveResults: Restaurant[] = [];

      const canCallUpstream =
        config.enabled &&
        !config.forceCatalogueOnly &&
        config.callsToday < config.dailyBudgetCalls &&
        googlePlacesAdapter.isLiveConfigured();

      if (canCallUpstream) {
        try {
          config.callsToday++;
          this.metrics.upstreamCallsToday++;
          db.updateSettings({ liveDiscoveryConfig: config });

          // S5 Privacy: Query Google with the cell center and expanded coverage radius
          const liveRes = await googlePlacesAdapter.searchNearby({
            latitude: centerLat,
            longitude: centerLng,
            radiusKm: radiusKm + 0.5,
            cuisineOrQuery: query
          });

          if (liveRes.restaurants && liveRes.restaurants.length > 0) {
            isLive = true;
            providerName = 'SmartDine Live Engine';
            liveResults = liveRes.restaurants;
            db.upsertRestaurants(liveResults);
          }
        } catch (err) {
          console.warn('[LiveDiscovery] Upstream Google Places fetch failed, falling back to catalog:', err);
        }
      }

      // Local catalog search around the cell center
      const catalogRes = await placesService.searchRestaurants({
        latitude: centerLat,
        longitude: centerLng,
        radiusKm: radiusKm + 1.0,
        query,
        limit: 80
      });

      // Deduplicate & merge
      const merged = this.deduplicateAndMerge(liveResults, catalogRes.restaurants);
      const cleaned = this.filterNonRestaurants(merged);

      const entry: CellCacheEntry = {
        timestamp: Date.now(),
        cellId,
        restaurants: cleaned,
        isLive,
        providerName
      };

      this.cellCache.set(cacheKey, entry);
      return { restaurants: cleaned, isLive, providerName };
    })();

    this.inFlightCellRequests.set(cacheKey, fetchTask);

    try {
      const result = await fetchTask;
      return {
        ...result,
        cacheStatus: cached ? 'stale_revalidated' : 'miss',
        ageSeconds: 0
      };
    } finally {
      this.inFlightCellRequests.delete(cacheKey);
    }
  }

  /**
   * Primary entry point: GET /api/restaurants/live handler logic (S1).
   */
  public async getLiveRestaurants(params: LiveDiscoveryParams): Promise<LiveDiscoveryResponse> {
    const { latitude, longitude, query } = params;
    const travelMode = params.travelMode || 'walk';
    let baseRadius = this.getTravelModeRadius(travelMode, params.radiusKm);
    const initialRadius = baseRadius;
    let adaptedMessage: string | undefined = undefined;

    // Compute cell center and cell id
    const { cellId, centerLat, centerLng } = this.computeGeoCell(latitude, longitude);

    // Initial search
    let cellResult = await this.getRestaurantsForCell(cellId, centerLat, centerLng, baseRadius, query);
    let restaurants = cellResult.restaurants;
    let densityAdjustment: 'widened' | 'narrowed' | 'none' = 'none';

    // Helper: validate non-zero non-null coordinates
    const isValidCoord = (r: Restaurant) =>
      r &&
      typeof r.latitude === 'number' &&
      typeof r.longitude === 'number' &&
      !isNaN(r.latitude) &&
      !isNaN(r.longitude) &&
      !(r.latitude === 0 && r.longitude === 0);

    // Progressive Adaptive Density Expansion (C1, C3):
    // If fewer than 5 places in immediate radius, progressively widen up to 15km ceiling
    const radiusTiers = [baseRadius, 3.5, 6.5, 10.0, 15.0];
    for (const tier of radiusTiers) {
      if (tier <= baseRadius && restaurants.filter(isValidCoord).length >= 5) break;
      if (tier > baseRadius) {
        baseRadius = tier;
        densityAdjustment = 'widened';
        cellResult = await this.getRestaurantsForCell(cellId, centerLat, centerLng, baseRadius, query);
        restaurants = cellResult.restaurants;
        if (restaurants.filter(isValidCoord).length >= 5) break;
      }
    }

    if (densityAdjustment === 'widened') {
      adaptedMessage = `No dining places within ${initialRadius} km. Showing closest dining options within ${baseRadius} km.`;
    } else if (restaurants.length > 70) {
      densityAdjustment = 'narrowed';
    }

    const now = new Date();
    const liveItems: LiveRestaurant[] = [];

    // Filter, calculate exact distance & ETAs from TRUE user position, then discard user position (S5)
    for (const r of restaurants) {
      if (!isValidCoord(r)) continue;

      const distanceKm = calculateHaversineDistanceKm(latitude, longitude, r.latitude, r.longitude);
      if (distanceKm > baseRadius * 1.35) continue;

      const hoursState = this.computeVenueHoursState(r, now);

      // Filtering predicates
      if (params.openNow && !hoursState.openNow) continue;
      if (params.excludeClosingSoon && hoursState.closingSoon) continue;
      if (params.minRating && r.rating < params.minRating) continue;

      if (params.priceLevels && params.priceLevels.length > 0) {
        if (!params.priceLevels.includes(r.priceLevel)) continue;
      }

      if (params.dietary && params.dietary.length > 0) {
        let dietaryMatch = true;
        for (const req of params.dietary) {
          if (!r.dietary[req]) {
            dietaryMatch = false;
            break;
          }
        }
        if (!dietaryMatch) continue;
      }

      if (params.cuisines && params.cuisines.length > 0) {
        const hasCuisine = r.cuisines.some((c) =>
          params.cuisines!.some((fc) => c.toLowerCase().includes(fc.toLowerCase()))
        );
        if (!hasCuisine) continue;
      }

      const etas = this.computeEtas(distanceKm);
      const distanceMeters = Math.round(distanceKm * 1000);

      const dietaryTags: string[] = [];
      if (r.dietary.pureVeg) dietaryTags.push('Pure Veg');
      if (r.dietary.vegan) dietaryTags.push('Vegan');
      if (r.dietary.halal) dietaryTags.push('Halal');
      if (r.dietary.glutenFree) dietaryTags.push('Gluten Free');
      if (r.dietary.jain) dietaryTags.push('Jain');

      liveItems.push({
        id: r.id,
        name: r.name,
        coordinates: { lat: r.latitude, lng: r.longitude },
        distanceMeters,
        distanceKm,
        walkingEtaMinutes: etas.walkingEtaMinutes,
        cyclingEtaMinutes: etas.cyclingEtaMinutes,
        drivingEtaMinutes: etas.drivingEtaMinutes,
        openNow: hoursState.openNow,
        closesAt: hoursState.closesAt,
        opensAt: hoursState.opensAt,
        closingSoon: hoursState.closingSoon,
        closesInMinutes: hoursState.closesInMinutes,
        opensInMinutes: hoursState.opensInMinutes,
        rating: r.rating,
        reviewCount: r.reviewCount || 0,
        priceLevel: r.priceLevel,
        priceRange: r.priceRange,
        approxCostForTwo: r.approxCostForTwo,
        cuisines: r.cuisines,
        dietary: r.dietary,
        dietaryTags,
        popularDishes: r.popularDishes || [],
        photoReference: r.photos && r.photos[0] ? r.photos[0] : undefined,
        photos: r.photos || [],
        address: r.address,
        neighborhood: r.neighborhood,
        city: r.city,
        cellId,
        updatedAt: r.lastCheckedAt || new Date().toISOString(),
        source: r.source === 'google_places_live' ? 'live' : 'catalog',
        isLiveGoogleProvider: r.source === 'google_places_live'
      });
    }

    // Bayesian Rating & Stable Sorting (S6)
    // Stable tie-breaker uses id hash to prevent jumping
    const sortBy = params.sortBy || 'distance';
    liveItems.sort((a, b) => {
      if (sortBy === 'distance') {
        const diff = a.distanceMeters - b.distanceMeters;
        if (diff !== 0) return diff;
      } else if (sortBy === 'rating') {
        // Bayesian weighted rating: (v / (v + 10)) * R + (10 / (v + 10)) * 4.0
        const bayesA = ((a.reviewCount * a.rating) + (10 * 4.0)) / (a.reviewCount + 10);
        const bayesB = ((b.reviewCount * b.rating) + (10 * 4.0)) / (b.reviewCount + 10);
        const diff = bayesB - bayesA;
        if (Math.abs(diff) > 0.01) return diff;
      } else if (sortBy === 'cost_asc') {
        const diff = a.approxCostForTwo - b.approxCostForTwo;
        if (diff !== 0) return diff;
      } else if (sortBy === 'cost_desc') {
        const diff = b.approxCostForTwo - a.approxCostForTwo;
        if (diff !== 0) return diff;
      }

      // Tie-breaker: stable string compare on ID
      return a.id.localeCompare(b.id);
    });

    const limit = Math.min(100, Math.max(1, params.limit || 30));
    const paginated = liveItems.slice(0, limit);

    return {
      restaurants: paginated,
      cellId,
      travelMode,
      effectiveRadiusKm: baseRadius,
      densityAdjustment,
      adaptedMessage,
      total: liveItems.length,
      dataFreshness: new Date().toISOString(),
      isLiveProvider: cellResult.isLive,
      providerName: cellResult.providerName,
      cacheStatus: cellResult.cacheStatus,
      ageSeconds: cellResult.ageSeconds
    };
  }

  /**
   * Broadcasts a live update for a restaurant to its geo-cell topic (R1).
   */
  public broadcastRestaurantUpdate(restaurantId: string, cellId: string, changes: Partial<LiveRestaurant>): void {
    realtimeService.broadcastToCell(cellId, 'live.restaurant.patch', {
      restaurantId,
      cellId,
      changes,
      timestamp: new Date().toISOString()
    });
  }

  /**
   * Admin Telemetry & Cache Controls (A1).
   */
  public getAdminMetrics() {
    const settings = db.getSettings();
    const config = settings.liveDiscoveryConfig;
    const totalReqs = Math.max(1, this.metrics.totalRequests);
    const hitRate = Number(((this.metrics.cacheHits / totalReqs) * 100).toFixed(1));
    const callsToday = config?.callsToday || this.metrics.upstreamCallsToday;
    const dailyBudget = config?.dailyBudgetCalls || 500;
    const costPerCall = (config?.costPer1kCallsUsd || 32.0) / 1000;
    const estimatedCostTodayUsd = Number((callsToday * costPerCall).toFixed(2));
    const isBudgetAlert = dailyBudget > 0 && (callsToday / dailyBudget) >= ((config?.alertAtBudgetPercent || 80) / 100);

    return {
      hitRatePercent: hitRate,
      totalRequests: this.metrics.totalRequests,
      cacheHits: this.metrics.cacheHits,
      cacheMisses: this.metrics.cacheMisses,
      upstreamCallsToday: callsToday,
      dailyBudgetCalls: dailyBudget,
      budgetUsedPercent: Math.min(100, Math.round((callsToday / dailyBudget) * 100)),
      isBudgetAlert,
      estimatedCostTodayUsd,
      activeGeoCellsCount: this.cellCache.size,
      activeClientSubscriptions: realtimeService.getActiveCellCount(),
      forceCatalogueOnly: config?.forceCatalogueOnly || false,
      listTtlSeconds: config?.listTtlSeconds || 180
    };
  }

  public purgeCache(): void {
    this.cellCache.clear();
    this.inFlightCellRequests.clear();
    this.metrics.evictionsCount++;
  }

  public setForceCatalogueMode(enabled: boolean): void {
    const current = db.getSettings();
    const config = {
      ...(current.liveDiscoveryConfig || DEFAULT_CONFIG),
      forceCatalogueOnly: enabled
    };
    db.updateSettings({ liveDiscoveryConfig: config });
  }
}

const DEFAULT_CONFIG: LiveDiscoveryConfig = {
  enabled: true,
  listTtlSeconds: 180,
  detailTtlSeconds: 3600,
  cellGridSizeMeters: 500,
  forceCatalogueOnly: false,
  dailyBudgetCalls: 500,
  callsToday: 0,
  lastCallResetDate: new Date().toISOString().slice(0, 10),
  alertAtBudgetPercent: 80,
  costPer1kCallsUsd: 32.0
};

export const liveDiscoveryService = new LiveDiscoveryService();
