// Set test environment before importing server
process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = 'admin_auth_test@smartdine.ai';
process.env.ADMIN_PASSWORD = 'AdminSecurePassword!123';

import http from 'node:http';
import { AddressInfo } from 'node:net';
import { app } from '../server.js';
import { db, validatePasswordStrength } from '../src/server/db.js';
import { mailer } from '../src/server/services/mailer.js';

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

async function runRealAuthenticationTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Real Authentication & Security Tests   ');
  console.log('======================================================\n');

  db.seedAdminUser(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // ----------------------------------------------------
    // A1. PASSWORD SECURITY & MIGRATION
    // ----------------------------------------------------
    console.log('1. Password Strength Rules & Validation:');
    const tooShort = validatePasswordStrength('short1');
    assert(!tooShort.valid, 'Rejects passwords under 8 characters');

    const commonPwd = validatePasswordStrength('password');
    assert(!commonPwd.valid, 'Rejects top common password "password"');

    const commonDigits = validatePasswordStrength('12345678');
    assert(!commonDigits.valid, 'Rejects sequential numeric password "12345678"');

    const strongPwd = validatePasswordStrength('KiranDineSecure!2026');
    assert(strongPwd.valid && strongPwd.score >= 4, 'Accepts strong complex password with high score');

    console.log('\n2. Scrypt Hashing & Transparent Legacy PBKDF2 Re-Hashing:');
    const samplePwd = 'MySecureSecret123!';
    const scryptHash = db.hashPassword(samplePwd);
    assert(scryptHash.startsWith('scrypt$N=16384$r=8$p=1$'), 'New hashes use scrypt with N=16384 parameters');

    const scryptVerify = db.verifyPassword(samplePwd, scryptHash);
    assert(scryptVerify.valid && !scryptVerify.needsRehash, 'Scrypt password verifies correctly without rehash needed');

    // Simulate legacy PBKDF2 user in database
    const legacyEmail = `legacy_${Date.now()}@smartdine.ai`;
    const legacySalt = 'ab12cd34ef56';
    const legacyUser = db.createUser('Legacy User', legacyEmail, 'TemporarySecret!123');
    // Force legacy PBKDF2 format
    const legacyPbkdf2Hash = `mocklegacyhash:${legacySalt}`;
    // Replace with a real PBKDF2 hash using node's crypto
    const crypto = await import('node:crypto');
    const realPbkdf2 = crypto.pbkdf2Sync('LegacyPassword!123', legacySalt, 10000, 64, 'sha512').toString('hex') + ':' + legacySalt;
    legacyUser.passwordHash = realPbkdf2;

    const legacyVerify = db.verifyPassword('LegacyPassword!123', realPbkdf2);
    assert(legacyVerify.valid && legacyVerify.needsRehash, 'Legacy PBKDF2 hash recognized and marked for re-hash');

    // Transparent migration on verifyCredentials
    const authenticatedUser = db.verifyCredentials(legacyEmail, 'LegacyPassword!123');
    assert(authenticatedUser !== null, 'Legacy credentials authenticate successfully');
    assert(Boolean(authenticatedUser?.passwordHash.startsWith('scrypt$')), 'Legacy user password transparently re-hashed to scrypt');

    // ----------------------------------------------------
    // A2. SESSIONS, COOKIES & CSRF PROTECTION
    // ----------------------------------------------------
    console.log('\n3. HttpOnly Session Cookies & CSRF Protection:');
    const testUserEmail = `cookie_user_${Date.now()}@smartdine.ai`;
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Cookie User',
        email: testUserEmail,
        password: 'KiranDineSecure!2026',
        rememberMe: true
      })
    });
    assert(regRes.status === 201, 'Registration returns HTTP 201');

    const setCookieHeaders = regRes.headers.getSetCookie ? regRes.headers.getSetCookie() : [regRes.headers.get('set-cookie') || ''];
    const sessionCookieStr = setCookieHeaders.join('; ');
    assert(sessionCookieStr.includes('smartdine_session='), 'Response sets smartdine_session cookie');
    assert(sessionCookieStr.includes('HttpOnly'), 'smartdine_session cookie is HttpOnly');
    assert(sessionCookieStr.includes('SameSite=Lax'), 'smartdine_session cookie enforces SameSite=Lax');
    assert(sessionCookieStr.includes('smartdine_csrf='), 'Response sets smartdine_csrf double-submit cookie');

    // Extract cookies
    const sessionMatch = sessionCookieStr.match(/smartdine_session=([^;]+)/);
    const csrfMatch = sessionCookieStr.match(/smartdine_csrf=([^;]+)/);
    const sessionVal = sessionMatch ? decodeURIComponent(sessionMatch[1]) : '';
    const csrfVal = csrfMatch ? decodeURIComponent(csrfMatch[1]) : '';

    // Authenticated request using cookie to /api/auth/me
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: `smartdine_session=${sessionVal}; smartdine_csrf=${csrfVal}` }
    });
    assert(meRes.status === 200, 'Authenticated request with smartdine_session cookie returns HTTP 200');
    const meData = await meRes.json();
    assert(meData.email === testUserEmail, 'Returns authenticated user matching cookie session');

    // CSRF Protection: state-changing POST without CSRF header should return 403
    const csrfBlockedRes = await fetch(`${baseUrl}/api/auth/change-email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `smartdine_session=${sessionVal}; smartdine_csrf=${csrfVal}`
        // Missing X-CSRF-Token!
      },
      body: JSON.stringify({ newEmail: 'blocked_email@smartdine.ai' })
    });
    assert(csrfBlockedRes.status === 403, 'State-changing cookie request without X-CSRF-Token is rejected with HTTP 403');

    // CSRF Protection: request with matching CSRF header succeeds
    const csrfAllowedRes = await fetch(`${baseUrl}/api/auth/change-email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfVal,
        Cookie: `smartdine_session=${sessionVal}; smartdine_csrf=${csrfVal}`
      },
      body: JSON.stringify({ newEmail: `verified_${Date.now()}@smartdine.ai` })
    });
    assert(csrfAllowedRes.status === 200, 'State-changing request with valid X-CSRF-Token is accepted with HTTP 200');

    // Active Sessions Management
    console.log('\n4. Active Sessions Tracking & Remote Invalidation:');
    const sessionsRes = await fetch(`${baseUrl}/api/auth/sessions`, {
      headers: { Cookie: `smartdine_session=${sessionVal}; smartdine_csrf=${csrfVal}` }
    });
    assert(sessionsRes.status === 200, 'GET /api/auth/sessions returns HTTP 200');
    const sessionsList = await sessionsRes.json();
    assert(Array.isArray(sessionsList) && sessionsList.length >= 1, 'Active sessions list returned');
    assert(sessionsList.some((s: any) => s.isCurrent === true), 'Current session is flagged with isCurrent: true');

    // Revoke all other sessions
    const revokeOthersRes = await fetch(`${baseUrl}/api/auth/sessions/revoke-others`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfVal,
        Cookie: `smartdine_session=${sessionVal}; smartdine_csrf=${csrfVal}`
      }
    });
    assert(revokeOthersRes.status === 200, 'POST /api/auth/sessions/revoke-others returns HTTP 200');

    // ----------------------------------------------------
    // A3. ACCOUNT LIFECYCLE: VERIFICATION & PASSWORD RESET
    // ----------------------------------------------------
    console.log('\n5. Email Verification & Guarded Actions:');
    const unverifiedEmail = `unverified_${Date.now()}@smartdine.ai`;
    mailer.clearDevOutbox();

    const unverifiedReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Unverified Diner',
        email: unverifiedEmail,
        password: 'KiranDineSecure!2026'
      })
    });
    const unverifiedData = await unverifiedReg.json();
    const unverifiedToken = unverifiedData.token;

    // Check dev outbox for verification email
    const outboxEmail = mailer.getLatestEmailFor(unverifiedEmail);
    assert(Boolean(outboxEmail && outboxEmail.token), 'Verification email generated and dispatched to outbox');
    const vToken = outboxEmail?.token || '';

    // Unverified user attempting table reservation should be blocked with 403
    const sampleRestaurant = db.getRestaurants()[0];
    const bookingDate = new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0];
    const blockedReservation = await fetch(`${baseUrl}/api/restaurants/${sampleRestaurant.id}/reservations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${unverifiedToken}`
      },
      body: JSON.stringify({
        guestName: 'Unverified Diner',
        partySize: 2,
        date: bookingDate,
        timeSlot: '19:30'
      })
    });
    assert(blockedReservation.status === 403, 'Unverified user cannot book table reservations (HTTP 403)');
    const blockedData = await blockedReservation.json();
    assert(blockedData.code === 'EMAIL_VERIFICATION_REQUIRED', 'Returns EMAIL_VERIFICATION_REQUIRED error code');

    // Verify email with token
    const verifyRes = await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: vToken })
    });
    assert(verifyRes.status === 200, 'POST /api/auth/verify-email verifies user with valid token');

    // Unverified user can now book reservations
    const allowedReservation = await fetch(`${baseUrl}/api/restaurants/${sampleRestaurant.id}/reservations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${unverifiedToken}`
      },
      body: JSON.stringify({
        guestName: 'Now Verified Diner',
        partySize: 2,
        date: bookingDate,
        timeSlot: '19:30'
      })
    });
    assert(allowedReservation.status === 201, 'Verified user can book table reservations successfully (HTTP 201)');

    // Forgot password flow
    console.log('\n6. Forgot Password, Anti-Enumeration & Reset Flow:');
    const forgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: unverifiedEmail })
    });
    assert(forgotRes.status === 200, 'Forgot password returns HTTP 200');
    const resetMail = mailer.getLatestEmailFor(unverifiedEmail);
    assert(Boolean(resetMail && resetMail.token), 'Password reset token generated and sent via mailer');
    const rToken = resetMail?.token || '';

    // Non-existent email returns same generic message (anti-enumeration)
    const fakeForgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'definitely_does_not_exist_999@smartdine.ai' })
    });
    const fakeForgotData = await fakeForgotRes.json();
    assert(fakeForgotRes.status === 200 && fakeForgotData.message.includes('If an account exists'), 'Non-existent email returns generic anti-enumeration message');

    // Reset password with token
    const resetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: rToken, newPassword: 'BrandNewSecurePassword!2026' })
    });
    assert(resetRes.status === 200, 'Reset password succeeds with valid token (HTTP 200)');

    // Previous session is invalidated
    const prevSessionCheck = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${unverifiedToken}` }
    });
    assert(prevSessionCheck.status === 401, 'All sessions invalidated following password reset');

    // Login with new password
    const newLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: unverifiedEmail, password: 'BrandNewSecurePassword!2026' })
    });
    assert(newLoginRes.status === 200, 'Login with new password succeeds');
    const newAuthData = await newLoginRes.json();
    const newAuthToken = newAuthData.token;

    // ----------------------------------------------------
    // A4. PRIVACY, DATA EXPORT & ABUSE PROTECTION
    // ----------------------------------------------------
    console.log('\n7. Privacy Compliance (Download My Data & Cascading Deletion):');
    const exportRes = await fetch(`${baseUrl}/api/user/data-export`, {
      headers: { Authorization: `Bearer ${newAuthToken}` }
    });
    assert(exportRes.status === 200, 'GET /api/user/data-export returns HTTP 200');
    const exportData = await exportRes.json();
    assert(exportData.profile && exportData.reservations, 'Exported JSON bundle includes profile and reservations');

    // Delete Account
    const deleteAccountRes = await fetch(`${baseUrl}/api/user/account`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${newAuthToken}` }
    });
    assert(deleteAccountRes.status === 200, 'DELETE /api/user/account deletes account with HTTP 200');

    // Deleted account token is rejected
    const deletedMeRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${newAuthToken}` }
    });
    assert(deletedMeRes.status === 401, 'Deleted user cannot authenticate');

    console.log('\n8. Abuse Protection (Progressive Lockout & Security Headers):');
    // Security headers verification
    const healthHeaders = await fetch(`${baseUrl}/api/health`);
    assert(healthHeaders.headers.get('x-content-type-options') === 'nosniff', 'Response includes X-Content-Type-Options: nosniff');
    assert(healthHeaders.headers.get('x-frame-options') === 'DENY', 'Response includes X-Frame-Options: DENY');
    assert(healthHeaders.headers.get('referrer-policy') === 'strict-origin-when-cross-origin', 'Response includes Referrer-Policy');

    // Progressive lockout test
    const targetLockoutEmail = `lockout_${Date.now()}@smartdine.ai`;
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Lockout Target', email: targetLockoutEmail, password: 'InitialPassword!123' })
    });

    let lockedStatus = 0;
    for (let i = 0; i < 6; i++) {
      const failRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetLockoutEmail, password: 'WrongPassword!123' })
      });
      if (failRes.status === 423) {
        lockedStatus = 423;
        break;
      }
    }
    assert(lockedStatus === 423, 'Account is locked with HTTP 423 after repeated failed login attempts');

    console.log('\n9. Continue with Google Authentication:');
    const googleRes = await fetch(`${baseUrl}/api/auth/oauth/google`);
    assert(googleRes.status === 200, 'GET /api/auth/oauth/google returns HTTP 200');
    const googleData = await googleRes.json();
    assert(typeof googleData.enabled === 'boolean', 'Returns enabled flag for OAuth');

    const googleCallbackRes = await fetch(`${baseUrl}/api/auth/oauth/google/callback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test_google_diner@smartdine.ai', name: 'Google Diner' })
    });
    assert(googleCallbackRes.status === 200, 'POST /api/auth/oauth/google/callback returns HTTP 200');
    const googleUser = await googleCallbackRes.json();
    assert(googleUser.user && googleUser.user.email === 'test_google_diner@smartdine.ai', 'Google user authenticated successfully');
    assert(googleUser.user.role === 'user', 'Google user assigned default diner role');
    const googleCookies = googleCallbackRes.headers.get('set-cookie') || '';
    assert(googleCookies.includes('smartdine_session='), 'Google login sets HttpOnly session cookie');
  } finally {
    server.close();
  }

  console.log('\n======================================================');
  console.log(`  Real Authentication Tests: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) process.exit(1);
}

runRealAuthenticationTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
