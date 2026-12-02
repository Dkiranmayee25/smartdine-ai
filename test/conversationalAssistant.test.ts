import http from 'node:http';
import { AddressInfo } from 'node:net';
import { app } from '../server.js';
import { conversationalService } from '../src/server/services/conversationalService.js';
import { api } from '../src/api/client.js';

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

async function runConversationalAssistantTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Conversational RAG Assistant Tests   ');
  console.log('======================================================\n');

  // Start test server on ephemeral port (port 0)
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;
  process.env.TEST_API_BASE = `${baseUrl}/api`;

  try {
    // ----------------------------------------------------
    // Scenario 1: Greeting without triggering restaurant retrieval
    // ----------------------------------------------------
    console.log('1. Greeting without unnecessary restaurant retrieval:');
    const greetingSessionId = `test-sess-1-${Date.now()}`;
    const greetingRes = await api.sendChatMessage({
      message: 'Hello!',
      sessionId: greetingSessionId
    });

    assert(greetingRes.intent === 'greeting', 'Correctly classified user intent as greeting');
    assert(greetingRes.recommendations.length === 0, 'Does not perform unnecessary database restaurant retrieval (0 restaurants returned)');
    assert(greetingRes.replyText.toLowerCase().includes('smartdine') || greetingRes.replyText.toLowerCase().includes('help'), 'Returns warm and helpful greeting message');
    assert(greetingRes.suggestedFollowUps.length > 0, 'Offers suggested dining discovery prompts to guide the user');

    // ----------------------------------------------------
    // Scenario 2: Vague food request leading to clarification
    // ----------------------------------------------------
    console.log('\n2. Vague food request leading to helpful clarification:');
    const vagueSessionId = `test-sess-2-${Date.now()}`;
    const vagueRes = await api.sendChatMessage({
      message: "I'm hungry, what should I eat?",
      sessionId: vagueSessionId
    });

    assert(vagueRes.intent === 'vague_food_request', 'Identified vague food request intent');
    assert(vagueRes.needsClarification === true, 'Flags that clarification is needed before dumping restaurants');
    assert(vagueRes.recommendations.length === 0, 'Does not dump random restaurants for vague hunger prompt');
    assert(vagueRes.clarificationQuestion !== undefined && vagueRes.clarificationQuestion.length > 5, 'Provides a focused clarification question on dietary/location');
    assert(vagueRes.replyText.includes('South Indian') || vagueRes.replyText.includes('pizza') || vagueRes.replyText.includes('biryani'), 'Offers inspiring culinary ideas in response');

    // ----------------------------------------------------
    // Scenario 3: Non-veg under ₹500 followed by location refinement
    // ----------------------------------------------------
    console.log('\n3. Multi-turn: Non-veg under ₹500 followed by location refinement:');
    const multiTurnSessionId = `test-sess-3-${Date.now()}`;

    // Turn 1: "Find non-veg restaurants under ₹500"
    const turn1Res = await api.sendChatMessage({
      message: 'Find non-veg restaurants under ₹500',
      sessionId: multiTurnSessionId
    });
    assert(turn1Res.recommendations.length > 0, 'Turn 1 retrieves matching non-veg budget restaurants');
    assert(
      Boolean(turn1Res.accumulatedConstraints.dietary?.includes('nonveg')),
      'Turn 1 extracts nonveg dietary constraint'
    );
    assert(
      turn1Res.accumulatedConstraints.budget?.includes('budget') || turn1Res.accumulatedConstraints.maxBudget === 500,
      'Turn 1 extracts under 500 budget constraint'
    );

    // Turn 2: "Near Indiranagar"
    const turn2Res = await api.sendChatMessage({
      message: 'Near Indiranagar',
      sessionId: multiTurnSessionId
    });
    assert(turn2Res.intent === 'refine_search', 'Turn 2 identified as refine_search');
    assert(
      turn2Res.accumulatedConstraints.locationText === 'indiranagar',
      'Turn 2 updates location to indiranagar'
    );
    assert(
      Boolean(turn2Res.accumulatedConstraints.dietary?.includes('nonveg')),
      'Turn 2 preserves non-veg dietary constraint from Turn 1'
    );
    assert(
      Boolean(turn2Res.accumulatedConstraints.budget?.includes('budget') || turn2Res.accumulatedConstraints.maxBudget === 500),
      'Turn 2 preserves budget constraint from Turn 1'
    );
    assert(turn2Res.recommendations.length > 0, 'Turn 2 returns recommendations in Indiranagar');

    // ----------------------------------------------------
    // Scenario 4: "Show me more" preserving all active constraints
    // ----------------------------------------------------
    console.log('\n4. "Show me more" preserving all active constraints:');
    const showMoreRes = await api.sendChatMessage({
      message: 'Show me more',
      sessionId: multiTurnSessionId
    });
    assert(showMoreRes.intent === 'show_more', 'Identified intent as show_more');
    assert(
      Boolean(showMoreRes.accumulatedConstraints.dietary?.includes('nonveg')),
      'Preserves nonveg constraint during pagination'
    );
    assert(
      showMoreRes.accumulatedConstraints.locationText === 'indiranagar',
      'Preserves indiranagar location during pagination'
    );
    assert(showMoreRes.recommendations.length > 0, 'Returns next batch of restaurants');

    // ----------------------------------------------------
    // Scenario 5: Changing from non-veg to vegetarian correctly updating results
    // ----------------------------------------------------
    console.log('\n5. Changing from non-veg to vegetarian correctly updating results:');
    const switchRes = await api.sendChatMessage({
      message: 'Actually, make it vegetarian',
      sessionId: multiTurnSessionId
    });
    assert(switchRes.intent === 'refine_search', 'Identified dietary modification as refine_search');
    assert(
      Boolean(switchRes.accumulatedConstraints.dietary?.includes('pureVeg')),
      'Updates active dietary constraint to pureVeg'
    );
    assert(
      !switchRes.accumulatedConstraints.dietary?.includes('nonveg'),
      'Strictly removes previous nonveg constraint'
    );
    assert(
      switchRes.accumulatedConstraints.locationText === 'indiranagar',
      'Preserves Indiranagar location across dietary change'
    );
    if (switchRes.recommendations.length > 0) {
      assert(
        switchRes.recommendations.every((r) => r.dietary.pureVeg === true),
        '100% of updated recommendations strictly satisfy pureVeg: true'
      );
    }

    // ----------------------------------------------------
    // Scenario 6: Cuisine request with typos or alternate phrasing
    // ----------------------------------------------------
    console.log('\n6. Cuisine request with typos / alternate phrasing:');
    const typoSessionId = `test-sess-6-${Date.now()}`;
    const typoRes = await api.sendChatMessage({
      message: 'Recommend itallian pasta places with stone oven pizza',
      sessionId: typoSessionId
    });
    assert(
      Boolean(typoRes.accumulatedConstraints.cuisines?.includes('italian') || typoRes.accumulatedConstraints.cuisines?.includes('pizza')),
      'Normalizes typo "itallian" and dish "pizza" to canonical cuisine'
    );
    assert(typoRes.recommendations.length > 0, 'Retrieves matching Italian/pizza restaurants despite typo');

    // ----------------------------------------------------
    // Scenario 7: Multi-constraint query
    // ----------------------------------------------------
    console.log('\n7. Multi-constraint query:');
    const multiConstraintSessionId = `test-sess-7-${Date.now()}`;
    const multiRes = await api.sendChatMessage({
      message: 'Find affordable spicy non-veg restaurants near me with good ratings',
      sessionId: multiConstraintSessionId
    });
    assert(Boolean(multiRes.accumulatedConstraints.dietary?.includes('nonveg')), 'Extracted non-veg constraint');
    assert(Boolean(multiRes.accumulatedConstraints.budget?.includes('budget')), 'Extracted affordable budget constraint');
    assert(multiRes.accumulatedConstraints.maxDistanceKm === 5, 'Extracted near me distance ceiling (5 km)');
    assert(multiRes.accumulatedConstraints.minRating === 4.0, 'Extracted good ratings requirement (>= 4.0)');
    assert(multiRes.recommendations.length > 0, 'Retrieves restaurants matching multi-constraint query');

    // ----------------------------------------------------
    // Scenario 8: No matching restaurants
    // ----------------------------------------------------
    console.log('\n8. Handling zero-match query honestly:');
    const zeroMatchSessionId = `test-sess-8-${Date.now()}`;
    const zeroRes = await api.sendChatMessage({
      message: 'Find pure vegetarian steakhouse beef restaurants under ₹100 within 1 km',
      sessionId: zeroMatchSessionId
    });
    assert(zeroRes.recommendations.length === 0, 'Zero candidates returned for impossible combination');
    assert(zeroRes.needsClarification === true, 'Flags clarification needed when zero matches occur');
    assert(
      zeroRes.replyText.toLowerCase().includes('could not find') || zeroRes.replyText.toLowerCase().includes('expand'),
      'Honestly informs user and suggests relaxing radius or budget rather than fabricating'
    );

    // ----------------------------------------------------
    // Scenario 9: Missing dietary or price metadata handled honestly
    // ----------------------------------------------------
    console.log('\n9. Handling missing or partial metadata honestly:');
    const generalSessionId = `test-sess-9-${Date.now()}`;
    const generalRes = await api.sendChatMessage({
      message: 'Show me cafes in Koramangala',
      sessionId: generalSessionId
    });
    assert(generalRes.recommendations.length > 0, 'Returns cafes in Koramangala');
    assert(
      generalRes.recommendations.every((r) => r.id && r.name && r.cuisines && typeof r.rating === 'number'),
      'All candidates have validated id, name, cuisines, and normalized ratings'
    );

    // ----------------------------------------------------
    // Scenario 10: Gemini fallback behavior
    // ----------------------------------------------------
    console.log('\n10. Resilient deterministic fallback:');
    const fallbackRes = conversationalService.extractDeterministicIntentAndConstraints(
      'Find pure veg South Indian restaurants in Jayanagar',
      {}
    );
    assert(fallbackRes.intent === 'restaurant_search', 'Deterministic parser identifies intent as restaurant_search');
    assert(Boolean(fallbackRes.extracted.dietary?.includes('pureVeg')), 'Deterministic parser extracts pureVeg');
    assert(Boolean(fallbackRes.extracted.cuisines?.includes('south indian')), 'Deterministic parser extracts south indian');
    assert(fallbackRes.extracted.locationText === 'jayanagar', 'Deterministic parser extracts jayanagar');

    // ----------------------------------------------------
    // Scenario 11: Separate users do not share conversational context
    // ----------------------------------------------------
    console.log('\n11. Multi-user session isolation:');
    const userASession = `user-a-sess-${Date.now()}`;
    const userBSession = `user-b-sess-${Date.now()}`;

    // User A sets preference for pure vegetarian
    await api.sendChatMessage({
      message: 'Only pure veg restaurants',
      sessionId: userASession
    });

    // User B sends neutral query
    const userBRes = await api.sendChatMessage({
      message: 'Recommend top places to eat',
      sessionId: userBSession
    });

    assert(
      !userBRes.accumulatedConstraints.dietary?.includes('pureVeg'),
      'User B does NOT inherit User A’s pureVeg constraint (strictly isolated contexts)'
    );

    // Reset User A session
    await api.resetChatSession(userASession);
    const userAReset = conversationalService.getOrCreateSession(userASession);
    assert(Object.keys(userAReset.accumulatedConstraints).length === 0, 'Resetting session clears active constraints');

    // ----------------------------------------------------
    // Scenario 12: No fabricated restaurants in generated recommendations
    // ----------------------------------------------------
    console.log('\n12. Zero-hallucination candidate validation:');
    const testRecSessionId = `test-sess-12-${Date.now()}`;
    const testRecRes = await api.sendChatMessage({
      message: 'Find best biryani places in Bengaluru',
      sessionId: testRecSessionId
    });
    assert(testRecRes.recommendations.length > 0, 'Returns authentic candidates');
    for (const r of testRecRes.recommendations) {
      assert(typeof r.id === 'string' && r.id.length > 0, `Candidate ${r.name} has authentic ID`);
      assert(r.source !== undefined, `Candidate ${r.name} has verified catalog source`);
    }

    console.log('\n======================================================');
    console.log(`  Conversational Assistant Tests: ${passed} Passed, ${failed} Failed`);
    console.log('======================================================\n');

    if (failed > 0) process.exit(1);
    process.exit(0);
  } finally {
    server.close();
  }
}

runConversationalAssistantTests().catch((e) => {
  console.error('Fatal test error:', e);
  process.exit(1);
});
