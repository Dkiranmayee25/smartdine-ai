process.env.NODE_ENV = 'test';

import http from 'node:http';
import { AddressInfo } from 'node:net';
import { app } from '../server.js';
import { db } from '../src/server/db.js';
import { groupPlanService } from '../src/server/services/groupPlanService.js';
import { liveGroupMapService } from '../src/server/services/liveGroupMapService.js';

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

async function runLiveGroupMapTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Live Group Map & Privacy Engine Tests ');
  console.log('======================================================\n');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const csrf = 'csrf_live_map_test_12345';
    const rand = Math.random().toString(36).substring(2, 8);

    // Setup users
    const owner = db.createUser('Alice Organizer', `alice_${Date.now()}_${rand}@smartdine.ai`, 'SecurePass!123');
    const sessOwner = db.createSession(owner.id);
    const cookieOwner = `smartdine_session=${sessOwner.id}; smartdine_csrf=${csrf}`;

    const memberBob = db.createUser('Bob Diner', `bob_${Date.now()}_${rand}@smartdine.ai`, 'SecurePass!123');
    const sessBob = db.createSession(memberBob.id);
    const cookieBob = `smartdine_session=${sessBob.id}; smartdine_csrf=${csrf}`;

    const memberCharlie = db.createUser('Charlie Diner', `charlie_${Date.now()}_${rand}@smartdine.ai`, 'SecurePass!123');
    const sessCharlie = db.createSession(memberCharlie.id);
    const cookieCharlie = `smartdine_session=${sessCharlie.id}; smartdine_csrf=${csrf}`;

    const outsider = db.createUser('Dave Outsider', `dave_${Date.now()}_${rand}@smartdine.ai`, 'SecurePass!123');
    const sessOutsider = db.createSession(outsider.id);
    const cookieOutsider = `smartdine_session=${sessOutsider.id}; smartdine_csrf=${csrf}`;

    const restOwner = db.createUser('Roshan RestOwner', `roshan_${Date.now()}_${rand}@smartdine.ai`, 'SecurePass!123');
    restOwner.role = 'restaurant_owner';
    (db as any).saveDatabase((db as any).data);
    const sessRestOwner = db.createSession(restOwner.id);
    const cookieRestOwner = `smartdine_session=${sessRestOwner.id}; smartdine_csrf=${csrf}`;

    const admin = db.createUser('Admin User', `admin_${Date.now()}_${rand}@smartdine.ai`, 'SecurePass!123');
    admin.role = 'admin';
    (db as any).saveDatabase((db as any).data);
    const sessAdmin = db.createSession(admin.id);
    const cookieAdmin = `smartdine_session=${sessAdmin.id}; smartdine_csrf=${csrf}`;

    const authHeaders = (cookie: string) => ({
      'Content-Type': 'application/json',
      Cookie: cookie,
      'x-csrf-token': csrf
    });

    const restaurants = db.getRestaurants();
    const r1 = restaurants[0]; // Venue restaurant

    // Create a plan scheduled 60 minutes from now (inside active 120-minute window)
    const planEventTime = new Date(Date.now() + 60 * 60000).toISOString();
    const createRes = await fetch(`${baseUrl}/api/plans`, {
      method: 'POST',
      headers: authHeaders(cookieOwner),
      body: JSON.stringify({
        title: 'Dinner at Truffles',
        occasion: 'Team Dinner',
        dateTime: planEventTime,
        partySizeEstimate: 4,
        initialRestaurantId: r1.id
      })
    });
    const { plan } = await createRes.json();
    const planId = plan.id;

    // Bob joins plan
    const joinBobRes = await fetch(`${baseUrl}/api/plans/${plan.shareCode}/join`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ name: 'Bob Diner' })
    });
    const bobJoinData = await joinBobRes.json();
    const bobMember = bobJoinData.member;

    // Guest Gita joins plan with guest token
    const joinGuestRes = await fetch(`${baseUrl}/api/plans/${plan.shareCode}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Guest Gita' })
    });
    const guestJoinData = await joinGuestRes.json();
    const guestMember = guestJoinData.member;
    const guestToken = guestJoinData.guestToken;

    // ----------------------------------------------------
    // 1. ELIGIBILITY & WINDOW RULES
    // ----------------------------------------------------
    console.log('1. Eligibility & Window Management:');
    // Plan in voting state cannot access active live map snapshot
    const votingSnapRes = await fetch(`${baseUrl}/api/plans/${planId}/live`, {
      headers: authHeaders(cookieBob)
    });
    const votingSnap = await votingSnapRes.json();
    assert(votingSnap.status !== 'active', 'Live map is not active while plan is in "voting" state');

    // Finalize plan decision
    const finalizeRes = await fetch(`${baseUrl}/api/plans/${planId}/finalize`, {
      method: 'POST',
      headers: authHeaders(cookieOwner),
      body: JSON.stringify({ optionId: plan.options[0].optionId })
    });
    assert(finalizeRes.status === 200, 'Plan finalized to decided status (HTTP 200)');

    // Now inside 60-minute active window
    const activeSnapRes = await fetch(`${baseUrl}/api/plans/${planId}/live`, {
      headers: authHeaders(cookieBob)
    });
    assert(activeSnapRes.status === 200, 'GET /api/plans/:id/live returns HTTP 200 for plan member');
    const activeSnap = await activeSnapRes.json();
    assert(activeSnap.status === 'active', 'Plan status within window is "active"');
    assert(!!activeSnap.destination && activeSnap.destination.restaurantId === r1.id, 'Destination venue matches selected restaurant');

    // Test "before_window" rule with a future plan (scheduled 24 hours from now)
    const futurePlanRes = await fetch(`${baseUrl}/api/plans`, {
      method: 'POST',
      headers: authHeaders(cookieOwner),
      body: JSON.stringify({
        title: 'Tomorrow Feast',
        dateTime: new Date(Date.now() + 24 * 3600000).toISOString(),
        initialRestaurantId: r1.id
      })
    });
    const { plan: futurePlan } = await futurePlanRes.json();
    await fetch(`${baseUrl}/api/plans/${futurePlan.id}/finalize`, {
      method: 'POST',
      headers: authHeaders(cookieOwner),
      body: JSON.stringify({ optionId: futurePlan.options[0].optionId })
    });
    const futureSnapRes = await fetch(`${baseUrl}/api/plans/${futurePlan.id}/live`, {
      headers: authHeaders(cookieOwner)
    });
    const futureSnap = await futureSnapRes.json();
    assert(futureSnap.status === 'before_window', 'Snapshot before window opens returns status "before_window"');
    assert(typeof futureSnap.message === 'string' && futureSnap.message.includes('Live map opens at'), 'Snapshot provides clear "Live map opens at <time>" message');

    // ----------------------------------------------------
    // 2. AUTHORIZATION & PRIVACY CHECKS
    // ----------------------------------------------------
    console.log('\n2. Authorization & Scoped Access Control:');
    // Outsider (Dave) gets 404
    const outsiderLiveRes = await fetch(`${baseUrl}/api/plans/${planId}/live`, {
      headers: authHeaders(cookieOutsider)
    });
    assert(outsiderLiveRes.status === 404, 'Non-member outsider receives HTTP 404 on live map');

    // Guest with valid plan token receives 200
    const guestLiveRes = await fetch(`${baseUrl}/api/plans/${planId}/live?guestToken=${guestToken}`, {
      headers: { 'x-plan-token': guestToken }
    });
    assert(guestLiveRes.status === 200, 'Guest diner with valid plan token receives HTTP 200');

    // Guest with forged/invalid token receives 404
    const fakeGuestRes = await fetch(`${baseUrl}/api/plans/${planId}/live?guestToken=gtok_bad_token_12345`, {
      headers: { 'x-plan-token': 'gtok_bad_token_12345' }
    });
    assert(fakeGuestRes.status === 404, 'Guest with invalid token receives HTTP 404');

    // Non-owner cannot modify settings (HTTP 403)
    const bobSettingsRes = await fetch(`${baseUrl}/api/plans/${planId}/live/settings`, {
      method: 'PATCH',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ windowMinutes: 90 })
    });
    assert(bobSettingsRes.status === 403, 'Non-owner updating live map settings is rejected with HTTP 403');

    // Owner can modify settings
    const ownerSettingsRes = await fetch(`${baseUrl}/api/plans/${planId}/live/settings`, {
      method: 'PATCH',
      headers: authHeaders(cookieOwner),
      body: JSON.stringify({ windowMinutes: 90, autoStopOnArrival: true })
    });
    assert(ownerSettingsRes.status === 200, 'Plan owner successfully updates live settings (HTTP 200)');
    const ownerSettingsData = await ownerSettingsRes.json();
    assert(ownerSettingsData.settings.windowMinutes === 90, 'Settings windowMinutes updated to 90 min');

    // ----------------------------------------------------
    // 3. CONSENT & SERVER-SIDE DATA SANITIZATION
    // ----------------------------------------------------
    console.log('\n3. Consent & Server-Side Mode Sanitization:');
    // Sending position without consent is rejected
    const noConsentPosRes = await fetch(`${baseUrl}/api/plans/${planId}/live/position`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ lat: 12.975, lng: 77.601, accuracy: 15 })
    });
    assert(noConsentPosRes.status === 403, 'Posting position without explicit consent is rejected with HTTP 403');

    // Member Bob grants "Live" consent (Exact Mode)
    const bobConsentRes = await fetch(`${baseUrl}/api/plans/${planId}/live/consent`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ mode: 'live', travelMode: 'driving' })
    });
    assert(bobConsentRes.status === 200, 'Member grants "live" consent successfully (HTTP 200)');

    // Bob sends exact position update (~2.5 km from venue)
    const bobPosRes = await fetch(`${baseUrl}/api/plans/${planId}/live/position`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ lat: 12.9800, lng: 77.6000, accuracy: 12, heading: 90, speed: 8.5 })
    });
    assert(bobPosRes.status === 200, 'Bob sends position update successfully (HTTP 200)');
    const bobPosData = await bobPosRes.json();
    assert(bobPosData.position.lat === 12.9800, 'Exact mode stores exact latitude');
    assert(bobPosData.position.mode === 'live', 'Position record mode matches "live"');

    // Member Owner grants "Approximate" consent (~500m rounded)
    await fetch(`${baseUrl}/api/plans/${planId}/live/consent`, {
      method: 'POST',
      headers: authHeaders(cookieOwner),
      body: JSON.stringify({ mode: 'approximate', travelMode: 'driving' })
    });
    // Send position with 6 decimal places: 12.987654, 77.612345
    const approxPosRes = await fetch(`${baseUrl}/api/plans/${planId}/live/position`, {
      method: 'POST',
      headers: authHeaders(cookieOwner),
      body: JSON.stringify({ lat: 12.987654, lng: 77.612345, accuracy: 15 })
    });
    assert(approxPosRes.status === 200, 'Approximate position update accepted (HTTP 200)');
    const approxPosData = await approxPosRes.json();
    assert(approxPosData.position.lat !== 12.987654, 'Approximate mode strictly obfuscates exact latitude on server');
    assert(approxPosData.position.approximateRadiusMeters === 500, 'Approximate mode indicates 500m radius');

    // Guest Gita grants "ETA Only" consent
    await fetch(`${baseUrl}/api/plans/${planId}/live/consent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-plan-token': guestToken },
      body: JSON.stringify({ mode: 'eta_only', travelMode: 'transit' })
    });
    const etaOnlyPosRes = await fetch(`${baseUrl}/api/plans/${planId}/live/position`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-plan-token': guestToken },
      body: JSON.stringify({ lat: 12.9500, lng: 77.5800, accuracy: 20 })
    });
    assert(etaOnlyPosRes.status === 200, 'ETA-only position update accepted (HTTP 200)');
    const etaOnlyPosData = await etaOnlyPosRes.json();
    assert(etaOnlyPosData.position.lat === undefined && etaOnlyPosData.position.lng === undefined, 'ETA-only mode completely strips coordinates on server before storing or broadcasting');
    assert(typeof etaOnlyPosData.position.etaMinutes === 'number', 'ETA-only mode computes and returns arrival estimate');

    // Verify snapshot visibility: check that Bob sees approximate for owner and no coordinates for Gita
    const groupSnapRes = await fetch(`${baseUrl}/api/plans/${planId}/live`, {
      headers: authHeaders(cookieBob)
    });
    const groupSnap = await groupSnapRes.json();
    const ownerInSnap = groupSnap.members.find((m: any) => m.userId === owner.id);
    const gitaInSnap = groupSnap.members.find((m: any) => m.memberId === guestMember.memberId);
    assert(ownerInSnap.mode === 'approximate' && ownerInSnap.approximateRadiusMeters === 500, 'Snapshot preserves approximate mode for group members');
    assert(gitaInSnap.mode === 'eta_only' && gitaInSnap.lat === undefined && gitaInSnap.lng === undefined, 'Snapshot exposes ZERO coordinates for ETA-only members');

    // ----------------------------------------------------
    // 4. STOP SHARING & DATA MINIMIZATION
    // ----------------------------------------------------
    console.log('\n4. Stop Sharing & Immediate Position Wipe:');
    // Bob stops sharing
    const stopRes = await fetch(`${baseUrl}/api/plans/${planId}/live/consent`, {
      method: 'DELETE',
      headers: authHeaders(cookieBob)
    });
    assert(stopRes.status === 200, 'DELETE /api/plans/:id/live/consent returns HTTP 200');

    // Check Bob's position in snapshot is completely wiped
    const postStopSnapRes = await fetch(`${baseUrl}/api/plans/${planId}/live`, {
      headers: authHeaders(cookieOwner)
    });
    const postStopSnap = await postStopSnapRes.json();
    const bobPostStop = postStopSnap.members.find((m: any) => m.userId === memberBob.id);
    assert(bobPostStop.mode === 'off' && bobPostStop.lat === undefined && bobPostStop.lng === undefined, 'Stopping sharing immediately wipes stored position from memory');

    // Member "can't make it" exclusion
    const cantMakeItRes = await fetch(`${baseUrl}/api/plans/${planId}/live/status`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ status: 'cant_make_it', note: 'Something came up' })
    });
    assert(cantMakeItRes.status === 200, 'Member can mark status as "cant_make_it"');
    const excludedSnapRes = await fetch(`${baseUrl}/api/plans/${planId}/live`, {
      headers: authHeaders(cookieBob)
    });
    assert(excludedSnapRes.status === 404, 'Members who marked "can\'t make it" are strictly excluded from the live map (HTTP 404)');

    // ----------------------------------------------------
    // 5. RATE LIMITS & SPATIAL VALIDATIONS
    // ----------------------------------------------------
    console.log('\n5. Rate Limits & Spatial Validation Enforcement:');
    // Bob re-joins as going for remaining tests
    await fetch(`${baseUrl}/api/plans/${plan.shareCode}/join`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ name: 'Bob Diner' })
    });
    await fetch(`${baseUrl}/api/plans/${planId}/live/consent`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ mode: 'live', travelMode: 'driving' })
    });

    // Accuracy filter: reject updates with accuracy > 500m
    const badAccuracyRes = await fetch(`${baseUrl}/api/plans/${planId}/live/position`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ lat: 12.9800, lng: 77.6000, accuracy: 650 })
    });
    assert(badAccuracyRes.status === 400, 'Position update with accuracy worse than 500m is rejected (HTTP 400)');
    const badAccData = await badAccuracyRes.json();
    assert(badAccData.error.includes('ACCURACY_TOO_LOW'), 'Error clearly identifies ACCURACY_TOO_LOW');

    // Valid update
    const validUpdateRes = await fetch(`${baseUrl}/api/plans/${planId}/live/position`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ lat: 12.9800, lng: 77.6000, accuracy: 15 })
    });
    assert(validUpdateRes.status === 200, 'Valid position update succeeds');

    // Immediate second update (< 5s) triggers rate limit (HTTP 429)
    const rateLimitRes = await fetch(`${baseUrl}/api/plans/${planId}/live/position`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ lat: 12.9805, lng: 77.6005, accuracy: 15 })
    });
    assert(rateLimitRes.status === 429, 'Immediate second update within 5 seconds triggers HTTP 429 rate limit');

    // ----------------------------------------------------
    // 6. ETA, GEOFENCE ARRIVAL & LATENESS
    // ----------------------------------------------------
    console.log('\n6. Geofence Arrival, ETA & Running Late Rules:');
    // Clear lastPositionUpdates and previous position for Bob to allow immediate testing of arrival
    (liveGroupMapService as any).lastPositionUpdates?.delete(`${planId}:${bobMember.memberId}`);
    (liveGroupMapService as any).positions?.get(planId)?.delete(bobMember.memberId);

    // Update position directly at venue location (distance < 50m)
    const venueLat = r1.latitude;
    const venueLng = r1.longitude;
    const arriveRes = await fetch(`${baseUrl}/api/plans/${planId}/live/position`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ lat: venueLat, lng: venueLng, accuracy: 5 })
    });
    assert(arriveRes.status === 200, 'Position at venue coordinates accepted');
    const arriveData = await arriveRes.json();
    assert(arriveData.position.status === 'arrived', 'Member within 100m of venue is automatically marked "arrived"');

    // ----------------------------------------------------
    // 7. PINGS & NUDGES
    // ----------------------------------------------------
    console.log('\n7. Gentle Nudge / Ping Rate Limiting:');
    const pingRes = await fetch(`${baseUrl}/api/plans/${planId}/live/ping/${bobMember.memberId}`, {
      method: 'POST',
      headers: authHeaders(cookieOwner)
    });
    assert(pingRes.status === 200, 'Owner can send gentle nudge to Bob (HTTP 200)');

    // Immediate second ping is rate limited (HTTP 429)
    const secondPingRes = await fetch(`${baseUrl}/api/plans/${planId}/live/ping/${bobMember.memberId}`, {
      method: 'POST',
      headers: authHeaders(cookieOwner)
    });
    assert(secondPingRes.status === 429, 'Second nudge to same recipient within 5 min is rate-limited with HTTP 429');

    // ----------------------------------------------------
    // 8. RESTAURANT OWNER SUMMARY (COUNTS ONLY, PRIVACY PRESERVED)
    // ----------------------------------------------------
    console.log('\n8. Restaurant Owner Privacy View (Counts Only):');
    const restSummaryRes = await fetch(`${baseUrl}/api/plans/${planId}/live/restaurant-summary`, {
      headers: authHeaders(cookieRestOwner)
    });
    const restSummary = await restSummaryRes.json();
    assert(restSummaryRes.status === 200, 'Restaurant owner fetches summary successfully (HTTP 200)');
    assert(typeof restSummary.arrivedCount === 'number', 'Summary contains arrivedCount');
    assert(typeof restSummary.onTheWayCount === 'number', 'Summary contains onTheWayCount');
    assert(restSummary.members === undefined, 'Restaurant owner response strictly NEVER contains individual members or coordinates');
    assert(restSummary.coordinates === undefined, 'Zero GPS coordinates exposed to restaurant owner');

    // ----------------------------------------------------
    // 9. PRIVACY SECTION SETTINGS & STOP ALL
    // ----------------------------------------------------
    console.log('\n9. Privacy Settings & Stop All Sharing:');
    const activeSharingRes = await fetch(`${baseUrl}/api/user/live-sharing`, {
      headers: authHeaders(cookieOwner)
    });
    assert(activeSharingRes.status === 200, 'GET /api/user/live-sharing returns HTTP 200');
    const activeSharingData = await activeSharingRes.json();
    assert(Array.isArray(activeSharingData.sessions), 'Returns active sharing sessions list');

    // Stop all sharing
    const stopAllRes = await fetch(`${baseUrl}/api/user/live-sharing/stop-all`, {
      method: 'POST',
      headers: authHeaders(cookieOwner)
    });
    assert(stopAllRes.status === 200, 'POST /api/user/live-sharing/stop-all returns HTTP 200');
    const postStopAllRes = await fetch(`${baseUrl}/api/user/live-sharing`, {
      headers: authHeaders(cookieOwner)
    });
    const postStopAllData = await postStopAllRes.json();
    assert(postStopAllData.sessions.length === 0, 'All active live sharing sessions successfully cleared');

    // ----------------------------------------------------
    // 10. ADMIN AGGREGATE METRICS
    // ----------------------------------------------------
    console.log('\n10. Admin Aggregate Analytics:');
    const adminStatsRes = await fetch(`${baseUrl}/api/admin/live-map/stats`, {
      headers: authHeaders(cookieAdmin)
    });
    const adminStats = await adminStatsRes.json();
    assert(adminStatsRes.status === 200, 'Admin fetches live map stats with HTTP 200');
    assert(typeof adminStats.shareModeDistribution === 'object', 'Admin stats include shareModeDistribution');
    assert(adminStats.positions === undefined, 'Admin stats strictly NEVER include live positions or coordinates');

    // ----------------------------------------------------
    // 11. OWNER ENDS LIVE MAP SESSION
    // ----------------------------------------------------
    console.log('\n11. Organizer Ends Session & Cleanup:');
    const endMapRes = await fetch(`${baseUrl}/api/plans/${planId}/live/end`, {
      method: 'POST',
      headers: authHeaders(cookieOwner)
    });
    assert(endMapRes.status === 200, 'Owner ends live map session (HTTP 200)');
    const postEndSnapRes = await fetch(`${baseUrl}/api/plans/${planId}/live`, {
      headers: authHeaders(cookieOwner)
    });
    const postEndSnap = await postEndSnapRes.json();
    assert(postEndSnap.status === 'closed', 'After owner ends session, status is "closed"');
    assert(postEndSnap.members.length === 0, 'Ending session immediately wipes all live positions');

  } finally {
    server.close();
  }

  console.log('\n======================================================');
  console.log(`  Live Group Map Tests Complete: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runLiveGroupMapTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
