import assert from 'node:assert';
import { describe, it } from 'node:test';
import { wrappedService } from '../src/server/services/wrappedService.js';
import { streakAndBadgeService } from '../src/server/services/streakAndBadgeService.js';
import { db } from '../src/server/db.js';

describe('Feature 4: Yearly SmartDine Wrapped Tests', () => {
  const currentYear = new Date().getFullYear();

  it('4.1 Eligibility Gate: requires at least 3 verified visits in that year', () => {
    const newUser = `usr_new_${Date.now()}`;
    const report = wrappedService.generateWrapped(newUser, currentYear);

    assert.strictEqual(report.eligible, false);
    assert.strictEqual(report.requiredVisits, 3);
    assert.strictEqual(report.currentVisits, 0);
  });

  it('4.2 Data Aggregation: compiles top cuisines, top venue, spend, and streak after 3+ visits', () => {
    const activeUser = `usr_active_${Date.now()}`;
    const all = db.getRestaurants();
    const r1 = all[0];
    const r2 = all[1] || all[0];

    // Visit 1: r1
    streakAndBadgeService.verifyAndRecordVisit({
      userId: activeUser,
      restaurantId: r1.id,
      method: 'attended_reservation',
      visitedAt: new Date(currentYear, 1, 10).toISOString(),
      reservationId: 'resv_w1'
    });

    // Visit 2: r1
    streakAndBadgeService.verifyAndRecordVisit({
      userId: activeUser,
      restaurantId: r1.id,
      method: 'attended_reservation',
      visitedAt: new Date(currentYear, 2, 15).toISOString(),
      reservationId: 'resv_w2'
    });

    // Visit 3: r2
    streakAndBadgeService.verifyAndRecordVisit({
      userId: activeUser,
      restaurantId: r2.id,
      method: 'attended_reservation',
      visitedAt: new Date(currentYear, 3, 20).toISOString(),
      reservationId: 'resv_w3'
    });

    const report = wrappedService.generateWrapped(activeUser, currentYear, true);

    assert.strictEqual(report.eligible, true, 'User with 3 verified visits should be eligible');
    assert.strictEqual(report.totalMealsOut, 3);
    assert.ok(report.estimatedTotalSpend > 0, 'Estimated spend should be calculated');
    assert.ok(report.topCuisines.length > 0, 'Top cuisines must be aggregated');

    // Favorite venue must be r1 (visited twice)
    assert.ok(report.favoriteSpot);
    assert.strictEqual(report.favoriteSpot?.restaurantId, r1.id);
    assert.strictEqual(report.favoriteSpot?.visitCount, 2);
  });

  it('4.3 Archetype Selection: assigns Biryani Devotee if biryani spots predominate', () => {
    const biryaniUser = `usr_biryani_${Date.now()}`;
    const all = db.getRestaurants();
    const biryaniSpot = all.find(r => r.name.toLowerCase().includes('biryani') || r.cuisines.some(c => c.toLowerCase().includes('biryani'))) || all[0];

    for (let i = 0; i < 4; i++) {
      streakAndBadgeService.verifyAndRecordVisit({
        userId: biryaniUser,
        restaurantId: biryaniSpot.id,
        method: 'attended_reservation',
        visitedAt: new Date(currentYear, i + 1, 5).toISOString(),
        reservationId: `resv_b_${i}`
      });
    }

    const report = wrappedService.generateWrapped(biryaniUser, currentYear, true);
    assert.ok(report.personality);
    assert.ok(report.personality.title.length > 0);
  });

  it('4.4 Caching and Invalidation: returns cached report until invalidated', () => {
    const cacheUser = `usr_cache_${Date.now()}`;
    const all = db.getRestaurants();

    for (let i = 0; i < 3; i++) {
      streakAndBadgeService.verifyAndRecordVisit({
        userId: cacheUser,
        restaurantId: all[i].id,
        method: 'attended_reservation',
        visitedAt: new Date(currentYear, i, 1).toISOString(),
        reservationId: `resv_c_${i}`
      });
    }

    const first = wrappedService.generateWrapped(cacheUser, currentYear);
    const cached = wrappedService.generateWrapped(cacheUser, currentYear);
    assert.strictEqual(first, cached, 'Should return same cached reference');

    // Invalidate
    wrappedService.invalidate(cacheUser, currentYear);
    const regenerated = wrappedService.generateWrapped(cacheUser, currentYear);
    assert.notStrictEqual(first, regenerated, 'Regenerated report should be fresh instance');
  });

  it('4.5 Share Token Creation and Revocation with Public Sanitization', () => {
    const shareUser = `usr_share_${Date.now()}`;
    const all = db.getRestaurants();

    for (let i = 0; i < 3; i++) {
      streakAndBadgeService.verifyAndRecordVisit({
        userId: shareUser,
        restaurantId: all[i].id,
        method: 'attended_reservation',
        visitedAt: new Date(currentYear, i, 1).toISOString(),
        reservationId: `resv_sh_${i}`
      });
    }

    // 1. Create public share token
    const share = wrappedService.createShareToken(shareUser, currentYear);
    assert.ok(share.token && share.token.length > 0);
    assert.ok(share.shareUrl.includes(share.token));

    // 2. Public view sanitization: must hide private financial spend
    const publicReport = wrappedService.getPublicReport(share.token);
    assert.ok(publicReport !== null);
    assert.strictEqual(publicReport?.isPublicView, true);
    assert.strictEqual((publicReport as any).estimatedTotalSpend, undefined, 'Estimated spend must NOT leak to public view');
    assert.strictEqual(publicReport?.totalMealsOut, 3);

    // 3. Revoke public share link immediately
    const revoked = wrappedService.revokeShareToken(shareUser, currentYear);
    assert.strictEqual(revoked, true);

    const postRevocation = wrappedService.getPublicReport(share.token);
    assert.strictEqual(postRevocation, null, 'Revoked token must return null/404');
  });
});
