// Set test environment before importing server
process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = 'admin_sanitizer@smartdine.ai';
process.env.ADMIN_PASSWORD = 'AdminSecurePassword!123';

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

async function runPublicViewSanitizerTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Public View Sanitizer & Security Tests');
  console.log('======================================================\n');

  db.seedAdminUser(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. /api/health Response Sanitization
    console.log('1. Health Check Endpoint Public vs Admin View:');
    const pubHealthRes = await fetch(`${baseUrl}/api/health`);
    assert(pubHealthRes.status === 200, 'Public /api/health returns HTTP 200');
    const pubHealthData = await pubHealthRes.json();
    assert(pubHealthData.status === 'ok', 'Public health response returns status: "ok"');
    assert(pubHealthData.version === undefined, 'Public health response does NOT expose application version');
    assert(pubHealthData.restaurantsCount === undefined, 'Public health response does NOT expose restaurant counts');
    assert(pubHealthData.uptimeSeconds === undefined, 'Public health response does NOT expose uptime diagnostics');
    assert(pubHealthData.geminiConfigured === undefined, 'Public health response does NOT expose Gemini configuration status');

    // Admin login
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })
    });
    const adminData = await adminLoginRes.json();
    const adminToken = adminData.token;

    const adminHealthRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(adminHealthRes.status === 200, 'Admin /api/health returns HTTP 200');
    const adminHealthData = await adminHealthRes.json();
    assert(adminHealthData.status === 'healthy', 'Admin health response returns status: "healthy"');
    assert(typeof adminHealthData.version === 'string', 'Admin health response includes version');
    assert(typeof adminHealthData.restaurantsCount === 'number', 'Admin health response includes restaurantsCount');
    assert(typeof adminHealthData.uptimeSeconds === 'number', 'Admin health response includes uptimeSeconds');

    // 2. Protection of Internal Endpoints
    console.log('\n2. Protection of Internal Technical Endpoints:');
    const configRes = await fetch(`${baseUrl}/api/system/config-status`);
    assert(configRes.status === 401, '/api/system/config-status returns 401 for anonymous caller');

    const evalRes = await fetch(`${baseUrl}/api/evaluation`);
    assert(evalRes.status === 401, '/api/evaluation returns 401 for anonymous caller');

    const adminConfigRes = await fetch(`${baseUrl}/api/system/config-status`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(adminConfigRes.status === 200, 'Admin can access /api/system/config-status');

    // 3. Restaurant Metadata Sanitization
    console.log('\n3. Restaurant Details Public Sanitization:');
    const sampleRestaurant = db.getRestaurants()[0];
    const pubRestRes = await fetch(`${baseUrl}/api/restaurants/${sampleRestaurant.id}`);
    assert(pubRestRes.status === 200, 'Public restaurant details returns HTTP 200');
    const pubRest = await pubRestRes.json();

    assert(pubRest.confidenceScore === undefined, 'Public restaurant details strips confidenceScore');
    assert(pubRest.providerId === undefined, 'Public restaurant details strips providerId');
    assert(pubRest.retrievedAt === undefined, 'Public restaurant details strips retrievedAt');
    assert(pubRest.lastCheckedAt === undefined, 'Public restaurant details strips lastCheckedAt');
    assert(pubRest.scoreBreakdown === undefined, 'Public restaurant details strips internal scoreBreakdown');

    // Admin with ?debug=1
    const adminRestRes = await fetch(`${baseUrl}/api/restaurants/${sampleRestaurant.id}?debug=1`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const adminRest = await adminRestRes.json();
    assert(adminRest.retrievedAt !== undefined || adminRest.confidenceScore !== undefined, 'Admin with ?debug=1 preserves internal provenance fields');

    // 4. Nearby Discovery Sanitization
    console.log('\n4. Nearby Discovery Public Sanitization:');
    const nearbyRes = await fetch(`${baseUrl}/api/restaurants/nearby?lat=12.9716&lng=77.5946&radius=5`);
    assert(nearbyRes.status === 200, 'Nearby restaurants returns HTTP 200');
    const nearbyData = await nearbyRes.json();
    assert(nearbyData.providerProvenance === undefined, 'Public nearby discovery strips providerProvenance banner');
    if (nearbyData.restaurants && nearbyData.restaurants.length > 0) {
      assert(nearbyData.restaurants[0].confidenceScore === undefined, 'Nearby restaurant item strips confidenceScore');
    }

    // 5. RAG Recommendations Public Sanitization
    console.log('\n5. RAG Recommendation Public Sanitization:');
    const ragRes = await fetch(`${baseUrl}/api/rag/recommend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'cozy cafe in indiranagar', topK: 2 })
    });
    assert(ragRes.status === 200, 'RAG recommendation endpoint returns HTTP 200');
    const ragData = await ragRes.json();
    assert(ragData.stagesTrace === undefined, 'Public RAG result strips internal stagesTrace');
    assert(ragData.pipelineMetadata === undefined, 'Public RAG result strips internal pipelineMetadata');
    assert(Array.isArray(ragData.recommendations), 'Public RAG result preserves customer recommendations');
  } finally {
    server.close();
  }

  console.log('\n======================================================');
  console.log(`  Public View Sanitizer Tests: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runPublicViewSanitizerTests().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
