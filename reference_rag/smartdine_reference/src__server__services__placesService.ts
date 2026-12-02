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
  'lavelle road': { lat: 12.9719, lng: 77.5960, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'residency road': { lat: 12.9702, lng: 77.6033, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'richmond town': { lat: 12.9620, lng: 77.6020, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'frazer town': { lat: 12.9980, lng: 77.6140, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'kalyan nagar': { lat: 13.0280, lng: 77.6410, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  kammanahalli: { lat: 13.0150, lng: 77.6380, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'btm layout': { lat: 12.9166, lng: 77.6101, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  btm: { lat: 12.9166, lng: 77.6101, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'electronic city': { lat: 12.8452, lng: 77.6602, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  sarjapur: { lat: 12.9166, lng: 77.6833, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'sarjapur road': { lat: 12.9166, lng: 77.6833, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  hebbal: { lat: 13.0358, lng: 77.5970, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  yelahanka: { lat: 13.1007, lng: 77.5963, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  banashankari: { lat: 12.9255, lng: 77.5468, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  rajajinagar: { lat: 12.9982, lng: 77.5530, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  ulsoor: { lat: 12.9817, lng: 77.6284, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  halasuru: { lat: 12.9817, lng: 77.6284, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  manyata: { lat: 13.0470, lng: 77.6210, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'manyata tech park': { lat: 13.0470, lng: 77.6210, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  ecospace: { lat: 12.9260, lng: 77.6830, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  'rmz ecospace': { lat: 12.9260, lng: 77.6830, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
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
  expandedCuisines: Set<string>;
  tokens: Set<string>;
  priceLevel: PriceLevel;
  rating: number;
  isOpenNow: boolean;
  isPureVeg: boolean;
  isVegan: boolean;
  isHalal: boolean;
  isGlutenFree: boolean;
  isJain: boolean;
  isNutFree: boolean;
  lat: number;
  lng: number;
  gridKey: string;
}

const GRID_CELL_SIZE = 0.05; // ~5.5 km per cell

export class PlacesService {
  private geocodeCache: Map<string, { lat: number; lng: number; label: string }> = new Map();
  private searchCache: Map<string, { timestamp: number; data: any }> = new Map();
  private readonly SEARCH_CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes TTL
  private readonly MAX_CACHE_ENTRIES = 200;
  private indexedCatalog: IndexedRestaurantItem[] = [];
  private spatialGrid: Map<string, IndexedRestaurantItem[]> = new Map();
  private lastCatalogLength: number = -1;

  public getIndexedCatalog(): IndexedRestaurantItem[] {
    const rawList = db.getRestaurants();
    if (this.indexedCatalog.length === rawList.length && this.lastCatalogLength === rawList.length) {
      return this.indexedCatalog;
    }
    this.rebuildIndex(rawList);
    return this.indexedCatalog;
  }

  private rebuildIndex(rawList: Restaurant[]): void {
    this.lastCatalogLength = rawList.length;
    this.spatialGrid.clear();

    this.indexedCatalog = rawList.map((r) => {
      const dishesStr = r.popularDishes ? r.popularDishes.map((d) => `${d.name} ${d.description || ''}`).join(' ') : '';
      const ambienceStr = r.ambience ? r.ambience.join(' ') : '';
      const cuisinesStr = r.cuisines ? r.cuisines.join(' ') : '';
      const fullBlob = `${r.name} ${cuisinesStr} ${r.neighborhood || ''} ${r.city || ''} ${r.tagline || ''} ${dishesStr} ${ambienceStr}`.toLowerCase();
      const tokenArray = fullBlob.split(/[^a-z0-9_-]+/).filter((t) => t.length > 2);
      const cuisinesLower = (r.cuisines || []).map((c) => c.toLowerCase().trim());

      // Pre-expand cuisine synonyms and family relationships for O(1) set lookups
      const expandedCuisines = new Set<string>();
      for (const c of cuisinesLower) {
        expandedCuisines.add(c);
        const family = CUISINE_FAMILIES[c];
        if (family) {
          for (const f of family) {
            expandedCuisines.add(f);
          }
        }
      }
      for (const [parent, relatives] of Object.entries(CUISINE_FAMILIES)) {
        if (cuisinesLower.includes(parent) || relatives.some((rel) => cuisinesLower.includes(rel))) {
          expandedCuisines.add(parent);
          for (const rel of relatives) {
            expandedCuisines.add(rel);
          }
        }
      }

      const latGrid = Math.floor(r.latitude / GRID_CELL_SIZE);
      const lngGrid = Math.floor(r.longitude / GRID_CELL_SIZE);
      const gridKey = `${latGrid}:${lngGrid}`;

      const item: IndexedRestaurantItem = {
        restaurant: r,
        searchBlob: fullBlob,
        cuisinesLower,
        expandedCuisines,
        tokens: new Set(tokenArray),
        priceLevel: r.priceLevel,
        rating: r.rating,
        isOpenNow: Boolean(r.openingHours?.isOpenNow),
        isPureVeg: Boolean(r.dietary?.pureVeg),
        isVegan: Boolean(r.dietary?.vegan),
        isHalal: Boolean(r.dietary?.halal),
        isGlutenFree: Boolean(r.dietary?.glutenFree),
        isJain: Boolean(r.dietary?.jain),
        isNutFree: Boolean(r.dietary?.nutFree),
        lat: r.latitude,
        lng: r.longitude,
        gridKey
      };

      const cell = this.spatialGrid.get(gridKey);
      if (cell) {
        cell.push(item);
      } else {
        this.spatialGrid.set(gridKey, [item]);
      }

      return item;
    });
  }

  public clearSearchCache(): void {
    this.searchCache.clear();
    this.indexedCatalog = [];
    this.spatialGrid.clear();
    this.lastCatalogLength = -1;
  }

  public async geocodeLocation(locationText: string): Promise<{ lat: number; lng: number; label: string }> {
    const clean = locationText.trim().toLowerCase();
    if (!clean) {
      return { lat: 12.9716, lng: 77.5946, label: 'Bengaluru, India' };
    }

    const cached = this.geocodeCache.get(clean);
    if (cached) return cached;

    // Instant in-memory dictionary resolution (0ms)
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
      const timeoutId = setTimeout(() => controller.abort(), 400);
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

    // Fast-key hash for sub-millisecond in-memory cache lookup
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

    // 1. Candidate selection: Use spatial grid index if spatial query is within a reasonable radius
    let candidatePool: IndexedRestaurantItem[];
    let latDiffMax = 0;
    let lngDiffMax = 0;
    const hasCoordinates = userLat !== undefined && userLng !== undefined;
    const radiusKm = filters.radiusKm || 15;

    if (hasCoordinates) {
      latDiffMax = (radiusKm * 1.05) / 110;
      const cosLat = Math.cos((userLat! * Math.PI) / 180);
      lngDiffMax = (radiusKm * 1.05) / Math.max(0.1, 110 * Math.abs(cosLat));

      if (radiusKm <= 35 && this.spatialGrid.size > 0) {
        const minLatCell = Math.floor((userLat! - latDiffMax) / GRID_CELL_SIZE);
        const maxLatCell = Math.floor((userLat! + latDiffMax) / GRID_CELL_SIZE);
        const minLngCell = Math.floor((userLng! - lngDiffMax) / GRID_CELL_SIZE);
        const maxLngCell = Math.floor((userLng! + lngDiffMax) / GRID_CELL_SIZE);

        const pooled: IndexedRestaurantItem[] = [];
        for (let la = minLatCell; la <= maxLatCell; la++) {
          for (let ln = minLngCell; ln <= maxLngCell; ln++) {
            const cellItems = this.spatialGrid.get(`${la}:${ln}`);
            if (cellItems) {
              for (let i = 0; i < cellItems.length; i++) {
                pooled.push(cellItems[i]);
              }
            }
          }
        }
        candidatePool = pooled;
      } else {
        candidatePool = catalog;
      }
    } else {
      candidatePool = catalog;
    }

    // 2. Pre-extract filter criteria for zero-repetition fast evaluation
    const minRating = filters.minRating && filters.minRating > 0 ? filters.minRating : undefined;
    const openNow = Boolean(filters.openNow);
    const priceSet = filters.priceLevels && filters.priceLevels.length > 0 ? new Set(filters.priceLevels) : null;

    let checkPureVeg = false;
    let checkNonVeg = false;
    let checkVegan = false;
    let checkHalal = false;
    let checkGlutenFree = false;
    let checkJain = false;
    let checkNutFree = false;
    const hasDietary = Boolean(filters.dietary && filters.dietary.length > 0);

    if (hasDietary) {
      const dietary = filters.dietary!;
      const hasPv = dietary.includes('pureVeg');
      const hasNv = dietary.includes('nonveg');
      checkPureVeg = hasPv && !hasNv;
      checkNonVeg = hasNv && !hasPv;
      checkVegan = dietary.includes('vegan');
      checkHalal = dietary.includes('halal');
      checkGlutenFree = dietary.includes('glutenFree');
      checkJain = dietary.includes('jain');
      checkNutFree = dietary.includes('nutFree');
    }

    const selectedCuisines = filters.cuisines && filters.cuisines.length > 0
      ? filters.cuisines.map((c) => c.toLowerCase().trim())
      : null;

    const hasQuery = Boolean(filters.query && filters.query.trim().length > 0);
    let q = '';
    let queryTokens: string[] = [];
    let qIsPureVeg = false;
    let qIsNonVeg = false;
    let qIsVegan = false;
    let qIsHalal = false;
    let qIsGlutenFree = false;
    let qIsJain = false;
    let qIsNutFree = false;

    if (hasQuery) {
      q = filters.query!.toLowerCase().trim();
      queryTokens = q.split(/\s+/).filter((t) => t.length > 2);
      qIsPureVeg = q.includes('pure veg') || q.includes('pure-veg') || /\bvegetarian\b/i.test(q);
      qIsNonVeg = q.includes('non-veg') || q.includes('non veg') || q.includes('nonveg');
      qIsVegan = q.includes('vegan') || q.includes('plant-based');
      qIsHalal = q.includes('halal');
      qIsGlutenFree = q.includes('gluten free') || q.includes('gluten-free');
      qIsJain = q.includes('jain');
      qIsNutFree = q.includes('nut free') || q.includes('nut-free');
    }

    const hasAmbience = Boolean(filters.ambience && filters.ambience.length > 0);
    const hasOccasions = Boolean(filters.occasions && filters.occasions.length > 0);

    // 3. Single-pass high-performance filter & distance evaluator
    const matched: Array<{ item: IndexedRestaurantItem; distanceKm?: number }> = [];

    for (let i = 0; i < candidatePool.length; i++) {
      const item = candidatePool[i];

      // Quick scalar checks (order of cheapest checks first)
      if (minRating !== undefined && item.rating < minRating) continue;
      if (openNow && !item.isOpenNow) continue;
      if (priceSet && !priceSet.has(item.priceLevel)) continue;

      // Dietary boolean flags
      if (hasDietary) {
        if (checkPureVeg && !item.isPureVeg) continue;
        if (checkNonVeg && item.isPureVeg) continue;
        if (checkVegan && !item.isVegan) continue;
        if (checkHalal && !item.isHalal) continue;
        if (checkGlutenFree && !item.isGlutenFree) continue;
        if (checkJain && !item.isJain) continue;
        if (checkNutFree && !item.isNutFree) continue;
      }

      // Fast O(1) set-based cuisine matching
      if (selectedCuisines) {
        let matchFound = false;
        for (let c = 0; c < selectedCuisines.length; c++) {
          if (item.expandedCuisines.has(selectedCuisines[c])) {
            matchFound = true;
            break;
          }
        }
        if (!matchFound) continue;
      }

      // Ambience & occasion checks
      if (hasAmbience) {
        const ambMatches = item.restaurant.ambience.some((a) =>
          filters.ambience!.some((fa) => a.toLowerCase().includes(fa.toLowerCase()))
        );
        if (!ambMatches) continue;
      }

      if (hasOccasions) {
        const occMatches = item.restaurant.occasions.some((o) =>
          filters.occasions!.some((fo) => o.toLowerCase().includes(fo.toLowerCase()))
        );
        if (!occMatches) continue;
      }

      // Natural language query & dietary keyword filtering
      if (hasQuery) {
        const inDietary =
          (qIsPureVeg && item.isPureVeg) ||
          (qIsNonVeg && !item.isPureVeg) ||
          (qIsVegan && item.isVegan) ||
          (qIsHalal && item.isHalal) ||
          (qIsGlutenFree && item.isGlutenFree) ||
          (qIsJain && item.isJain) ||
          (qIsNutFree && item.isNutFree);

        if (!inDietary && !item.searchBlob.includes(q)) {
          if (queryTokens.length > 1) {
            let tokenMatch = false;
            for (let t = 0; t < queryTokens.length; t++) {
              const token = queryTokens[t];
              if (
                (token === 'vegetarian' || token === 'veg' ? item.isPureVeg : false) ||
                (token === 'nonveg' || token === 'non-veg' ? !item.isPureVeg : false) ||
                (token === 'vegan' ? item.isVegan : false) ||
                (token === 'halal' ? item.isHalal : false) ||
                (token === 'jain' ? item.isJain : false) ||
                item.tokens.has(token) ||
                item.searchBlob.includes(token)
              ) {
                tokenMatch = true;
                break;
              }
            }
            if (!tokenMatch) continue;
          } else {
            continue;
          }
        }
      }

      // Spatial bounding box and Haversine distance
      let distanceKm: number | undefined = undefined;
      if (hasCoordinates) {
        if (Math.abs(item.lat - userLat!) > latDiffMax || Math.abs(item.lng - userLng!) > lngDiffMax) {
          continue;
        }
        distanceKm = calculateHaversineDistanceKm(userLat!, userLng!, item.lat, item.lng);
        if (filters.radiusKm && distanceKm > filters.radiusKm) {
          continue;
        }
      }

      matched.push({ item, distanceKm });
    }

    // 4. In-place sorting
    const sortBy = filters.sortBy || (hasCoordinates ? 'distance' : 'recommended');
    matched.sort((a, b) => {
      if (sortBy === 'distance') {
        return (a.distanceKm ?? 999) - (b.distanceKm ?? 999);
      }
      if (sortBy === 'rating') {
        return b.item.rating - a.item.rating;
      }
      if (sortBy === 'cost_asc') {
        return a.item.restaurant.approxCostForTwo - b.item.restaurant.approxCostForTwo;
      }
      if (sortBy === 'cost_desc') {
        return b.item.restaurant.approxCostForTwo - a.item.restaurant.approxCostForTwo;
      }
      const aScore = a.item.rating * Math.log10(Math.max(10, a.item.restaurant.reviewCount));
      const bScore = b.item.rating * Math.log10(Math.max(10, b.item.restaurant.reviewCount));
      return bScore - aScore;
    });

    const total = matched.length;
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const start = (page - 1) * limit;

    // 5. Shallow copy ONLY the paginated slice
    const paginated = matched.slice(start, start + limit).map((m) => {
      return {
        ...m.item.restaurant,
        distanceKm: m.distanceKm
      };
    });

    const responseData = {
      restaurants: paginated,
      total,
      userLocation: hasCoordinates ? { lat: userLat!, lng: userLng! } : undefined,
      providerProvenance: {
        isLiveProvider,
        providerName,
        dataFreshness: new Date().toISOString(),
        note: providerNote
      }
    };

    if (this.searchCache.size >= this.MAX_CACHE_ENTRIES) {
      // Evict oldest quarter of entries when reaching cap
      const keys = Array.from(this.searchCache.keys());
      for (let k = 0; k < Math.floor(this.MAX_CACHE_ENTRIES / 4); k++) {
        this.searchCache.delete(keys[k]);
      }
    }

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
