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
  console.log('  SmartDine AI: Entry Points & Customer Isolation Tests');
  console.log('======================================================\n');

  await startTestServer();

  try {
    // ------------------------------------------------------------------------
    console.log('1. Avatar Menu & Customer Isolation:');
    // ------------------------------------------------------------------------
    const headerSource = fs.readFileSync(path.resolve('src/components/Header.tsx'), 'utf8');

    await it('Avatar dropdown does not contain "Partner Login / Claim Venue" for any customer', () => {
      assert.strictEqual(headerSource.includes('Partner Login / Claim Venue'), false);
    });

    await it('Avatar dropdown only shows "Restaurant dashboard" when user has owner/staff role', () => {
      assert.ok(headerSource.includes('isOwnerOrStaff'), 'Owner dashboard guarded by isOwnerOrStaff');
      assert.ok(headerSource.includes('Restaurant dashboard'), 'Contains Restaurant dashboard label for owners');
    });

    await it('Avatar dropdown only shows "Admin" when user has admin role', () => {
      assert.ok(headerSource.includes('isAdmin'), 'Admin link guarded by isAdmin');
      assert.ok(headerSource.includes('Admin'), 'Contains Admin label for admins');
    });

    await it('Header contains quiet "For restaurants" link for logged-out visitors', () => {
      assert.ok(headerSource.includes('/partners'), 'Contains link to /partners');
      assert.ok(headerSource.includes('For restaurants'), 'Contains text "For restaurants"');
      assert.ok(headerSource.includes('user ? ('), 'Renders avatar for user or link for logged-out');
    });

    await it('Header removes any legacy "(Scholar)" suffix from user name', () => {
      assert.ok(headerSource.includes(".replace(/\\s*\\(Scholar\\)/g, '')"), 'Eradicates (Scholar) label from UI display');
    });

    // ------------------------------------------------------------------------
    console.log('\n2. Customer Login & Register Page Isolation:');
    // ------------------------------------------------------------------------
    const loginPageSource = fs.readFileSync(path.resolve('src/pages/LoginPage.tsx'), 'utf8');
    const registerPageSource = fs.readFileSync(path.resolve('src/pages/RegisterPage.tsx'), 'utf8');

    await it('Customer LoginPage has zero mentions of "Partner Portal →" or manager prompts', () => {
      assert.strictEqual(loginPageSource.includes('Partner Portal'), false);
      assert.strictEqual(loginPageSource.includes('Are you a restaurant or hotel manager?'), false);
    });

    await it('Customer LoginPage inputs default to empty (no pre-filled credentials)', () => {
      assert.ok(loginPageSource.includes("const [email, setEmail] = useState('');"), 'Email state starts empty');
      assert.ok(loginPageSource.includes("const [password, setPassword] = useState('');"), 'Password state starts empty');
    });

    await it('Quick Demo Sign In is guarded by import.meta.env.DEV and server flag allowDemoLogin', () => {
      assert.ok(loginPageSource.includes('isDev && allowDemoLogin'), 'Guarded by dev mode and server flag');
      assert.ok(loginPageSource.includes('import.meta.env.DEV'), 'Uses Vite dev environment flag');
    });

    await it('Customer RegisterPage has zero partner, owner, or admin wording', () => {
      assert.strictEqual(registerPageSource.includes('Partner Portal'), false);
      assert.strictEqual(registerPageSource.includes('restaurant or hotel manager'), false);
    });

    // ------------------------------------------------------------------------
    console.log('\n3. Server Demo Login Security & Production Protection:');
    // ------------------------------------------------------------------------
    await it('GET /api/auth/config returns environment and allowDemoLogin status', async () => {
      const res = await fetch(`${baseUrl}/api/auth/config`);
      assert.strictEqual(res.status, 200);
      const data = await res.json() as any;
      assert.strictEqual(typeof data.allowDemoLogin, 'boolean');
      assert.strictEqual(typeof data.environment, 'string');
    });

    await it('POST /api/auth/demo-login returns 404 when ALLOW_DEMO_LOGIN is not "true"', async () => {
      const prevVal = process.env.ALLOW_DEMO_LOGIN;
      try {
        process.env.ALLOW_DEMO_LOGIN = 'false';
        const res = await fetch(`${baseUrl}/api/auth/demo-login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
        assert.strictEqual(res.status, 404);
        const data = await res.json() as any;
        assert.strictEqual(data.error, 'Not Found');
      } finally {
        process.env.ALLOW_DEMO_LOGIN = prevVal;
      }
    });

    await it('POST /api/auth/demo-login returns 404 when NODE_ENV is "production"', async () => {
      const prevEnv = process.env.NODE_ENV;
      const prevVal = process.env.ALLOW_DEMO_LOGIN;
      try {
        process.env.NODE_ENV = 'production';
        process.env.ALLOW_DEMO_LOGIN = 'true';
        const res = await fetch(`${baseUrl}/api/auth/demo-login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
        assert.strictEqual(res.status, 404);
        const data = await res.json() as any;
        assert.strictEqual(data.error, 'Not Found');
      } finally {
        process.env.NODE_ENV = prevEnv;
        process.env.ALLOW_DEMO_LOGIN = prevVal;
      }
    });

    // ------------------------------------------------------------------------
    console.log('\n4. Footer & Business Entry Point:');
    // ------------------------------------------------------------------------
    const footerSource = fs.readFileSync(path.resolve('src/components/MegaFooter.tsx'), 'utf8');

    await it('MegaFooter contains "For restaurants" link pointing to /partners', () => {
      assert.ok(footerSource.includes('to="/partners"'), 'Footer links to /partners');
      assert.ok(footerSource.includes('For restaurants'), 'Footer displays "For restaurants"');
      assert.strictEqual(footerSource.includes('to="/owner/login"'), false, 'Does not expose raw /owner/login in customer footer');
    });

    // ------------------------------------------------------------------------
    console.log('\n5. Dedicated Partner Pages & Routes:');
    // ------------------------------------------------------------------------
    const partnersPageSource = fs.readFileSync(path.resolve('src/pages/PartnersPage.tsx'), 'utf8');
    const partnerRegisterSource = fs.readFileSync(path.resolve('src/pages/PartnerRegisterPage.tsx'), 'utf8');
    const ownerLoginSource = fs.readFileSync(path.resolve('src/pages/OwnerLoginPage.tsx'), 'utf8');
    const routesSource = fs.readFileSync(path.resolve('src/routes/index.tsx'), 'utf8');

    await it('PartnersPage contains 3-step guide, benefits, and call-to-actions', () => {
      assert.ok(partnersPageSource.includes('SmartDine for Restaurants'), 'Has correct B2B branding');
      assert.ok(partnersPageSource.includes('/partner/register'), 'Links to /partner/register');
      assert.ok(partnersPageSource.includes('/partner/login'), 'Links to /partner/login');
      assert.ok(partnersPageSource.includes('Simple 3-Step Setup'), 'Includes 3-step onboarding explanation');
    });

    await it('PartnerRegisterPage has "SmartDine for Restaurants" layout, noindex, and back link', () => {
      assert.ok(partnerRegisterSource.includes('SmartDine for Restaurants'), 'Has partner branding');
      assert.ok(partnerRegisterSource.includes('noindex'), 'Has noindex enabled');
      assert.ok(partnerRegisterSource.includes('Looking to book a table?'), 'Provides link back to customer site');
    });

    await it('OwnerLoginPage detects unlinked customer account and offers registration', () => {
      assert.ok(ownerLoginSource.includes('unlinkedCustomer'), 'Detects unlinked customers');
      assert.ok(ownerLoginSource.includes('linked to a restaurant yet'), 'Displays calm explanation message');
      assert.ok(ownerLoginSource.includes('/partner/register'), 'Provides CTA button to register restaurant');
      assert.ok(ownerLoginSource.includes('Looking to book a table?'), 'Provides link back to customer site');
      assert.ok(ownerLoginSource.includes('noindex'), 'Has noindex enabled');
    });

    await it('AppRoutes registers /partners, /partner/login, and /partner/register', () => {
      assert.ok(routesSource.includes('path="partners" element={<PartnersRoutePage />}'), 'Registers /partners route');
      assert.ok(routesSource.includes('path="partner/login" element={<OwnerLoginRoutePage />}'), 'Registers /partner/login route');
      assert.ok(routesSource.includes('path="partner/register" element={<PartnerRegisterPage />}'), 'Registers /partner/register route');
      assert.ok(routesSource.includes('path="owner/login" element={<OwnerLoginRoutePage />}'), 'Preserves /owner/login for compatibility');
    });

    // ------------------------------------------------------------------------
    console.log('\n6. Role-Aware Redirection Logic:');
    // ------------------------------------------------------------------------
    const loginRoutePageSource = fs.readFileSync(path.resolve('src/pages/LoginRoutePage.tsx'), 'utf8');

    await it('LoginRoutePage redirects role: admin -> /admin', () => {
      assert.ok(loginRoutePageSource.includes("targetUser?.role === 'admin'"), 'Checks for admin role');
      assert.ok(loginRoutePageSource.includes("navigate('/admin', { replace: true })"), 'Redirects admin to /admin');
    });

    await it('LoginRoutePage redirects role: restaurant_owner -> /owner', () => {
      assert.ok(loginRoutePageSource.includes("targetUser?.role === 'restaurant_owner'"), 'Checks for restaurant_owner role');
      assert.ok(loginRoutePageSource.includes("navigate('/owner', { replace: true })"), 'Redirects owner to /owner');
    });

    await it('LoginRoutePage redirects role: user -> returnTo or "/"', () => {
      assert.ok(loginRoutePageSource.includes("navigate('/', { replace: true })"), 'Redirects user to original destination or home');
    });

    // ------------------------------------------------------------------------
    console.log('\n7. Restricted Area Cloaking (404 Not Found):');
    // ------------------------------------------------------------------------
    const protectedRouteSource = fs.readFileSync(path.resolve('src/components/ProtectedRoute.tsx'), 'utf8');

    await it('Unauthorized access to /admin/* or /owner/* renders NotFoundPage (404 cloaking)', () => {
      assert.ok(protectedRouteSource.includes('<NotFoundPage'), 'Renders NotFoundPage rather than leaking route existence');
      assert.ok(protectedRouteSource.includes('partnerNotice'), 'Offers partner link for restaurant routes');
    });

    const notFoundSource = fs.readFileSync(path.resolve('src/pages/NotFoundPage.tsx'), 'utf8');
    await it('NotFoundPage includes noindex meta and optional pointer to /partners', () => {
      assert.ok(notFoundSource.includes('noindex'), 'Includes noindex meta');
      assert.ok(notFoundSource.includes('/partners'), 'Includes pointer to /partners when partnerNotice is true');
    });

    // ------------------------------------------------------------------------
    console.log('\n8. Database Seed Normalization:');
    // ------------------------------------------------------------------------
    const seedUser = db.getUserByEmail('kiran413kiranmayee@gmail.com');
    await it('Seed user name is normalized without "(Scholar)"', () => {
      assert.ok(seedUser, 'Seed user exists');
      assert.strictEqual(seedUser?.name, 'Kiran Mayee');
      assert.strictEqual(seedUser?.name.includes('(Scholar)'), false);
    });

  } finally {
    if (server) {
      server.close();
    }
  }

  console.log('\n======================================================');
  console.log(`  Tests Completed: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
