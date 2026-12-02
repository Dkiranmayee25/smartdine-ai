import assert from 'node:assert';
import { describe, it, before } from 'node:test';
import { streakAndBadgeService, STARTER_BADGES } from '../src/server/services/streakAndBadgeService.js';
import { db } from '../src/server/db.js';

describe('Feature 3: Streaks and Badges Engine Tests', () => {
  const testUserId = `usr_test_${Date.now()}`;
  let sampleRestaurantId: string;
  let sampleRestaurantCoords: { lat: number; lng: number };

  before(() => {
    const all = db.getRestaurants();
    const r = all[0];
    sampleRestaurantId = r.id;
    sampleRestaurantCoords = { lat: r.latitude, lng: r.longitude };
  });

  it('3.1 Attended Reservation verification succeeds with valid booking', () => {
    const res = streakAndBadgeService.verifyAndRecordVisit({
      userId: testUserId,
      restaurantId: sampleRestaurantId,
      method: 'attended_reservation',
      reservationId: 'resv_test_123'
    });

    assert.strictEqual(res.success, true);
    assert.ok(res.visit);
    assert.strictEqual(res.visit.verified, true);
    assert.strictEqual(res.visit.method, 'attended_reservation');
  });

  it('3.2 Geofence verification: succeeds within ~300m, fails outside geofence', () => {
    const nearUserId = `usr_geo_near_${Date.now()}`;
    const farUserId = `usr_geo_far_${Date.now()}`;

    // ~50m away from restaurant
    const successRes = streakAndBadgeService.verifyAndRecordVisit({
      userId: nearUserId,
      restaurantId: sampleRestaurantId,
      method: 'geofence',
      userCoords: {
        lat: sampleRestaurantCoords.lat + 0.0003,
        lng: sampleRestaurantCoords.lng + 0.0003
      }
    });
    assert.strictEqual(successRes.success, true, 'Visit within geofence should be verified');

    // 5 km away
    const failRes = streakAndBadgeService.verifyAndRecordVisit({
      userId: farUserId,
      restaurantId: sampleRestaurantId,
      method: 'geofence',
      userCoords: {
        lat: sampleRestaurantCoords.lat + 0.05,
        lng: sampleRestaurantCoords.lng + 0.05
      }
    });
    assert.strictEqual(failRes.success, false, 'Visit outside geofence must fail verification');
    assert.ok(failRes.error?.includes('within 300 meters'));
  });

  it('3.3 Review verification: enforces 48h limit from dining date', () => {
    const reviewUserId = `usr_rev_${Date.now()}`;

    // Review submitted 10 hours after dining -> should succeed
    const validRes = streakAndBadgeService.verifyAndRecordVisit({
      userId: reviewUserId,
      restaurantId: sampleRestaurantId,
      method: 'review',
      visitedAt: new Date(Date.now() - 10 * 3600 * 1000).toISOString(),
      reviewCreatedAt: new Date().toISOString()
    });
    assert.strictEqual(validRes.success, true);

    // Review submitted 60 hours after dining (> 48h) -> should fail
    const invalidRes = streakAndBadgeService.verifyAndRecordVisit({
      userId: reviewUserId,
      restaurantId: sampleRestaurantId,
      method: 'review',
      visitedAt: new Date(Date.now() - 60 * 3600 * 1000).toISOString(),
      reviewCreatedAt: new Date().toISOString()
    });
    assert.strictEqual(invalidRes.success, false);
    assert.ok(invalidRes.error?.includes('within 48 hours'));
  });

  it('3.4 Anti-Abuse: enforces max 2 visits per day and prevents duplicates on same day', () => {
    const abuseUserId = `usr_abuse_${Date.now()}`;
    const all = db.getRestaurants();
    const r1 = all[0].id;
    const r2 = all[1].id;
    const r3 = all[2].id;

    // Visit 1 today -> success
    const v1 = streakAndBadgeService.verifyAndRecordVisit({
      userId: abuseUserId,
      restaurantId: r1,
      method: 'attended_reservation',
      reservationId: 'resv_1'
    });
    assert.strictEqual(v1.success, true);

    // Duplicate visit to r1 on same day -> blocked
    const vDup = streakAndBadgeService.verifyAndRecordVisit({
      userId: abuseUserId,
      restaurantId: r1,
      method: 'attended_reservation',
      reservationId: 'resv_dup'
    });
    assert.strictEqual(vDup.success, false);
    assert.ok(vDup.error?.includes('Multiple visits to the same restaurant on the same day'));

    // Visit 2 today to r2 -> success (2nd visit of the day)
    const v2 = streakAndBadgeService.verifyAndRecordVisit({
      userId: abuseUserId,
      restaurantId: r2,
      method: 'attended_reservation',
      reservationId: 'resv_2'
    });
    assert.strictEqual(v2.success, true);

    // Visit 3 today to r3 -> blocked by daily cap (max 2 per day)
    const v3 = streakAndBadgeService.verifyAndRecordVisit({
      userId: abuseUserId,
      restaurantId: r3,
      method: 'attended_reservation',
      reservationId: 'resv_3'
    });
    assert.strictEqual(v3.success, false);
    assert.ok(v3.error?.includes('Daily limit reached'));
  });

  it('3.5 Weekly Streak: increments across consecutive ISO weeks (Mon-Sun)', () => {
    const streakUser = `usr_streak_${Date.now()}`;
    const r = db.getRestaurants()[0];

    // Week 1 visit (14 days ago)
    const d1 = new Date(Date.now() - 14 * 24 * 3600 * 1000);
    const s1 = streakAndBadgeService.updateStreaks(streakUser, {
      id: 'v_s1',
      userId: streakUser,
      restaurantId: r.id,
      restaurantName: r.name,
      visitedAt: d1.toISOString(),
      method: 'attended_reservation',
      verified: true,
      createdAt: d1.toISOString()
    });
    assert.strictEqual(s1.weeklyStreak, 1);

    // Week 2 visit (7 days ago, consecutive)
    const d2 = new Date(Date.now() - 7 * 24 * 3600 * 1000);
    const s2 = streakAndBadgeService.updateStreaks(streakUser, {
      id: 'v_s2',
      userId: streakUser,
      restaurantId: r.id,
      restaurantName: r.name,
      visitedAt: d2.toISOString(),
      method: 'attended_reservation',
      verified: true,
      createdAt: d2.toISOString()
    });
    assert.strictEqual(s2.weeklyStreak, 2);

    // Week 3 visit (today, consecutive)
    const d3 = new Date();
    const s3 = streakAndBadgeService.updateStreaks(streakUser, {
      id: 'v_s3',
      userId: streakUser,
      restaurantId: r.id,
      restaurantName: r.name,
      visitedAt: d3.toISOString(),
      method: 'attended_reservation',
      verified: true,
      createdAt: d3.toISOString()
    });
    assert.strictEqual(s3.weeklyStreak, 3);
  });

  it('3.6 Streak Freeze: automatically consumes monthly freeze when a week is missed', () => {
    const freezeUser = `usr_freeze_${Date.now()}`;
    const r = db.getRestaurants()[0];

    // Week 1
    const d1 = new Date(Date.now() - 14 * 24 * 3600 * 1000);
    streakAndBadgeService.updateStreaks(freezeUser, {
      id: 'v_f1',
      userId: freezeUser,
      restaurantId: r.id,
      restaurantName: r.name,
      visitedAt: d1.toISOString(),
      method: 'attended_reservation',
      verified: true,
      createdAt: d1.toISOString()
    });

    // Jump 2 weeks forward (missed 1 full week in between)
    const dJump = new Date();
    const sAfterJump = streakAndBadgeService.updateStreaks(freezeUser, {
      id: 'v_f2',
      userId: freezeUser,
      restaurantId: r.id,
      restaurantName: r.name,
      visitedAt: dJump.toISOString(),
      method: 'attended_reservation',
      verified: true,
      createdAt: dJump.toISOString()
    });

    // Monthly freeze was available, so freeze was consumed and streak kept growing
    assert.strictEqual(sAfterJump.monthlyFreezesUsedThisMonth, 1);
    assert.strictEqual(sAfterJump.monthlyFreezesAvailable, 0);
    assert.strictEqual(sAfterJump.weeklyStreak, 2, 'Protected by streak freeze');
  });

  it('3.7 Badge Engine: unlocks First Bite and tracks progression across 14 badges', () => {
    const badgeUser = `usr_badge_${Date.now()}`;
    const all = db.getRestaurants();

    // Verify 14 starter badges are configured
    assert.strictEqual(STARTER_BADGES.length, 14);

    // Initial passport: 0 badges unlocked
    const initialPassport = streakAndBadgeService.getFoodPassport(badgeUser);
    assert.strictEqual(initialPassport.totalVerifiedVisits, 0);
    assert.strictEqual(initialPassport.badges.find(b => b.badgeId === 'first_bite')?.isUnlocked, false);

    // Record 1st verified visit
    const res = streakAndBadgeService.verifyAndRecordVisit({
      userId: badgeUser,
      restaurantId: all[0].id,
      method: 'attended_reservation',
      reservationId: 'resv_badge_test'
    });

    assert.strictEqual(res.success, true);
    assert.ok(res.newlyUnlockedBadges.some(b => b.badgeId === 'first_bite'), 'First Bite badge should unlock');

    const updatedPassport = streakAndBadgeService.getFoodPassport(badgeUser);
    const firstBite = updatedPassport.badges.find(b => b.badgeId === 'first_bite')!;
    assert.strictEqual(firstBite.isUnlocked, true);
    assert.strictEqual(firstBite.currentProgress, 1);
  });

  it('3.8 Admin Badge Grant and Revoke with audit logging', () => {
    const adminTargetUser = `usr_admin_target_${Date.now()}`;
    const adminUser = 'admin_super_1';

    // Admin grant 'century_club'
    const grantOk = streakAndBadgeService.adminGrantBadge(adminUser, adminTargetUser, 'century_club', 'Loyalty award');
    assert.strictEqual(grantOk, true);

    let passport = streakAndBadgeService.getFoodPassport(adminTargetUser);
    assert.strictEqual(passport.badges.find(b => b.badgeId === 'century_club')?.isUnlocked, true);

    // Admin revoke 'century_club'
    const revokeOk = streakAndBadgeService.adminRevokeBadge(adminUser, adminTargetUser, 'century_club', 'Audit adjustment');
    assert.strictEqual(revokeOk, true);

    passport = streakAndBadgeService.getFoodPassport(adminTargetUser);
    assert.strictEqual(passport.badges.find(b => b.badgeId === 'century_club')?.isUnlocked, false);
  });
});
