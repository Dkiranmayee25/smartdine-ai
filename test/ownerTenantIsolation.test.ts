process.env.NODE_ENV = 'test';

import assert from 'node:assert';
import http from 'node:http';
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
  console.log('  SmartDine AI: Owner Tenant Isolation & IDOR Tests');
  console.log('======================================================\n');

  await startTestServer();

  try {
    // 1. Setup Accounts:
    // Owner A (owns rest-blr-01)
    // Owner B (owns rest-blr-02)
    // Diner User (owns no restaurant)
    // Staff User (host role at rest-blr-01)

    // Ensure Owner B exists
    let ownerB = db.getUserByEmail('owner_b@smartdine.ai');
    if (!ownerB) {
      ownerB = db.createUser('Owner B', 'owner_b@smartdine.ai', 'password123');
      ownerB.role = 'restaurant_owner';
    }
    // Reset owner assignments to ensure clean state
    const originalOwner = db.getUserByEmail('owner@smartdine.ai');
    if (originalOwner) {
      db.assignRestaurantOwner('rest-blr-01', originalOwner.id);
    }
    if (ownerB.managedRestaurantIds) {
      ownerB.managedRestaurantIds = ownerB.managedRestaurantIds.filter((id) => id !== 'rest-blr-01');
    }
    ownerB.claimedRestaurantId = 'rest-blr-02';
    // Update owner B to own rest-blr-02
    db.assignRestaurantOwner('rest-blr-02', ownerB.id);

    // Ensure Staff User exists
    let staffUser = db.getUserByEmail('host_staff@smartdine.ai');
    if (!staffUser) {
      staffUser = db.createUser('Host Staff', 'host_staff@smartdine.ai', 'password123');
      staffUser.role = 'restaurant_owner';
    }

    // Add staffUser as Host to rest-blr-01 with reservations & tables permissions only
    db.addRestaurantStaff({
      id: 'staff-host-01',
      restaurantId: 'rest-blr-01',
      userId: staffUser.id,
      name: staffUser.name,
      email: staffUser.email,
      role: 'host',
      permissions: ['manage_reservations', 'manage_tables'],
      invitedAt: new Date().toISOString()
    }, 'usr-owner-01', 'owner@smartdine.ai');

    // Login Owner A
    const loginResA = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@smartdine.ai', password: 'password123' })
    });
    const cookiesA = (loginResA.headers.getSetCookie ? loginResA.headers.getSetCookie() : [loginResA.headers.get('set-cookie') || ''])
      .map((c) => c.split(';')[0])
      .join('; ');
    const bodyA = await loginResA.json();
    const csrfA = bodyA.csrfToken;

    // Login Diner
    const loginResDiner = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'kiran413kiranmayee@gmail.com', password: 'password123' })
    });
    const dinerCookies = (loginResDiner.headers.getSetCookie ? loginResDiner.headers.getSetCookie() : [loginResDiner.headers.get('set-cookie') || ''])
      .map((c) => c.split(';')[0])
      .join('; ');

    // Create session directly for Owner B with valid CSRF
    const sessionB = db.createSession(ownerB.id);
    const csrfB = 'csrf_owner_b_token';
    const cookiesB = `smartdine_session=${sessionB.id}; smartdine_csrf=${csrfB}`;

    // Create session directly for Staff User with valid CSRF
    const sessionStaff = db.createSession(staffUser.id);
    const csrfStaff = 'csrf_staff_token';
    const cookiesStaff = `smartdine_session=${sessionStaff.id}; smartdine_csrf=${csrfStaff}`;

    console.log('1. Unauthenticated Protection:');
    await it('Unauthenticated request to /api/owner/restaurants returns 401', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants`);
      assert.strictEqual(res.status, 401);
    });

    await it('Unauthenticated request to /api/owner/restaurants/rest-blr-01 returns 401', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01`);
      assert.strictEqual(res.status, 401);
    });

    console.log('\n2. Strict Tenant Isolation & IDOR Protection:');
    await it('Diner account accessing /api/owner/restaurants/rest-blr-01 returns HTTP 404 (not leaking existence)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01`, {
        headers: { Cookie: dinerCookies }
      });
      assert.strictEqual(res.status, 404, 'Must return 404 Not Found to prevent IDOR leaks');
    });

    await it('Owner A accessing their owned venue rest-blr-01 returns HTTP 200', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01`, {
        headers: { Cookie: cookiesA }
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.restaurant.id, 'rest-blr-01');
    });

    await it('IDOR check: Owner A accessing Owner B venue rest-blr-02 returns HTTP 404 (strictly isolated)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-02`, {
        headers: { Cookie: cookiesA }
      });
      assert.strictEqual(res.status, 404, 'Access to another owner venue must return 404 Not Found');
    });

    await it('IDOR check: Owner B accessing Owner A venue rest-blr-01 returns HTTP 404', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01`, {
        headers: { Cookie: cookiesB }
      });
      assert.strictEqual(res.status, 404, 'Owner B cannot access Owner A venue');
    });

    await it('IDOR check: Owner B attempting to edit Owner A menu returns HTTP 404', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/dishes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfB,
          Cookie: cookiesB
        },
        body: JSON.stringify({
          name: 'Hacked Dish',
          price: 999,
          category: 'main'
        })
      });
      assert.strictEqual(res.status, 404, 'Must return 404 for unowned restaurant');
    });

    console.log('\n3. Role-Based Permission Enforcement:');
    await it('Staff with Host role can view reservations at rest-blr-01 (has manage_reservations)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/reservations`, {
        headers: { Cookie: cookiesStaff }
      });
      assert.strictEqual(res.status, 200, 'Host has manage_reservations permission');
    });

    await it('Staff with Host role can view tables at rest-blr-01 (has manage_tables)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/tables`, {
        headers: { Cookie: cookiesStaff }
      });
      assert.strictEqual(res.status, 200, 'Host has manage_tables permission');
    });

    await it('Staff with Host role receives HTTP 403 when attempting to view or manage staff (lacks manage_staff)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/staff`, {
        headers: { Cookie: cookiesStaff }
      });
      assert.strictEqual(res.status, 403, 'Must return 403 Forbidden when lacking permission');
    });

    await it('Staff with Host role receives HTTP 403 when attempting to edit booking settings (lacks manage_settings)', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/booking-settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfStaff,
          Cookie: cookiesStaff
        },
        body: JSON.stringify({
          slotLengthMinutes: 45
        })
      });
      assert.strictEqual(res.status, 403, 'Must return 403 Forbidden for settings');
    });

    console.log('\n4. Staff Invitation Flow (O3):');
    let inviteToken = '';
    await it('Owner A invites new team member with Manager role', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/staff`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfA,
          Cookie: cookiesA
        },
        body: JSON.stringify({
          email: 'new_manager@smartdine.ai',
          role: 'manager'
        })
      });
      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.strictEqual(data.invite.email, 'new_manager@smartdine.ai');
      assert.strictEqual(data.invite.role, 'manager');
      assert.ok(data.invite.token);
      inviteToken = data.invite.token;
    });

    await it('Invited user accepts staff invite via token', async () => {
      // Create user for the new manager
      let newManager = db.getUserByEmail('new_manager@smartdine.ai');
      if (!newManager) {
        newManager = db.createUser('New Manager', 'new_manager@smartdine.ai', 'password123');
        newManager.role = 'restaurant_owner';
      }
      const managerSession = db.createSession(newManager.id);
      const managerCsrf = 'csrf_manager_token';

      const res = await fetch(`${baseUrl}/api/owner/staff/accept-invite`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': managerCsrf,
          Cookie: `smartdine_session=${managerSession.id}; smartdine_csrf=${managerCsrf}`
        },
        body: JSON.stringify({ token: inviteToken })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.staff.email, 'new_manager@smartdine.ai');
      assert.strictEqual(data.staff.role, 'manager');
    });

    console.log('\n5. Ownership Transfer & Revocation (O2):');
    // Admin login or admin session
    const adminUser = db.getUserByEmail('admin@smartdine.ai');
    assert.ok(adminUser, 'Admin user must exist');
    const adminSession = db.createSession(adminUser.id);
    const adminCsrf = 'csrf_admin_token';
    const adminCookie = `smartdine_session=${adminSession.id}; smartdine_csrf=${adminCsrf}`;

    await it('Admin transfers restaurant ownership to another user', async () => {
      const res = await fetch(`${baseUrl}/api/admin/restaurants/rest-blr-01/transfer-owner`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': adminCsrf,
          Cookie: adminCookie
        },
        body: JSON.stringify({
          targetUserId: ownerB.id
        })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.newOwnerId, ownerB.id);

      // Verify Owner B can now manage rest-blr-01
      const checkRes = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01`, {
        headers: { Cookie: cookiesB }
      });
      assert.strictEqual(checkRes.status, 200);

      // Transfer back to Owner A for remaining tests
      const originalOwner = db.getUserByEmail('owner@smartdine.ai');
      db.assignRestaurantOwner('rest-blr-01', originalOwner!.id);
    });

  } finally {
    server.close();
  }

  console.log(`\nTests finished: ${passed} passed, ${failed} failed.\n`);
  if (failed > 0) process.exit(1);
}

runTests();
