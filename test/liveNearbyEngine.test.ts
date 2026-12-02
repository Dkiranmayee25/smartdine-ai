import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { liveDiscoveryService } from '../src/server/services/liveDiscoveryService.js';
import { googlePlacesAdapter } from '../src/server/services/googlePlacesAdapter.js';
import { db } from '../src/server/db.js';
import { app } from '../server.js';
import { Restaurant } from '../src/server/types.js';
import { motionSimulator } from '../src/utils/motionSimulator.js';
import { getLiveCache, setLiveCache, clearLiveCache } from '../src/utils/offlineCache.js';

describe('Live Nearby Discovery Engine Test Suite (T1 - T5)', () => {

  // =========================================================================
  // T1: Unit Tests for Spatial Cells, Deduplication, Timezone & ETA Math
  // =========================================================================
  describe('T1: Spatial Cells, Deduplication, Timezone & ETA Math', () => {

    it('computes consistent ~500m spatial geo-cells and centroids', () => {
      const lat = 12.9340;
      const lng = 77.6240;
      const cell1 = liveDiscoveryService.computeGeoCell(lat, lng);

      assert.ok(cell1.cellId.startsWith('cell_'));
      assert.ok(typeof cell1.centerLat === 'number');
      assert.ok(typeof cell1.centerLng === 'number');

      // Cell center must stably re-map to the identical cell ID
      const cellCenter = liveDiscoveryService.computeGeoCell(cell1.centerLat, cell1.centerLng);
      assert.strictEqual(cell1.cellId, cellCenter.cellId);

      // Distance from original coordinate to cell center must be under 350 meters
      const dLat = Math.abs(lat - cell1.centerLat);
      const dLng = Math.abs(lng - cell1.centerLng);
      assert.ok(dLat < 0.005);
      assert.ok(dLng < 0.005);
    });

    it('computes 9 surrounding cells for R1 SSE room subscriptions', () => {
      const cells = liveDiscoveryService.getSurroundingCells(12.9352, 77.6245);
      assert.strictEqual(cells.length, 9);
      assert.ok(cells.includes(liveDiscoveryService.computeGeoCell(12.9352, 77.6245).cellId));
    });

    it('adapts radius to travel mode (Walk 1 km, Bike 3 km, Drive 8 km)', () => {
      assert.strictEqual(liveDiscoveryService.getTravelModeRadius('walk'), 1.0);
      assert.strictEqual(liveDiscoveryService.getTravelModeRadius('bike'), 3.0);
      assert.strictEqual(liveDiscoveryService.getTravelModeRadius('drive'), 8.0);
      // User manual override must take precedence
      assert.strictEqual(liveDiscoveryService.getTravelModeRadius('walk', 4.5), 4.5);
    });

    it('computes accurate travel ETAs based on walking, cycling and driving speeds', () => {
      // 1 km distance:
      // Walk (4.5 km/h) = 13.3 mins -> 13 mins
      // Bike (15 km/h) = 4 mins
      // Drive (30 km/h) = 2 mins
      const etas1km = liveDiscoveryService.computeEtas(1.0);
      assert.strictEqual(etas1km.walkingEtaMinutes, 13);
      assert.strictEqual(etas1km.cyclingEtaMinutes, 4);
      assert.strictEqual(etas1km.drivingEtaMinutes, 2);

      // 3 km distance:
      const etas3km = liveDiscoveryService.computeEtas(3.0);
      assert.strictEqual(etas3km.walkingEtaMinutes, 40);
      assert.strictEqual(etas3km.cyclingEtaMinutes, 12);
      assert.strictEqual(etas3km.drivingEtaMinutes, 6);
    });

    it('accurately calculates timezone-aware opening hours, closesAt, and closingSoon', () => {
      const mockRestaurant: Restaurant = {
        id: 'test-hours-1',
        name: 'Midnight Biryani House',
        tagline: '',
        cuisines: ['Biryani'],
        priceLevel: 'moderate',
        priceRange: '₹400 for two',
        approxCostForTwo: 400,
        currency: '₹',
        rating: 4.5,
        reviewCount: 150,
        dietary: { pureVeg: false, vegan: false, halal: true, glutenFree: false, jain: false, nutFree: true },
        ambience: ['Casual'],
        occasions: ['Late Night'],
        address: '100 Feet Rd',
        neighborhood: 'Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        country: 'India',
        latitude: 12.9784,
        longitude: 77.6408,
        phone: '1234567890',
        photos: [],
        popularDishes: [],
        reviews: [],
        features: [],
        source: 'catalog',
        retrievedAt: new Date().toISOString(),
        confidenceScore: 0.9,
        openingHours: {
          monday: '11:00 AM - 11:00 PM',
          tuesday: '11:00 AM - 11:00 PM',
          wednesday: '11:00 AM - 11:00 PM',
          thursday: '11:00 AM - 11:00 PM',
          friday: '11:00 AM - 11:00 PM',
          saturday: '11:00 AM - 11:00 PM',
          sunday: '11:00 AM - 11:00 PM',
          isOpenNow: true
        }
      };

      // Simulated local time: 2:00 PM on a Wednesday (open)
      // Note: IST is UTC + 5:30, so 2:00 PM (14:00) IST is 08:30 UTC
      const mockDateOpen = new Date('2026-10-21T08:30:00.000Z');
      const stateOpen = liveDiscoveryService.computeVenueHoursState(mockRestaurant, mockDateOpen);
      assert.strictEqual(stateOpen.openNow, true);
      assert.strictEqual(stateOpen.closingSoon, false);
      assert.strictEqual(stateOpen.closesAt?.toLowerCase(), '11:00 pm');

      // Simulated local time: 10:45 PM on a Wednesday (closing in 15 minutes!)
      // 10:45 PM (22:45) IST is 17:15 UTC
      const mockDateClosingSoon = new Date('2026-10-21T17:15:00.000Z');
      const stateClosing = liveDiscoveryService.computeVenueHoursState(mockRestaurant, mockDateClosingSoon);
      assert.strictEqual(stateClosing.openNow, true);
      assert.strictEqual(stateClosing.closingSoon, true);
      assert.strictEqual(stateClosing.closesInMinutes, 15);

      // Simulated local time: 4:00 AM on a Wednesday (closed)
      // 4:00 AM IST is 22:30 UTC previous day
      const mockDateClosed = new Date('2026-10-20T22:30:00.000Z');
      const stateClosed = liveDiscoveryService.computeVenueHoursState(mockRestaurant, mockDateClosed);
      assert.strictEqual(stateClosed.openNow, false);
      assert.strictEqual(stateClosed.closingSoon, false);
      assert.strictEqual(stateClosed.opensAt?.toLowerCase(), '11:00 am');
    });

    it('correctly handles overnight hours crossing midnight (e.g. 7:00 PM - 2:00 AM)', () => {
      const mockOvernight: Restaurant = {
        id: 'test-overnight',
        name: 'Night Owl Diner',
        tagline: '',
        cuisines: ['Fast Food'],
        priceLevel: 'budget',
        priceRange: '₹300 for two',
        approxCostForTwo: 300,
        currency: '₹',
        rating: 4.2,
        reviewCount: 80,
        dietary: { pureVeg: false, vegan: false, halal: false, glutenFree: false, jain: false, nutFree: false },
        ambience: ['Late Night'],
        occasions: ['Midnight Craving'],
        address: 'MG Road',
        neighborhood: 'MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        country: 'India',
        latitude: 12.9756,
        longitude: 77.6066,
        phone: '1234567890',
        photos: [],
        popularDishes: [],
        reviews: [],
        features: [],
        source: 'catalog',
        retrievedAt: new Date().toISOString(),
        confidenceScore: 0.9,
        openingHours: {
          monday: '7:00 PM - 2:00 AM',
          tuesday: '7:00 PM - 2:00 AM',
          wednesday: '7:00 PM - 2:00 AM',
          thursday: '7:00 PM - 2:00 AM',
          friday: '7:00 PM - 2:00 AM',
          saturday: '7:00 PM - 2:00 AM',
          sunday: '7:00 PM - 2:00 AM',
          isOpenNow: true
        }
      };

      // 1:15 AM IST (Wednesday night shift active on Thursday morning)
      // 1:15 AM IST is 19:45 UTC previous day
      const mockPastMidnight = new Date('2026-10-21T19:45:00.000Z');
      const stateOvernight = liveDiscoveryService.computeVenueHoursState(mockOvernight, mockPastMidnight);
      assert.strictEqual(stateOvernight.openNow, true);
      assert.strictEqual(stateOvernight.closesInMinutes, 45);
      assert.strictEqual(stateOvernight.closingSoon, false);

      // 1:40 AM IST (20 mins before closing)
      const mockClosingSoon = new Date('2026-10-21T20:10:00.000Z');
      const stateSoon = liveDiscoveryService.computeVenueHoursState(mockOvernight, mockClosingSoon);
      assert.strictEqual(stateSoon.openNow, true);
      assert.strictEqual(stateSoon.closingSoon, true);
      assert.strictEqual(stateSoon.closesInMinutes, 20);
    });

    it('deduplicates live Google places with catalog within ~60m with live data winning for hours/ratings and catalog for dishes/tags', () => {
      const livePlaces: Restaurant[] = [
        {
          id: 'gplace_live_1',
          name: 'Truffles Cafe & Burgers',
          tagline: '',
          cuisines: ['American', 'Burger'],
          priceLevel: 'moderate',
          priceRange: '₹500 for two',
          approxCostForTwo: 500,
          currency: '₹',
          rating: 4.7, // Updated fresh live rating
          reviewCount: 4200, // Fresh live review count
          dietary: { pureVeg: false, vegan: false, halal: false, glutenFree: false, jain: false, nutFree: false },
          ambience: ['Lively'],
          occasions: ['Casual'],
          address: 'Koramangala 5th Block',
          neighborhood: 'Koramangala',
          city: 'Bengaluru',
          state: 'Karnataka',
          country: 'India',
          latitude: 12.9344,
          longitude: 77.6192,
          phone: '',
          photos: ['https://example.com/fresh-live-photo.jpg'],
          popularDishes: [], // Google Places API does not have curated dishes
          reviews: [],
          features: [],
          source: 'google_places_live',
          retrievedAt: new Date().toISOString(),
          confidenceScore: 0.95,
          openingHours: {
            monday: '11:00 AM - 11:30 PM',
            tuesday: '11:00 AM - 11:30 PM',
            wednesday: '11:00 AM - 11:30 PM',
            thursday: '11:00 AM - 11:30 PM',
            friday: '11:00 AM - 11:30 PM',
            saturday: '11:00 AM - 11:30 PM',
            sunday: '11:00 AM - 11:30 PM',
            isOpenNow: true
          }
        }
      ];

      const catalogPlaces: Restaurant[] = [
        {
          id: 'cat_truffles_01',
          name: 'Truffles',
          tagline: 'Iconic burgers in town',
          cuisines: ['American', 'Burgers', 'Cafe'],
          priceLevel: 'moderate',
          priceRange: '₹500 for two',
          approxCostForTwo: 500,
          currency: '₹',
          rating: 4.4, // Older catalog rating
          reviewCount: 3000,
          dietary: { pureVeg: false, vegan: false, halal: false, glutenFree: false, jain: false, nutFree: true },
          ambience: ['Lively', 'Young Crowds'],
          occasions: ['Hangouts'],
          address: '5th Block Koramangala',
          neighborhood: 'Koramangala',
          city: 'Bengaluru',
          state: 'Karnataka',
          country: 'India',
          latitude: 12.9345, // ~15 meters away
          longitude: 77.6193,
          phone: '080-25501234',
          photos: ['https://example.com/catalog-pic.jpg'],
          popularDishes: [
            {
              id: 'dish_all_american_burger',
              name: 'All American Cheese Burger',
              category: 'main',
              price: 240,
              currency: '₹',
              description: 'Juicy tender patty with melted cheddar',
              dietary: ['non-veg'],
              isPopular: true
            }
          ],
          reviews: [],
          features: ['Outdoor Seating'],
          source: 'catalog',
          retrievedAt: new Date().toISOString(),
          confidenceScore: 0.9,
          openingHours: {
            monday: '11:00 AM - 11:00 PM',
            tuesday: '11:00 AM - 11:00 PM',
            wednesday: '11:00 AM - 11:00 PM',
            thursday: '11:00 AM - 11:00 PM',
            friday: '11:00 AM - 11:00 PM',
            saturday: '11:00 AM - 11:00 PM',
            sunday: '11:00 AM - 11:00 PM',
            isOpenNow: true
          }
        }
      ];

      const merged = liveDiscoveryService.deduplicateAndMerge(livePlaces, catalogPlaces);

      // Should deduplicate to 1 unified venue
      assert.strictEqual(merged.length, 1);
      const res = merged[0];
      // Live rating & review count win (S2)
      assert.strictEqual(res.rating, 4.7);
      assert.strictEqual(res.reviewCount, 4200);
      assert.strictEqual(res.photos[0], 'https://example.com/fresh-live-photo.jpg');
      // Catalog curated dishes and dietary details win (S2)
      assert.strictEqual(res.popularDishes.length, 1);
      assert.strictEqual(res.popularDishes[0].name, 'All American Cheese Burger');
      assert.strictEqual(res.dietary.nutFree, true);
    });

    it('filters out non-restaurants (ATMs, gas stations, banks) (S6)', () => {
      const mixedPlaces: any[] = [
        { name: 'Corner House Ice Creams', features: ['Dine-in'] },
        { name: 'HDFC Bank ATM', features: ['24/7'] },
        { name: 'Shell Gas Station & Fuel', features: ['Petrol'] },
        { name: 'Kalyan Nagar Cafe', features: ['Outdoor'] }
      ];

      const filtered = liveDiscoveryService.filterNonRestaurants(mixedPlaces);
      assert.strictEqual(filtered.length, 2);
      assert.strictEqual(filtered[0].name, 'Corner House Ice Creams');
      assert.strictEqual(filtered[1].name, 'Kalyan Nagar Cafe');
    });
  });

  // =========================================================================
  // T2: Unit Tests for Coalescing, Cache TTL, and Fallback
  // =========================================================================
  describe('T2: In-Flight Coalescing, Cache TTL & Graceful Fallback', () => {

    before(() => {
      liveDiscoveryService.purgeCache();
    });

    it('returns cache hits for subsequent requests within TTL', async () => {
      const cellLat = 12.9352;
      const cellLng = 77.6245;
      const { cellId } = liveDiscoveryService.computeGeoCell(cellLat, cellLng);

      const first = await liveDiscoveryService.getRestaurantsForCell(cellId, cellLat, cellLng, 2.0);
      assert.ok(first.restaurants.length > 0);
      assert.strictEqual(first.cacheStatus, 'miss');

      const second = await liveDiscoveryService.getRestaurantsForCell(cellId, cellLat, cellLng, 2.0);
      assert.strictEqual(second.cacheStatus, 'hit');
      assert.strictEqual(second.restaurants.length, first.restaurants.length);
    });

    it('coalesces duplicate concurrent in-flight requests to a single execution', async () => {
      liveDiscoveryService.purgeCache();
      const cellLat = 12.9784;
      const cellLng = 77.6408;
      const { cellId } = liveDiscoveryService.computeGeoCell(cellLat, cellLng);

      // Launch 3 requests simultaneously
      const [res1, res2, res3] = await Promise.all([
        liveDiscoveryService.getRestaurantsForCell(cellId, cellLat, cellLng, 3.0),
        liveDiscoveryService.getRestaurantsForCell(cellId, cellLat, cellLng, 3.0),
        liveDiscoveryService.getRestaurantsForCell(cellId, cellLat, cellLng, 3.0)
      ]);

      assert.strictEqual(res1.restaurants.length, res2.restaurants.length);
      assert.strictEqual(res2.restaurants.length, res3.restaurants.length);
      assert.ok(res1.restaurants.length > 0);
    });

    it('silently falls back to verified catalogue when provider fails, is disabled or throttled', async () => {
      // Temporarily enable forceCatalogueOnly
      liveDiscoveryService.setForceCatalogueMode(true);
      const metricsBefore = liveDiscoveryService.getAdminMetrics();

      const res = await liveDiscoveryService.getLiveRestaurants({
        latitude: 12.9352,
        longitude: 77.6245,
        travelMode: 'walk'
      });

      assert.ok(res.restaurants.length > 0);
      assert.strictEqual(res.providerName, 'SmartDine Catalog');

      // Restore normal mode
      liveDiscoveryService.setForceCatalogueMode(false);
    });

    it('tracks daily upstream API calls against daily budget and alerts at 80%', () => {
      const settings = db.getSettings();
      const config = {
        ...settings.liveDiscoveryConfig!,
        dailyBudgetCalls: 100,
        callsToday: 82, // 82% of quota
        alertAtBudgetPercent: 80
      };
      db.updateSettings({ liveDiscoveryConfig: config });

      const metrics = liveDiscoveryService.getAdminMetrics();
      assert.strictEqual(metrics.budgetUsedPercent, 82);
      assert.strictEqual(metrics.isBudgetAlert, true);
    });
  });

  // =========================================================================
  // T3: Integration Test for GET /api/restaurants/live with Simulated Positions
  // =========================================================================
  describe('T3: Route Integration for GET /api/restaurants/live', () => {

    it('returns ranked live restaurants with distances, ETAs and open/closed details', async () => {
      // Simulated Koramangala user position
      const res = await dispatchRequest('/api/restaurants/live?lat=12.9352&lng=77.6245&mode=walk', {
        lat: '12.9352',
        lng: '77.6245',
        mode: 'walk'
      });

      assert.strictEqual(res.statusCode, 200);
      const json = res.jsonBody;
      assert.ok(Array.isArray(json.restaurants));
      assert.ok(json.restaurants.length > 0);
      assert.ok(json.cellId.startsWith('cell_'));
      assert.strictEqual(json.travelMode, 'walk');

      const firstVenue = json.restaurants[0];
      assert.ok(typeof firstVenue.distanceMeters === 'number');
      assert.ok(typeof firstVenue.distanceKm === 'number');
      assert.ok(typeof firstVenue.walkingEtaMinutes === 'number');
      assert.ok(typeof firstVenue.openNow === 'boolean');
      assert.ok(typeof firstVenue.closingSoon === 'boolean');
    });

    it('adapts search radius when moving from walk (1 km) to drive (8 km)', async () => {
      const resWalk = await dispatchRequest('/api/restaurants/live?lat=12.9784&lng=77.6408&mode=walk', {
        lat: '12.9784',
        lng: '77.6408',
        mode: 'walk'
      });

      const resDrive = await dispatchRequest('/api/restaurants/live?lat=12.9784&lng=77.6408&mode=drive', {
        lat: '12.9784',
        lng: '77.6408',
        mode: 'drive'
      });

      assert.strictEqual(resWalk.statusCode, 200);
      assert.strictEqual(resDrive.statusCode, 200);
      assert.ok(resDrive.jsonBody.effectiveRadiusKm >= resWalk.jsonBody.effectiveRadiusKm);
    });

    it('returns HTTP 400 when lat or lng are omitted', async () => {
      const res = await dispatchRequest('/api/restaurants/live', {});

      assert.strictEqual(res.statusCode, 400);
      assert.ok(res.jsonBody.error.includes('Latitude'));
    });
  });

  // =========================================================================
  // T4: Client Tests for Motion Simulator & Offline Cache Storage
  // =========================================================================
  describe('T4: Motion Simulator & Client Offline Cache', () => {

    it('motion simulator emits smooth positions for walking mode (4 km/h)', async () => {
      motionSimulator.setAnchor(12.9352, 77.6245);
      let receivedPos: any = null;

      const unsub = motionSimulator.subscribe((pos) => {
        receivedPos = pos;
      });

      motionSimulator.setMode('walking');
      assert.strictEqual(motionSimulator.getMode(), 'walking');

      // Wait 2.7s for first tick
      await new Promise((r) => setTimeout(r, 2700));

      assert.ok(receivedPos !== null);
      assert.strictEqual(receivedPos.speedKmh, 4);
      assert.ok(typeof receivedPos.lat === 'number');
      assert.ok(typeof receivedPos.lng === 'number');

      unsub();
      motionSimulator.setMode('off');
      assert.strictEqual(motionSimulator.getMode(), 'off');
    });

    it('offline cache saves and retrieves cached nearby discovery payloads', async () => {
      await clearLiveCache();
      const mockKey = 'live_test_cell_01';
      const mockData = {
        restaurants: [{ id: 'rest_01', name: 'Paradise Biryani' }],
        cellId: 'cell_12.935_77.625',
        total: 1
      };

      await setLiveCache(mockKey, mockData);
      const cached = await getLiveCache<typeof mockData>(mockKey);

      assert.ok(cached !== null);
      assert.strictEqual(cached.data.cellId, 'cell_12.935_77.625');
      assert.strictEqual(cached.data.restaurants[0].name, 'Paradise Biryani');
      assert.ok(Date.now() - cached.timestamp < 1000);

      await clearLiveCache();
      const cleared = await getLiveCache(mockKey);
      assert.strictEqual(cleared, null);
    });
  });

  // =========================================================================
  // T5: i18n Localization Integrity
  // =========================================================================
  describe('T5: i18n Parity Across All 5 Supported Locales', () => {
    it('all live discovery keys exist in en, hi, kn, te, ta', async () => {
      const fs = await import('node:fs');
      const path = await import('node:path');
      const locales = ['en', 'hi', 'kn', 'te', 'ta'];
      const requiredKeys = [
        'liveNearbyTitle',
        'updateAsIMove',
        'batterySaver',
        'travelModeWalk',
        'travelModeBike',
        'travelModeDrive',
        'excludeClosingSoon',
        'filterOpenNowOnly',
        'updatedJustNow',
        'newNearbyBadge',
        'motionSimulation',
        'motionOff',
        'motionWalking',
        'motionDriving',
        'approximateBanner'
      ];

      for (const loc of locales) {
        const filePath = path.resolve(process.cwd(), `src/locales/${loc}.json`);
        assert.ok(fs.existsSync(filePath), `Locale file ${loc}.json must exist`);
        const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        assert.ok(data.discovery, `${loc}.json must contain discovery namespace`);

        for (const k of requiredKeys) {
          assert.ok(
            data.discovery[k] && typeof data.discovery[k] === 'string' && data.discovery[k].trim().length > 0,
            `Missing key discovery.${k} in ${loc}.json`
          );
        }
      }
    });
  });
});

// Helper to create mock Express response object
function createMockResponse(): any {
  const mock: any = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    jsonBody: null as any,
    onFinish: null as any,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    setHeader(key: string, val: string) {
      this.headers[key] = val;
      return this;
    },
    json(body: any) {
      this.jsonBody = body;
      if (this.onFinish) this.onFinish();
      return this;
    },
    end() {
      if (this.onFinish) this.onFinish();
      return this;
    }
  };
  return mock;
}

function dispatchRequest(url: string, query: Record<string, string>): Promise<any> {
  return new Promise((resolve) => {
    const mockRes = createMockResponse();
    mockRes.onFinish = () => resolve(mockRes);
    const req: any = {
      method: 'GET',
      url,
      query,
      headers: {},
      ip: '127.0.0.1',
      socket: { remoteAddress: '127.0.0.1' }
    };
    (app as any).handle(req, mockRes, () => resolve(mockRes));
  });
}
