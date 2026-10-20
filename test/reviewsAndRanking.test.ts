import { db } from '../src/server/db.js';
import { rankingEngine } from '../src/server/services/rankingEngine.js';
import { placesService } from '../src/server/services/placesService.js';
import { ragEngine } from '../src/server/services/ragEngine.js';
import { Restaurant } from '../src/server/types.js';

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

async function runTestSuite() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Test Suite (Reviews, RAG & Ranking)  ');
  console.log('======================================================\n');

  // 1. Authentication & Session Integrity
  console.log('1. Authentication & Session Integrity:');
  const demoUser = db.verifyCredentials('kiran413kiranmayee@gmail.com', 'password123');
  assert(demoUser !== null && demoUser.id === 'usr-demo-01', 'Valid credentials return authenticated user');

  const badUser = db.verifyCredentials('kiran413kiranmayee@gmail.com', 'wrongpassword');
  assert(badUser === null, 'Invalid credentials return null');

  // 2. Review Creation and Persistence
  console.log('\n2. Review Creation and Persistence:');
  const testRestId = 'rest-blr-01';
  const initialSummary = db.getRestaurantReviews(testRestId)!;
  const initialReviewCount = initialSummary.totalReviews;

  const result1 = db.addOrUpdateReview(testRestId, 'usr-test-99', 'Academic Reviewer 1', {
    rating: 5,
    comment: 'Exceptional dining experience! Truffle risotto was cooked to perfection.',
    aspects: {
      foodQuality: 5,
      service: 5,
      ambience: 4,
      valueForMoney: 4,
      dietarySuitability: 'excellent'
    },
    dietarySafetyReport: {
      dietaryRequirement: 'glutenFree',
      experience: 'safe_dedicated_prep',
      notes: 'Dedicated pasta pot verified with chef',
      crossContaminationRisk: 'low'
    }
  });

  assert(result1.isNew === true, 'New review flagged as isNew: true');
  assert(result1.review.userId === 'usr-test-99', 'Review user ID matches authenticated user');
  assert(result1.review.rating === 5, 'Review rating recorded accurately');
  assert(result1.summary.totalReviews === initialReviewCount + 1, 'Summary totalReviews incremented');

  // 3. Validation: Invalid ratings and oversized text
  console.log('\n3. Input Validation (Ratings & Comment Lengths):');
  let errUnderMin = false;
  try {
    db.addOrUpdateReview(testRestId, 'usr-test-99', 'Tester', {
      rating: 5,
      comment: 'Hi'
    });
  } catch (e: any) {
    errUnderMin = e.message.includes('between 5 and 1000 characters');
  }
  assert(errUnderMin, 'Rejects review comments under 5 characters');

  let errOversized = false;
  try {
    db.addOrUpdateReview(testRestId, 'usr-test-99', 'Tester', {
      rating: 5,
      comment: 'A'.repeat(1005)
    });
  } catch (e: any) {
    errOversized = e.message.includes('between 5 and 1000 characters');
  }
  assert(errOversized, 'Rejects oversized review comments (> 1000 characters)');

  // 4. Duplicate-review handling
  console.log('\n4. Duplicate Review Handling:');
  const countBeforeUpdate = db.getRestaurantReviews(testRestId)!.totalReviews;
  const result2 = db.addOrUpdateReview(testRestId, 'usr-test-99', 'Academic Reviewer 1', {
    rating: 4,
    comment: 'Updated review: Still great but service was slightly slower this time.'
  });
  const countAfterUpdate = db.getRestaurantReviews(testRestId)!.totalReviews;
  assert(result2.isNew === false, 'Duplicate submission by same user updates existing review (isNew: false)');
  assert(countAfterUpdate === countBeforeUpdate, 'Total review count is not duplicated');
  assert(result2.review.rating === 4, 'Updated rating reflects newly submitted score (4 stars)');

  // 5. Access control: Unauthorized deletion attempt
  console.log('\n5. Access Control & Authorization Checks:');
  let unauthorizedDelete = false;
  try {
    db.deleteReview(testRestId, result2.review.id, 'usr-attacker');
  } catch (e: any) {
    unauthorizedDelete = e.message.includes('Unauthorized: You can only delete your own reviews');
  }
  assert(unauthorizedDelete, 'Rejects deletion of review by a different user ID');

  // 6. Review deletion by owner
  console.log('\n6. Review Deletion by Owner:');
  const deleteRes = db.deleteReview(testRestId, result2.review.id, 'usr-test-99');
  assert(deleteRes.success === true, 'Review successfully deleted by owner');
  assert(deleteRes.summary.totalReviews === initialReviewCount, 'Total review count restored after deletion');

  // 7. Bayesian smoothed recommendation ranking
  console.log('\n7. Bayesian Smoothed Recommendation Ranking:');
  const restOriginal = db.getRestaurantById('rest-blr-01')!;
  const copyRest: Restaurant = JSON.parse(JSON.stringify(restOriginal));
  copyRest.reviews = [];
  const baselineScored = rankingEngine.scoreAndRank([copyRest], { cuisines: ['Continental'] });
  assert(Boolean(baselineScored[0].communityFeedbackNote?.includes('evaluated neutrally')), 'Neutral handling: 0 reviews not penalized');

  copyRest.reviews = [
    {
      id: 'rev-temp-1',
      userId: 'usr-1',
      author: 'User 1',
      rating: 5,
      comment: 'Superb spot',
      date: '2026-10-17'
    }
  ];
  const smoothedScored = rankingEngine.scoreAndRank([copyRest], { cuisines: ['Continental'] });
  const note = smoothedScored[0].communityFeedbackNote || '';
  assert(note.includes('Bayesian smoothed: 4.3 ★') || note.includes('Bayesian smoothed: 4.2 ★'), 'Single 5-star review is smoothed with prior rather than dominating');

  // 8. Dietary safety reports & hard filter integrity
  console.log('\n8. Dietary Safety Reports & Hard Filter Integrity:');
  const nonVegRest = db.getRestaurantById('rest-blr-04')!;
  const hardFiltered = rankingEngine.applyHardFilters([nonVegRest], {
    mandatoryDietary: ['pureVeg']
  });
  assert(hardFiltered.length === 0, 'Unverified user report NEVER overrides mandatory hard catalog filters');

  const report = db.addDietaryReport('rest-blr-01', 'usr-test-1', 'Diner', {
    dietaryRequirement: 'glutenFree',
    experience: 'safe_dedicated_prep',
    notes: 'Gluten free bread baked in separate toaster'
  });
  assert(report.verifiedStatus === 'unverified_user_report', 'Dietary safety report strictly labeled as unverified_user_report');

  // 9. RAG query constraint extraction
  console.log('\n9. RAG Query Constraint Extraction:');
  const intent = ragEngine.extractConstraintsFromQuery('Find pure vegetarian and jain dinner in Koramangala under 500 within 5km');
  assert(intent.dietary.includes('pureVeg') && intent.dietary.includes('jain'), 'Extracted pureVeg and jain dietary constraints');
  assert(intent.locationText === 'koramangala', 'Extracted location text: koramangala');
  assert(intent.maxDistanceKm === 5, 'Extracted maxDistanceKm: 5');
  assert(Boolean(intent.budget?.includes('budget')), 'Extracted budget tier: budget');

  // 10. Geographic retrieval & Haversine distance
  console.log('\n10. Geographic Retrieval & Haversine Calculation:');
  const searchResults = await placesService.searchRestaurants({
    latitude: 12.9344,
    longitude: 77.6192,
    radiusKm: 10,
    limit: 50
  });
  assert(searchResults.restaurants.length > 0, 'Retrieved restaurants within 10 km radius');
  const truffles = searchResults.restaurants.find((r: Restaurant) => r.id === 'rest-blr-01');
  assert(truffles !== undefined && truffles.distanceKm !== undefined && truffles.distanceKm < 1, 'Haversine distance accurate for Koramangala centroid (< 1 km)');

  // 11. Voice query natural-language constraint extraction
  console.log('\n11. Voice Query Natural-Language Constraint Extraction:');
  const voiceQuery = 'Find highly rated vegetarian restaurants within five kilometres under 500 rupees.';
  const voiceIntent = ragEngine.extractConstraintsFromQuery(voiceQuery);
  assert(voiceIntent.dietary.includes('pureVeg'), 'Voice query extracts pureVeg constraint');
  assert(voiceIntent.maxDistanceKm === 5, 'Voice query extracts 5 km distance ceiling');
  assert(Boolean(voiceIntent.budget?.includes('budget')), 'Voice query extracts under 500 budget tier');

  // 12. 12-Stage real RAG backend execution & voice confirmation
  console.log('\n12. 12-Stage Real RAG Backend Execution & Voice Confirmation:');
  const stageEventsEmitted: any[] = [];
  const voiceRAGResult = await ragEngine.executeRAGRecommendation({
    query: voiceQuery,
    querySource: 'voice',
    voiceConfidence: 0.98,
    userLocation: { lat: 12.9716, lng: 77.5946 },
    topK: 4,
    onStageProgress: (ev) => {
      const idx = stageEventsEmitted.findIndex((s) => s.stage === ev.stage);
      if (idx >= 0) {
        stageEventsEmitted[idx] = ev;
      } else {
        stageEventsEmitted.push(ev);
      }
    }
  });

  assert(stageEventsEmitted.length === 12, 'Emits all 12 distinct backend stages in real-time');
  assert(voiceRAGResult.stagesTrace?.length === 12, 'stagesTrace on result contains 12 recorded stages');
  const stage2 = stageEventsEmitted.find((s) => s.stage === 'VOICE_TRANSCRIPT_CONFIRMED');
  assert(stage2 !== undefined && stage2.status === 'completed', 'Stage 2 VOICE_TRANSCRIPT_CONFIRMED marked completed for voice query');
  assert(stage2.metrics?.confidence === 0.98, 'Stage 2 records accurate speech confidence metric (0.98)');
  const stage10 = stageEventsEmitted.find((s) => s.stage === 'GEMINI_SYNTHESIS');
  assert(stage10 !== undefined && (stage10.status === 'completed' || stage10.status === 'fallback'), 'Stage 10 GEMINI_SYNTHESIS executed with verified status');
  const stage11 = stageEventsEmitted.find((s) => s.stage === 'VALIDATION_AUDIT');
  assert(stage11 !== undefined && stage11.status === 'completed', 'Stage 11 VALIDATION_AUDIT passed candidate ID audit');
  const stage12 = stageEventsEmitted.find((s) => s.stage === 'RECOMMENDATIONS_READY');
  assert(stage12 !== undefined && stage12.status === 'completed', 'Stage 12 RECOMMENDATIONS_READY completed');

  // 13. Typed text query stage trace truthfulness
  console.log('\n13. Typed Text Query Stage Trace Truthfulness:');
  const textEventsEmitted: any[] = [];
  await ragEngine.executeRAGRecommendation({
    query: 'Affordable Italian dinner in Koramangala',
    querySource: 'text',
    userLocation: { lat: 12.9716, lng: 77.5946 },
    topK: 3,
    onStageProgress: (ev) => {
      const idx = textEventsEmitted.findIndex((s) => s.stage === ev.stage);
      if (idx >= 0) {
        textEventsEmitted[idx] = ev;
      } else {
        textEventsEmitted.push(ev);
      }
    }
  });
  const textStage2 = textEventsEmitted.find((s) => s.stage === 'VOICE_TRANSCRIPT_CONFIRMED');
  assert(textStage2 !== undefined && textStage2.status === 'skipped', 'Stage 2 VOICE_TRANSCRIPT_CONFIRMED truthfully marked as skipped for text search');

  // 14. Anti-hallucination & candidate ID grounding
  console.log('\n14. Anti-Hallucination & Candidate ID Grounding:');
  const validIds = new Set(voiceRAGResult.recommendations.map((r) => r.id));
  const proofItems = voiceRAGResult.aiSynthesis.groundingProof;
  const allProofValid = proofItems.every((p) => validIds.has(p.restaurantId));
  assert(allProofValid, 'All synthesized AI proof blocks strictly match authentic candidate IDs');
  assert(voiceRAGResult.pipelineMetadata.groundedValidationPassed === true, 'Pipeline metadata records groundedValidationPassed: true');

  // 15. Local dining trends & search analytics
  console.log('\n15. Local Dining Trends & Search Analytics:');
  const trendsData = db.getDiningTrends();
  assert(trendsData.summary.totalSearches > 0, 'Trends summary returns positive aggregated search count');
  assert(typeof trendsData.summary.peakCuisine === 'string' && trendsData.summary.peakCuisine.length > 0, 'Trends summary contains non-empty peak cuisine');
  assert(trendsData.summary.avgSpendForTwo > 0, 'Trends summary returns positive avgSpendForTwo');
  assert(Array.isArray(trendsData.cuisines) && trendsData.cuisines.length >= 4, 'Trends data returns multiple cuisine categories');
  assert(trendsData.cuisines[0].percentage >= trendsData.cuisines[1].percentage, 'Cuisines sorted descending by demand share');
  assert(Array.isArray(trendsData.priceShifts) && trendsData.priceShifts.length === 4, 'Price shifts cover all 4 budget tiers');
  assert(Array.isArray(trendsData.peakHours) && trendsData.peakHours.length === 5, 'Peak hours return all 5 meal time slots');
  assert(Array.isArray(trendsData.dietaryDemands) && trendsData.dietaryDemands.length > 0, 'Dietary demands list populated with verified counts');

  // 16. Comprehensive Filter Verification
  console.log('\n16. Comprehensive Filter Verification (Dietary, Cuisines, Price & Ratings):');
  // 16a. Non-veg dietary filter
  const nonVegResults = await placesService.searchRestaurants({
    latitude: 12.9716,
    longitude: 77.5946,
    dietary: ['nonveg'],
    limit: 50
  });
  assert(nonVegResults.restaurants.length > 0, 'Non-veg filter returns restaurants');
  assert(nonVegResults.restaurants.every((r) => r.dietary.pureVeg === false), 'Non-veg filter strictly excludes all pureVeg restaurants');

  // 16b. Pure-veg dietary filter
  const pureVegResults = await placesService.searchRestaurants({
    latitude: 12.9716,
    longitude: 77.5946,
    dietary: ['pureVeg'],
    limit: 50
  });
  assert(pureVegResults.restaurants.length > 0, 'Pure-veg filter returns restaurants');
  assert(pureVegResults.restaurants.every((r) => r.dietary.pureVeg === true), 'Pure-veg filter strictly requires pureVeg: true');

  // 16c. Bidirectional cuisine matching
  const panAsianResults = await placesService.searchRestaurants({
    latitude: 12.9716,
    longitude: 77.5946,
    cuisines: ['Pan-Asian'],
    limit: 50
  });
  assert(panAsianResults.restaurants.length > 0, 'Pan-Asian filter matches Asian & Pan-Asian venues');

  // 16d. Price level filtering
  const budgetResults = await placesService.searchRestaurants({
    latitude: 12.9716,
    longitude: 77.5946,
    priceLevels: ['budget'],
    limit: 50
  });
  assert(budgetResults.restaurants.length > 0, 'Budget filter returns matching venues');
  assert(budgetResults.restaurants.every((r) => r.priceLevel === 'budget'), 'Budget filter strictly matches priceLevel: budget');

  // 16e. Minimum rating filter
  const highRatingResults = await placesService.searchRestaurants({
    latitude: 12.9716,
    longitude: 77.5946,
    minRating: 4.5,
    limit: 50
  });
  assert(highRatingResults.restaurants.length > 0, 'Min rating filter returns restaurants');
  assert(highRatingResults.restaurants.every((r) => r.rating >= 4.5), 'All returned restaurants have rating >= 4.5');

  // 16f. Non-veg Natural-Language Constraint Extraction (strict exclusion of pureVeg)
  const nonVegQueryIntent = ragEngine.extractConstraintsFromQuery('best non-veg food in koramangala');
  assert(nonVegQueryIntent.dietary.includes('nonveg'), 'Query extraction accurately identifies nonveg dietary intent');
  assert(!nonVegQueryIntent.dietary.includes('pureVeg'), 'Query extraction for non-veg strictly excludes pureVeg false positive');

  // 16g. Query dietary keyword matching
  const vegTextResults = await placesService.searchRestaurants({
    latitude: 12.9716,
    longitude: 77.5946,
    query: 'vegetarian',
    limit: 50
  });
  assert(vegTextResults.restaurants.length >= 30, 'Searching query "vegetarian" returns all verified pure veg spots');
  assert(vegTextResults.restaurants.every((r) => r.dietary.pureVeg === true), 'Query "vegetarian" returns only pure veg restaurants');

  const nonVegTextResults = await placesService.searchRestaurants({
    latitude: 12.9716,
    longitude: 77.5946,
    query: 'non-veg',
    limit: 50
  });
  assert(nonVegTextResults.restaurants.length >= 30, 'Searching query "non-veg" returns verified non-veg spots');
  assert(nonVegTextResults.restaurants.every((r) => r.dietary.pureVeg === false), 'Query "non-veg" returns only non-veg restaurants');

  // 16h. Dietary mutual exclusivity conflict safety
  const safeDietaryResults = await placesService.searchRestaurants({
    latitude: 12.9716,
    longitude: 77.5946,
    dietary: ['pureVeg', 'nonveg'],
    limit: 50
  });
  assert(safeDietaryResults.restaurants.length > 0, 'Conflicting pureVeg and nonveg filters are safely handled without zeroing catalog');

  // Clean up test dietary reports
  if ((db as any).data.dietarySafetyReports) {
    (db as any).data.dietarySafetyReports = (db as any).data.dietarySafetyReports.filter(
      (d: any) => d.userId !== 'usr-test-1' && d.userId !== 'usr-test-99'
    );
  }

  console.log('\n======================================================');
  console.log(`  Test Results: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

runTestSuite().catch((e) => {
  console.error('Fatal test execution error:', e);
  process.exit(1);
});
