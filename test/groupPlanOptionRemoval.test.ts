process.env.NODE_ENV = 'test';

import http from 'node:http';
import { AddressInfo } from 'node:net';
import { app } from '../server.js';
import { db } from '../src/server/db.js';
import { groupPlanService } from '../src/server/services/groupPlanService.js';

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

async function runGroupPlanOptionRemovalTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Plan Option Removal & Restore Tests   ');
  console.log('======================================================\n');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const csrf = 'test_csrf_token_options';
    const rand = Math.random().toString(36).substring(2, 8);

    // Setup users: Alice (Owner), Bob (Member), Charlie (Member), Dave (Outsider), Eve (Admin)
    const userAlice = db.createUser('Alice PlanOwner', `alice_${Date.now()}_${rand}@smartdine.ai`, 'PassAlice123!');
    const sessAlice = db.createSession(userAlice.id);
    const cookieAlice = `smartdine_session=${sessAlice.id}; smartdine_csrf=${csrf}`;

    const userBob = db.createUser('Bob OptionAdder', `bob_${Date.now()}_${rand}@smartdine.ai`, 'PassBob123!');
    const sessBob = db.createSession(userBob.id);
    const cookieBob = `smartdine_session=${sessBob.id}; smartdine_csrf=${csrf}`;

    const userCharlie = db.createUser('Charlie Voter', `charlie_${Date.now()}_${rand}@smartdine.ai`, 'PassCharlie123!');
    const sessCharlie = db.createSession(userCharlie.id);
    const cookieCharlie = `smartdine_session=${sessCharlie.id}; smartdine_csrf=${csrf}`;

    const userDave = db.createUser('Dave Outsider', `dave_${Date.now()}_${rand}@smartdine.ai`, 'PassDave123!');
    const sessDave = db.createSession(userDave.id);
    const cookieDave = `smartdine_session=${sessDave.id}; smartdine_csrf=${csrf}`;

    const userEve = db.createUser('Eve Admin', `eve_${Date.now()}_${rand}@smartdine.ai`, 'PassAdmin123!');
    userEve.role = 'admin';
    const sessEve = db.createSession(userEve.id);
    const cookieEve = `smartdine_session=${sessEve.id}; smartdine_csrf=${csrf}`;

    const authHeaders = (cookie: string) => ({
      'Content-Type': 'application/json',
      Cookie: cookie,
      'x-csrf-token': csrf
    });

    const restaurants = db.getRestaurants();
    const r1 = restaurants[0];
    const r2 = restaurants[1];
    const r3 = restaurants[2];
    const r4 = restaurants[3];

    // Create a plan owned by Alice with r1 as initial option
    const createRes = await fetch(`${baseUrl}/api/plans`, {
      method: 'POST',
      headers: authHeaders(cookieAlice),
      body: JSON.stringify({
        title: 'Option Removal Test Plan',
        occasion: 'Casual Dining',
        dateTime: new Date(Date.now() + 86400000).toISOString(),
        partySizeEstimate: 4,
        initialRestaurantId: r1.id
      })
    });
    const createData = await createRes.json();
    const plan = createData.plan;
    const planId = plan.id;
    const opt1 = plan.options[0];

    // Bob joins the plan
    const bobJoinRes = await fetch(`${baseUrl}/api/plans/${plan.shareCode}/join`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ dietary: [] })
    });
    const bobJoinData = await bobJoinRes.json();
    const bobMember = bobJoinData.plan.members.find((m: any) => m.userId === userBob.id);
    assert(!!bobMember, 'Bob successfully joined the plan as member');

    // Charlie joins the plan
    await fetch(`${baseUrl}/api/plans/${plan.shareCode}/join`, {
      method: 'POST',
      headers: authHeaders(cookieCharlie),
      body: JSON.stringify({ dietary: [] })
    });

    // Bob adds option r2
    const bobAddRes = await fetch(`${baseUrl}/api/plans/${planId}/options`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({
        memberId: bobMember.memberId,
        restaurantId: r2.id,
        note: 'Best pasta here!'
      })
    });
    const bobAddData = await bobAddRes.json();
    const opt2 = bobAddData.option;
    assert(bobAddRes.status === 201 && !!opt2.optionId, 'Bob added option r2 successfully');

    // Alice adds option r3
    const aliceAddRes = await fetch(`${baseUrl}/api/plans/${planId}/options`, {
      method: 'POST',
      headers: authHeaders(cookieAlice),
      body: JSON.stringify({
        restaurantId: r3.id,
        note: 'Great desserts'
      })
    });
    const aliceAddData = await aliceAddRes.json();
    const opt3 = aliceAddData.option;

    // -----------------------------------------------------------------
    // TEST 1: PERMISSIONS & AUTHORIZATION
    // -----------------------------------------------------------------
    console.log('\n1. Permission Enforcement:');

    // 1a. Outsider (Dave) tries to remove an option -> 404
    const outsiderRemoveRes = await fetch(`${baseUrl}/api/plans/${planId}/options/${opt2.optionId}`, {
      method: 'DELETE',
      headers: authHeaders(cookieDave)
    });
    assert(outsiderRemoveRes.status === 404, 'Non-member Dave receives 404 when trying to remove an option');

    // 1b. Charlie (Member who didn\'t add opt2) tries to remove opt2 -> 403 Forbidden
    const charlieRemoveRes = await fetch(`${baseUrl}/api/plans/${planId}/options/${opt2.optionId}`, {
      method: 'DELETE',
      headers: authHeaders(cookieCharlie)
    });
    assert(charlieRemoveRes.status === 403, 'Charlie cannot remove an option added by Bob (HTTP 403 Forbidden)');

    // 1c. Bob removes his own added option opt2 -> 200 OK
    const bobRemoveOwnRes = await fetch(`${baseUrl}/api/plans/${planId}/options/${opt2.optionId}`, {
      method: 'DELETE',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ removalReason: 'Changed my mind' })
    });
    assert(bobRemoveOwnRes.status === 200, 'Bob can remove his own added option (HTTP 200 OK)');
    const bobRemoveOwnData = await bobRemoveOwnRes.json();
    assert(bobRemoveOwnData.success === true, 'Response confirms option removal success');

    // Check that GET /api/plans/:id excludes opt2 from active options
    const planAfterRemoveRes = await fetch(`${baseUrl}/api/plans/${planId}`, {
      headers: authHeaders(cookieAlice)
    });
    const planAfterRemoveData = await planAfterRemoveRes.json();
    assert(
      !planAfterRemoveData.plan.options.some((o: any) => o.optionId === opt2.optionId),
      'Removed option is excluded from plan.options in standard read query'
    );
    assert(
      planAfterRemoveData.plan.removedOptions?.some((o: any) => o.optionId === opt2.optionId),
      'Removed option is preserved in plan.removedOptions for undo and owner restore'
    );

    // -----------------------------------------------------------------
    // TEST 2: UNDO / RESTORE WITHIN 30 SECONDS
    // -----------------------------------------------------------------
    console.log('\n2. 30-Second Restore / Undo:');

    // Bob restores his own removed option opt2
    const restoreRes = await fetch(`${baseUrl}/api/plans/${planId}/options/${opt2.optionId}/restore`, {
      method: 'POST',
      headers: authHeaders(cookieBob)
    });
    assert(restoreRes.status === 200, 'Bob can restore his removed option within 30 seconds');
    const restoreData = await restoreRes.json();
    assert(
      restoreData.plan.options.some((o: any) => o.optionId === opt2.optionId),
      'Restored option is back in active plan.options'
    );

    // Re-adding the same restaurant restores instead of duplicating
    // Let's remove opt2 again
    await fetch(`${baseUrl}/api/plans/${planId}/options/${opt2.optionId}`, {
      method: 'DELETE',
      headers: authHeaders(cookieBob)
    });

    // Bob re-adds restaurant r2
    const reAddRes = await fetch(`${baseUrl}/api/plans/${planId}/options`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({
        memberId: bobMember.memberId,
        restaurantId: r2.id
      })
    });
    const reAddData = await reAddRes.json();
    assert(reAddRes.status === 201, 'Re-adding same restaurant succeeds');
    assert(reAddData.option.optionId === opt2.optionId, 'Re-adding restores previous option instead of creating duplicate ID');

    // -----------------------------------------------------------------
    // TEST 3: OWNER CAN REMOVE ANY OPTION & AUDIT LOGGING
    // -----------------------------------------------------------------
    console.log('\n3. Owner Permissions & Audit Logs:');

    // Alice (Owner) removes Bob's option opt2
    const aliceRemoveBobOptRes = await fetch(`${baseUrl}/api/plans/${planId}/options/${opt2.optionId}`, {
      method: 'DELETE',
      headers: authHeaders(cookieAlice),
      body: JSON.stringify({ removalReason: 'Organizer decided to trim list' })
    });
    assert(aliceRemoveBobOptRes.status === 200, 'Plan owner Alice can remove any option (including Bob\'s)');

    // Verify audit log entry exists
    const { logs: auditLogs } = db.getAuditLogs({ action: 'group_plan_option_removed' });
    const matchAudit = auditLogs.find((l) => l.entityId === opt2.optionId);
    assert(!!matchAudit, 'Audit log created for option removal with actor and entity IDs');
    assert(matchAudit?.actorId === userAlice.id, 'Audit log correctly attributes removal to Alice');

    // Admin can also remove options
    const adminRemoveRes = await fetch(`${baseUrl}/api/plans/${planId}/options/${opt3.optionId}`, {
      method: 'DELETE',
      headers: authHeaders(cookieEve),
      body: JSON.stringify({ removalReason: 'Admin moderation cleanup' })
    });
    assert(adminRemoveRes.status === 200, 'Admin can remove options for moderation');

    // -----------------------------------------------------------------
    // TEST 4: VOTES EXCLUSION FROM TALLY & LEADER CALCULATION
    // -----------------------------------------------------------------
    console.log('\n4. Votes Exclusion from Tally:');

    // Add option r4
    const addR4Res = await fetch(`${baseUrl}/api/plans/${planId}/options`, {
      method: 'POST',
      headers: authHeaders(cookieAlice),
      body: JSON.stringify({ restaurantId: r4.id })
    });
    const opt4 = (await addR4Res.json()).option;

    // Bob & Charlie vote 'yes' on opt4 (opt4 gets score +4)
    await fetch(`${baseUrl}/api/plans/${planId}/votes`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ optionId: opt4.optionId, value: 'yes' })
    });
    await fetch(`${baseUrl}/api/plans/${planId}/votes`, {
      method: 'POST',
      headers: authHeaders(cookieCharlie),
      body: JSON.stringify({ optionId: opt4.optionId, value: 'yes' })
    });

    // Check tally before removal: opt4 should have 2 yes votes and lead
    let planData = await (await fetch(`${baseUrl}/api/plans/${planId}`, { headers: authHeaders(cookieAlice) })).json();
    let tally = groupPlanService.getVotesTally(planData.plan);
    assert(tally[opt4.optionId]?.yes === 2 && tally[opt4.optionId]?.score === 4, 'Option opt4 has 2 yes votes (+4 score)');

    // Remove opt4
    await fetch(`${baseUrl}/api/plans/${planId}/options/${opt4.optionId}`, {
      method: 'DELETE',
      headers: authHeaders(cookieAlice)
    });

    // Check tally after removal: opt4 should NOT exist in tally or leader calculation
    planData = await (await fetch(`${baseUrl}/api/plans/${planId}`, { headers: authHeaders(cookieAlice) })).json();
    tally = groupPlanService.getVotesTally(planData.plan);
    assert(!tally[opt4.optionId], 'Removed option opt4 is strictly excluded from active votes tally');

    // Restore opt4 -> votes should return
    await fetch(`${baseUrl}/api/plans/${planId}/options/${opt4.optionId}/restore`, {
      method: 'POST',
      headers: authHeaders(cookieAlice)
    });
    planData = await (await fetch(`${baseUrl}/api/plans/${planId}`, { headers: authHeaders(cookieAlice) })).json();
    tally = groupPlanService.getVotesTally(planData.plan);
    assert(tally[opt4.optionId]?.yes === 2, 'Restoring option brings back its stored votes in tally');

    // -----------------------------------------------------------------
    // TEST 5: STATUS RULES: 'decided' AND 'booked'
    // -----------------------------------------------------------------
    console.log('\n5. Status Rules (Decided & Booked):');

    // Lock decision on opt4 -> plan becomes 'decided'
    await fetch(`${baseUrl}/api/plans/${planId}/finalize`, {
      method: 'POST',
      headers: authHeaders(cookieAlice),
      body: JSON.stringify({ optionId: opt4.optionId })
    });

    planData = await (await fetch(`${baseUrl}/api/plans/${planId}`, { headers: authHeaders(cookieAlice) })).json();
    assert(planData.plan.status === 'decided' && planData.plan.decidedOptionId === opt4.optionId, 'Plan status is "decided" on opt4');

    // Attempt to remove chosen option opt4 without confirmResetDecided -> requires confirmation (400)
    const unconfirmedRemoveRes = await fetch(`${baseUrl}/api/plans/${planId}/options/${opt4.optionId}`, {
      method: 'DELETE',
      headers: authHeaders(cookieAlice),
      body: JSON.stringify({ confirmResetDecided: false })
    });
    const unconfirmedErr = await unconfirmedRemoveRes.json();
    assert(
      unconfirmedRemoveRes.status === 400 && unconfirmedErr.code === 'CONFIRM_RESET_DECIDED',
      'Removing chosen option without confirmation returns 400 CONFIRM_RESET_DECIDED'
    );

    // Confirm removal of chosen option -> resets plan back to 'voting' and clears decidedOptionId
    const confirmedRemoveRes = await fetch(`${baseUrl}/api/plans/${planId}/options/${opt4.optionId}`, {
      method: 'DELETE',
      headers: authHeaders(cookieAlice),
      body: JSON.stringify({ confirmResetDecided: true })
    });
    assert(confirmedRemoveRes.status === 200, 'Confirmed removal of chosen option succeeds');
    const confirmedRemoveData = await confirmedRemoveRes.json();
    assert(
      confirmedRemoveData.plan.status === 'voting' && !confirmedRemoveData.plan.decidedOptionId,
      'Plan status reverts to "voting" and decidedOptionId is cleared'
    );

    // Re-lock on opt1, then record booking -> plan becomes 'booked'
    await fetch(`${baseUrl}/api/plans/${planId}/finalize`, {
      method: 'POST',
      headers: authHeaders(cookieAlice),
      body: JSON.stringify({ optionId: opt1.optionId })
    });

    await fetch(`${baseUrl}/api/plans/${planId}/booked`, {
      method: 'POST',
      headers: authHeaders(cookieAlice),
      body: JSON.stringify({ reservationId: 'res-test-12345' })
    });

    planData = await (await fetch(`${baseUrl}/api/plans/${planId}`, { headers: authHeaders(cookieAlice) })).json();
    assert(planData.plan.status === 'booked', 'Plan status is "booked"');

    // Attempt to remove booked restaurant opt1 -> blocked
    const bookedRemoveRes = await fetch(`${baseUrl}/api/plans/${planId}/options/${opt1.optionId}`, {
      method: 'DELETE',
      headers: authHeaders(cookieAlice)
    });
    const bookedErr = await bookedRemoveRes.json();
    assert(
      bookedRemoveRes.status === 400 && bookedErr.code === 'BOOKED_OPTION_LOCKED',
      'Removing booked restaurant is strictly blocked with code BOOKED_OPTION_LOCKED'
    );

    // -----------------------------------------------------------------
    // TEST 6: "HIDE FOR ME" (PERSONAL, NON-DESTRUCTIVE)
    // -----------------------------------------------------------------
    console.log('\n6. "Hide for Me" per Member:');

    // Bob hides opt1 for himself
    const hideRes = await fetch(`${baseUrl}/api/plans/${planId}/options/${opt1.optionId}/hide`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ memberId: bobMember.memberId })
    });
    assert(hideRes.status === 200, 'Bob can hide an option for himself (HTTP 200)');
    const hideData = await hideRes.json();
    assert(hideData.hiddenOptionIds.includes(opt1.optionId), 'opt1 is in Bob\'s hiddenOptionIds');

    // Alice checks the plan: opt1 is NOT hidden for Alice
    const aliceView = await (await fetch(`${baseUrl}/api/plans/${planId}`, { headers: authHeaders(cookieAlice) })).json();
    const aliceHidden = (aliceView.plan.hiddenOptions || []).filter((h: any) => h.memberId === `mem-${userAlice.id}`);
    assert(aliceHidden.length === 0, 'Hiding for Bob does NOT affect what Alice sees');

    // Bob unhides opt1
    const unhideRes = await fetch(`${baseUrl}/api/plans/${planId}/options/${opt1.optionId}/unhide`, {
      method: 'POST',
      headers: authHeaders(cookieBob),
      body: JSON.stringify({ memberId: bobMember.memberId })
    });
    assert(unhideRes.status === 200, 'Bob can unhide the option (HTTP 200)');
    const unhideData = await unhideRes.json();
    assert(!unhideData.hiddenOptionIds.includes(opt1.optionId), 'opt1 is removed from hiddenOptionIds');

    // -----------------------------------------------------------------
    // TEST 7: GUEST USER PERMISSION RESTRICTIONS
    // -----------------------------------------------------------------
    console.log('\n7. Guest User Permissions:');

    // An unauthenticated guest joins with guestName 'Guest Gita'
    const guestJoinRes = await fetch(`${baseUrl}/api/plans/${plan.shareCode}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guestName: 'Guest Gita', dietary: [] })
    });
    const guestJoinData = await guestJoinRes.json();
    const guestMember = guestJoinData.plan.members.find((m: any) => m.guestName === 'Guest Gita');
    assert(!!guestMember, 'Guest Gita joined the plan without account');

    // Guest Gita tries to remove opt1 (added by Alice) -> 403 Forbidden
    const guestRemoveAliceOptRes = await fetch(`${baseUrl}/api/plans/${planId}/options/${opt1.optionId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ memberId: guestMember.memberId })
    });
    assert(guestRemoveAliceOptRes.status === 403, 'Guest Gita cannot remove options added by others (HTTP 403)');

  } finally {
    server.close();
  }

  console.log('\n------------------------------------------------------');
  console.log(`Group Plan Option Removal Results: ${passed} passed, ${failed} failed`);
  console.log('------------------------------------------------------\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runGroupPlanOptionRemovalTests().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
