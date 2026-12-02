process.env.NODE_ENV = 'test';

import assert from 'node:assert';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { app } from '../server.js';
import { db } from '../src/server/db.js';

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

async function runTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Restaurant Owner Login & Management Tests');
  console.log('======================================================\n');

  await startTestServer();

  try {
    console.log('1. Seeded Partner Account Verification:');
    await it('seeded owner@smartdine.ai user exists with restaurant_owner role and claimed venue', () => {
      const owner = db.getUserByEmail('owner@smartdine.ai');
      assert.ok(owner, 'owner@smartdine.ai must exist in database');
      assert.strictEqual(owner.role, 'restaurant_owner');
      assert.strictEqual(owner.claimedRestaurantId, 'rest-blr-01');
    });

    console.log('\n2. Partner Authentication & Session Issuance:');
    let ownerCookie = '';
    let ownerCsrf = '';
    await it('POST /api/auth/login authenticates partner and sets HttpOnly session', async () => {
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'owner@smartdine.ai',
          password: 'password123'
        })
      });
      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}`);
      const body = await res.json();
      assert.strictEqual(body.user.role, 'restaurant_owner');
      assert.strictEqual(body.user.claimedRestaurantId, 'rest-blr-01');
      ownerCsrf = body.csrfToken;

      const rawCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get('set-cookie') || ''];
      ownerCookie = rawCookies.map((c) => c.split(';')[0]).join('; ');
    });

    console.log('\n3. Unauthenticated & Diner Route Protection:');
    await it('unauthenticated GET /api/owner/reservations returns HTTP 401', async () => {
      const res = await fetch(`${baseUrl}/api/owner/reservations`);
      assert.strictEqual(res.status, 401);
    });

    await it('regular diner account receives HTTP 403 Forbidden on /api/owner/reservations', async () => {
      // Login as regular diner
      const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'kiran413kiranmayee@gmail.com',
          password: 'password123'
        })
      });
      const rawCookies = loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [loginRes.headers.get('set-cookie') || ''];
      const dinerCookie = rawCookies.map((c) => c.split(';')[0]).join('; ');

      const res = await fetch(`${baseUrl}/api/owner/reservations`, {
        headers: { Cookie: dinerCookie }
      });
      assert.strictEqual(res.status, 403, 'Regular diner must receive 403 Forbidden');
    });

    console.log('\n4. Table Reservation Desk for Restaurant Owner:');
    let targetReservationId = '';
    await it('GET /api/owner/reservations returns venue table bookings for claimed restaurant', async () => {
      const res = await fetch(`${baseUrl}/api/owner/reservations`, {
        headers: { Cookie: ownerCookie }
      });
      assert.strictEqual(res.status, 200);
      const bookings = await res.json();
      assert.ok(Array.isArray(bookings), 'Reservations must be an array');
      assert.ok(bookings.length > 0, 'Expected seeded bookings for rest-blr-01');
      assert.strictEqual(bookings[0].restaurantId, 'rest-blr-01');
      targetReservationId = bookings[0].reservationId || bookings[0].confirmationCode;
    });

    await it('PUT /api/owner/reservations/:id/status updates booking to seated', async () => {
      assert.ok(targetReservationId, 'Target reservation ID required');
      const res = await fetch(`${baseUrl}/api/owner/reservations/${targetReservationId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': ownerCsrf,
          Cookie: ownerCookie
        },
        body: JSON.stringify({
          status: 'seated',
          notes: 'Guest welcomed and seated at Table 4.'
        })
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.reservation.status, 'seated');
    });

    await it('PUT /api/owner/reservations/:id/status updates booking to completed', async () => {
      const res = await fetch(`${baseUrl}/api/owner/reservations/${targetReservationId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': ownerCsrf,
          Cookie: ownerCookie
        },
        body: JSON.stringify({
          status: 'completed',
          notes: 'Bill paid and dining completed.'
        })
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.reservation.status, 'completed');
    });

    console.log('\n5. Frontend Owner Login Component Files & Routing Integrity:');
    await it('OwnerLoginPage.tsx and OwnerLoginRoutePage.tsx exist on disk and export components', () => {
      const pagePath = path.resolve(process.cwd(), 'src/pages/OwnerLoginPage.tsx');
      const routePath = path.resolve(process.cwd(), 'src/pages/OwnerLoginRoutePage.tsx');
      assert.ok(fs.existsSync(pagePath), 'OwnerLoginPage.tsx must exist');
      assert.ok(fs.existsSync(routePath), 'OwnerLoginRoutePage.tsx must exist');

      const pageContent = fs.readFileSync(pagePath, 'utf8');
      assert.ok(pageContent.includes('OwnerLoginPage'), 'OwnerLoginPage must export component');
      assert.ok(pageContent.includes('Restaurant & Hotel Partner Portal'), 'Page must contain portal title');
      assert.ok(pageContent.includes('Quick Partner Sign In'), 'Page must contain quick sign-in helper');

      const routesContent = fs.readFileSync(path.resolve(process.cwd(), 'src/routes/index.tsx'), 'utf8');
      assert.ok(routesContent.includes('owner/login'), 'AppRoutes must mount owner/login route');
    });

  } finally {
    if (server) {
      server.close();
    }
    console.log('\n======================================================');
    console.log(`  Owner Login & Management Tests: ${passed} Passed, ${failed} Failed`);
    console.log('======================================================\n');
    if (failed > 0) {
      process.exit(1);
    }
  }
}

runTests();
