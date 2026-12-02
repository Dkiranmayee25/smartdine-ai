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

async function runGroupPlanTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Group Plans & Real-Time Decision Tests ');
  console.log('======================================================\n');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Setup test users
    const csrf = 'test_csrf_token_12345';
    const rand = Math.random().toString(36).substring(2, 8);
    const userA = db.createUser('Alice Organizer', `plana_${Date.now()}_${rand}@smartdine.ai`, 'SecurePass!123');
    const sessA = db.createSession(userA.id);
    const cookieA = `smartdine_session=${sessA.id}; smartdine_csrf=${csrf}`;

    const userB = db.createUser('Bob Diner', `planb_${Date.now()}_${rand}@smartdine.ai`, 'SecurePass!123');
    const sessB = db.createSession(userB.id);
    const cookieB = `smartdine_session=${sessB.id}; smartdine_csrf=${csrf}`;

    const userC = db.createUser('Charlie Outsider', `planc_${Date.now()}_${rand}@smartdine.ai`, 'SecurePass!123');
    const sessC = db.createSession(userC.id);
    const cookieC = `smartdine_session=${sessC.id}; smartdine_csrf=${csrf}`;

    const authHeaders = (cookie: string) => ({
      'Content-Type': 'application/json',
      Cookie: cookie,
      'x-csrf-token': csrf
    });

    const restaurants = db.getRestaurants();
    const r1 = restaurants[0];
    const r2 = restaurants[1];
    const r3 = restaurants[2];

    // ----------------------------------------------------
    // 1. PLAN CREATION & UNGUESSABLE 128-BIT SHARE CODE
    // ----------------------------------------------------
    console.log('1. Plan Creation & 128-bit Unguessable Code:');
    const createRes = await fetch(`${baseUrl}/api/plans`, {
      method: 'POST',
      headers: authHeaders(cookieA),
      body: JSON.stringify({
        title: 'Friday Team Celebration',
        occasion: 'Team Lunch',
        dateTime: new Date(Date.now() + 86400000).toISOString(),
        partySizeEstimate: 6,
        initialRestaurantId: r1.id,
        dietary: ['pureVeg'],
        budget: 'moderate'
      })
    });

    assert(createRes.status === 201, 'POST /api/plans returns HTTP 201');
    const createData = await createRes.json();
    const plan = createData.plan;
    assert(!!plan.id, 'Plan has generated ID');
    assert(plan.ownerId === userA.id, 'Plan owner matches Alice');
    assert(plan.shareCode && plan.shareCode.length === 32, 'Share code is 128-bit hex (32 characters)');
    assert(plan.options.length === 1 && plan.options[0].restaurantId === r1.id, 'Initial restaurant option attached');
    assert(plan.status === 'voting', 'Plan status starts in "voting" state');

    // ----------------------------------------------------
    // 2. ACCESS CONTROL & PRIVACY
    // ----------------------------------------------------
    console.log('\n2. Access Control & Authorization Checks:');
    // Non-member without shareCode gets 404
    const outsiderRes = await fetch(`${baseUrl}/api/plans/${plan.id}`, {
      headers: authHeaders(cookieC)
    });
    assert(outsiderRes.status === 404, 'Outsider non-member receives HTTP 404 when querying plan directly');

    // Fetch plan via shareCode works for anyone with the link
    const previewRes = await fetch(`${baseUrl}/api/plans/code/${plan.shareCode}`);
    assert(previewRes.status === 200, 'Anyone with valid shareCode can fetch plan preview (HTTP 200)');
    const previewData = await previewRes.json();
    assert(previewData.plan.id === plan.id, 'Preview matches created plan');

    // ----------------------------------------------------
    // 3. MEMBER & GUEST JOIN FLOW
    // ----------------------------------------------------
    console.log('\n3. Joining Plan (Registered User & Guest Diner):');
    // Bob joins with dietary restriction 'jain' and budget 'budget'
    const joinBobRes = await fetch(`${baseUrl}/api/plans/${plan.shareCode}/join`, {
      method: 'POST',
      headers: authHeaders(cookieB),
      body: JSON.stringify({
        dietary: ['jain'],
        budget: 'budget'
      })
    });
    assert(joinBobRes.status === 200, 'Registered user Bob joins plan successfully (HTTP 200)');
    const bobPlan = (await joinBobRes.json()).plan;
    assert(bobPlan.members.some((m: any) => m.userId === userB.id), 'Bob is now in members list');

    // Guest joins without account
    const guestJoinRes = await fetch(`${baseUrl}/api/plans/${plan.shareCode}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guestName: 'Dave (Guest)',
        dietary: ['halal'],
        budget: 'moderate'
      })
    });
    assert(guestJoinRes.status === 200, 'Guest diner joins plan with just a name (HTTP 200)');
    const guestJoinData = await guestJoinRes.json();
    const guestMember = guestJoinData.member;
    const guestToken = guestJoinData.guestToken;
    assert(!!guestToken, 'Guest receives short-lived guestToken');

    // Guest accesses plan with token
    const guestPlanRes = await fetch(`${baseUrl}/api/plans/${plan.id}?guestToken=${guestToken}`);
    assert(guestPlanRes.status === 200, 'Guest accesses plan using guestToken (HTTP 200)');

    // ----------------------------------------------------
    // 4. CONSTRAINT INTERSECTION (STRICTEST DIETARY WINS)
    // ----------------------------------------------------
    console.log('\n4. Constraint Intersection (Dietary Union & Budget Median):');
    const updatedPlan = guestJoinData.plan;
    // Alice had 'pureVeg', Bob had 'jain', Dave had 'halal'
    assert(
      updatedPlan.constraints.dietaryNeeds.includes('pureVeg') &&
      updatedPlan.constraints.dietaryNeeds.includes('jain') &&
      updatedPlan.constraints.dietaryNeeds.includes('halal'),
      'Combined constraints include all member dietary needs (strictest wins)'
    );

    // ----------------------------------------------------
    // 5. ADDING OPTIONS & AI AUTO-SUGGESTION
    // ----------------------------------------------------
    console.log('\n5. Adding Options & AI Suggestions:');
    // Bob adds option r2
    const addOptRes = await fetch(`${baseUrl}/api/plans/${plan.id}/options`, {
      method: 'POST',
      headers: authHeaders(cookieB),
      body: JSON.stringify({
        restaurantId: r2.id,
        note: 'Great desserts and outdoor seating!'
      })
    });
    assert(addOptRes.status === 201, 'Member Bob adds second restaurant option (HTTP 201)');
    const opt2 = (await addOptRes.json()).option;

    // AI suggests options based on group constraints
    const suggestRes = await fetch(`${baseUrl}/api/plans/${plan.id}/options/suggest`, {
      method: 'POST',
      headers: authHeaders(cookieA)
    });
    assert(suggestRes.status === 200, 'AI auto-suggests options for group constraints (HTTP 200)');
    const suggestions = (await suggestRes.json()).suggestions;
    assert(suggestions.length > 0, 'Returns AI generated suggestions');
    assert(!!suggestions[0].suggestedReason, 'AI suggestion provides plain human reason explaining fit');

    // Duplicate restaurant rejected
    const dupRes = await fetch(`${baseUrl}/api/plans/${plan.id}/options`, {
      method: 'POST',
      headers: authHeaders(cookieB),
      body: JSON.stringify({ restaurantId: r2.id })
    });
    assert(dupRes.status === 400, 'Duplicate restaurant option is rejected with HTTP 400');

    // ----------------------------------------------------
    // 6. VOTE INTEGRITY & CHANGEABLE VOTES
    // ----------------------------------------------------
    console.log('\n6. Vote Integrity (One Vote Per Member, Changeable):');
    // Alice votes 'yes' on r1
    const vote1Res = await fetch(`${baseUrl}/api/plans/${plan.id}/votes`, {
      method: 'POST',
      headers: authHeaders(cookieA),
      body: JSON.stringify({
        optionId: plan.options[0].optionId,
        value: 'yes'
      })
    });
    assert(vote1Res.status === 200, 'Alice casts "yes" vote (HTTP 200)');

    // Alice changes vote to 'no'
    const vote1ChangeRes = await fetch(`${baseUrl}/api/plans/${plan.id}/votes`, {
      method: 'POST',
      headers: authHeaders(cookieA),
      body: JSON.stringify({
        optionId: plan.options[0].optionId,
        value: 'no'
      })
    });
    assert(vote1ChangeRes.status === 200, 'Alice successfully changes vote to "no"');

    // Check tally
    const currentPlan = groupPlanService.getPlanById(plan.id);
    const tally = groupPlanService.getVotesTally(currentPlan!);
    assert(tally[plan.options[0].optionId].no === 1, 'Tally shows exactly 1 "no" vote');
    assert(tally[plan.options[0].optionId].yes === 0, 'Previous "yes" vote was replaced, not duplicated');

    // Guest votes on option 2
    const guestVoteRes = await fetch(`${baseUrl}/api/plans/${plan.id}/votes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        memberId: guestMember.memberId,
        optionId: opt2.optionId,
        value: 'yes'
      })
    });
    assert(guestVoteRes.status === 200, 'Guest casts vote using memberId (HTTP 200)');

    // ----------------------------------------------------
    // 7. CHAT MESSAGES
    // ----------------------------------------------------
    console.log('\n7. Real-Time Group Chat & Moderation:');
    const msgRes = await fetch(`${baseUrl}/api/plans/${plan.id}/messages`, {
      method: 'POST',
      headers: authHeaders(cookieB),
      body: JSON.stringify({ text: 'Count me in! Looks awesome.' })
    });
    assert(msgRes.status === 201, 'Member sends chat message (HTTP 201)');

    // Empty message rejected
    const emptyMsgRes = await fetch(`${baseUrl}/api/plans/${plan.id}/messages`, {
      method: 'POST',
      headers: authHeaders(cookieB),
      body: JSON.stringify({ text: '   ' })
    });
    assert(emptyMsgRes.status === 400, 'Empty chat message rejected with HTTP 400');

    // ----------------------------------------------------
    // 8. DECISION LOCKING & NON-OWNER RESTRICTION
    // ----------------------------------------------------
    console.log('\n8. Finalizing Decision (Owner Only):');
    // Bob (non-owner) tries to finalize
    const nonOwnerFinalize = await fetch(`${baseUrl}/api/plans/${plan.id}/finalize`, {
      method: 'POST',
      headers: authHeaders(cookieB),
      body: JSON.stringify({ optionId: opt2.optionId })
    });
    assert(nonOwnerFinalize.status === 403, 'Non-owner finalizing decision is rejected with HTTP 403');

    // Alice (owner) finalizes option 2
    const ownerFinalize = await fetch(`${baseUrl}/api/plans/${plan.id}/finalize`, {
      method: 'POST',
      headers: authHeaders(cookieA),
      body: JSON.stringify({ optionId: opt2.optionId })
    });
    assert(ownerFinalize.status === 200, 'Owner locks and finalizes decision (HTTP 200)');
    const finalizedPlan = (await ownerFinalize.json()).plan;
    assert(finalizedPlan.status === 'decided', 'Plan status updated to "decided"');
    assert(finalizedPlan.decidedOptionId === opt2.optionId, 'Plan records selected option ID');

    // ----------------------------------------------------
    // 9. TABLE BOOKING RECORDING & CALENDAR .ICS EXPORT
    // ----------------------------------------------------
    console.log('\n9. Table Booking Integration & iCalendar (.ics) Export:');
    const bookedRes = await fetch(`${baseUrl}/api/plans/${plan.id}/booked`, {
      method: 'POST',
      headers: authHeaders(cookieA),
      body: JSON.stringify({ reservationId: 'res-test-999' })
    });
    assert(bookedRes.status === 200, 'Owner records confirmed reservation (HTTP 200)');
    const bookedPlan = (await bookedRes.json()).plan;
    assert(bookedPlan.status === 'booked', 'Plan status transitions to "booked"');

    // Calendar .ics download
    const calRes = await fetch(`${baseUrl}/api/plans/${plan.id}/calendar.ics`);
    assert(calRes.status === 200, 'GET /api/plans/:id/calendar.ics returns HTTP 200');
    assert((calRes.headers.get('content-type') || '').includes('text/calendar'), 'Content-Type is text/calendar');
    const icsText = await calRes.text();
    assert(icsText.includes('BEGIN:VCALENDAR') && icsText.includes('END:VCALENDAR'), 'Output is standard RFC 5545 iCalendar');
    assert(icsText.includes(plan.title), 'Calendar invite includes plan title');
    assert(icsText.includes('DTSTART:'), 'Calendar invite includes DTSTART timestamp');

    // ----------------------------------------------------
    // 10. PLAN EXPIRY
    // ----------------------------------------------------
    console.log('\n10. Plan Expiry Handling:');
    const expiredPlan = groupPlanService.createPlan({
      ownerId: userA.id,
      ownerName: userA.name,
      title: 'Old Dinner',
      dateTime: new Date(Date.now() - 10 * 86400000).toISOString()
    });
    // Manually force expiresAt to the past
    expiredPlan.expiresAt = new Date(Date.now() - 3600000).toISOString();
    const fetchedExpired = groupPlanService.getPlanByCode(expiredPlan.shareCode);
    assert(fetchedExpired?.status === 'cancelled', 'Expired plan automatically transitions to "cancelled"');

  } finally {
    server.close();
  }

  console.log(`\n======================================================`);
  console.log(`  Group Plan Tests Complete: ${passed} Passed, ${failed} Failed`);
  console.log(`======================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runGroupPlanTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
