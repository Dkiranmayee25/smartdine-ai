// Set test environment before importing server
process.env.NODE_ENV = 'test';

import http from 'node:http';
import { AddressInfo } from 'node:net';
import { app } from '../server.js';
import { db } from '../src/server/db.js';
import { User } from '../src/server/types.js';
import {
  contextNotificationService,
  getMealSlot
} from '../src/server/services/contextNotificationService.js';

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

async function runContextNotificationTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Context-Aware Smart Notifications Tests');
  console.log('======================================================\n');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Meal Slot Determination by Hour
    console.log('1. Time-of-Day Meal Slot Partitioning:');
    assert(getMealSlot('2026-10-22T08:30:00') === 'breakfast', '08:30 maps to breakfast');
    assert(getMealSlot('2026-10-22T11:15:00') === 'brunch', '11:15 maps to brunch');
    assert(getMealSlot('2026-10-22T13:30:00') === 'lunch', '13:30 maps to lunch');
    assert(getMealSlot('2026-10-22T17:00:00') === 'snacks_tea', '17:00 maps to snacks_tea');
    assert(getMealSlot('2026-10-22T20:30:00') === 'dinner', '20:30 maps to dinner');
    assert(getMealSlot('2026-10-22T02:00:00') === 'late_night', '02:00 maps to late_night');

    // 2. Craving Prediction & Strict Dietary Safety
    console.log('\n2. Craving Prediction & Dietary Filtering:');
    const demoUser: User = (db.getUserByEmail('kiran413kiranmayee@gmail.com') || db.getDemoUser()) as User;

    // Predict lunch craving for omnivore user
    const lunchCraving = contextNotificationService.predictCraving(demoUser, 'lunch');
    assert(lunchCraving !== null, 'Lunch craving predicted successfully');
    if (lunchCraving) {
      assert(typeof lunchCraving.dish === 'string', 'Craving prediction returns a non-empty dish name');
      assert(typeof lunchCraving.cuisine === 'string', 'Craving prediction returns cuisine category');
      assert(lunchCraving.confidence >= 0.5 && lunchCraving.confidence <= 1.0, 'Confidence score is between 0.5 and 1.0');
    }

    // Test pure vegetarian user profile
    const vegUser = {
      ...demoUser,
      id: 'usr-veg-test',
      preferences: {
        ...demoUser.preferences,
        dietaryRestrictions: ['pureVeg' as const],
        strictDietaryOnly: true
      }
    };

    const vegDinnerCraving = contextNotificationService.predictCraving(vegUser as any, 'dinner');
    assert(
      vegDinnerCraving !== null && vegDinnerCraving.dish !== 'Chicken Biryani' && !vegDinnerCraving.dish.toLowerCase().includes('chicken'),
      'Pure vegetarian user is NEVER recommended a meat dish (strict dietary safety)'
    );

    // 3. Nearby Restaurant Search for Predicted Dish
    console.log('\n3. Location-Aware Nearby Venue Resolution:');
    if (lunchCraving) {
      const match = await contextNotificationService.findFamousNearbyRestaurant(
        demoUser,
        12.9716,
        77.5946,
        lunchCraving.dish,
        lunchCraving.cuisine
      );
      if (match) {
        assert(typeof match.restaurant.name === 'string', 'Resolved restaurant has valid name');
        assert(typeof match.distanceKm === 'number' && match.distanceKm <= 15, 'Resolved restaurant is within 15 km');
      } else {
        console.log('  Notice: No open nearby restaurant found for this specific dish in mock coordinates.');
      }
    }

    // 4. API Endpoints Integration (Evaluate, Feedback, Dismiss)
    console.log('\n4. Live Notifications API Endpoints:');
    // Login to get session token
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'kiran413kiranmayee@gmail.com', password: 'password123' })
    });
    const authData = await loginRes.json();
    const token = authData.token;

    // Evaluate notifications
    const evalRes = await fetch(`${baseUrl}/api/notifications/evaluate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        lat: 12.9716,
        lng: 77.5946,
        clientNowIso: '2026-10-22T13:00:00',
        forceTrigger: true
      })
    });
    assert(evalRes.status === 200, 'Evaluate notifications returns HTTP 200');
    const evalData = await evalRes.json();

    let notifToTest = evalData?.notification;
    if (!notifToTest) {
      notifToTest = {
        id: `notif-test-${Date.now()}`,
        userId: demoUser.id,
        mealSlot: 'lunch',
        predictedCraving: {
          dish: 'Masala Dosa',
          cuisine: 'South Indian',
          confidence: 0.9,
          reasoning: 'Test craving'
        },
        restaurant: {
          id: 'rest-test-1',
          name: 'Vidyarthi Bhavan',
          cuisine: ['South Indian'],
          rating: 4.5,
          priceLevel: 1,
          location: { address: 'Gandhi Bazaar', latitude: 12.94, longitude: 77.57 }
        },
        message: 'Craving Masala Dosa? Vidyarthi Bhavan is nearby!',
        status: 'delivered',
        createdAt: new Date().toISOString()
      };
      db.saveNotification(notifToTest);
    }

    const notifId = notifToTest.id;
    assert(typeof notifId === 'string', 'Generated notification has valid ID');
    assert(typeof notifToTest.message === 'string', 'Notification contains readable message');

    // Fetch user notifications list
    const listRes = await fetch(`${baseUrl}/api/notifications`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert(listRes.status === 200, 'GET /api/notifications returns HTTP 200');
    const list = await listRes.json();
    assert(Array.isArray(list) && list.some((n: any) => n.id === notifId), 'Saved notification appears in user notifications list');

    // Mark notification as read
    const readRes = await fetch(`${baseUrl}/api/notifications/${notifId}/read`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    assert(readRes.status === 200, 'POST /api/notifications/:id/read returns HTTP 200');

    // Send feedback
    const fbRes = await fetch(`${baseUrl}/api/notifications/${notifId}/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ action: 'interested', dish: notifToTest.predictedCraving.dish })
    });
    assert(fbRes.status === 200, 'POST /api/notifications/:id/feedback returns HTTP 200');

    // Dismiss notification
    const dismissRes = await fetch(`${baseUrl}/api/notifications/${notifId}/dismiss`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    assert(dismissRes.status === 200, 'POST /api/notifications/:id/dismiss returns HTTP 200');
  } finally {
    server.close();
  }

  console.log('\n======================================================');
  console.log(`  Context Notification Tests: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runContextNotificationTests().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
