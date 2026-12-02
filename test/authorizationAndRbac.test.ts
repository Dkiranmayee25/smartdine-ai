process.env.NODE_ENV = 'test';

import assert from 'node:assert';
import http from 'node:http';
import { app } from '../server.js';
import { db } from '../src/server/db.js';
import { can } from '../src/server/auth/permissions.js';

let server: http.Server;
let baseUrl: string;
let passed = 0;
let failed = 0;

function it(desc: string, fn: () => void | Promise<void>) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed++;
      console.log(`  ✓ ${desc}`);
    })
    .catch((err) => {
      failed++;
      console.error(`  ✗ ${desc}`);
      console.error(err);
    });
}

async function startTestServer(): Promise<void> {
  return new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as any;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
}

async function runAuthorizationTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Authorization & RBAC Tests (Phase B)');
  console.log('======================================================\n');

  await startTestServer();

  try {
    const ts = Date.now();
    // -------------------------------------------------------------
    // SETUP TEST ACTORS
    // -------------------------------------------------------------
    const adminUser = db.getUserByEmail('admin@smartdine.ai')!;
    const adminSession = db.createSession(adminUser.id);

    // Create User A
    const userA = db.createUser('Alice Diner', `alice_${ts}@smartdine.ai`, 'Password123#');
    userA.isEmailVerified = true;
    const sessionA = db.createSession(userA.id);

    // Create User B
    const userB = db.createUser('Bob Diner', `bob_${ts}@smartdine.ai`, 'Password123#');
    userB.isEmailVerified = true;
    const sessionB = db.createSession(userB.id);

    const testRestaurant = db.getRestaurants()[0];

    // -------------------------------------------------------------
    // TEST SECTION 1: CENTRAL PERMISSION MAP (can())
    // -------------------------------------------------------------
    console.log('1. Central Permission Map (`can()`):');

    await it('Guest can access public AI chat and read reviews', () => {
      assert.strictEqual(can(null, 'ai:chat'), true);
      assert.strictEqual(can(null, 'review:read'), true);
      assert.strictEqual(can(null, 'reservation:create'), false);
      assert.strictEqual(can(null, 'review:create'), false);
    });

    await it('Unverified user cannot create table reservations', () => {
      const unverified = { id: 'u_unv', email: 'unv@test.com', role: 'user' as const, isEmailVerified: false };
      assert.strictEqual(can(unverified, 'reservation:create'), false);
      assert.strictEqual(can(unverified, 'review:create'), false);
    });

    await it('Verified diner can create reservations and reviews', () => {
      const verified = { id: 'u_ver', email: 'ver@test.com', role: 'user' as const, isEmailVerified: true };
      assert.strictEqual(can(verified, 'reservation:create'), true);
      assert.strictEqual(can(verified, 'review:create'), true);
    });

    await it('Diner can only read/cancel/edit their own resources', () => {
      const userContext = { id: 'user_123', email: 'user@test.com', role: 'user' as const };
      const ownRes = { reservationId: 'res_1', userId: 'user_123', restaurantId: 'rest_1' };
      const otherRes = { reservationId: 'res_2', userId: 'user_456', restaurantId: 'rest_1' };

      assert.strictEqual(can(userContext, 'reservation:read', ownRes), true);
      assert.strictEqual(can(userContext, 'reservation:read', otherRes), false);
      assert.strictEqual(can(userContext, 'reservation:cancel', ownRes), true);
      assert.strictEqual(can(userContext, 'reservation:cancel', otherRes), false);
    });

    await it('Restaurant owner can manage their venue and reservations, but not others', () => {
      const ownerContext = {
        id: 'owner_1',
        email: 'owner@test.com',
        role: 'restaurant_owner' as const,
        claimedRestaurantId: 'rest_claimed'
      };

      const bookingAtVenue = { reservationId: 'res_3', userId: 'diner_99', restaurantId: 'rest_claimed' };
      const bookingAtOtherVenue = { reservationId: 'res_4', userId: 'diner_99', restaurantId: 'rest_other' };

      assert.strictEqual(can(ownerContext, 'restaurant:edit', { id: 'rest_claimed' }), true);
      assert.strictEqual(can(ownerContext, 'restaurant:edit', { id: 'rest_other' }), false);
      assert.strictEqual(can(ownerContext, 'reservation:read', bookingAtVenue), true);
      assert.strictEqual(can(ownerContext, 'reservation:read', bookingAtOtherVenue), false);
      assert.strictEqual(can(ownerContext, 'reservation:update_status', bookingAtVenue), true);
      assert.strictEqual(can(ownerContext, 'reservation:update_status', bookingAtOtherVenue), false);
      assert.strictEqual(can(ownerContext, 'admin:access'), false);
    });

    await it('Admin can perform all operations globally', () => {
      const adminContext = { id: 'admin_1', email: 'admin@smartdine.ai', role: 'admin' as const };
      assert.strictEqual(can(adminContext, 'admin:access'), true);
      assert.strictEqual(can(adminContext, 'restaurant:claim_approve'), true);
      assert.strictEqual(can(adminContext, 'restaurant:edit', { id: 'any_restaurant' }), true);
      assert.strictEqual(can(adminContext, 'reservation:read', { userId: 'anyone' }), true);
    });

    // -------------------------------------------------------------
    // TEST SECTION 2: UNAUTHENTICATED GUEST ROUTE PROTECTION (401)
    // -------------------------------------------------------------
    console.log('\n2. Guest Route Protection (HTTP 401):');

    await it('GET /api/reservations returns 401 for anonymous caller', async () => {
      const res = await fetch(`${baseUrl}/api/reservations`);
      assert.strictEqual(res.status, 401);
    });

    await it('GET /api/reservations/:id returns 401 for anonymous caller', async () => {
      const res = await fetch(`${baseUrl}/api/reservations/res_any`);
      assert.strictEqual(res.status, 401);
    });

    await it('GET /api/favourites returns 401 for anonymous caller', async () => {
      const res = await fetch(`${baseUrl}/api/favourites`);
      assert.strictEqual(res.status, 401);
    });

    await it('GET /api/preferences returns 401 for anonymous caller', async () => {
      const res = await fetch(`${baseUrl}/api/preferences`);
      assert.strictEqual(res.status, 401);
    });

    await it('GET /api/owner/restaurant returns 401 for anonymous caller', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurant`);
      assert.strictEqual(res.status, 401);
    });

    await it('GET /api/admin/overview returns 401 for anonymous caller', async () => {
      const res = await fetch(`${baseUrl}/api/admin/overview`);
      assert.strictEqual(res.status, 401);
    });

    // -------------------------------------------------------------
    // TEST SECTION 3: ROLE-BASED ACCESS CONTROL (HTTP 403)
    // -------------------------------------------------------------
    console.log('\n3. Role-Based Access Control (HTTP 403 for Insufficient Role):');

    await it('Regular user receives 403 Forbidden on /api/admin/overview', async () => {
      const res = await fetch(`${baseUrl}/api/admin/overview`, {
        headers: { Authorization: `Bearer ${sessionA.id}` }
      });
      assert.strictEqual(res.status, 403);
    });

    await it('Regular user receives 403 Forbidden on /api/admin/claims', async () => {
      const res = await fetch(`${baseUrl}/api/admin/claims`, {
        headers: { Authorization: `Bearer ${sessionA.id}` }
      });
      assert.strictEqual(res.status, 403);
    });

    await it('Regular user receives 403 Forbidden on /api/owner/restaurant (not an owner)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurant`, {
        headers: { Authorization: `Bearer ${sessionA.id}` }
      });
      assert.strictEqual(res.status, 403);
    });

    await it('Regular user receives 403 Forbidden on /api/owner/reservations', async () => {
      const res = await fetch(`${baseUrl}/api/owner/reservations`, {
        headers: { Authorization: `Bearer ${sessionA.id}` }
      });
      assert.strictEqual(res.status, 403);
    });

    await it('Regular user receives 403 Forbidden on /api/owner/analytics', async () => {
      const res = await fetch(`${baseUrl}/api/owner/analytics`, {
        headers: { Authorization: `Bearer ${sessionA.id}` }
      });
      assert.strictEqual(res.status, 403);
    });

    // -------------------------------------------------------------
    // TEST SECTION 4: RESOURCE OWNERSHIP & ANTI-ENUMERATION (HTTP 404, NOT 403)
    // -------------------------------------------------------------
    console.log('\n4. Resource Ownership & Anti-Enumeration (HTTP 404, not 403):');

    // Create a reservation for User B
    const reservationB = db.createReservation(userB.id, {
      reservationId: `res_b_${Date.now()}`,
      confirmationCode: `CONF-${Date.now()}`,
      restaurantId: testRestaurant.id,
      restaurantName: testRestaurant.name,
      date: '2026-11-15',
      timeSlot: '19:30',
      partySize: 2,
      guestName: userB.name,
      guestEmail: userB.email,
      guestPhone: '9876543210',
      seatingPreference: 'Indoor',
      status: 'confirmed',
      bookedAt: new Date().toISOString(),
      tableNumber: 'T-14',
      instructions: 'Please arrive 10 min early'
    });

    await it('User B can view their own reservation (HTTP 200)', async () => {
      const res = await fetch(`${baseUrl}/api/reservations/${reservationB.reservationId}`, {
        headers: { Authorization: `Bearer ${sessionB.id}` }
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.reservationId, reservationB.reservationId);
    });

    await it('User A receives 404 (NOT 403) when attempting to view User B reservation', async () => {
      const res = await fetch(`${baseUrl}/api/reservations/${reservationB.reservationId}`, {
        headers: { Authorization: `Bearer ${sessionA.id}` }
      });
      assert.strictEqual(res.status, 404, 'Must return 404 to avoid leaking existence of resource');
    });

    await it('User A receives 404 (NOT 403) when attempting to cancel User B reservation', async () => {
      const res = await fetch(`${baseUrl}/api/reservations/${reservationB.reservationId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${sessionA.id}` }
      });
      assert.strictEqual(res.status, 404, 'Must return 404 on cancel attempt of another user resource');
    });

    // Create a review for User B
    const reviewBResult = db.addOrUpdateReview(testRestaurant.id, userB.id, userB.name, {
      rating: 5,
      comment: 'Authentic flavors and exemplary hospitality by Bob.'
    });
    const reviewBId = reviewBResult.review.id;

    await it('User A receives 404 (NOT 403) when attempting to edit User B review', async () => {
      const res = await fetch(`${baseUrl}/api/restaurants/${testRestaurant.id}/reviews/${reviewBId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionA.id}`
        },
        body: JSON.stringify({ rating: 1, comment: 'Hacked by User A' })
      });
      assert.strictEqual(res.status, 404, 'Must return 404 on review edit attempt by another user');
    });

    await it('User A receives 404 (NOT 403) when attempting to delete User B review', async () => {
      const res = await fetch(`${baseUrl}/api/restaurants/${testRestaurant.id}/reviews/${reviewBId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${sessionA.id}` }
      });
      assert.strictEqual(res.status, 404, 'Must return 404 on review delete attempt by another user');
    });

    // -------------------------------------------------------------
    // TEST SECTION 5: PRIVILEGE ESCALATION PREVENTION
    // -------------------------------------------------------------
    console.log('\n5. Privilege Escalation Prevention:');

    await it('Registration ignores injected role and always defaults to user role', async () => {
      const attackerEmail = `attacker_${Date.now()}@smartdine.ai`;
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Attacker User',
          email: attackerEmail,
          password: 'Password123#',
          role: 'admin' // Attempted privilege escalation
        })
      });
      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.strictEqual(data.user.role, 'user', 'Injected role is ignored; role is strictly user');

      const savedUser = db.getUserByEmail(attackerEmail)!;
      assert.strictEqual(savedUser.role, 'user');
    });

    await it('PUT /api/preferences cannot escalate user role or set claimed restaurant', async () => {
      const res = await fetch(`${baseUrl}/api/preferences`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionA.id}`
        },
        body: JSON.stringify({
          role: 'admin',
          claimedRestaurantId: 'rest-blr-01',
          isEmailVerified: true
        })
      });
      assert.strictEqual(res.status, 200);

      // Verify user A in db was not modified
      const freshUserA = db.getUserById(userA.id)!;
      assert.strictEqual(freshUserA.role, 'user');
      assert.strictEqual(freshUserA.claimedRestaurantId, undefined);
    });

    await it('Regular user cannot call admin role modification endpoint (HTTP 403)', async () => {
      const res = await fetch(`${baseUrl}/api/admin/users/${userA.id}/role`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionA.id}`
        },
        body: JSON.stringify({ role: 'admin' })
      });
      assert.strictEqual(res.status, 403);
    });

    // -------------------------------------------------------------
    // TEST SECTION 6: RESTAURANT CLAIMING & OWNER LIFECYCLE
    // -------------------------------------------------------------
    console.log('\n6. Restaurant Claiming & Owner Workflow:');

    // Ensure testRestaurant has no residual claims from previous runs
    if ((db as any).data.restaurantClaims) {
      (db as any).data.restaurantClaims = (db as any).data.restaurantClaims.filter(
        (c: any) => c.restaurantId !== testRestaurant.id
      );
    }

    // Create a prospective restaurant owner user
    const ownerCandidate = db.createUser('Chef Ramesh', `ramesh_${Date.now()}@smartdine.ai`, 'Password123#');
    ownerCandidate.isEmailVerified = true;
    const ownerCandidateSession = db.createSession(ownerCandidate.id);

    let claimId: string = '';

    await it('Diner can submit a restaurant claim request (HTTP 201)', async () => {
      const res = await fetch(`${baseUrl}/api/restaurants/${testRestaurant.id}/claim`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerCandidateSession.id}`
        },
        body: JSON.stringify({
          proofDetails: 'GSTIN: 29AABCU9603R1ZM, Bangalore Municipal Corporation Food License #4421'
        })
      });
      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.claim.status, 'pending');
      assert.strictEqual(data.claim.restaurantId, testRestaurant.id);
      claimId = data.claim.id;
    });

    await it('Pending claimant is still role: user and cannot access owner portal (HTTP 403)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurant`, {
        headers: { Authorization: `Bearer ${ownerCandidateSession.id}` }
      });
      assert.strictEqual(res.status, 403, 'Pending claimant cannot access owner portal until approved');
    });

    await it('Admin can list submitted claims (HTTP 200)', async () => {
      const res = await fetch(`${baseUrl}/api/admin/claims?status=pending`, {
        headers: { Authorization: `Bearer ${adminSession.id}` }
      });
      assert.strictEqual(res.status, 200);
      const list = await res.json();
      assert(Array.isArray(list));
      assert(list.some((c: any) => c.id === claimId));
    });

    await it('Admin approves the claim, promoting candidate to restaurant_owner (HTTP 200)', async () => {
      const res = await fetch(`${baseUrl}/api/admin/claims/${claimId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminSession.id}` }
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.claim.status, 'approved');

      // Verify DB role promotion
      const promotedUser = db.getUserById(ownerCandidate.id)!;
      assert.strictEqual(promotedUser.role, 'restaurant_owner');
      assert.strictEqual(promotedUser.claimedRestaurantId, testRestaurant.id);
    });

    await it('Newly approved owner can access /api/owner/restaurant (HTTP 200)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurant`, {
        headers: { Authorization: `Bearer ${ownerCandidateSession.id}` }
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.restaurant.id, testRestaurant.id);
      assert(data.claim !== null);
    });

    await it('Owner can update their venue profile, hours, and dishes (HTTP 200)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurant`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerCandidateSession.id}`
        },
        body: JSON.stringify({
          name: `${testRestaurant.name} (Heritage)`,
          tagline: 'Artisanal culinary traditions updated by verified owner',
          popularDishes: ['Signature Truffle Biryani', 'Rose Petal Kulfi']
        })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert(data.restaurant.tagline.includes('Artisanal culinary traditions'));
    });

    await it('Owner can view reservations for their venue (HTTP 200)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/reservations`, {
        headers: { Authorization: `Bearer ${ownerCandidateSession.id}` }
      });
      assert.strictEqual(res.status, 200);
      const list = await res.json();
      assert(Array.isArray(list));
      assert(list.some((r: any) => r.reservationId === reservationB.reservationId));
    });

    await it('Owner can update reservation status for a guest dining at their venue (HTTP 200)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/reservations/${reservationB.reservationId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerCandidateSession.id}`
        },
        body: JSON.stringify({
          status: 'seated',
          notes: 'Seated at VIP Corner Table'
        })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.reservation.status, 'seated');
    });

    await it('Owner can reply to diner reviews on their venue (HTTP 200)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/reviews/${reviewBId}/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerCandidateSession.id}`
        },
        body: JSON.stringify({
          text: 'Thank you Bob for dining with us! We look forward to welcoming you back.'
        })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert(data.review.ownerReply !== undefined);
      assert.strictEqual(data.review.ownerReply.ownerName, 'Chef Ramesh');
    });

    await it('Owner receives analytics for their venue (HTTP 200)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/analytics`, {
        headers: { Authorization: `Bearer ${ownerCandidateSession.id}` }
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.restaurantId, testRestaurant.id);
      assert(data.totalReservations > 0);
      assert(data.reservationsStatusCounts.seated >= 1);
    });

    await it('Owner cannot access admin endpoints (HTTP 403 Forbidden)', async () => {
      const res = await fetch(`${baseUrl}/api/admin/overview`, {
        headers: { Authorization: `Bearer ${ownerCandidateSession.id}` }
      });
      assert.strictEqual(res.status, 403, 'Restaurant owner cannot access admin overview');
    });

    console.log('\n======================================================');
    console.log(`  Authorization Tests Complete: ${passed} Passed, ${failed} Failed`);
    console.log('======================================================\n');

    if (failed > 0) process.exit(1);
    process.exit(0);
  } finally {
    // Clean up test claims and reservations
    if ((db as any).data.restaurantClaims) {
      (db as any).data.restaurantClaims = (db as any).data.restaurantClaims.filter(
        (c: any) => !c.userEmail.includes('@smartdine.ai') || c.userEmail === 'admin@smartdine.ai'
      );
    }
    server.close();
  }
}

runAuthorizationTests().catch((e) => {
  console.error('Fatal authorization test error:', e);
  process.exit(1);
});
