// Set test environment before importing server
process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = 'admin_test@smartdine.ai';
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

async function runAdminAndRolesTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Admin Panel, RBAC & Audit Tests       ');
  console.log('======================================================\n');

  db.seedAdminUser(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Role Migration & Admin Seeding
    console.log('1. User Roles & Admin Seeding:');
    const adminUser = db.getUserByEmail(process.env.ADMIN_EMAIL!);
    assert(Boolean(adminUser), 'Seed administrator exists in database');
    assert(adminUser?.role === 'admin', 'Seed administrator has role: admin');
    assert(adminUser?.status === 'active', 'Seed administrator has status: active');

    // 2. Authentication and Authorization on Admin Routes
    console.log('\n2. Admin Route Protection & RBAC (401 / 403):');
    const unauthRes = await fetch(`${baseUrl}/api/admin/overview`);
    assert(unauthRes.status === 401, 'Anonymous caller to /api/admin/overview receives 401 Unauthorized');

    // Create a regular user
    const regularEmail = `user_regular_${Date.now()}@test.com`;
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Regular User', email: regularEmail, password: 'password123' })
    });
    const regData = await regRes.json();
    assert(regData.user.role === 'user', 'Newly registered user defaults to role: user');
    const userToken = regData.token;

    // Regular user attempts to access admin endpoint
    const forbiddenRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${userToken}` }
    });
    assert(forbiddenRes.status === 403, 'Regular user accessing /api/admin/overview receives 403 Forbidden');

    // Authenticate as Admin
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })
    });
    assert(adminLoginRes.status === 200, 'Admin login succeeds with HTTP 200');
    const adminData = await adminLoginRes.json();
    const adminToken = adminData.token;

    const adminOverviewRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(adminOverviewRes.status === 200, 'Admin user accessing /api/admin/overview receives HTTP 200');
    const overviewData = await adminOverviewRes.json();
    assert(typeof overviewData.totals.restaurants === 'number', 'Admin overview returns restaurant totals');
    assert(typeof overviewData.totals.users === 'number', 'Admin overview returns user totals');

    // 3. User Management (Promote / Demote / Suspend / Sessions)
    console.log('\n3. User Governance & Role Changes:');
    const targetUserId = regData.user.id;

    // Promote user to admin
    const promoteRes = await fetch(`${baseUrl}/api/admin/users/${targetUserId}/role`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ role: 'admin' })
    });
    assert(promoteRes.status === 200, 'Admin successfully promotes user to admin role');

    // Attempt to demote self
    const demoteSelfRes = await fetch(`${baseUrl}/api/admin/users/${adminData.user.id}/role`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ role: 'user' })
    });
    assert(demoteSelfRes.status === 400, 'Admin cannot demote their own account (receives 400 Bad Request)');

    // Demote the promoted user back to regular user
    const demoteRes = await fetch(`${baseUrl}/api/admin/users/${targetUserId}/role`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ role: 'user' })
    });
    assert(demoteRes.status === 200, 'Demoting secondary admin back to user succeeds');

    // Suspend user
    const suspendRes = await fetch(`${baseUrl}/api/admin/users/${targetUserId}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ status: 'suspended' })
    });
    assert(suspendRes.status === 200, 'Admin successfully suspends user account');

    // Suspended user attempts to make request with previous token
    const suspendedReq = await fetch(`${baseUrl}/api/favourites`, {
      headers: { Authorization: `Bearer ${userToken}` }
    });
    assert(suspendedReq.status === 403, 'Suspended user token is rejected with 403 Forbidden');

    // Suspended user attempts to log in
    const suspendedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: regularEmail, password: 'password123' })
    });
    assert(suspendedLogin.status === 403, 'Suspended user login attempt is blocked with 403');

    // Unsuspend user
    await fetch(`${baseUrl}/api/admin/users/${targetUserId}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ status: 'active' })
    });

    // 4. Restaurant CRUD, Soft-Delete & Duplicate Merge
    console.log('\n4. Restaurant Management & Duplicate Merge:');
    const createRestRes = await fetch(`${baseUrl}/api/admin/restaurants`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        name: 'The Royal Bistro Test',
        cuisines: ['Continental', 'Italian'],
        neighborhood: 'Koramangala',
        approxCostForTwo: 1200,
        rating: 4.5
      })
    });
    assert(createRestRes.status === 201, 'Admin creates new restaurant with HTTP 201');
    const newRest = (await createRestRes.json()).restaurant;
    assert(newRest.name === 'The Royal Bistro Test', 'Created restaurant has correct name');

    // Soft delete / archive
    const archiveRes = await fetch(`${baseUrl}/api/admin/restaurants/${newRest.id}/archive`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(archiveRes.status === 200, 'Admin successfully archives restaurant');
    const archivedRest = db.getRestaurantById(newRest.id);
    assert(archivedRest?.isArchived === true, 'Archived restaurant has isArchived: true');

    // Restore
    const restoreRes = await fetch(`${baseUrl}/api/admin/restaurants/${newRest.id}/restore`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(restoreRes.status === 200, 'Admin successfully restores restaurant');
    const restoredRest = db.getRestaurantById(newRest.id);
    assert(restoredRest?.isArchived === false, 'Restored restaurant has isArchived: false');

    // Create a duplicate restaurant for merge testing
    const dupRes = await fetch(`${baseUrl}/api/admin/restaurants`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        name: 'The Royal Bistro Duplicate',
        cuisines: ['Continental'],
        neighborhood: 'Koramangala'
      })
    });
    const dupRest = (await dupRes.json()).restaurant;

    // Merge duplicate into primary
    const mergeRes = await fetch(`${baseUrl}/api/admin/restaurants/merge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        primaryId: newRest.id,
        duplicateId: dupRest.id
      })
    });
    assert(mergeRes.status === 200, 'Admin merges duplicate restaurant into primary with HTTP 200');
    const dupAfterMerge = db.getRestaurantById(dupRest.id);
    assert(dupAfterMerge?.isArchived === true, 'Duplicate restaurant is archived after merge');

    // 5. Audit Logging & Sensitive Data Redaction
    console.log('\n5. Audit Logging & Redaction Verification:');
    const auditRes = await fetch(`${baseUrl}/api/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(auditRes.status === 200, 'Admin fetches audit logs with HTTP 200');
    const auditData = await auditRes.json();
    assert(Array.isArray(auditData.logs) && auditData.logs.length > 0, 'Audit trail contains logged actions');

    // Check that sensitive fields are redacted in audit trail
    const hasRawPassword = auditData.logs.some((l: any) => {
      const str = JSON.stringify(l);
      return str.includes('password123') || str.includes('AdminSecurePassword');
    });
    assert(!hasRawPassword, 'Passwords and secrets are NEVER stored in cleartext in audit logs');

    // CSV export
    const csvRes = await fetch(`${baseUrl}/api/admin/audit-logs/export`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(csvRes.status === 200, 'Audit log CSV export returns HTTP 200');
    const csvText = await csvRes.text();
    assert(csvText.startsWith('id,timestamp,actorId'), 'CSV export starts with proper header schema');

    // 6. Application Settings & Backup
    console.log('\n6. Application Settings & Database Backup:');
    const settingsRes = await fetch(`${baseUrl}/api/admin/settings`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(settingsRes.status === 200, 'Admin fetches settings with HTTP 200');
    const currentSettings = await settingsRes.json();
    assert(typeof currentSettings.defaultSearchRadius === 'number', 'Settings contains defaultSearchRadius');

    // Update settings
    const updateSetRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ defaultSearchRadius: 18 })
    });
    assert(updateSetRes.status === 200, 'Admin updates settings with HTTP 200');
    const updatedSettings = (await updateSetRes.json()).settings;
    assert(updatedSettings.defaultSearchRadius === 18, 'Updated settings reflects new radius of 18 km');

    // Trigger backup
    const backupRes = await fetch(`${baseUrl}/api/admin/backup`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(backupRes.status === 200, 'Admin triggers database backup with HTTP 200');
    const backupData = await backupRes.json();
    assert(backupData.backupFile && backupData.backupFile.includes('backup-admin'), 'Backup file created on disk');

    // Clean up created test restaurant
    db.deleteRestaurantPermanently(newRest.id);
    db.deleteRestaurantPermanently(dupRest.id);
  } finally {
    server.close();
  }

  console.log('\n======================================================');
  console.log(`  Admin & RBAC Tests: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runAdminAndRolesTests().catch((err) => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
