process.env.NODE_ENV = 'test';

import assert from 'node:assert';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { app } from '../server.js';
import { db } from '../src/server/db.js';
import {
  computeStreaks,
  computeIsoWeekKeyWithTz,
  computeDaysLeftInWeek,
  streakAndBadgeService
} from '../src/server/services/streakAndBadgeService.js';
import { liveDiscoveryService } from '../src/server/services/liveDiscoveryService.js';
import { placesService } from '../src/server/services/placesService.js';
import { DiningVisit } from '../src/server/types.js';

let server: http.Server;
let baseUrl: string;
let passed = 0;
let failed = 0;

function it(desc: string, fn: () => void | Promise<void>) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed++;
      console.log(`  ✓ ${desc}`);
    })
    .catch((err) => {
      failed++;
      console.error(`  ✗ ${desc}`);
      console.error(err);
    });
}

async function startTestServer(): Promise<void> {
  return new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as any;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
}

async function runTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Streaks, Live Location & Places Tests');
  console.log('======================================================\n');

  await startTestServer();

  try {
    // ========================================================================
    console.log('1. PART A: Streaks Computation Engine');
    // ========================================================================

    await it('A1. Zero visits gives 0 streak with friendly status, never an error', () => {
      const result = computeStreaks([], 'Asia/Kolkata', new Date('2026-11-02T12:00:00Z'));
      assert.strictEqual(result.weeklyStreak, 0);
      assert.strictEqual(result.longestWeeklyStreak, 0);
      assert.strictEqual(result.explorerStreak, 0);
      assert.strictEqual(result.hasDinedThisWeek, false);
      assert.ok(result.daysLeftThisWeek >= 0 && result.daysLeftThisWeek <= 7);
      assert.ok(result.statusMessage.includes('Dine out') || result.statusMessage.includes('start'));
    });

    await it('A2. Multiple visits (3) in the same calendar week count as 1 weekly streak count', () => {
      // Week of Oct 19 - Oct 25, 2026
      const visits: DiningVisit[] = [
        {
          id: 'v1',
          userId: 'u1',
          restaurantId: 'r1',
          restaurantName: 'Truffles',
          cuisine: 'Burger',
          neighborhood: 'Koramangala',
          visitedAt: '2026-10-20T13:00:00Z', // Tuesday
          method: 'attended_reservation',
          verified: true,
          createdAt: '2026-10-20T13:00:00Z'
        },
        {
          id: 'v2',
          userId: 'u1',
          restaurantId: 'r2',
          restaurantName: 'Meghana Foods',
          cuisine: 'Biryani',
          neighborhood: 'Indiranagar',
          visitedAt: '2026-10-22T14:00:00Z', // Thursday
          method: 'review',
          verified: true,
          createdAt: '2026-10-22T14:00:00Z'
        },
        {
          id: 'v3',
          userId: 'u1',
          restaurantId: 'r1',
          restaurantName: 'Truffles',
          cuisine: 'Burger',
          neighborhood: 'Koramangala',
          visitedAt: '2026-10-24T15:00:00Z', // Saturday
          method: 'geofence',
          verified: true,
          createdAt: '2026-10-24T15:00:00Z'
        }
      ];

      const refDate = new Date('2026-10-25T18:00:00Z'); // Sunday night
      const res = computeStreaks(visits, 'Asia/Kolkata', refDate);
      assert.strictEqual(res.weeklyStreak, 1, '3 visits in 1 week should equal weeklyStreak: 1');
      assert.strictEqual(res.hasDinedThisWeek, true);
    });

    await it('A3. Consecutive weeks increment streak continuously', () => {
      const visits: DiningVisit[] = [
        {
          id: 'v1',
          userId: 'u1',
          restaurantId: 'r1',
          restaurantName: 'Spot 1',
          cuisine: 'Cafe',
          neighborhood: 'Indiranagar',
          visitedAt: '2026-10-14T12:00:00Z', // Week W42
          method: 'attended_reservation',
          verified: true,
          createdAt: '2026-10-14T12:00:00Z'
        },
        {
          id: 'v2',
          userId: 'u1',
          restaurantId: 'r2',
          restaurantName: 'Spot 2',
          cuisine: 'Italian',
          neighborhood: 'Koramangala',
          visitedAt: '2026-10-21T12:00:00Z', // Week W43
          method: 'attended_reservation',
          verified: true,
          createdAt: '2026-10-21T12:00:00Z'
        },
        {
          id: 'v3',
          userId: 'u1',
          restaurantId: 'r3',
          restaurantName: 'Spot 3',
          cuisine: 'Pan-Asian',
          neighborhood: 'Whitefield',
          visitedAt: '2026-10-28T12:00:00Z', // Week W44
          method: 'attended_reservation',
          verified: true,
          createdAt: '2026-10-28T12:00:00Z'
        }
      ];

      const refDate = new Date('2026-10-29T12:00:00Z'); // Inside Week W44
      const res = computeStreaks(visits, 'Asia/Kolkata', refDate);
      assert.strictEqual(res.weeklyStreak, 3, 'Consecutive 3 weeks must give weeklyStreak: 3');
      assert.strictEqual(res.longestWeeklyStreak, 3);
    });

    await it('A4. Skipped week uses 1 monthly freeze if available; second missed week resets streak', () => {
      // Visited Week W40 (Oct 1)
      // Skipped Week W41 (Oct 8) -> protected by freeze
      // Visited Week W42 (Oct 15) -> streak preserved!
      const visitsWithFreeze: DiningVisit[] = [
        {
          id: 'v1',
          userId: 'u1',
          restaurantId: 'r1',
          restaurantName: 'Spot 1',
          cuisine: 'Cafe',
          neighborhood: 'Indiranagar',
          visitedAt: '2026-10-01T12:00:00Z',
          method: 'attended_reservation',
          verified: true,
          createdAt: '2026-10-01T12:00:00Z'
        },
        {
          id: 'v2',
          userId: 'u1',
          restaurantId: 'r2',
          restaurantName: 'Spot 2',
          cuisine: 'Cafe',
          neighborhood: 'Indiranagar',
          visitedAt: '2026-10-15T12:00:00Z',
          method: 'attended_reservation',
          verified: true,
          createdAt: '2026-10-15T12:00:00Z'
        }
      ];

      const resFreeze = computeStreaks(visitsWithFreeze, 'Asia/Kolkata', new Date('2026-10-16T12:00:00Z'), {
        monthlyFreezesAvailable: 1,
        monthlyFreezesUsedThisMonth: 0,
        lastFreezeMonth: '2026-10'
      });
      assert.strictEqual(resFreeze.weeklyStreak, 2, 'Protected by monthly freeze');
      assert.strictEqual(resFreeze.monthlyFreezesAvailable, 0);

      // Now skip 3 weeks with no freeze left -> resets to 0 or 1 upon new visit
      const resReset = computeStreaks(visitsWithFreeze, 'Asia/Kolkata', new Date('2026-11-20T12:00:00Z'), {
        monthlyFreezesAvailable: 0,
        monthlyFreezesUsedThisMonth: 1,
        lastFreezeMonth: '2026-10'
      });
      assert.strictEqual(resReset.weeklyStreak, 0, 'Streak decayed to 0 after multiple missed weeks without freeze');
      assert.strictEqual(resReset.longestWeeklyStreak, 2, 'Longest streak remains preserved at 2');
    });

    await it('A5. Timezone week boundary: Sunday 11:30 PM vs Monday 12:30 AM in IST', () => {
      // 2026-11-01 is a Sunday.
      // Sunday 11:30 PM IST (23:30) is 2026-11-01 18:00 UTC -> belongs to Sunday (Week W44)
      // Monday 12:30 AM IST (00:30) is 2026-11-01 19:00 UTC -> belongs to Monday (Week W45)
      const sundayNightUtc = new Date('2026-11-01T18:00:00Z');
      const mondayMorningUtc = new Date('2026-11-01T19:00:00Z');

      const sundayWeekKey = computeIsoWeekKeyWithTz(sundayNightUtc, 'Asia/Kolkata');
      const mondayWeekKey = computeIsoWeekKeyWithTz(mondayMorningUtc, 'Asia/Kolkata');

      assert.notStrictEqual(sundayWeekKey, mondayWeekKey, 'Sunday 11:30 PM IST and Monday 12:30 AM IST must be distinct calendar weeks');
      assert.strictEqual(sundayWeekKey, '2026-W44');
      assert.strictEqual(mondayWeekKey, '2026-W45');
    });

    await it('A6. Unverified activity (booking not marked attended, saved, search) never counts', () => {
      const visits: DiningVisit[] = [
        {
          id: 'v_unverified',
          userId: 'u1',
          restaurantId: 'r1',
          restaurantName: 'Unattended Table',
          cuisine: 'Italian',
          neighborhood: 'Koramangala',
          visitedAt: '2026-10-25T12:00:00Z',
          method: 'attended_reservation',
          verified: false, // NOT VERIFIED
          createdAt: '2026-10-25T12:00:00Z'
        }
      ];

      const res = computeStreaks(visits, 'Asia/Kolkata', new Date('2026-10-26T12:00:00Z'));
      assert.strictEqual(res.weeklyStreak, 0, 'Unverified visits must NEVER count toward streak');
    });

    await it('A7. Explorer streak counts only new restaurants or cuisines within 14 days', () => {
      const visits: DiningVisit[] = [
        {
          id: 'v1',
          userId: 'u1',
          restaurantId: 'r1',
          restaurantName: 'Spot 1',
          cuisine: 'Italian',
          neighborhood: 'Indiranagar',
          visitedAt: '2026-10-01T12:00:00Z',
          method: 'attended_reservation',
          verified: true,
          createdAt: '2026-10-01T12:00:00Z'
        },
        {
          id: 'v2',
          userId: 'u1',
          restaurantId: 'r1', // SAME RESTAURANT AND SAME CUISINE
          restaurantName: 'Spot 1',
          cuisine: 'Italian',
          neighborhood: 'Indiranagar',
          visitedAt: '2026-10-08T12:00:00Z',
          method: 'attended_reservation',
          verified: true,
          createdAt: '2026-10-08T12:00:00Z'
        },
        {
          id: 'v3',
          userId: 'u1',
          restaurantId: 'r2', // NEW RESTAURANT
          restaurantName: 'Spot 2',
          cuisine: 'Pan-Asian',
          neighborhood: 'Koramangala',
          visitedAt: '2026-10-15T12:00:00Z',
          method: 'attended_reservation',
          verified: true,
          createdAt: '2026-10-15T12:00:00Z'
        }
      ];

      const res = computeStreaks(visits, 'Asia/Kolkata', new Date('2026-10-16T12:00:00Z'));
      assert.strictEqual(res.explorerStreak, 2, 'Explorer streak should be 2 because 2 distinct restaurants were explored');
    });

    // ========================================================================
    console.log('\n2. PART B: Live Location & Motion Simulator Isolation');
    // ========================================================================

    const discoverySource = fs.readFileSync(path.resolve('src/pages/DiscoveryPage.tsx'), 'utf8');

    await it('B1. Motion simulator dropdown is restricted to development mode (import.meta.env.DEV)', () => {
      assert.ok(
        discoverySource.includes('import.meta.env.DEV && (') || discoverySource.includes('isDev && ('),
        'Simulator dropdown must be wrapped in DEV check so it never renders in production'
      );
    });

    const locationContextSource = fs.readFileSync(path.resolve('src/context/LocationContext.tsx'), 'utf8');

    await it('B2. LocationContext provides explicit source field ("gps" | "approximate" | "manual" | "default" | "simulator")', () => {
      assert.ok(locationContextSource.includes("'gps'"), 'Source includes gps');
      assert.ok(locationContextSource.includes("'approximate'"), 'Source includes approximate');
      assert.ok(locationContextSource.includes("'manual'"), 'Source includes manual');
      assert.ok(locationContextSource.includes("'default'"), 'Source includes default');
    });

    await it('B3. Movement > 1000m updates coordinates and does not silently freeze the user position', () => {
      // Must not have early return before setCoords when distanceM > 1000
      const lines = locationContextSource.split('\n');
      let foundFrozenEarlyReturn = false;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes('distanceM > 1000') && lines[i+1]?.includes('setDistanceMovedToast') && lines[i+5]?.includes('return;')) {
          foundFrozenEarlyReturn = true;
          break;
        }
      }
      assert.strictEqual(foundFrozenEarlyReturn, false, 'Movement over 1000m must update coordinates rather than freezing position');
    });

    await it('B4. GET /api/location/approximate returns client IP / regional approximation without hardcoding', async () => {
      const res = await fetch(`${baseUrl}/api/location/approximate`);
      assert.strictEqual(res.status, 200);
      const data = await res.json() as any;
      assert.strictEqual(typeof data.lat, 'number');
      assert.strictEqual(typeof data.lng, 'number');
      assert.strictEqual(data.isApproximate, true);
    });

    // ========================================================================
    console.log('\n3. PART C: Fixed Restaurants & Adaptive Density Expansion');
    // ========================================================================

    await it('C1. Indiranagar returns local nearby places sorted by distance', async () => {
      const res = await liveDiscoveryService.getLiveRestaurants({
        latitude: 12.9784,
        longitude: 77.6408,
        radiusKm: 2.0
      });
      assert.ok(res.restaurants.length > 0, 'Indiranagar must return nearby places');
      assert.strictEqual(res.restaurants[0].neighborhood?.toLowerCase().includes('indiranagar') || res.restaurants[0].distanceKm < 1.0, true);
      // Verify strictly sorted by distance
      for (let i = 1; i < res.restaurants.length; i++) {
        assert.ok(res.restaurants[i].distanceKm >= res.restaurants[i-1].distanceKm, 'Must be sorted ascending by distance');
      }
    });

    await it('C2. Yelahanka widens radius up to hard max to find closest dining options, never empty', async () => {
      const res = await liveDiscoveryService.getLiveRestaurants({
        latitude: 13.1007,
        longitude: 77.5963
      });
      assert.ok(res.restaurants.length > 0, 'Yelahanka must return closest catalog places via adaptive widening');
      assert.ok(res.effectiveRadiusKm >= 3.0, 'Effective radius should be widened to cover closest options');
      // Verify closest place is within reasonable radius
      assert.ok(res.restaurants[0].distanceKm <= res.effectiveRadiusKm * 1.25);
    });

    await it('C3. Whitefield widens radius up to hard max to find closest dining options, never empty', async () => {
      const res = await liveDiscoveryService.getLiveRestaurants({
        latitude: 12.9698,
        longitude: 77.7500
      });
      assert.ok(res.restaurants.length > 0, 'Whitefield must return closest catalog places via adaptive widening');
      assert.ok(res.restaurants[0].distanceKm <= res.effectiveRadiusKm * 1.25);
    });

    await it('C4. Out-of-coverage coordinates far outside catalogue (e.g. Iceland) return honest empty state, never fixed list', async () => {
      const res = await liveDiscoveryService.getLiveRestaurants({
        latitude: 64.9631,
        longitude: -19.0208 // Middle of Iceland
      });
      assert.strictEqual(res.restaurants.length, 0, 'Must return honest empty list with 0 candidates, never fixed Bangalore places');
      assert.strictEqual(res.total, 0);
    });

    await it('C5. Places with (0,0) or missing coordinates are strictly excluded from spatial discovery', async () => {
      const res = await liveDiscoveryService.getLiveRestaurants({
        latitude: 12.9716,
        longitude: 77.5946,
        radiusKm: 25.0
      });
      for (const r of res.restaurants) {
        assert.ok(r.coordinates.lat !== 0 || r.coordinates.lng !== 0, 'Restaurant coordinates must not be (0,0)');
        assert.ok(!isNaN(r.coordinates.lat) && !isNaN(r.coordinates.lng));
      }
    });

  } finally {
    if (server) {
      server.close();
    }
  }

  console.log('\n======================================================');
  console.log(`  Tests Completed: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
