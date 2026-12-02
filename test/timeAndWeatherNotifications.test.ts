// Set test environment before importing server
process.env.NODE_ENV = 'test';

import http from 'node:http';
import { AddressInfo } from 'node:net';
import { app } from '../server.js';
import { db } from '../src/server/db.js';
import { User, MealSlot } from '../src/server/types.js';
import { weatherService } from '../src/server/services/weatherService.js';
import { mealSchedulerService } from '../src/server/services/mealSchedulerService.js';
import { realtimeService } from '../src/server/services/realtimeService.js';
import { pushService } from '../src/server/services/pushService.js';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string) {
  if (condition) {
    console.log(`  ✓ ${testName}`);
    passed++;
  } else {
    console.error(`  ✕ FAIL: ${testName}`);
    failed++;
  }
}

async function runTimeAndWeatherTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Time-of-Day & Weather Notifications Tests');
  console.log('======================================================\n');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // -----------------------------------------------------------
    // 1. Timezone-Aware Local Time & Meal Slot Partitioning
    // -----------------------------------------------------------
    console.log('1. Time-of-Day & Timezone-Aware Meal Slot Partitioning:');

    // Create a mock user
    const testUser = db.createUser(
      'Priya Sharma',
      `priya_${Date.now()}@smartdine.ai`,
      'Password123!'
    );
    db.updateUserPreferences(testUser.id, {
      cuisines: ['South Indian', 'North Indian'],
      budget: ['budget', 'moderate'],
      dietaryRestrictions: [],
      strictDietaryOnly: false,
      minRating: 3.5,
      maxDistanceKm: 5,
      preferredAmbience: ['Cozy'],
      occasions: ['Casual Dining'],
      timezone: 'Asia/Kolkata',
      smartSuggestionsEnabled: true,
      weatherAlertsEnabled: true,
      notificationRadiusKm: 3,
      notificationChannels: { inApp: true, push: true, email: true },
      notificationCategories: { foodSuggestions: true, reservations: true, security: true },
      mealSlotPreferences: {
        breakfast: { enabled: true, shiftHours: 0 },
        brunch: { enabled: true, shiftHours: 0 },
        lunch: { enabled: true, shiftHours: 0 },
        snacks_tea: { enabled: true, shiftHours: 0 },
        dinner: { enabled: true, shiftHours: 0 },
        late_night: { enabled: true, shiftHours: 0 }
      }
    });

    // 08:00 -> Breakfast
    const bSlot = mealSchedulerService.resolveActiveMealSlot(testUser, 8.0, false);
    assert(bSlot === 'breakfast', '8:00 AM maps to breakfast slot');

    // 11:00 on weekend -> Brunch; on weekday -> null
    const brunchWeekend = mealSchedulerService.resolveActiveMealSlot(testUser, 11.0, true);
    const brunchWeekday = mealSchedulerService.resolveActiveMealSlot(testUser, 11.0, false);
    assert(brunchWeekend === 'brunch', '11:00 AM on Saturday/Sunday maps to weekend brunch');
    assert(brunchWeekday === null, '11:00 AM on weekday does not trigger brunch (weekends only)');

    // 13:00 -> Lunch
    const lSlot = mealSchedulerService.resolveActiveMealSlot(testUser, 13.0, false);
    assert(lSlot === 'lunch', '1:00 PM (13:00) maps to lunch slot');

    // 17:00 -> Snacks & Tea
    const sSlot = mealSchedulerService.resolveActiveMealSlot(testUser, 17.0, false);
    assert(sSlot === 'snacks_tea', '5:00 PM (17:00) maps to snacks & tea slot');

    // 20:00 -> Dinner
    const dSlot = mealSchedulerService.resolveActiveMealSlot(testUser, 20.0, false);
    assert(dSlot === 'dinner', '8:00 PM (20:00) maps to dinner slot');

    // 22:30 -> Late night
    const lnSlot = mealSchedulerService.resolveActiveMealSlot(testUser, 22.5, false);
    assert(lnSlot === 'late_night', '10:30 PM (22:30) maps to late night slot when opt-in enabled');

    // Cross-timezone evaluation test (London vs Tokyo)
    const utcRefDate = new Date('2026-10-22T07:30:00Z'); // 7:30 AM UTC = 13:00 (1 PM) in Kolkata (UTC+5:30)
    const kolkataInfo = mealSchedulerService.getUserLocalDateTime('Asia/Kolkata', utcRefDate);
    assert(kolkataInfo.hour === 13 && kolkataInfo.minute === 0, 'UTC 07:30 correctly resolves to 13:00 in Asia/Kolkata');

    const londonInfo = mealSchedulerService.getUserLocalDateTime('Europe/London', utcRefDate);
    assert(londonInfo.hour === 8 && londonInfo.minute === 30, 'UTC 07:30 correctly resolves to 08:30 (BST) in Europe/London');

    // -----------------------------------------------------------
    // 2. Weather Awareness & Food Mood Rules
    // -----------------------------------------------------------
    console.log('\n2. Weather Awareness & Food Mood Mapping:');

    // Rule 1: Rain / Drizzle -> Hot and cozy pakoras, bhajji, chai
    const rainWeather = {
      temperature: 22,
      apparentTemperature: 21,
      precipitation: 2.5,
      precipitationProbability: 90,
      weatherCode: 61,
      humidity: 85,
      isRaining: true,
      rainExpectedSoon: false,
      condition: 'rain' as const,
      summary: 'Heavy rain & drizzle',
      cachedAt: Date.now()
    };
    weatherService.setMockWeather(rainWeather);

    const rainMood = weatherService.mapWeatherToFoodMood(rainWeather, 17, false);
    assert(
      rainMood.recommendedDishes.some((d) => d.toLowerCase().includes('pakora') || d.toLowerCase().includes('chai') || d.toLowerCase().includes('bhajji')),
      'Rainy weather maps to hot snacks (pakoras, bhajji, masala chai)'
    );

    // Rule 2: Scorching Hot (> 34 °C) -> Cold items, drinks, lassi, fresh lime soda
    const hotWeather = {
      temperature: 37,
      apparentTemperature: 41,
      precipitation: 0,
      precipitationProbability: 5,
      weatherCode: 0,
      humidity: 35,
      isRaining: false,
      rainExpectedSoon: false,
      condition: 'hot' as const,
      summary: 'Scorching 37°C sunny',
      cachedAt: Date.now()
    };
    const hotMood = weatherService.mapWeatherToFoodMood(hotWeather, 13, false);
    assert(
      hotMood.recommendedDishes.some((d) => d.toLowerCase().includes('lassi') || d.toLowerCase().includes('cold') || d.toLowerCase().includes('lime')),
      '37°C scorching heat maps to chilled items (lassi, cold drinks, gelato)'
    );

    // Rule 3: Chilly Cold (< 18 °C) -> Warm soups, tandoori, hot chocolate
    const coldWeather = {
      temperature: 14,
      apparentTemperature: 12,
      precipitation: 0,
      precipitationProbability: 10,
      weatherCode: 0,
      humidity: 60,
      isRaining: false,
      rainExpectedSoon: false,
      condition: 'cold' as const,
      summary: 'Chilly 14°C evening',
      cachedAt: Date.now()
    };
    const coldMood = weatherService.mapWeatherToFoodMood(coldWeather, 20, false);
    assert(
      coldMood.recommendedDishes.some((d) => d.toLowerCase().includes('soup') || d.toLowerCase().includes('tandoori') || d.toLowerCase().includes('chocolate')),
      'Chilly 14°C cold maps to warm comfort (soups, tandoori platters)'
    );

    // Rule 4: Weather API failure graceful fallback
    weatherService.setSimulateFailure(true);
    const failedWeather = await weatherService.getWeather(12.9716, 77.5946);
    assert(failedWeather === null, 'Simulated weather API failure returns null gracefully');
    const fallbackMood = weatherService.mapWeatherToFoodMood(null, 13, false);
    assert(fallbackMood.tone === 'comfort', 'Null weather falls back gracefully to standard comfort dining');
    weatherService.setSimulateFailure(false);

    // -----------------------------------------------------------
    // 3. Strict Dietary Safety in Weather Scenarios
    // -----------------------------------------------------------
    console.log('\n3. Strict Dietary Safety in Weather Scenarios:');

    // Create a Pure Vegetarian test user
    const pureVegUser = db.createUser(
      'Aarav Patel',
      `aarav_${Date.now()}@smartdine.ai`,
      'Password123!'
    );
    db.updateUserPreferences(pureVegUser.id, {
      cuisines: ['South Indian', 'North Indian'],
      budget: ['budget', 'moderate'],
      dietaryRestrictions: ['pureVeg'],
      strictDietaryOnly: true,
      minRating: 3.5,
      maxDistanceKm: 5,
      preferredAmbience: ['Cozy'],
      occasions: ['Casual Dining'],
      timezone: 'Asia/Kolkata',
      smartSuggestionsEnabled: true,
      weatherAlertsEnabled: true,
      notificationRadiusKm: 3
    });

    weatherService.setMockWeather(rainWeather);
    const candidates = await mealSchedulerService.findAndRankCandidates({
      user: pureVegUser,
      lat: 12.9716,
      lng: 77.5946,
      radiusKm: 3.0,
      slot: 'dinner',
      weather: rainWeather,
      weatherMood: rainMood
    });

    assert(candidates.length > 0, 'Found candidates for pure vegetarian user during rain');
    const allPureVeg = candidates.every((c) => c.restaurant.dietary.pureVeg === true);
    assert(allPureVeg, '100% of candidates strictly satisfy pureVeg requirement (weather never violates dietary restrictions)');

    // -----------------------------------------------------------
    // 4. One Per Slot Per Day, Quiet Hours & Snooze
    // -----------------------------------------------------------
    console.log('\n4. Frequency Limits, Anti-Spam & Quiet Hours:');

    // Quiet hours test (e.g. 23:00 inside 22:00 - 08:00)
    const inQuietHours = mealSchedulerService.isWithinQuietHours(23, 15, '22:00', '08:00');
    assert(inQuietHours === true, '23:15 is recognized as inside quiet hours (22:00 - 08:00)');

    const outsideQuietHours = mealSchedulerService.isWithinQuietHours(12, 30, '22:00', '08:00');
    assert(outsideQuietHours === false, '12:30 is outside quiet hours');

    // One notification per slot per day check
    const todayStr = new Date().toISOString().split('T')[0];
    const alreadySentBefore = db.hasSentMealSlotToday(testUser.id, 'lunch', todayStr);
    assert(!alreadySentBefore, 'User has not yet received lunch notification today');

    // Simulate sending lunch notification
    const testNotif = await mealSchedulerService.evaluateUserForCurrentSlot(
      testUser,
      db.getSettings(),
      {
        overrideSlot: 'lunch',
        overrideLat: 12.9716,
        overrideLng: 77.5946,
        forceSend: true
      }
    );
    assert(testNotif !== null, 'Meal notification successfully evaluated and generated');
    if (testNotif) {
      assert(testNotif.mealSlot === 'lunch', 'Notification mealSlot is lunch');
      assert(typeof testNotif.message === 'string' && testNotif.message.length > 10, 'Notification body contains friendly copy');
      assert(Array.isArray(testNotif.actions) && testNotif.actions.length >= 3, 'Notification contains interactive action pills');
      assert(Array.isArray(testNotif.topPicks) && testNotif.topPicks.length >= 1, 'Notification attaches topPicks for Picks View');
    }

    const alreadySentAfter = db.hasSentMealSlotToday(testUser.id, 'lunch', todayStr);
    assert(alreadySentAfter, 'Database records that lunch notification has been sent for today');

    // Second evaluation for lunch should be skipped
    const secondSend = await mealSchedulerService.evaluateUserForCurrentSlot(
      testUser,
      db.getSettings(),
      {
        overrideSlot: 'lunch',
        overrideLat: 12.9716,
        overrideLng: 77.5946,
        forceSend: false
      }
    );
    assert(secondSend === null, 'Second send for same slot on same day is cleanly skipped (max 1/slot/day)');

    // -----------------------------------------------------------
    // 5. Offline Location Fallback & Deletion
    // -----------------------------------------------------------
    console.log('\n5. Offline Location Fallback & Privacy:');

    // Set saved Home place
    db.updateUserPreferences(testUser.id, {
      savedLocations: {
        home: { label: 'Home', address: 'Indiranagar 100ft', latitude: 12.9784, longitude: 77.6408 },
        work: { label: 'Work', address: 'EcoSpace Bellandur', latitude: 12.9260, longitude: 77.6762 }
      }
    });

    const breakfastLoc = db.getUserEffectiveLocation(testUser.id, 'breakfast', 1);
    assert(breakfastLoc !== null && breakfastLoc.source === 'home', 'Breakfast slot selects saved Home location for offline user');

    const lunchLoc = db.getUserEffectiveLocation(testUser.id, 'lunch', 2); // Tuesday
    assert(lunchLoc !== null && lunchLoc.source === 'work', 'Lunch on Tuesday selects saved Work location for offline user');

    // Delete location data test
    const deleteRes = db.deleteUserLocation(testUser.id);
    assert(deleteRes === true, 'Delete user location data returns true');
    const userAfterDelete = db.getUserById(testUser.id);
    assert(!userAfterDelete?.preferences?.lastKnownLocation, 'Last known location deleted from preferences');
    assert(!userAfterDelete?.preferences?.savedLocations, 'Saved places deleted from preferences');

    // -----------------------------------------------------------
    // 6. Feedback Learning: 3 Consecutive Dismissals Pauses Slot
    // -----------------------------------------------------------
    console.log('\n6. Feedback Learning & Slot Pause:');

    const notifId = testNotif?.id || `notif-mock-${Date.now()}`;
    // Log 3 consecutive dismissals
    for (let i = 0; i < 3; i++) {
      db.saveNotificationFeedback({
        id: `fb-test-${i}-${Date.now()}`,
        userId: testUser.id,
        notificationId: notifId,
        feedbackType: 'dismissed',
        timestamp: new Date().toISOString()
      });
    }

    const consecutiveDismissals = db.getConsecutiveDismissals(testUser.id);
    assert(consecutiveDismissals >= 3, 'Consecutive dismissals count is >= 3');

    // Pause slot
    db.pauseMealSlot(testUser.id, 'lunch', 7);
    const isPaused = db.isMealSlotPaused(testUser.id, 'lunch');
    assert(isPaused === true, 'Lunch slot is paused for 7 days after 3 consecutive dismissals');

    // -----------------------------------------------------------
    // 7. Admin Notification Simulator & Analytics Endpoints
    // -----------------------------------------------------------
    console.log('\n7. Admin Notification Simulator & Analytics Endpoints:');

    // Seed admin credentials
    const adminUser = db.seedAdminUser('admin@smartdine.ai', 'AdminSecurePassword!123');
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@smartdine.ai', password: 'AdminSecurePassword!123' })
    });
    assert(loginRes.status === 200, 'Admin logs in successfully');
    const adminData = await loginRes.json();
    const adminToken = adminData.token;
    const cookie = loginRes.headers.get('set-cookie');

    // Call Admin Stats
    const statsRes = await fetch(`${baseUrl}/api/admin/notifications/stats`, {
      headers: {
        Authorization: `Bearer ${adminToken}`,
        Cookie: cookie || ''
      }
    });
    assert(statsRes.status === 200, 'GET /api/admin/notifications/stats returns HTTP 200');
    const statsData = await statsRes.json();
    assert(typeof statsData.totalSent === 'number', 'Admin notification stats contains totalSent number');
    assert(statsData.sentPerSlot && typeof statsData.sentPerSlot.lunch === 'number', 'Stats contains per-slot breakdown');

    // Call Admin Simulator
    const simRes = await fetch(`${baseUrl}/api/admin/notifications/preview-simulator`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
        Cookie: cookie || ''
      },
      body: JSON.stringify({
        targetSlot: 'dinner',
        weatherCondition: 'rain',
        temperature: 20,
        isRaining: true
      })
    });
    if (simRes.status !== 200) {
      console.error('Simulator error status:', simRes.status, await simRes.text());
    }
    assert(simRes.status === 200, 'POST /api/admin/notifications/preview-simulator returns HTTP 200');
    const simData = await simRes.json();
    assert(simData.matched === true, 'Admin preview simulator successfully matched candidates');
    assert(typeof simData.generatedTitle === 'string', 'Simulator generated delightful Zomato title');
    assert(typeof simData.topPick?.name === 'string', 'Simulator identified top candidate restaurant');
  } finally {
    server.close();
  }

  console.log('\n======================================================');
  console.log(`  Time & Weather Notification Tests: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTimeAndWeatherTests().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
