import dotenv from 'dotenv';
dotenv.config();

import { googlePlacesAdapter } from '../src/server/services/googlePlacesAdapter.js';
import { placesService, calculateHaversineDistanceKm, validateCoordinates } from '../src/server/services/placesService.js';
import { db } from '../src/server/db.js';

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

async function runDiscoveryTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Real-Time Location Discovery Tests   ');
  console.log('======================================================\n');

  // Test 1: Provider Credentials & Configuration
  console.log('1. Provider Credentials & Configuration Check:');
  const isConfigured = googlePlacesAdapter.isLiveConfigured();
  console.log(`  Configured: ${isConfigured}`);

  // Test 2: Spatial Coordinate Validation
  console.log('\n2. Spatial Coordinate Validation:');
  assert(validateCoordinates(12.9716, 77.5946).isValid === true, 'Valid coordinates accepted');
  assert(validateCoordinates(95, 77.5946).isValid === false, 'Invalid latitude (> 90) rejected');
  assert(validateCoordinates(12.9716, 200).isValid === false, 'Invalid longitude (> 180) rejected');
  assert(validateCoordinates(undefined, undefined).isValid === true, 'Missing coordinates permitted for catalog browse');

  // Test 3: Haversine Distance Precision
  console.log('\n3. Haversine Calculation Accuracy:');
  const d = calculateHaversineDistanceKm(12.9716, 77.5946, 12.9344, 77.6192);
  assert(d > 4.5 && d < 5.5, `Haversine distance between Bangalore center & Koramangala is ~4.9 km (calculated: ${d} km)`);

  // Test 4: Dietary Hard Filtering
  console.log('\n4. Mandatory Dietary Hard Filter Integrity:');
  const pureVegResult = await placesService.searchRestaurants({
    latitude: 12.9716,
    longitude: 77.5946,
    dietary: ['pureVeg'],
    radiusKm: 25,
    limit: 10
  });
  const allPureVeg = pureVegResult.restaurants.every((r) => r.dietary.pureVeg === true);
  assert(allPureVeg, '100% of restaurants returned with pureVeg filter are verified pureVeg');

  // Test 5: Privacy & Ephemeral Location Storage
  console.log('\n5. Privacy Verification:');
  const users = (db as any).data.users || [];
  const storesPreciseGpsInProfile = users.some((u: any) => u.currentGpsCoordinates !== undefined);
  assert(!storesPreciseGpsInProfile, 'Precise GPS coordinates are never persisted on User objects');

  console.log('\n======================================================');
  console.log(`  Real-Time Discovery Tests: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) process.exit(1);
  process.exit(0);
}

runDiscoveryTests().catch((e) => {
  console.error('Test execution error:', e);
  process.exit(1);
});
