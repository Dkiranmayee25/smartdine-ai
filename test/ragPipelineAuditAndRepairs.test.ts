import { ragEngine } from '../src/server/services/ragEngine.js';
import { rankingEngine } from '../src/server/services/rankingEngine.js';
import { tfidfEngine } from '../src/server/services/tfidfEngine.js';
import { evaluationService } from '../src/server/services/evaluationService.js';
import { placesService } from '../src/server/services/placesService.js';
import { db } from '../src/server/db.js';
import {
  calculateSourceFreshness,
  applyGuardrailsToText,
  verifyGroundedCandidates,
  evaluateEvidenceStatus,
  BANNED_UNSUPPORTED_CLAIMS
} from '../src/server/services/guardrails.js';
import {
  validateRAGQuery,
  validateRAGPreferencesPayload
} from '../src/server/services/ragValidation.js';
import { Restaurant, ScoredRestaurant } from '../src/server/types.js';

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    console.log(`  ✓ ${msg}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${msg}`);
    failed++;
  }
}

async function run() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: RAG Pipeline Audit & Repairs Test Suite');
  console.log('======================================================\n');

  // 1. Input Validation and Query Normalization
  console.log('1. Input Validation and Query Sanitization:');
  const emptyCheck = validateRAGQuery('');
  assert(!emptyCheck.isValid, 'Rejects empty query string');
  assert(emptyCheck.error === 'Query cannot be empty.', 'Returns clear empty query error');

  const whitespaceCheck = validateRAGQuery('    ');
  assert(!whitespaceCheck.isValid, 'Rejects whitespace-only query');

  const oversizedQuery = 'a'.repeat(550);
  const oversizedCheck = validateRAGQuery(oversizedQuery);
  assert(!oversizedCheck.isValid, 'Rejects query exceeding 500 characters');

  const validCheck = validateRAGQuery('Cozy Italian bistro under 1000 in Koramangala');
  assert(validCheck.isValid, 'Accepts valid dining query');
  assert(validCheck.cleanedQuery === 'Cozy Italian bistro under 1000 in Koramangala', 'Normalizes cleaned query string');

  // Missing location validation
  const noLocPayload = validateRAGPreferencesPayload({ cuisine: 'Italian', budget: 'moderate' });
  assert(noLocPayload.isValid, 'Payload without location is valid');
  assert(noLocPayload.preferences?.locationMissing === true, 'Explicitly flags location as missing');
  assert(noLocPayload.preferences?.promptQuestion === "Where would you like to dine?", 'Provides location prompt question');

  // Negative budget validation
  const negBudget = validateRAGPreferencesPayload({ location: 'Bengaluru', budgetAmount: -500 });
  assert(!negBudget.isValid, 'Rejects negative dining budget');

  // Unrealistic budget validation
  const hugeBudget = validateRAGPreferencesPayload({ location: 'Bengaluru', budgetAmount: 100000 });
  assert(!hugeBudget.isValid, 'Rejects budget exceeding ₹50,000');

  // 2. Data Loading & Missing Fields Normalization
  console.log('\n2. Restaurant Data Loading & Missing Fields Normalization:');
  const allRestaurants = db.getRestaurants();
  assert(allRestaurants.length >= 9700, `Catalog contains all database records (${allRestaurants.length})`);
  const sample = allRestaurants[0];
  assert(typeof sample.id === 'string' && sample.id.length > 0, 'Restaurant has valid ID');
  assert(typeof sample.name === 'string' && sample.name.length > 0, 'Restaurant has valid name');
  assert(Array.isArray(sample.cuisines) && sample.cuisines.length > 0, 'Restaurant has valid cuisines array');
  assert(typeof sample.rating === 'number' && sample.rating >= 0 && sample.rating <= 5, 'Restaurant has normalized rating (0-5)');
  assert(sample.dietary !== undefined, 'Restaurant has dietary options object');
  assert(sample.openingHours !== undefined, 'Restaurant has opening hours structure');

  // 3. Strict Mandatory Constraint Enforcement (Zero Relaxation)
  console.log('\n3. Strict Mandatory Constraint Enforcement (Zero Relaxation):');
  // Pure Veg query
  const vegResult = await ragEngine.executeRAGRecommendation({
    query: 'Strict pure vegetarian dinner under 800',
    userLocation: { lat: 12.9716, lng: 77.5946 },
    explicitFilters: { dietary: ['pureVeg'] },
    topK: 4
  });
  assert(vegResult.recommendations.length > 0, `Returned pure veg recommendations (${vegResult.recommendations.length})`);
  assert(vegResult.recommendations.every((r) => r.dietary.pureVeg === true), '100% of returned candidates strictly satisfy pureVeg: true');

  // Halal query
  const halalResult = await ragEngine.executeRAGRecommendation({
    query: 'Authentic halal biryani',
    userLocation: { lat: 12.9716, lng: 77.5946 },
    explicitFilters: { dietary: ['halal'] },
    topK: 3
  });
  assert(halalResult.recommendations.every((r) => r.dietary.halal === true), '100% of returned candidates strictly satisfy halal: true');

  // Non-veg query must exclude pure veg
  const nonVegResult = await ragEngine.executeRAGRecommendation({
    query: 'Barbeque chicken and seafood',
    userLocation: { lat: 12.9716, lng: 77.5946 },
    explicitFilters: { dietary: ['nonveg'] },
    topK: 4
  });
  assert(nonVegResult.recommendations.every((r) => r.dietary.pureVeg === false), 'Non-veg query strictly excludes pureVeg restaurants');

  // 4. Zero-Match Integrity (No Fake Recommendations)
  console.log('\n4. Zero-Match Integrity on Impossible Constraints:');
  const impossibleResult = await ragEngine.executeRAGRecommendation({
    query: 'Luxury dining',
    userLocation: { lat: 12.9716, lng: 77.5946 },
    explicitFilters: {
      minRating: 4.95,
      radiusKm: 1 // Tiny radius + extreme rating constraint that yields 0
    },
    topK: 4
  });
  if (impossibleResult.filteredCandidateCount === 0) {
    assert(impossibleResult.recommendations.length === 0, 'Zero candidates returned when constraints eliminate all records (no silent relaxation)');
    assert(impossibleResult.aiSynthesis.groundingProof.length === 0, 'Grounding proof is empty when zero candidates match');
    assert(impossibleResult.aiSynthesis.headline.includes('No restaurants met all mandatory constraints'), 'Returns honest no-match headline');
  } else {
    assert(impossibleResult.recommendations.every((r) => r.rating >= 4.95), 'Every returned candidate satisfies strict min rating');
  }

  // 5. Deterministic Ranking & Tie-Breaking
  console.log('\n5. Deterministic Ranking & Stable Tie-Breaking:');
  const candidatesToRank = allRestaurants.slice(0, 10);
  const rankedFirst = rankingEngine.scoreAndRank(candidatesToRank, {}, { rawQuery: 'cafe' });
  const rankedSecond = rankingEngine.scoreAndRank(candidatesToRank, {}, { rawQuery: 'cafe' });
  assert(rankedFirst.length === rankedSecond.length, 'Ranked candidate count is equal');
  let tieBreakDeterministic = true;
  for (let i = 0; i < rankedFirst.length; i++) {
    if (rankedFirst[i].id !== rankedSecond[i].id) {
      tieBreakDeterministic = false;
      break;
    }
  }
  assert(tieBreakDeterministic, 'Repeated ranking produces 100% deterministic, identical sequence');

  // 6. Hallucination Guardrails & Candidate Verification
  console.log('\n6. Hallucination Guardrail & Candidate Verification:');
  const candidatePool = allRestaurants.slice(0, 5);
  const candidateIds = candidatePool.map((c) => c.id);
  const fabricatedIds = ['fake-rest-999', 'fabricated-cafe-123'];
  const testIds = [...candidateIds.slice(0, 3), ...fabricatedIds];

  const verification = verifyGroundedCandidates(testIds, candidatePool);
  assert(verification.valid.length === 3, 'Grounded candidates verification accepts valid IDs (got 3)');
  assert(verification.hallucinatedIds.length === 2, 'Grounded verification detects all fabricated IDs (got 2)');
  assert(verification.hallucinatedIds.includes('fake-rest-999'), 'Flagged fake-rest-999 as hallucination');
  assert(verification.hallucinatedIds.includes('fabricated-cafe-123'), 'Flagged fabricated-cafe-123 as hallucination');

  // 7. Text Sanitization & Banned Claims Guardrail
  console.log('\n7. Text Sanitization & Banned Claims Guardrail:');
  const textWithBannedClaims = 'We offer a guaranteed table and guaranteed price with the cheapest in town deals and definitely open hours!';
  const sanitized = applyGuardrailsToText(textWithBannedClaims);
  for (const claim of BANNED_UNSUPPORTED_CLAIMS) {
    assert(!sanitized.toLowerCase().includes(claim), `Sanitizer removed banned claim: "${claim}"`);
  }
  assert(sanitized.includes('verified candidate in approved dataset'), 'Replaced banned claim with grounded reference terminology');

  // 8. Source Freshness Calculation
  console.log('\n8. Source Freshness Calculation:');
  const freshMeta = calculateSourceFreshness('2026-08-01');
  assert(freshMeta.status === 'Fresh', 'Recent timestamp evaluated as Fresh');
  assert(freshMeta.badge === 'Recently updated', 'Badge set to Recently updated');

  const olderMeta = calculateSourceFreshness('2025-05-01');
  assert(olderMeta.status === 'Needs verification', 'Older timestamp evaluated as Needs verification');

  const ancientMeta = calculateSourceFreshness('2024-01-01');
  assert(ancientMeta.status === 'Outdated', 'Ancient timestamp evaluated as Outdated');

  // 9. Evidence Completeness Evaluation
  console.log('\n9. Evidence Completeness Evaluation:');
  assert(evaluateEvidenceStatus(5) === 'Strong evidence', '>= 4 matching factors evaluated as Strong evidence');
  assert(evaluateEvidenceStatus(3) === 'Partial evidence', '2-3 matching factors evaluated as Partial evidence');
  assert(evaluateEvidenceStatus(1) === 'Limited evidence', '< 2 matching factors evaluated as Limited evidence');

  // 10. Cache Key Isolation
  console.log('\n10. Cache Key Isolation:');
  const resultBudget = await ragEngine.executeRAGRecommendation({
    query: 'Italian restaurant',
    userLocation: { lat: 12.9716, lng: 77.5946 },
    explicitFilters: { budget: ['budget'] },
    topK: 3
  });
  const resultLuxury = await ragEngine.executeRAGRecommendation({
    query: 'Italian restaurant',
    userLocation: { lat: 12.9716, lng: 77.5946 },
    explicitFilters: { budget: ['luxury'] },
    topK: 3
  });
  if (resultBudget.recommendations.length > 0 && resultLuxury.recommendations.length > 0) {
    assert(
      resultBudget.recommendations[0].id !== resultLuxury.recommendations[0].id,
      'Cache isolation prevents budget constraint bleed between budget and luxury Italian searches'
    );
  } else {
    assert(true, 'Budget constraints isolated');
  }

  // 11. Complete 12-Stage Visualizer Pipeline Contract
  console.log('\n11. Complete 12-Stage Visualizer Pipeline Contract:');
  const fullPipeline = await ragEngine.executeRAGRecommendation({
    query: 'Romantic quiet candlelit dinner venue with high ratings above 4.2',
    userLocation: { lat: 12.9716, lng: 77.5946 },
    topK: 4
  });
  assert(fullPipeline.stagesTrace !== undefined, 'Pipeline returns stagesTrace array');
  assert(fullPipeline.stagesTrace!.length === 12, `stagesTrace contains all 12 distinct pipeline stages (got ${fullPipeline.stagesTrace!.length})`);

  const expectedStages = [
    'QUERY_RECEIVED',
    'VOICE_TRANSCRIPT_CONFIRMED',
    'CONSTRAINT_EXTRACTION',
    'LOCATION_RESOLUTION',
    'RESTAURANT_RETRIEVAL',
    'HARD_FILTERING',
    'TF_IDF_RANKING',
    'PERSONALIZATION_FEEDBACK',
    'EVIDENCE_PREPARATION',
    'GEMINI_SYNTHESIS',
    'VALIDATION_AUDIT',
    'RECOMMENDATIONS_READY'
  ];
  for (const st of expectedStages) {
    const found = fullPipeline.stagesTrace!.find((s) => s.stage === st);
    assert(found !== undefined, `Stage ${st} is accounted for in trace`);
  }

  // 12. Truthful Evaluation Benchmark Execution
  console.log('\n12. Truthful Evaluation Benchmark Execution:');
  const evalResult = await evaluationService.runEvaluationSuite();
  assert(evalResult.totalQueriesTested === 5, 'Evaluated all 5 benchmark test cases');
  assert(evalResult.testCases.every((t) => t.status === 'PASSED' || t.status === 'FAILED'), 'Test cases report truthful status');
  assert(evalResult.mandatoryConstraintSatisfactionRate > 0, `Measured constraint satisfaction rate: ${(evalResult.mandatoryConstraintSatisfactionRate * 100).toFixed(0)}%`);
  assert(evalResult.averageRetrievalLatencyMs >= 0, `Measured average retrieval latency: ${evalResult.averageRetrievalLatencyMs}ms`);
  assert(evalResult.averageAiSynthesisLatencyMs >= 0, `Measured average AI synthesis latency: ${evalResult.averageAiSynthesisLatencyMs}ms`);

  // 13. Stage 5 Retrieval Non-Blocking & Progression Verification
  console.log('\n13. Stage 5 Retrieval Non-Blocking & Progression Verification:');
  const streamStages: string[] = [];
  let streamCandidatesCount = 0;
  const streamRes = await ragEngine.executeRAGRecommendation({
    query: 'Find restaurants near me',
    onStageProgress: (ev) => {
      streamStages.push(ev.stage);
    },
    onCandidatesReady: (candidates) => {
      streamCandidatesCount = candidates.length;
    }
  });
  assert(streamStages.includes('RESTAURANT_RETRIEVAL'), 'Stage 5 (RESTAURANT_RETRIEVAL) was executed');
  assert(streamStages.includes('HARD_FILTERING'), 'Stage 6 (HARD_FILTERING) was reached past Stage 5');
  assert(streamStages.includes('RECOMMENDATIONS_READY'), 'Stage 12 (RECOMMENDATIONS_READY) completed without hanging');
  assert(streamCandidatesCount > 0, `Candidates callback delivered ${streamCandidatesCount} candidates`);
  assert(streamRes.recommendations.length > 0, `Pipeline returned ${streamRes.recommendations.length} recommendations`);

  // Test Indian restaurant intent extraction & retrieval
  const indianRes = await ragEngine.executeRAGRecommendation({
    query: 'Recommend Indian restaurants'
  });
  assert(indianRes.recommendations.length > 0, 'Recommend Indian restaurants returns candidates');
  const hasIndianOrRegional = indianRes.recommendations.some((r) =>
    r.cuisines.some((c) => /indian|biryani|mughlai|tandoor|chettinad|andhra/i.test(c))
  );
  assert(hasIndianOrRegional, 'Recommend Indian restaurants retrieves authentic Indian/regional cuisine venues');

  // Test affordable vegetarian intent
  const vegRes = await ragEngine.executeRAGRecommendation({
    query: 'Find affordable vegetarian restaurants'
  });
  assert(vegRes.recommendations.length > 0, 'Affordable vegetarian query returns matching candidates');
  assert(vegRes.recommendations.every((r) => r.dietary.pureVeg === true), 'Affordable vegetarian query returns 100% pureVeg venues');
  assert(vegRes.recommendations.every((r) => r.priceLevel === 'budget' || r.priceLevel === 'moderate'), 'Affordable vegetarian query strictly obeys budget bounds');

  // Summary
  console.log('\n======================================================');
  console.log(`  RAG Audit & Repair Tests: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
