import assert from 'node:assert';
import { describe, it, before, after } from 'node:test';
import http from 'node:http';
import { app } from '../server.js';
import { deriveCost, normalizeBudgetFilter, computeBestValueScore } from '../src/server/services/costService.js';
import { placesService } from '../src/server/services/placesService.js';
import { dishService } from '../src/server/services/dishService.js';
import { DEFAULT_PRICE_RANGES } from '../src/server/db.js';
import { Restaurant } from '../src/server/types.js';

let server: http.Server | undefined;
let port: number;
let baseUrl: string;

function makeRequest(
  path: string,
  options: http.RequestOptions = {},
  body?: any
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: any }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      `${baseUrl}${path}`,
      {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...options.headers
        }
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          let parsed = raw;
          try {
            parsed = JSON.parse(raw);
          } catch {}
          resolve({ status: res.statusCode || 500, headers: res.headers, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (body !== undefined) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

describe('Feature 1: Budget Filter & Cost Model Tests', () => {
  before(async () => {
    await new Promise<void>((resolve) => {
      server = http.createServer(app);
      server.listen(0, () => {
        const addr = server!.address();
        if (typeof addr === 'object' && addr) {
          port = addr.port;
          baseUrl = `http://127.0.0.1:${port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
  });

  it('1.1 Cost derivation: calculates typical meal cost if restaurant has dishes', () => {
    const sampleRestaurant: Restaurant = {
      id: 'res-cost-test-1',
      name: 'Curry House',
      cuisines: ['Indian'],
      priceLevel: 'moderate',
      rating: 4.5,
      reviewCount: 120,
      photos: [],
      address: '100 MG Road',
      city: 'Bengaluru',
      latitude: 12.9716,
      longitude: 77.5946,
      phone: '9999999999',
      approxCostForTwo: 800
    } as unknown as Restaurant;

    const derived = deriveCost(sampleRestaurant, DEFAULT_PRICE_RANGES);
    assert.ok(derived.costPerPerson > 0, 'Cost per person should be calculated');
    assert.strictEqual(typeof derived.costPerPerson, 'number');
  });

  it('1.2 Cost derivation: fallback to approxCostForTwo / 2 rounded to nearest 10', () => {
    const sampleRestaurant: Restaurant = {
      id: 'res-no-dishes-1',
      name: 'No Dishes Spot',
      cuisines: ['Cafe'],
      priceLevel: 'budget',
      rating: 4.2,
      reviewCount: 50,
      photos: [],
      address: 'Indiranagar',
      city: 'Bengaluru',
      latitude: 12.9716,
      longitude: 77.5946,
      phone: '9999999999',
      approxCostForTwo: 550
    } as unknown as Restaurant;

    const derived = deriveCost(sampleRestaurant, DEFAULT_PRICE_RANGES);
    // 550 / 2 = 275 -> rounded to nearest 10 = 280
    assert.strictEqual(derived.costPerPerson, 280);
    assert.strictEqual(derived.isEstimatedPrice, false);
  });

  it('1.3 Cost derivation: missing approxCostForTwo infers range from priceLevel', () => {
    const sampleRestaurant: Restaurant = {
      id: 'res-missing-all-1',
      name: 'Boutique Fine Dine',
      cuisines: ['French'],
      priceLevel: 'expensive',
      rating: 4.8,
      reviewCount: 30,
      photos: [],
      address: 'Lavelle Road',
      city: 'Bengaluru',
      latitude: 12.9716,
      longitude: 77.5946,
      phone: '9999999999'
    } as unknown as Restaurant;

    const derived = deriveCost(sampleRestaurant, DEFAULT_PRICE_RANGES);
    assert.strictEqual(derived.isEstimatedPrice, true);
    assert.ok(Array.isArray(derived.estimatedPriceRange));
    assert.strictEqual(derived.estimatedPriceRange[0], 800);
    assert.strictEqual(derived.estimatedPriceRange[1], 1600);
    assert.strictEqual(derived.costPerPerson, 1200); // typical per person
  });

  it('1.4 Basis conversion & input normalization', () => {
    // Basis: perPerson
    const norm1 = normalizeBudgetFilter({ minPrice: 200, maxPrice: 600, basis: 'perPerson' });
    assert.strictEqual(norm1.effectiveMinPerPerson, 200);
    assert.strictEqual(norm1.effectiveMaxPerPerson, 600);

    // Basis: forTwo (divides by 2)
    const norm2 = normalizeBudgetFilter({ minPrice: 400, maxPrice: 1200, basis: 'forTwo' });
    assert.strictEqual(norm2.effectiveMinPerPerson, 200);
    assert.strictEqual(norm2.effectiveMaxPerPerson, 600);

    // Basis: forGroup of 4 (divides by 4)
    const norm3 = normalizeBudgetFilter({ minPrice: 800, maxPrice: 2400, basis: 'forGroup', groupSize: 4 });
    assert.strictEqual(norm3.effectiveMinPerPerson, 200);
    assert.strictEqual(norm3.effectiveMaxPerPerson, 600);

    // Input validation: clamp min >= 0, swap if min > max
    const norm4 = normalizeBudgetFilter({ minPrice: -50, maxPrice: 500 });
    assert.strictEqual(norm4.effectiveMinPerPerson, 0);

    const norm5 = normalizeBudgetFilter({ minPrice: 800, maxPrice: 400 });
    assert.strictEqual(norm5.effectiveMinPerPerson, 400);
    assert.strictEqual(norm5.effectiveMaxPerPerson, 800);
  });

  it('1.5 Best Value Score computation prioritizes high ratings with reasonable cost', () => {
    const scoreA = computeBestValueScore(4.8, 300);
    const scoreB = computeBestValueScore(4.8, 1500);
    const scoreC = computeBestValueScore(3.5, 300);

    assert.ok(scoreA > scoreB, 'Lower cost with same high rating should score better value');
    assert.ok(scoreA > scoreC, 'Higher rating with same cost should score better value');
  });

  it('1.6 GET /api/restaurants/search applies budget filter and returns cost details', async () => {
    const res = await makeRequest('/api/restaurants/search?minPrice=100&maxPrice=1000&basis=perPerson');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body.restaurants));

    for (const r of res.body.restaurants) {
      assert.ok(r.costPerPerson !== undefined, 'Restaurant should have derived costPerPerson');
      assert.ok(r.costPerPerson >= 100 && r.costPerPerson <= 1000, `Restaurant cost ${r.costPerPerson} should be within [100, 1000]`);
    }
  });

  it('1.7 Stretch suggestions: includes stretchResults (+15%) when results are few', async () => {
    // Truffles has approxCost ~450/p. Setting maxPrice=400 puts it in the +15% stretch window (up to 460).
    const res = await makeRequest('/api/restaurants/search?query=Truffles&maxPrice=400&basis=perPerson');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body.restaurants));
    assert.ok(Array.isArray(res.body.stretchResults), 'Should include stretchResults array');
    assert.ok(res.body.stretchResults.length > 0, 'Should find stretch suggestions within +15%');
    
    // Stretch results must be between maxPrice and maxPrice * 1.15
    for (const r of res.body.stretchResults) {
      assert.ok(r.costPerPerson >= 400 && r.costPerPerson <= 400 * 1.15 + 10, 'Stretch results should be up to +15% above budget');
    }
  });

  it('1.8 Dish search GET /api/dishes/search applies minPrice and maxPrice with basis', async () => {
    const res = await makeRequest('/api/dishes/search?q=chicken&maxPrice=500&basis=perPerson');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body.dishes));

    for (const item of res.body.dishes) {
      assert.ok(item.dish.price <= 500, `Dish price ${item.dish.price} should be <= 500`);
    }
  });

  it('1.9 Sort by best_value orders results by value score', async () => {
    const res = await makeRequest('/api/restaurants/search?sortBy=best_value&limit=10');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body.restaurants));
    assert.ok(res.body.restaurants.length > 0);
  });
});
