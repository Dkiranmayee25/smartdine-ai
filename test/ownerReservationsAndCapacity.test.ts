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
  console.log('  SmartDine AI: Owner Reservations & Capacity Tests');
  console.log('======================================================\n');

  await startTestServer();

  try {
    // Authenticate Owner of rest-blr-01
    const originalOwner = db.getUserByEmail('owner@smartdine.ai');
    assert.ok(originalOwner, 'owner@smartdine.ai must exist');
    db.assignRestaurantOwner('rest-blr-01', originalOwner.id);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@smartdine.ai', password: 'password123' })
    });
    const cookies = (loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [loginRes.headers.get('set-cookie') || ''])
      .map((c) => c.split(';')[0])
      .join('; ');
    const body = await loginRes.json();
    const csrfToken = body.csrfToken;

    console.log('1. Floor Plan & Table Management (R1):');
    await it('PUT /api/owner/restaurants/:id/tables saves venue table configuration', async () => {
      const tablesPayload = [
        {
          id: 'tbl_test_01',
          restaurantId: 'rest-blr-01',
          number: 'T101',
          capacity: 4,
          minPartySize: 1,
          area: 'indoor',
          canCombine: true,
          isActive: true,
          status: 'available'
        },
        {
          id: 'tbl_test_02',
          restaurantId: 'rest-blr-01',
          number: 'T102',
          capacity: 6,
          minPartySize: 2,
          area: 'outdoor',
          canCombine: false,
          isActive: true,
          status: 'available'
        }
      ];

      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/tables`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({ tables: tablesPayload })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.tables.length, 2);
      assert.strictEqual(data.tables[0].number, 'T101');
    });

    await it('GET /api/owner/restaurants/:id/tables retrieves saved floor plan', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/tables`, {
        headers: { Cookie: cookies }
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      const tablesList = Array.isArray(data) ? data : data.tables;
      assert.ok(Array.isArray(tablesList));
      assert.ok(tablesList.some((t: any) => t.number === 'T101'));
    });

    console.log('\n2. Booking Capacity Settings (R2):');
    await it('PUT /api/owner/restaurants/:id/booking-settings updates operational parameters', async () => {
      const settingsPayload = {
        slotLengthMinutes: 30,
        turnTimeMinutes: 90,
        maxPartySize: 12,
        minPartySize: 1,
        leadTimeMinutes: 45,
        advanceWindowDays: 30,
        autoConfirm: true,
        isPaused: false
      };

      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/booking-settings`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify(settingsPayload)
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.bookingSettings.slotLengthMinutes, 30);
      assert.strictEqual(data.bookingSettings.turnTimeMinutes, 90);
    });

    console.log('\n3. Reservation Flow & Anti-Double-Booking Protection (R3):');
    const testDate = `2026-12-${String(Math.floor(Date.now() / 1000) % 25 + 1).padStart(2, '0')}`;
    const testSlot = '19:30';
    let createdReservationId = '';

    await it('POST /api/owner/restaurants/:id/reservations records a booking on Table T101', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/reservations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          guestName: 'Anand Sharma',
          guestPhone: '+91 98765 43210',
          partySize: 4,
          date: testDate,
          timeSlot: testSlot,
          tableId: 'tbl_test_01',
          specialRequests: 'Anniversary dinner'
        })
      });
      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.strictEqual(data.reservation.guestName, 'Anand Sharma');
      assert.strictEqual(data.reservation.assignedTableId, 'tbl_test_01');
      assert.strictEqual(data.reservation.status, 'confirmed');
      createdReservationId = data.reservation.reservationId;
    });

    await it('Anti-Double-Booking: Second booking on same table & timeSlot returns HTTP 409 Conflict', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/reservations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          guestName: 'Conflict Guest',
          guestPhone: '+91 91234 56789',
          partySize: 2,
          date: testDate,
          timeSlot: testSlot,
          tableId: 'tbl_test_01'
        })
      });
      assert.strictEqual(res.status, 409, 'Must prevent double booking and return 409 Conflict');
      const err = await res.json();
      assert.ok(err.error.toLowerCase().includes('already reserved') || err.error.toLowerCase().includes('occupied'));
    });

    await it('Status transition: marks confirmed booking as seated', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/reservations/${createdReservationId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          status: 'seated'
        })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.reservation.status, 'seated');
    });

    await it('Status transition: marks seated booking as completed', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/reservations/${createdReservationId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          status: 'completed'
        })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.reservation.status, 'completed');
    });

    console.log('\n4. Waitlist Operations (R4):');
    let waitlistId = '';
    await it('POST /api/owner/restaurants/:id/waitlist adds a walk-in entry', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/waitlist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          guestName: 'Pooja Hegde',
          guestPhone: '+91 99887 76655',
          partySize: 2,
          estimatedWaitMinutes: 20
        })
      });
      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.strictEqual(data.entry.guestName, 'Pooja Hegde');
      assert.strictEqual(data.entry.status, 'waiting');
      waitlistId = data.entry.id;
    });

    await it('PUT /api/owner/restaurants/:id/waitlist/:id updates waitlist entry to seated', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/waitlist/${waitlistId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          status: 'seated'
        })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.entry.status, 'seated');
    });

    console.log('\n5. Privacy: Guest Phone Masking > 24 Hours (R5):');
    await it('Masks guest phone numbers for reservations created over 24 hours ago', async () => {
      // Seed an old reservation directly in db
      const oldReservation = {
        reservationId: 'res-old-privacy-01',
        restaurantId: 'rest-blr-01',
        restaurantName: 'Truffles & Herbs Bistro',
        userId: 'usr-test-privacy',
        guestName: 'Private Diner',
        guestEmail: 'private@test.com',
        guestPhone: '+91 98765 43210',
        date: '2026-10-01',
        timeSlot: '20:00',
        partySize: 2,
        status: 'completed' as const,
        createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(), // 48 hours ago
        dietary: { pureVeg: false, vegan: false, halal: false, glutenFree: false, jain: false, nutFree: false }
      };

      if (!db['data'].reservations) db['data'].reservations = [];
      db['data'].reservations.push(oldReservation as any);

      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/reservations`, {
        headers: { Cookie: cookies }
      });
      assert.strictEqual(res.status, 200);
      const list = await res.json();
      const target = list.find((r: any) => r.reservationId === 'res-old-privacy-01');
      assert.ok(target, 'Target old reservation must be returned');
      assert.ok(target.guestPhone.includes('***'), `Expected masked phone, got ${target.guestPhone}`);
      assert.strictEqual(target.guestPhone, '+91 98*** **210');
    });

    console.log('\n6. Privacy: Group Plan Arrival Headcount (R6):');
    await it('Exposes aggregate arrival counts and zero individual diner GPS coordinates', async () => {
      // Seed group plan with arrival summary
      const groupPlanRes = {
        reservationId: 'res-group-privacy-01',
        restaurantId: 'rest-blr-01',
        restaurantName: 'Truffles & Herbs Bistro',
        userId: 'usr-group-leader',
        guestName: 'Tech Team Lead',
        guestPhone: '+91 98765 11111',
        date: '2026-11-20',
        timeSlot: '20:00',
        partySize: 6,
        status: 'confirmed' as const,
        groupPlanId: 'gp-team-lunch',
        createdAt: new Date().toISOString(),
        dietary: { pureVeg: false, vegan: false, halal: false, glutenFree: false, jain: false, nutFree: false }
      };

      // Add group plan with members into db
      if (!(db as any).data.groupPlans) (db as any).data.groupPlans = [];
      (db as any).data.groupPlans.push({
        id: 'gp-team-lunch',
        title: 'Team Dinner',
        hostUserId: 'usr-group-leader',
        status: 'confirmed',
        members: [
          { userId: 'u1', name: 'Alice', status: 'arrived', latitude: 12.9716, longitude: 77.5946 },
          { userId: 'u2', name: 'Bob', status: 'arrived', latitude: 12.9720, longitude: 77.5950 },
          { userId: 'u3', name: 'Charlie', status: 'on_the_way', latitude: 12.9800, longitude: 77.6000 }
        ]
      } as any);

      if (!(db as any).data.reservations) (db as any).data.reservations = [];
      (db as any).data.reservations.push(groupPlanRes as any);

      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/reservations`, {
        headers: { Cookie: cookies }
      });
      assert.strictEqual(res.status, 200);
      const list = await res.json();
      const target = list.find((r: any) => r.reservationId === 'res-group-privacy-01');
      assert.ok(target, 'Target group reservation must be returned');
      assert.ok(target.groupSummary, 'Group summary must be attached');
      assert.strictEqual(target.groupSummary.totalMembers, 3);
      assert.strictEqual(target.groupSummary.arrivedMembers, 2);
      assert.strictEqual(target.groupSummary.onTheWayMembers, 1);

      // Verify ZERO GPS coordinates are exposed in response
      const rawText = JSON.stringify(target);
      assert.strictEqual(rawText.includes('12.9716'), false, 'GPS latitude must NOT be exposed');
      assert.strictEqual(rawText.includes('77.5946'), false, 'GPS longitude must NOT be exposed');
    });

  } finally {
    server.close();
  }

  console.log(`\nTests finished: ${passed} passed, ${failed} failed.\n`);
  if (failed > 0) process.exit(1);
}

runTests();
