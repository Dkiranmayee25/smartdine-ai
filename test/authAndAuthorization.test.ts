// Set test environment before importing server
process.env.NODE_ENV = 'test';

import http from 'node:http';
import { AddressInfo } from 'node:net';
import { app } from '../server.js';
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

async function runAuthTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Authentication & Authorization Tests  ');
  console.log('======================================================\n');

  // Start test server on ephemeral port (port 0)
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  let sessionUserA = '';
  let sessionUserB = '';

  try {
    // ---------------------------------------------------------
    // TEST 1: Valid login creates a valid session
    // ---------------------------------------------------------
    console.log('1. Valid Login & Secure Session Token Generation:');
    // Seed demo user if not already present
    const demoEmail = 'kiran413kiranmayee@gmail.com';
    const demoPassword = 'password123';

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: demoEmail, password: demoPassword })
    });
    assert(loginRes.status === 200, 'Login endpoint returns HTTP 200 for valid credentials');
    const loginData = await loginRes.json();
    assert(typeof loginData.token === 'string', 'Login returns a token string');
    assert(loginData.token.startsWith('s_sess_'), 'Token is a cryptographically secure session token (starts with s_sess_)');
    assert(!loginData.token.startsWith('usr-'), 'Token is NOT a predictable user-ID');
    assert(loginData.token.length >= 40, 'Token has sufficient cryptographic entropy (length >= 40)');
    assert(loginData.user && loginData.user.email === demoEmail, 'User profile returned with matching email');

    // Verify session validation in DB
    const validated = db.validateSession(loginData.token);
    assert(validated !== null, 'Session token validates successfully in server database');
    assert(validated?.user.id === loginData.user.id, 'Session correctly maps to the authentic user ID');
    assert(validated?.session.isRevoked === false, 'Session is initially active (not revoked)');

    sessionUserA = loginData.token;

    // ---------------------------------------------------------
    // TEST 2: Invalid credentials are rejected
    // ---------------------------------------------------------
    console.log('\n2. Invalid Credentials Rejection:');
    const badPasswordRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: demoEmail, password: 'wrongpassword' })
    });
    assert(badPasswordRes.status === 401, 'Rejects wrong password with HTTP 401');

    const badEmailRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nonexistent@example.com', password: 'password123' })
    });
    assert(badEmailRes.status === 401, 'Rejects nonexistent email with HTTP 401');

    // ---------------------------------------------------------
    // TEST 3: Fabricated user-ID tokens are rejected
    // ---------------------------------------------------------
    console.log('\n3. Fabricated User-ID Bearer Token Rejection:');
    const forgedTokens = [
      'usr-demo-01',
      'demo',
      'usr-attacker',
      'usr-admin',
      'Bearer usr-demo-01',
      'random_fabricated_string'
    ];

    for (const forged of forgedTokens) {
      const forgedRes = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${forged}` }
      });
      assert(
        forgedRes.status === 401,
        `Rejects forged token "${forged.slice(0, 15)}" with HTTP 401`
      );
      assert(db.validateSession(forged) === null, `db.validateSession("${forged.slice(0, 15)}") returns null`);
    }

    // ---------------------------------------------------------
    // TEST 4: Unauthenticated requests cannot access private user data
    // ---------------------------------------------------------
    console.log('\n4. Private Data Protection Against Unauthenticated Access:');
    const protectedEndpoints = [
      { method: 'GET', path: '/api/auth/me' },
      { method: 'GET', path: '/api/preferences' },
      { method: 'PUT', path: '/api/preferences', body: { minRating: 4.8 } },
      { method: 'GET', path: '/api/favourites' },
      { method: 'POST', path: '/api/favourites/toggle', body: { restaurantId: 'rest-blr-01' } },
      { method: 'GET', path: '/api/history' },
      { method: 'DELETE', path: '/api/history' },
      { method: 'POST', path: '/api/restaurants/rest-blr-01/reviews', body: { rating: 5, comment: 'Test review' } },
      { method: 'POST', path: '/api/restaurants/rest-blr-01/dietary-reports', body: { dietaryRequirement: 'pureVeg', experience: 'safe_dedicated_prep' } },
      { method: 'GET', path: '/api/reservations' },
      { method: 'POST', path: '/api/restaurants/rest-blr-01/reservations', body: { date: '2026-10-25', timeSlot: '7:00 PM' } }
    ];

    for (const ep of protectedEndpoints) {
      const res = await fetch(`${baseUrl}${ep.path}`, {
        method: ep.method,
        headers: { 'Content-Type': 'application/json' },
        body: ep.body ? JSON.stringify(ep.body) : undefined
      });
      assert(
        res.status === 401,
        `Unauthenticated ${ep.method} ${ep.path} returns HTTP 401 (Never falls back to demo user)`
      );
    }

    // ---------------------------------------------------------
    // TEST 5: User A cannot read, update, or delete User B's private data
    // ---------------------------------------------------------
    console.log('\n5. Cross-User Authorization & Access Control:');
    // Register User B
    const uniqueUserBEmail = `user_b_${Date.now()}@example.com`;
    const regResB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'User Bravo',
        email: uniqueUserBEmail,
        password: 'password456'
      })
    });
    assert(regResB.status === 201, 'User B registration succeeds with HTTP 201');
    const userBData = await regResB.json();
    sessionUserB = userBData.token;
    assert(sessionUserB.startsWith('s_sess_'), 'User B receives unique crypto session token');

    // User B writes a review
    const reviewResB = await fetch(`${baseUrl}/api/restaurants/rest-blr-01/reviews`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionUserB}`
      },
      body: JSON.stringify({
        rating: 5,
        comment: 'Outstanding food from User B account testing'
      })
    });
    assert(reviewResB.status === 201, 'User B successfully publishes a review');
    const reviewBJson = await reviewResB.json();
    const reviewBId = reviewBJson.review.id;

    // User A attempts to EDIT User B's review -> 404 Not Found (resource ownership prevents IDOR enumeration)
    const attackEditRes = await fetch(`${baseUrl}/api/restaurants/rest-blr-01/reviews/${reviewBId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionUserA}`
      },
      body: JSON.stringify({
        rating: 1,
        comment: 'Malicious modification attempt by User A'
      })
    });
    assert(attackEditRes.status === 404, 'User A cannot edit User B review: HTTP 404 Not Found (prevents existence leaking)');

    // User A attempts to DELETE User B's review -> 404 Not Found (resource ownership prevents IDOR enumeration)
    const attackDeleteRes = await fetch(`${baseUrl}/api/restaurants/rest-blr-01/reviews/${reviewBId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${sessionUserA}`
      }
    });
    assert(attackDeleteRes.status === 404, 'User A cannot delete User B review: HTTP 404 Not Found (prevents existence leaking)');

    // User B CAN edit their own review -> 200 OK
    const legitEditRes = await fetch(`${baseUrl}/api/restaurants/rest-blr-01/reviews/${reviewBId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionUserB}`
      },
      body: JSON.stringify({
        rating: 4,
        comment: 'Legitimate update by author User B'
      })
    });
    assert(legitEditRes.status === 200, 'Owner User B successfully updates their own review: HTTP 200');

    // Clean up: User B deletes their own review -> 200 OK
    const legitDeleteRes = await fetch(`${baseUrl}/api/restaurants/rest-blr-01/reviews/${reviewBId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${sessionUserB}`
      }
    });
    assert(legitDeleteRes.status === 200, 'Owner User B successfully deletes their own review: HTTP 200');

    // ---------------------------------------------------------
    // TEST 6: Logout invalidates the session
    // ---------------------------------------------------------
    console.log('\n6. Logout & Session Invalidation:');
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${sessionUserB}`
      }
    });
    assert(logoutRes.status === 200, 'Logout endpoint returns HTTP 200');
    const logoutData = await logoutRes.json();
    assert(logoutData.success === true, 'Logout responds with success: true');

    // Verify sessionUserB is now invalid
    assert(db.validateSession(sessionUserB) === null, 'Revoked session fails server validation (returns null)');
    const postLogoutMeRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${sessionUserB}` }
    });
    assert(postLogoutMeRes.status === 401, 'Using revoked session token returns HTTP 401');

    // ---------------------------------------------------------
    // TEST 7: Reloading after logout does not restore the demo user
    // ---------------------------------------------------------
    console.log('\n7. Reloading After Logout Integrity:');
    // Simulate what happens when client reloads after clearing localStorage:
    // Client sends request without Authorization header
    const reloadRes = await fetch(`${baseUrl}/api/auth/me`);
    assert(reloadRes.status === 401, 'Reloading with null token returns HTTP 401 (Demo user is NOT restored)');

    const reloadFavsRes = await fetch(`${baseUrl}/api/favourites`);
    assert(reloadFavsRes.status === 401, 'Reloading with null token cannot access favourites (HTTP 401)');

    // ---------------------------------------------------------
    // TEST 8: Expired or revoked session is rejected
    // ---------------------------------------------------------
    console.log('\n8. Expired & Revoked Session Enforcement:');
    // Create an expired session in DB directly with TTL -1000ms
    const demoUserRecord = db.getUserByEmail(demoEmail)!;
    const expiredSession = db.createSession(demoUserRecord.id, -1000);
    assert(db.validateSession(expiredSession.id) === null, 'Expired session fails validation (returns null)');
    const expiredRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${expiredSession.id}` }
    });
    assert(expiredRes.status === 401, 'Expired session rejected with HTTP 401');

    // Revoke demo user A session
    db.revokeSession(sessionUserA);
    assert(db.validateSession(sessionUserA) === null, 'Revoked session fails validation');
    const revokedRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${sessionUserA}` }
    });
    assert(revokedRes.status === 401, 'Revoked session rejected with HTTP 401');

    // ---------------------------------------------------------
    // TEST 9: Existing restaurant discovery and public features continue to work
    // ---------------------------------------------------------
    console.log('\n9. Public Restaurant Discovery Integrity (Unauthenticated):');
    const nearbyRes = await fetch(`${baseUrl}/api/restaurants/nearby?lat=12.9716&lng=77.5946&radius=10`);
    assert(nearbyRes.status === 200, 'Unauthenticated nearby discovery works: HTTP 200');
    const nearbyData = await nearbyRes.json();
    assert(Array.isArray(nearbyData.restaurants) && nearbyData.restaurants.length > 0, 'Public discovery returns restaurants');

    const searchRes = await fetch(`${baseUrl}/api/restaurants/search?query=Biryani&lat=12.9716&lng=77.5946`);
    assert(searchRes.status === 200, 'Unauthenticated text search works: HTTP 200');

    const geocodeRes = await fetch(`${baseUrl}/api/location/geocode?q=Koramangala`);
    assert(geocodeRes.status === 200, 'Unauthenticated geocoding works: HTTP 200');

    const trendsRes = await fetch(`${baseUrl}/api/analytics/trends`);
    assert(trendsRes.status === 200, 'Public dining trends analytics works: HTTP 200');

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert(healthRes.status === 200, 'Public health check works: HTTP 200');

    console.log('\n======================================================');
    console.log(`  Auth & Authorization Tests: ${passed} Passed, ${failed} Failed`);
    console.log('======================================================\n');

    if (failed > 0) process.exit(1);
    process.exit(0);
  } finally {
    // Clean up test user B and test sessions to avoid polluting db
    if ((db as any).data.users) {
      (db as any).data.users = (db as any).data.users.filter((u: any) => !u.email.startsWith('user_b_'));
    }
    if ((db as any).data.sessions) {
      (db as any).data.sessions = (db as any).data.sessions.filter((s: any) => s.id !== sessionUserA && s.id !== sessionUserB);
    }
    server.close();
  }
}

runAuthTests().catch((e) => {
  console.error('Fatal test runner error:', e);
  process.exit(1);
});
