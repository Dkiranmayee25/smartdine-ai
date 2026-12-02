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
  console.log('  SmartDine AI: Menu, Offers & Analytics Tests');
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

    console.log('1. Menu & Dishes Management (M1, M2):');
    let createdDishId = '';
    await it('POST /api/owner/restaurants/:id/dishes adds a new menu item', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/dishes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          name: 'Truffle Mushroom Risotto',
          category: 'main',
          price: 520,
          isVeg: true,
          spiceLevel: 'mild',
          description: 'Creamy arborio rice with black truffle oil and porcini mushrooms.',
          dietaryTags: ['vegetarian', 'gluten-free']
        })
      });
      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.strictEqual(data.dish.name, 'Truffle Mushroom Risotto');
      assert.strictEqual(data.dish.price, 520);
      createdDishId = data.dish.id;
    });

    await it('PUT /api/owner/restaurants/:id/dishes/:dishId updates dish details', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/dishes/${createdDishId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          price: 560,
          isSignature: true
        })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.dish.price, 560);
      assert.strictEqual(data.dish.isSignature, true);
    });

    await it('GET /api/owner/restaurants/:id/dishes/csv-export exports menu in CSV format', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/dishes/csv-export`, {
        headers: { Cookie: cookies }
      });
      assert.strictEqual(res.status, 200);
      const csv = await res.text();
      assert.ok(csv.includes('name,category,price'));
      assert.ok(csv.includes('Truffle Mushroom Risotto'));
    });

    await it('POST /api/owner/restaurants/:id/dishes/csv-import imports menu items in bulk', async () => {
      const csvContent =
        'name,category,price,isVeg,spiceLevel,description\n' +
        'Artisan Sourdough,starter,220,true,mild,Freshly baked sourdough with herb butter\n' +
        'Pistachio Gelato,dessert,280,true,mild,Sicilian pistachio gelato with roasted nuts';

      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/dishes/csv-import`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({ csvContent })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.importedCount, 2);
    });

    await it('DELETE /api/owner/restaurants/:id/dishes/:dishId removes dish from menu', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/dishes/${createdDishId}`, {
        method: 'DELETE',
        headers: {
          'x-csrf-token': csrfToken,
          Cookie: cookies
        }
      });
      assert.strictEqual(res.status, 200);
    });

    console.log('\n2. Profile & Content Safety Guardrails (P1):');
    await it('PUT /api/owner/restaurants/:id rejects credit card leakage or prohibited words', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          tagline: 'Pay using card 4532-1234-5678-9012 directly to owner'
        })
      });
      assert.strictEqual(res.status, 400, 'Must reject content containing credit card numbers');
      const data = await res.json();
      assert.ok(
        data.error.toLowerCase().includes('financial') ||
        data.error.toLowerCase().includes('prohibited') ||
        data.error.toLowerCase().includes('credit')
      );
    });

    console.log('\n3. Live Status & Structured Opening Hours (D1, P3):');
    await it('PUT /api/owner/restaurants/:id/live-status toggles busy state and wait time', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/live-status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          liveStatus: 'busy',
          waitMinutes: 25
        })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.liveStatus, 'busy');
      assert.strictEqual(data.waitTimeMinutes, 25);
    });

    await it('PUT /api/owner/restaurants/:id/hours updates weekly multi-shift hours', async () => {
      const hoursPayload = {
        timezone: 'Asia/Kolkata',
        days: {
          monday: { isOpen: true, shifts: [{ open: '12:00', close: '15:30' }, { open: '19:00', close: '23:00' }] },
          tuesday: { isOpen: true, shifts: [{ open: '12:00', close: '15:30' }, { open: '19:00', close: '23:00' }] },
          wednesday: { isOpen: true, shifts: [{ open: '12:00', close: '15:30' }, { open: '19:00', close: '23:00' }] },
          thursday: { isOpen: true, shifts: [{ open: '12:00', close: '15:30' }, { open: '19:00', close: '23:00' }] },
          friday: { isOpen: true, shifts: [{ open: '12:00', close: '15:30' }, { open: '19:00', close: '23:30' }] },
          saturday: { isOpen: true, shifts: [{ open: '12:00', close: '23:30' }] },
          sunday: { isOpen: true, shifts: [{ open: '12:00', close: '23:00' }] }
        }
      };

      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/hours`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify(hoursPayload)
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.structuredHours.timezone, 'Asia/Kolkata');
      assert.strictEqual(data.structuredHours.days.monday.shifts.length, 2);
    });

    console.log('\n4. Offers & Flash Deal Broadcast (F1):');
    let createdOfferId = '';
    await it('POST /api/owner/restaurants/:id/offers creates a promotional offer', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/offers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          title: 'Happy Hours 20% Off',
          description: 'Valid on all appetizers and mocktails from 4 PM to 7 PM',
          discountType: 'percentage',
          discountValue: 20,
          status: 'active'
        })
      });
      assert.strictEqual(res.status, 201);
      const data = await res.json();
      assert.strictEqual(data.offer.title, 'Happy Hours 20% Off');
      createdOfferId = data.offer.id;
    });

    await it('POST /api/owner/restaurants/:id/offers/flash previews aggregate diner reach', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/offers/flash`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          discountPercent: 25,
          validHours: 2,
          radiusKm: 3,
          broadcast: false
        })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(typeof data.estimatedReach, 'number');
      assert.ok(data.estimatedReach >= 0);
    });

    await it('DELETE /api/owner/restaurants/:id/offers/:id removes promotional offer', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/offers/${createdOfferId}`, {
        method: 'DELETE',
        headers: {
          'x-csrf-token': csrfToken,
          Cookie: cookies
        }
      });
      assert.strictEqual(res.status, 200);
    });

    console.log('\n5. Privacy-Preserving Analytics & k-Anonymity (A1):');
    await it('GET /api/owner/restaurants/:id/analytics returns detailed KPIs', async () => {
      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/analytics?days=30`, {
        headers: { Cookie: cookies }
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(typeof data.impressions, 'number');
      assert.strictEqual(typeof data.profileViews, 'number');
      assert.strictEqual(typeof data.reservationsCount, 'number');
      assert.ok(Array.isArray(data.impressionsDaily));
    });

    console.log('\n6. Reviews & Owner Responses (C1):');
    await it('POST /api/owner/restaurants/:id/reviews/:reviewId/reply posts an owner response', async () => {
      // Find a review for rest-blr-01
      const reviews = db.getReviewsByRestaurant('rest-blr-01');
      assert.ok(reviews.length > 0, 'Seeded reviews required');
      const targetReviewId = reviews[0].id;

      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/reviews/${targetReviewId}/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          text: 'Thank you for dining with us! We look forward to serving you again soon.'
        })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.reply.text, 'Thank you for dining with us! We look forward to serving you again soon.');
    });

    await it('POST /api/owner/restaurants/:id/reviews/:reviewId/flag flags review for moderation', async () => {
      const reviews = db.getReviewsByRestaurant('rest-blr-01');
      const targetReviewId = reviews[0].id;

      const res = await fetch(`${baseUrl}/api/owner/restaurants/rest-blr-01/reviews/${targetReviewId}/flag`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': csrfToken,
          Cookie: cookies
        },
        body: JSON.stringify({
          reason: 'inappropriate',
          notes: 'Suspected competitor review.'
        })
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
    });

  } finally {
    server.close();
  }

  console.log(`\nTests finished: ${passed} passed, ${failed} failed.\n`);
  if (failed > 0) process.exit(1);
}

runTests();
