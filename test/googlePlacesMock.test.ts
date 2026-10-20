import { googlePlacesAdapter } from '../src/server/services/googlePlacesAdapter.js';
import { placesService } from '../src/server/services/placesService.js';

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

// Sample Google Places API (New) mock response payload
const mockGooglePlacesPayload = {
  places: [
    {
      id: 'ChIJ-mock-restaurant-01',
      displayName: { text: 'Bengaluru Spice Pavilion', languageCode: 'en' },
      formattedAddress: '100 Feet Rd, Indiranagar, Bengaluru, Karnataka 560038, India',
      location: { latitude: 12.9784, longitude: 77.6408 },
      rating: 4.6,
      userRatingCount: 1420,
      priceLevel: 'PRICE_LEVEL_EXPENSIVE',
      types: ['restaurant', 'south_indian_restaurant', 'vegetarian_restaurant'],
      businessStatus: 'OPERATIONAL',
      currentOpeningHours: {
        openNow: true,
        weekdayDescriptions: [
          'Monday: 11:30 AM – 11:00 PM',
          'Tuesday: 11:30 AM – 11:00 PM',
          'Wednesday: 11:30 AM – 11:00 PM',
          'Thursday: 11:30 AM – 11:00 PM',
          'Friday: 11:30 AM – 11:30 PM',
          'Saturday: 11:30 AM – 11:30 PM',
          'Sunday: 11:30 AM – 11:00 PM'
        ]
      },
      websiteUri: 'https://example.com/bengaluru-spice',
      googleMapsUri: 'https://maps.google.com/?cid=mockcid1',
      photos: [
        {
          name: 'places/ChIJ-mock-restaurant-01/photos/photoRef12345',
          widthPx: 4000,
          heightPx: 3000
        }
      ]
    },
    {
      id: 'ChIJ-mock-restaurant-02',
      displayName: { text: 'Indiranagar Craft Cafe', languageCode: 'en' },
      formattedAddress: '12th Main, HAL 2nd Stage, Indiranagar, Bengaluru 560008',
      location: { latitude: 12.9712, longitude: 77.6391 },
      rating: 4.4,
      userRatingCount: 680,
      priceLevel: 'PRICE_LEVEL_INEXPENSIVE',
      types: ['cafe', 'bakery', 'coffee_shop'],
      businessStatus: 'OPERATIONAL',
      currentOpeningHours: {
        openNow: false,
        weekdayDescriptions: ['Monday: 8:00 AM – 9:00 PM']
      },
      photos: []
    }
  ]
};

async function runMockTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Google Maps Platform Mock Test Suite  ');
  console.log('======================================================\n');

  // 1. Safe Configuration Status Validation
  console.log('1. Safe Configuration Status (Zero Secrets Disclosed):');
  googlePlacesAdapter.setApiKeyForTesting('AIzaSyMockTestKeyValidFormatWithSufficientLength39Chars');
  const statusConfigured = googlePlacesAdapter.getConfigurationStatus();
  assert(statusConfigured.isConfigured === true, 'Correctly flags isConfigured: true');
  assert(statusConfigured.keySource === 'GOOGLE_MAPS_API_KEY', 'Identifies single canonical GOOGLE_MAPS_API_KEY key source');
  assert(statusConfigured.isLikelyValidFormat === true, 'Validates format prefix AIzaSy safely without leaking key characters');

  googlePlacesAdapter.setApiKeyForTesting(null);
  const statusMissing = googlePlacesAdapter.getConfigurationStatus();
  assert(statusMissing.isConfigured === false, 'Correctly flags isConfigured: false when key is missing');
  assert(statusMissing.keySource === 'none', 'Identifies keySource: none when unconfigured');

  // Reset testing key to a valid mock key
  googlePlacesAdapter.setApiKeyForTesting('AIzaSyMockTestKeyValidFormatWithSufficientLength39Chars');

  // 2. Successful Places API (New) Proximity Response Normalization
  console.log('\n2. Successful Places API (New) Mock Proximity Response:');
  googlePlacesAdapter.clearCache();
  googlePlacesAdapter.setCustomFetchForTesting(async () => {
    return new Response(JSON.stringify(mockGooglePlacesPayload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  });

  const liveResult = await googlePlacesAdapter.searchNearby({
    latitude: 12.9716,
    longitude: 77.5946,
    radiusKm: 5
  });

  assert(liveResult.isLive === true, 'searchNearby reports isLive: true with mock 200 response');
  assert(liveResult.restaurants.length === 2, 'Parsed exactly 2 active restaurants from mock payload');
  assert(liveResult.providerName === 'Google Places API (New)', 'Provider correctly tagged as Google Places API (New)');

  const r1 = liveResult.restaurants[0];
  assert(r1.id === 'gplace-ChIJ-mock-restaurant-01', 'Canonical ID prefixed with gplace-');
  assert(r1.name === 'Bengaluru Spice Pavilion', 'Restaurant name correctly mapped');
  assert(r1.priceLevel === 'expensive', 'Price level mapped to expensive tier');
  assert(r1.dietary.pureVeg === true, 'Dietary parsed pureVeg from vegetarian_restaurant type');
  assert(r1.openingHours?.isOpenNow === true, 'Current opening status openNow: true parsed');
  assert(r1.source === 'live', 'Restaurant source marked as live');

  // Verify photo sanitization: photos must use backend proxy and never contain raw Google API keys
  assert(r1.photos.length > 0, 'Photos array populated');
  const photoUrl = r1.photos[0];
  assert(photoUrl.startsWith('/api/places/photo?name='), 'Photo URL routed via secure backend proxy');
  assert(!photoUrl.includes('AIzaSy') && !photoUrl.includes('key='), 'Zero API keys leaked in photo URLs');

  // 3. Graceful Error Handling: Missing API Key
  console.log('\n3. Error Resilience: Missing API Key Handling:');
  googlePlacesAdapter.clearCache();
  googlePlacesAdapter.setApiKeyForTesting(null);
  const missingKeyRes = await googlePlacesAdapter.searchNearby({
    latitude: 12.9716,
    longitude: 77.5946,
    radiusKm: 5
  });
  assert(missingKeyRes.isLive === false, 'Missing key results in isLive: false (clean fallback)');
  assert(missingKeyRes.restaurants.length === 0, 'Returns empty live array for missing key');
  assert(missingKeyRes.note.includes('GOOGLE_MAPS_API_KEY is not configured'), 'Informative fallback note explains missing configuration');

  // Reset valid testing key for remaining error tests
  googlePlacesAdapter.setApiKeyForTesting('AIzaSyMockTestKeyValidFormatWithSufficientLength39Chars');

  // 4. Graceful Error Handling: HTTP 400 Bad Request
  console.log('\n4. Error Resilience: HTTP 400 Bad Request:');
  googlePlacesAdapter.clearCache();
  googlePlacesAdapter.setCustomFetchForTesting(async () => {
    return new Response(JSON.stringify({ error: { code: 400, message: 'Invalid argument' } }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  });

  const badRequestRes = await googlePlacesAdapter.searchNearby({
    latitude: 12.9716,
    longitude: 77.5946,
    radiusKm: 5
  });
  assert(badRequestRes.isLive === false, 'HTTP 400 returns isLive: false without throwing');
  assert(badRequestRes.note.includes('HTTP 400'), 'Fallback note mentions HTTP 400 error status');

  // 5. Graceful Error Handling: HTTP 403 Forbidden (API Disabled / Key Restriction / Billing)
  console.log('\n5. Error Resilience: HTTP 403 Forbidden:');
  googlePlacesAdapter.clearCache();
  googlePlacesAdapter.setCustomFetchForTesting(async () => {
    return new Response(JSON.stringify({ error: { code: 403, message: 'Places API (New) has not been used or is disabled' } }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' }
    });
  });

  const forbiddenRes = await googlePlacesAdapter.searchNearby({
    latitude: 12.9716,
    longitude: 77.5946,
    radiusKm: 5
  });
  assert(forbiddenRes.isLive === false, 'HTTP 403 returns isLive: false without throwing');
  assert(forbiddenRes.note.includes('HTTP 403') && forbiddenRes.note.includes('Places API (New)'), 'Fallback note clearly advises enabling Places API (New) and checking billing');

  // 6. Graceful Error Handling: HTTP 429 Quota Exceeded
  console.log('\n6. Error Resilience: HTTP 429 Quota / Rate Limit:');
  googlePlacesAdapter.clearCache();
  googlePlacesAdapter.setCustomFetchForTesting(async () => {
    return new Response(JSON.stringify({ error: { code: 429, message: 'Resource exhausted' } }), {
      status: 429,
      headers: { 'Content-Type': 'application/json' }
    });
  });

  const quotaRes = await googlePlacesAdapter.searchNearby({
    latitude: 12.9716,
    longitude: 77.5946,
    radiusKm: 5
  });
  assert(quotaRes.isLive === false, 'HTTP 429 returns isLive: false without throwing');
  assert(quotaRes.note.includes('HTTP 429') && quotaRes.note.includes('Rate limit'), 'Fallback note mentions rate limit or quota exceeded');

  // 7. Graceful Error Handling: Network Failure / Timeout
  console.log('\n7. Error Resilience: Network Timeout / AbortError:');
  googlePlacesAdapter.clearCache();
  googlePlacesAdapter.setCustomFetchForTesting(async () => {
    const error = new Error('The operation was aborted');
    error.name = 'AbortError';
    throw error;
  });

  const timeoutRes = await googlePlacesAdapter.searchNearby({
    latitude: 12.9716,
    longitude: 77.5946,
    radiusKm: 5
  });
  assert(timeoutRes.isLive === false, 'Network abort returns isLive: false without crashing');
  assert(timeoutRes.note.includes('timed out after 3.5 seconds'), 'Fallback note clearly identifies timeout');

  // 8. Graceful Error Handling: Empty Results
  console.log('\n8. Empty Places Results:');
  googlePlacesAdapter.clearCache();
  googlePlacesAdapter.setCustomFetchForTesting(async () => {
    return new Response(JSON.stringify({ places: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  });

  const emptyRes = await googlePlacesAdapter.searchNearby({
    latitude: 12.9716,
    longitude: 77.5946,
    radiusKm: 5
  });
  assert(emptyRes.isLive === true, 'Empty search returns isLive: true');
  assert(emptyRes.restaurants.length === 0, 'Returns empty restaurant array');
  assert(emptyRes.note.includes('No restaurants found within 5 km'), 'Note indicates zero results found in radius');

  // 9. PlacesService End-to-End Fallback Integration
  console.log('\n9. PlacesService Automatic Catalog Fallback Pipeline:');
  googlePlacesAdapter.clearCache();
  googlePlacesAdapter.setApiKeyForTesting(null); // Force fallback to verified catalog

  const placesFallbackResult = await placesService.searchRestaurants({
    latitude: 12.9716,
    longitude: 77.5946,
    radiusKm: 15,
    limit: 5
  });
  assert(placesFallbackResult.restaurants.length > 0, 'PlacesService smoothly provides verified catalog restaurants on API failure');
  assert(placesFallbackResult.providerProvenance.isLiveProvider === false, 'Provenance correctly indicates fallback catalog');
  assert(
    placesFallbackResult.providerProvenance.providerName.includes('SmartDine Catalog') ||
    Boolean(placesFallbackResult.providerProvenance.note && placesFallbackResult.providerProvenance.note.includes('verified')),
    'Provenance confirms fallback to verified dining catalog'
  );

  // Reset adapter state to normal
  googlePlacesAdapter.setCustomFetchForTesting(undefined);
  googlePlacesAdapter.setApiKeyForTesting(undefined as any);
  googlePlacesAdapter.clearCache();

  console.log('\n======================================================');
  console.log(`  Google Maps Platform Mock Tests: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) process.exit(1);
  process.exit(0);
}

runMockTests().catch((e) => {
  console.error('Mock test execution failure:', e);
  process.exit(1);
});
