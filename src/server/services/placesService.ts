import { db } from '../db.js';
import { Restaurant, SearchQueryFilters, PriceLevel, DietaryOptions } from '../types.js';
import { googlePlacesAdapter } from './googlePlacesAdapter.js';

export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth radius in kilometers
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return Math.round(distance * 10) / 10;
}

export function validateCoordinates(lat?: number, lng?: number): { isValid: boolean; error?: string } {
  if (lat === undefined && lng === undefined) return { isValid: true };
  if (lat === undefined || lng === undefined) {
    return { isValid: false, error: 'Both latitude and longitude must be provided together.' };
  }
  if (isNaN(lat) || lat < -90 || lat > 90) {
    return { isValid: false, error: 'Latitude must be a valid number between -90 and 90.' };
  }
  if (isNaN(lng) || lng < -180 || lng > 180) {
    return { isValid: false, error: 'Longitude must be a valid number between -180 and 180.' };
  }
  return { isValid: true };
}

export const CITY_COORDINATES: Record<string, { lat: number; lng: number; city: string; state: string; country: string }> = {
  bengaluru: { lat: 12.9716, lng: 77.5946, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  bangalore: { lat: 12.9716, lng: 77.5946, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  koramangala: { lat: 12.9344, lng: 77.6192, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  indiranagar: { lat: 12.9784, lng: 77.6408, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  hsr: { lat: 12.9121, lng: 77.6446, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'hsr layout': { lat: 12.9121, lng: 77.6446, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  jayanagar: { lat: 12.9308, lng: 77.5838, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'jp nagar': { lat: 12.9063, lng: 77.5857, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  whitefield: { lat: 12.9698, lng: 77.7500, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  marathahalli: { lat: 12.9591, lng: 77.6974, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  bellandur: { lat: 12.9304, lng: 77.6784, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  malleshwaram: { lat: 13.0031, lng: 77.5643, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  basavanagudi: { lat: 12.9438, lng: 77.5738, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  sadashivanagar: { lat: 13.0068, lng: 77.5813, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'mg road': { lat: 12.9756, lng: 77.6066, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'church street': { lat: 12.9750, lng: 77.6050, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'brigade road': { lat: 12.9720, lng: 77.6070, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'electronic city': { lat: 12.8452, lng: 77.6602, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  sarjapur: { lat: 12.9166, lng: 77.6833, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  hebbal: { lat: 13.0358, lng: 77.5970, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  yelahanka: { lat: 13.1007, lng: 77.5963, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  banashankari: { lat: 12.9255, lng: 77.5468, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  rajajinagar: { lat: 12.9982, lng: 77.5530, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  mumbai: { lat: 19.0760, lng: 72.8777, city: 'Mumbai', state: 'Maharashtra', country: 'India' },
  'lower parel': { lat: 18.9986, lng: 72.8312, city: 'Mumbai', state: 'Maharashtra', country: 'India' },
  bandra: { lat: 19.0596, lng: 72.8295, city: 'Mumbai', state: 'Maharashtra', country: 'India' },
  delhi: { lat: 28.6139, lng: 77.2090, city: 'New Delhi', state: 'Delhi', country: 'India' },
  'new delhi': { lat: 28.6139, lng: 77.2090, city: 'New Delhi', state: 'Delhi', country: 'India' },
  chanakyapuri: { lat: 28.5916, lng: 77.1895, city: 'New Delhi', state: 'Delhi', country: 'India' },
  hyderabad: { lat: 17.3850, lng: 78.4867, city: 'Hyderabad', state: 'Telangana', country: 'India' },
  'jubilee hills': { lat: 17.4319, lng: 78.4073, city: 'Hyderabad', state: 'Telangana', country: 'India' },
  chennai: { lat: 13.0827, lng: 80.2707, city: 'Chennai', state: 'Tamil Nadu', country: 'India' },
  pune: { lat: 18.5204, lng: 73.8567, city: 'Pune', state: 'Maharashtra', country: 'India' },
  kolkata: { lat: 22.5726, lng: 88.3639, city: 'Kolkata', state: 'West Bengal', country: 'India' },
  'san francisco': { lat: 37.7749, lng: -122.4194, city: 'San Francisco', state: 'CA', country: 'USA' },
  'new york': { lat: 40.7128, lng: -74.0060, city: 'New York', state: 'NY', country: 'USA' },
  london: { lat: 51.5074, lng: -0.1278, city: 'London', state: 'Greater London', country: 'UK' }
};

export const CUISINE_FAMILIES: Record<string, string[]> = {
  'pan-asian': ['pan-asian', 'asian', 'chinese', 'japanese', 'sushi', 'thai', 'korean', 'vietnamese'],
  'asian': ['pan-asian', 'asian', 'chinese', 'japanese', 'sushi', 'thai', 'korean', 'vietnamese'],
  'north indian': ['north indian', 'mughlai', 'tandoor', 'kebabs', 'punjabi', 'awadhi', 'hyderabadi'],
  'south indian': ['south indian', 'andhra', 'chettinad', 'kerala', 'udupi', 'mangalorean', 'filter coffee', 'breakfast'],
  'italian': ['italian', 'pizza', 'pasta'],
  'pizza': ['pizza', 'italian'],
  'continental': ['continental', 'european', 'french', 'mediterranean'],
  'european': ['european', 'continental', 'french', 'mediterranean', 'italian'],
  'mediterranean': ['mediterranean', 'greek', 'lebanese', 'continental'],
  'healthy food': ['healthy food', 'salads', 'sattvic', 'vegan', 'health'],
  'cafe': ['cafe', 'coffee', 'bakery', 'desserts', 'tea', 'filter coffee'],
  'desserts': ['desserts', 'bakery', 'ice cream', 'sweets', 'cafe']
};

export interface IndexedRestaurantItem {
  restaurant: Restaurant;
  searchBlob: string;
  cuisinesLower: string[];
  tokens: Set<string>;
}

export class PlacesService {
  private geocodeCache: Map<string, { lat: number; lng: number; label: string }> = new Map();
  private searchCache: Map<string, { timestamp: number; data: any }> = new Map();
  private readonly SEARCH_CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes TTL
  private indexedCatalog: IndexedRestaurantItem[] = [];
  private lastCatalogLength: number = -1;

  public getIndexedCatalog(): IndexedRestaurantItem[] {
    const rawList = db.getRestaurants();
    if (this.indexedCatalog.length === rawList.length && this.lastCatalogLength === rawList.length) {
      return this.indexedCatalog;
    }
    this.lastCatalogLength = rawList.length;
    this.indexedCatalog = rawList.map((r) => {
      const dishesStr = r.popularDishes ? r.popularDishes.map((d) => `${d.name} ${d.description || ''}`).join(' ') : '';
      const ambienceStr = r.ambience ? r.ambience.join(' ') : '';
      const cuisinesStr = r.cuisines ? r.cuisines.join(' ') : '';
      const fullBlob = `${r.name} ${cuisinesStr} ${r.neighborhood || ''} ${r.city || ''} ${r.tagline || ''} ${dishesStr} ${ambienceStr}`.toLowerCase();
      const tokenArray = fullBlob.split(/[^a-z0-9_-]+/).filter((t) => t.length > 2);
      return {
        restaurant: r,
        searchBlob: fullBlob,
        cuisinesLower: (r.cuisines || []).map((c) => c.toLowerCase().trim()),
        tokens: new Set(tokenArray)
      };
    });
    return this.indexedCatalog;
  }

  public clearSearchCache(): void {
    this.searchCache.clear();
    this.indexedCatalog = [];
    this.lastCatalogLength = -1;
  }

  public async geocodeLocation(locationText: string): Promise<{ lat: number; lng: number; label: string }> {
    const clean = locationText.trim().toLowerCase();
    if (!clean) {
      return { lat: 12.9716, lng: 77.5946, label: 'Bengaluru, India' };
    }

    const cached = this.geocodeCache.get(clean);
    if (cached) return cached;

    for (const [key, val] of Object.entries(CITY_COORDINATES)) {
      if (clean.includes(key)) {
        const result = {
          lat: val.lat,
          lng: val.lng,
          label: `${val.city}, ${val.country}`
        };
        this.geocodeCache.set(clean, result);
        return result;
      }
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 800);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(locationText)}&format=json&limit=1`,
        {
          headers: { 'User-Agent': 'SmartDineAI-Academic-Project/1.0' },
          signal: controller.signal
        }
      );
      clearTimeout(timeoutId);
      if (res.ok) {
        const results = await res.json() as Array<{ lat: string; lon: string; display_name: string }>;
        if (results && results.length > 0) {
          const result = {
            lat: parseFloat(results[0].lat),
            lng: parseFloat(results[0].lon),
            label: results[0].display_name
          };
          this.geocodeCache.set(clean, result);
          return result;
        }
      }
    } catch {
      // Fallback
    }

    const fallback = {
      lat: 12.9716,
      lng: 77.5946,
      label: locationText || 'Bengaluru, India'
    };
    this.geocodeCache.set(clean, fallback);
    return fallback;
  }

  public async searchRestaurants(filters: SearchQueryFilters): Promise<{
    restaurants: Restaurant[];
    total: number;
    userLocation?: { lat: number; lng: number };
    providerProvenance: {
      isLiveProvider: boolean;
      providerName: string;
      dataFreshness: string;
      note?: string;
    };
  }> {
    const coordCheck = validateCoordinates(filters.latitude, filters.longitude);
    if (!coordCheck.isValid) {
      throw new Error(coordCheck.error);
    }

    const userLat = filters.latitude;
    const userLng = filters.longitude;

    // Cache key for fast in-memory sub-millisecond retrieval
    const cacheKey = JSON.stringify({
      lat: userLat !== undefined ? userLat.toFixed(3) : null,
      lng: userLng !== undefined ? userLng.toFixed(3) : null,
      radius: filters.radiusKm || 15,
      query: (filters.query || '').trim().toLowerCase(),
      cuisines: (filters.cuisines || []).slice().sort(),
      priceLevels: (filters.priceLevels || []).slice().sort(),
      dietary: (filters.dietary || []).slice().sort(),
      minRating: filters.minRating || 0,
      openNow: Boolean(filters.openNow),
      sortBy: filters.sortBy || 'distance',
      page: filters.page || 1,
      limit: filters.limit || 20
    });

    const cached = this.searchCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.SEARCH_CACHE_TTL_MS) {
      return cached.data;
    }

    let isLiveProvider = false;
    let providerName = 'SmartDine Catalog (Fallback)';
    let providerNote = 'Using verified dining catalog.';

    if (userLat !== undefined && userLng !== undefined && googlePlacesAdapter.isLiveConfigured()) {
      try {
        const liveRes = await googlePlacesAdapter.searchNearby({
          latitude: userLat,
          longitude: userLng,
          radiusKm: filters.radiusKm || 5,
          cuisineOrQuery: filters.query || (filters.cuisines ? filters.cuisines.join(' ') : undefined)
        });

        if (liveRes.restaurants && liveRes.restaurants.length > 0) {
          isLiveProvider = true;
          providerName = liveRes.providerName;
          providerNote = liveRes.note;
          db.upsertRestaurants(liveRes.restaurants);
        } else {
          providerName = liveRes.providerName;
          providerNote = liveRes.note;
        }
      } catch (err: unknown) {
        console.warn('[PlacesService] Google Places fetch error, using catalog:', err);
        providerNote = 'Live Google Places query timed out or failed. Used verified catalog fallback.';
      }
    }

    const catalog = this.getIndexedCatalog();
    let candidates = catalog;

    // 1. Spatial bounding box pruning (eliminates >90% of distant Haversine calculations)
    if (userLat !== undefined && userLng !== undefined && filters.radiusKm) {
      const radiusKm = filters.radiusKm;
      const latDiffMax = (radiusKm * 1.05) / 110;
      const cosLat = Math.cos((userLat * Math.PI) / 180);
      const lngDiffMax = (radiusKm * 1.05) / Math.max(0.1, 110 * Math.abs(cosLat));

      candidates = candidates.filter((item) => {
        const r = item.restaurant;
        return (
          Math.abs(r.latitude - userLat) <= latDiffMax &&
          Math.abs(r.longitude - userLng) <= lngDiffMax
        );
      });
    }

    // 2. Haversine distance computation on candidates
    let withDistance = candidates.map((item) => {
      const r = item.restaurant;
      let distanceKm: number | undefined = undefined;
      if (userLat !== undefined && userLng !== undefined) {
        distanceKm = calculateHaversineDistanceKm(userLat, userLng, r.latitude, r.longitude);
      }
      return {
        item,
        restaurant: {
          ...r,
          distanceKm
        }
      };
    });

    let filtered = withDistance;

    // 3. Radius ceiling
    if (userLat !== undefined && userLng !== undefined && filters.radiusKm) {
      filtered = filtered.filter(({ restaurant: r }) => r.distanceKm !== undefined && r.distanceKm <= filters.radiusKm!);
    }

    // 4. Natural language query & dietary keyword filtering
    if (filters.query && filters.query.trim().length > 0) {
      const q = filters.query.toLowerCase().trim();
      const tokens = q.split(/\s+/).filter((t) => t.length > 2);
      filtered = filtered.filter(({ item, restaurant: r }) => {
        // Intelligent dietary matching for natural language queries
        const inDietary =
          ((q.includes('pure veg') || q.includes('pure-veg') || /\bvegetarian\b/i.test(q)) && r.dietary.pureVeg) ||
          ((q.includes('non-veg') || q.includes('non veg') || q.includes('nonveg')) && !r.dietary.pureVeg) ||
          ((q.includes('vegan') || q.includes('plant-based')) && r.dietary.vegan) ||
          (q.includes('halal') && r.dietary.halal) ||
          ((q.includes('gluten free') || q.includes('gluten-free')) && r.dietary.glutenFree) ||
          (q.includes('jain') && r.dietary.jain) ||
          ((q.includes('nut free') || q.includes('nut-free')) && r.dietary.nutFree);

        if (inDietary) return true;
        if (item.searchBlob.includes(q)) return true;

        if (tokens.length > 1) {
          return tokens.some((token) => {
            if (token === 'vegetarian' || token === 'veg') return r.dietary.pureVeg;
            if (token === 'nonveg' || token === 'non-veg') return !r.dietary.pureVeg;
            if (token === 'vegan') return r.dietary.vegan;
            if (token === 'halal') return r.dietary.halal;
            if (token === 'jain') return r.dietary.jain;
            return item.tokens.has(token) || item.searchBlob.includes(token);
          });
        }
        return false;
      });
    }

    // 5. Fast cuisines matching
    if (filters.cuisines && filters.cuisines.length > 0) {
      const selected = filters.cuisines.map((c) => c.toLowerCase().trim());
      filtered = filtered.filter(({ item }) =>
        item.cuisinesLower.some((cLower) =>
          selected.some((sel) => {
            if (cLower.includes(sel) || sel.includes(cLower)) return true;
            const familyMatches = CUISINE_FAMILIES[sel];
            if (familyMatches && familyMatches.some((f) => cLower.includes(f) || f.includes(cLower))) return true;
            const reverseFamily = CUISINE_FAMILIES[cLower];
            if (reverseFamily && reverseFamily.some((f) => sel.includes(f) || f.includes(sel))) return true;
            return false;
          })
        )
      );
    }

    // 6. Price levels
    if (filters.priceLevels && filters.priceLevels.length > 0) {
      filtered = filtered.filter(({ restaurant: r }) => filters.priceLevels!.includes(r.priceLevel));
    }

    // 7. Dietary options
    if (filters.dietary && filters.dietary.length > 0) {
      const hasPureVeg = filters.dietary.includes('pureVeg');
      const hasNonVeg = filters.dietary.includes('nonveg');
      const checkPureVeg = hasPureVeg && !hasNonVeg;
      const checkNonVeg = hasNonVeg && !hasPureVeg;

      filtered = filtered.filter(({ restaurant: r }) => {
        return filters.dietary!.every((req) => {
          if (req === 'pureVeg') return checkPureVeg ? r.dietary.pureVeg === true : true;
          if (req === 'nonveg') return checkNonVeg ? r.dietary.pureVeg === false : true;
          if (req === 'vegan') return r.dietary.vegan === true;
          if (req === 'halal') return r.dietary.halal === true;
          if (req === 'glutenFree') return r.dietary.glutenFree === true;
          if (req === 'jain') return r.dietary.jain === true;
          if (req === 'nutFree') return r.dietary.nutFree === true;
          return true;
        });
      });
    }

    // 8. Minimum rating
    if (filters.minRating && filters.minRating > 0) {
      filtered = filtered.filter(({ restaurant: r }) => r.rating >= filters.minRating!);
    }

    // 9. Open Now
    if (filters.openNow) {
      filtered = filtered.filter(({ restaurant: r }) => r.openingHours.isOpenNow);
    }

    // 10. Ambience
    if (filters.ambience && filters.ambience.length > 0) {
      filtered = filtered.filter(({ restaurant: r }) =>
        r.ambience.some((a) => filters.ambience!.some((fa) => a.toLowerCase().includes(fa.toLowerCase())))
      );
    }

    // 11. Occasions
    if (filters.occasions && filters.occasions.length > 0) {
      filtered = filtered.filter(({ restaurant: r }) =>
        r.occasions.some((o) => filters.occasions!.some((fo) => o.toLowerCase().includes(fo.toLowerCase())))
      );
    }

    const sortBy = filters.sortBy || (userLat !== undefined && userLng !== undefined ? 'distance' : 'recommended');
    filtered.sort((aItem, bItem) => {
      const a = aItem.restaurant;
      const b = bItem.restaurant;
      if (sortBy === 'distance') {
        return (a.distanceKm ?? 999) - (b.distanceKm ?? 999);
      }
      if (sortBy === 'rating') {
        return b.rating - a.rating;
      }
      if (sortBy === 'cost_asc') {
        return a.approxCostForTwo - b.approxCostForTwo;
      }
      if (sortBy === 'cost_desc') {
        return b.approxCostForTwo - a.approxCostForTwo;
      }
      const aScore = a.rating * Math.log10(Math.max(10, a.reviewCount));
      const bScore = b.rating * Math.log10(Math.max(10, b.reviewCount));
      return bScore - aScore;
    });

    const total = filtered.length;
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const start = (page - 1) * limit;
    const paginated = filtered.slice(start, start + limit).map((f) => f.restaurant);

    const responseData = {
      restaurants: paginated,
      total,
      userLocation: userLat !== undefined && userLng !== undefined ? { lat: userLat, lng: userLng } : undefined,
      providerProvenance: {
        isLiveProvider,
        providerName,
        dataFreshness: new Date().toISOString(),
        note: providerNote
      }
    };

    this.searchCache.set(cacheKey, {
      timestamp: Date.now(),
      data: responseData
    });

    return responseData;
  }

  public async searchNearby(params: {
    latitude: number;
    longitude: number;
    radiusKm: number;
    cuisines?: string[];
    priceLevels?: PriceLevel[];
    dietary?: (keyof DietaryOptions)[];
    minRating?: number;
    openNow?: boolean;
    sortBy?: 'recommended' | 'distance' | 'rating' | 'cost_asc' | 'cost_desc';
    limit?: number;
  }) {
    return this.searchRestaurants({
      latitude: params.latitude,
      longitude: params.longitude,
      radiusKm: params.radiusKm,
      cuisines: params.cuisines,
      priceLevels: params.priceLevels,
      dietary: params.dietary,
      minRating: params.minRating,
      openNow: params.openNow,
      sortBy: params.sortBy || 'distance',
      limit: params.limit || 20
    });
  }

  public getRestaurantById(id: string): Restaurant | undefined {
    return db.getRestaurantById(id);
  }
}

export const placesService = new PlacesService();
