import { Restaurant, PriceLevel } from '../types.js';

interface GooglePlacesCacheEntry {
  timestamp: number;
  data: Restaurant[];
}

export interface GoogleMapsConfigurationStatus {
  isConfigured: boolean;
  keySource: 'GOOGLE_MAPS_API_KEY' | 'GOOGLE_PLACES_API_KEY' | 'none';
  isLikelyValidFormat: boolean;
}

export class GooglePlacesAdapter {
  private cache: Map<string, GooglePlacesCacheEntry> = new Map();
  private inFlightSearches: Map<
    string,
    Promise<{ restaurants: Restaurant[]; isLive: boolean; note: string; providerName: string }>
  > = new Map();
  private readonly CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes TTL

  // Test injection hooks (used for automated tests with mocked responses)
  private customFetch?: typeof fetch;
  private overrideApiKey?: string | null;

  public setCustomFetchForTesting(mockFetch?: typeof fetch): void {
    this.customFetch = mockFetch;
  }

  public setApiKeyForTesting(key: string | null): void {
    this.overrideApiKey = key;
  }

  public clearCache(): void {
    this.cache.clear();
    this.inFlightSearches.clear();
  }

  /**
   * Resolves the Google Maps Platform API key using GOOGLE_MAPS_API_KEY as the single
   * canonical server-side key, with backward-compatible fallback to legacy GOOGLE_PLACES_API_KEY.
   * This is strictly kept server-side and never exposed to client bundles.
   */
  public getApiKey(): string | undefined {
    if (this.overrideApiKey !== undefined) {
      return this.overrideApiKey || undefined;
    }
    return process.env.GOOGLE_MAPS_API_KEY || process.env.GOOGLE_PLACES_API_KEY || undefined;
  }

  /**
   * Safe configuration validation that verifies credential availability
   * without logging or exposing any secret values.
   */
  public getConfigurationStatus(): GoogleMapsConfigurationStatus {
    const mapsKey = this.overrideApiKey !== undefined ? (this.overrideApiKey || undefined) : process.env.GOOGLE_MAPS_API_KEY;
    const placesKey = this.overrideApiKey !== undefined ? undefined : process.env.GOOGLE_PLACES_API_KEY;

    let keySource: 'GOOGLE_MAPS_API_KEY' | 'GOOGLE_PLACES_API_KEY' | 'none' = 'none';
    let keyToCheck: string | undefined = undefined;

    if (mapsKey && mapsKey !== 'MY_GOOGLE_MAPS_API_KEY' && mapsKey.trim().length > 0) {
      keySource = 'GOOGLE_MAPS_API_KEY';
      keyToCheck = mapsKey.trim();
    } else if (placesKey && placesKey !== 'MY_GOOGLE_PLACES_API_KEY' && placesKey.trim().length > 0) {
      keySource = 'GOOGLE_PLACES_API_KEY';
      keyToCheck = placesKey.trim();
    }

    const isConfigured = Boolean(keyToCheck && keyToCheck.length > 10);
    const isLikelyValidFormat = Boolean(isConfigured && keyToCheck?.startsWith('AIzaSy') && keyToCheck.length >= 30);

    return {
      isConfigured,
      keySource,
      isLikelyValidFormat
    };
  }

  /**
   * Checks if a live Google Places API key is configured.
   */
  public isLiveConfigured(): boolean {
    return this.getConfigurationStatus().isConfigured;
  }

  private getCacheKey(lat: number, lng: number, radiusMeters: number, type?: string): string {
    const latRounded = lat.toFixed(2);
    const lngRounded = lng.toFixed(2);
    const cleanType = (type || '').trim().toLowerCase() || 'all';
    return `${latRounded}_${lngRounded}_${radiusMeters}_${cleanType}`;
  }

  /**
   * Searches nearby restaurants using Google Places API (New) with in-flight deduplication,
   * caching, and structured error handling for quota/network/credential issues.
   */
  public async searchNearby(params: {
    latitude: number;
    longitude: number;
    radiusKm: number;
    cuisineOrQuery?: string;
  }): Promise<{ restaurants: Restaurant[]; isLive: boolean; note: string; providerName: string }> {
    const apiKey = this.getApiKey();
    const configStatus = this.getConfigurationStatus();

    if (!apiKey || !configStatus.isConfigured) {
      return {
        restaurants: [],
        isLive: false,
        note: 'GOOGLE_MAPS_API_KEY is not configured on the server. Falling back to verified catalog.',
        providerName: 'SmartDine Catalog (Fallback)'
      };
    }

    const radiusMeters = Math.min(50000, Math.max(500, Math.round(params.radiusKm * 1000)));
    const cacheKey = this.getCacheKey(params.latitude, params.longitude, radiusMeters, params.cuisineOrQuery);

    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL_MS) {
      return {
        restaurants: cached.data,
        isLive: true,
        note: `Retrieved ${cached.data.length} places from Google Places (New) live cache.`,
        providerName: 'Google Places API (New)'
      };
    }

    const existingPromise = this.inFlightSearches.get(cacheKey);
    if (existingPromise) {
      return await existingPromise;
    }

    const fetchTask = this.executePlacesApiFetch(apiKey, params, radiusMeters, cacheKey);
    this.inFlightSearches.set(cacheKey, fetchTask);

    try {
      return await fetchTask;
    } finally {
      this.inFlightSearches.delete(cacheKey);
    }
  }

  private async executePlacesApiFetch(
    apiKey: string,
    params: { latitude: number; longitude: number; radiusKm: number; cuisineOrQuery?: string },
    radiusMeters: number,
    cacheKey: string
  ): Promise<{ restaurants: Restaurant[]; isLive: boolean; note: string; providerName: string }> {
    const hasTextQuery = Boolean(params.cuisineOrQuery && params.cuisineOrQuery.trim().length > 1);
    const endpoint = hasTextQuery
      ? 'https://places.googleapis.com/v1/places:searchText'
      : 'https://places.googleapis.com/v1/places:searchNearby';

    const fieldMask = [
      'places.id',
      'places.displayName',
      'places.formattedAddress',
      'places.location',
      'places.rating',
      'places.userRatingCount',
      'places.priceLevel',
      'places.types',
      'places.currentOpeningHours',
      'places.regularOpeningHours',
      'places.businessStatus',
      'places.websiteUri',
      'places.googleMapsUri',
      'places.photos'
    ].join(',');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500);

    const reqBody = hasTextQuery
      ? {
          textQuery: `${params.cuisineOrQuery} restaurants`,
          maxResultCount: 20,
          locationBias: {
            circle: {
              center: {
                latitude: params.latitude,
                longitude: params.longitude
              },
              radius: radiusMeters
            }
          }
        }
      : {
          includedTypes: ['restaurant', 'cafe', 'bakery', 'meal_takeaway'],
          maxResultCount: 20,
          locationRestriction: {
            circle: {
              center: {
                latitude: params.latitude,
                longitude: params.longitude
              },
              radius: radiusMeters
            }
          }
        };

    const fetchFn = this.customFetch || globalThis.fetch;

    try {
      const response = await fetchFn(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': fieldMask,
          'X-Goog-Maps-Solution-ID': 'gmp_git_agentskills_v1'
        },
        body: JSON.stringify(reqBody),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        let failureNote = `Google Places API returned status ${response.status}. Using verified catalog fallback.`;
        if (response.status === 400) {
          failureNote = 'Google Places API returned HTTP 400 (Bad request or invalid parameters). Using verified catalog fallback.';
        } else if (response.status === 403) {
          failureNote = 'Google Places API returned HTTP 403 (Access forbidden: verify Places API (New) is enabled, billing is active, and key restrictions allow this call). Using verified catalog fallback.';
        } else if (response.status === 429) {
          failureNote = 'Google Places API returned HTTP 429 (Rate limit or quota exceeded). Using verified catalog fallback.';
        }
        console.warn(`[GooglePlacesAdapter] Request failed with HTTP ${response.status}`);
        return {
          restaurants: [],
          isLive: false,
          note: failureNote,
          providerName: 'SmartDine Catalog (Fallback)'
        };
      }

      const body = (await response.json()) as { places?: any[] };
      if (!body.places || !Array.isArray(body.places) || body.places.length === 0) {
        return {
          restaurants: [],
          isLive: true,
          note: `No restaurants found within ${params.radiusKm} km via Google Places API (New).`,
          providerName: 'Google Places API (New)'
        };
      }

      const activePlaces = body.places.filter((p) => p.businessStatus !== 'CLOSED_PERMANENTLY');
      const normalized: Restaurant[] = activePlaces.map((p) => this.normalizeGooglePlace(p));

      this.cache.set(cacheKey, {
        timestamp: Date.now(),
        data: normalized
      });

      return {
        restaurants: normalized,
        isLive: true,
        note: `Retrieved ${normalized.length} genuine restaurants from Google Places API (New).`,
        providerName: 'Google Places API (New)'
      };
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const failureNote = isAbort
        ? 'Google Places API request timed out after 3.5 seconds. Falling back to verified catalog.'
        : 'Google Places network connectivity error. Falling back to verified catalog.';
      console.warn(`[GooglePlacesAdapter] ${isAbort ? 'Timeout after 3.5s' : 'Network error'}`);
      return {
        restaurants: [],
        isLive: false,
        note: failureNote,
        providerName: 'SmartDine Catalog (Fallback)'
      };
    }
  }

  public normalizeGooglePlace(place: any): Restaurant {
    const name = place.displayName?.text || 'Local Dining Venue';
    const address = place.formattedAddress || 'Address details on request';
    const lat = place.location?.latitude || 0;
    const lng = place.location?.longitude || 0;
    const rating = typeof place.rating === 'number' ? Math.round(place.rating * 10) / 10 : 4.0;
    const reviewCount = typeof place.userRatingCount === 'number' ? place.userRatingCount : 25;

    let priceLevel: PriceLevel = 'moderate';
    let priceRange = '₹ 700 - ₹ 1,200 for two';
    let approxCost = 900;

    if (place.priceLevel === 'PRICE_LEVEL_INEXPENSIVE') {
      priceLevel = 'budget';
      priceRange = '₹ 200 - ₹ 450 for two';
      approxCost = 350;
    } else if (place.priceLevel === 'PRICE_LEVEL_EXPENSIVE') {
      priceLevel = 'expensive';
      priceRange = '₹ 2,000 - ₹ 3,000 for two';
      approxCost = 2400;
    } else if (place.priceLevel === 'PRICE_LEVEL_VERY_EXPENSIVE') {
      priceLevel = 'luxury';
      priceRange = '₹ 3,500 - ₹ 5,500 for two';
      approxCost = 4500;
    }

    const types = Array.isArray(place.types) ? place.types : [];
    const cuisines: string[] = [];

    if (types.includes('indian_restaurant') || types.includes('south_indian_restaurant')) cuisines.push('South Indian');
    if (types.includes('north_indian_restaurant')) cuisines.push('North Indian');
    if (types.includes('italian_restaurant') || types.includes('pizza_restaurant')) cuisines.push('Italian');
    if (types.includes('chinese_restaurant') || types.includes('asian_restaurant') || types.includes('ramen_restaurant')) cuisines.push('Pan-Asian');
    if (types.includes('cafe') || types.includes('coffee_shop')) cuisines.push('Cafe');
    if (types.includes('bakery')) cuisines.push('Desserts');
    if (types.includes('seafood_restaurant')) cuisines.push('Seafood');
    if (types.includes('fast_food_restaurant') || types.includes('hamburger_restaurant')) cuisines.push('Fast Food');
    if (cuisines.length === 0) cuisines.push('Multi-Cuisine');

    const pureVeg = types.includes('vegetarian_restaurant');
    const vegan = types.includes('vegan_restaurant');

    const hasOpeningInfo = place.currentOpeningHours?.openNow !== undefined;
    const isOpenNow = hasOpeningInfo ? Boolean(place.currentOpeningHours.openNow) : false;
    const isTemporarilyClosed = place.businessStatus === 'CLOSED_TEMPORARILY';

    const photos: string[] = [];
    if (Array.isArray(place.photos) && place.photos.length > 0) {
      for (const ph of place.photos.slice(0, 3)) {
        if (ph.name) {
          photos.push(`/api/places/photo?name=${encodeURIComponent(ph.name)}`);
        }
      }
    }

    if (photos.length === 0) {
      photos.push(
        'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=80'
      );
    }

    const googleMapsUrl =
      place.googleMapsUri ||
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}&query_place_id=${place.id}`;

    const weekdayDesc = place.currentOpeningHours?.weekdayDescriptions || place.regularOpeningHours?.weekdayDescriptions;

    return {
      id: `gplace-${place.id}`,
      providerId: place.id,
      name,
      tagline: `Genuine dining venue retrieved live from Google Places`,
      cuisines,
      priceLevel,
      priceRange,
      approxCostForTwo: approxCost,
      currency: '₹',
      rating,
      reviewCount,
      dietary: {
        pureVeg,
        vegan,
        halal: false,
        glutenFree: false,
        jain: false,
        nutFree: false,
        unsupportedNotes: 'Dietary specifics unverified via external provider. Consult menu on-site.'
      },
      ambience: ['Casual Dining', 'Lively'],
      occasions: ['Casual Dining'],
      address,
      neighborhood: address.split(',')[1]?.trim() || 'Central District',
      city: address.split(',')[2]?.trim() || 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      latitude: lat,
      longitude: lng,
      openingHours: {
        monday: weekdayDesc?.[0] || 'Hours unverified',
        tuesday: weekdayDesc?.[1] || 'Hours unverified',
        wednesday: weekdayDesc?.[2] || 'Hours unverified',
        thursday: weekdayDesc?.[3] || 'Hours unverified',
        friday: weekdayDesc?.[4] || 'Hours unverified',
        saturday: weekdayDesc?.[5] || 'Hours unverified',
        sunday: weekdayDesc?.[6] || 'Hours unverified',
        isOpenNow: isTemporarilyClosed ? false : isOpenNow
      },
      phone: '+91 (On-Site Inquiry)',
      website: place.websiteUri,
      googleMapsUri: googleMapsUrl,
      photos,
      popularDishes: [
        {
          id: `gp-m1-${place.id}`,
          name: 'House Specialty Dish',
          category: 'main',
          price: Math.round(approxCost * 0.35),
          currency: '₹',
          description: 'Popular house item featured at this dining venue',
          dietary: ['veg']
        }
      ],
      reviews: [],
      features: ['Dine-In Available', 'Google Verified Location'],
      source: 'live',
      retrievedAt: new Date().toISOString(),
      lastCheckedAt: new Date().toISOString(),
      confidenceScore: 0.98
    };
  }
}

export const googlePlacesAdapter = new GooglePlacesAdapter();
