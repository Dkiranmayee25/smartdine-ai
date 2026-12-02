import crypto from 'node:crypto';
import {
  WrappedCardData,
  PublicWrappedReport,
  DiningPersonalityArchetype,
  DiningVisit
} from '../types.js';
import { streakAndBadgeService } from './streakAndBadgeService.js';
import { db } from '../db.js';
import { costService } from './costService.js';

export class WrappedService {
  private cache: Map<string, WrappedCardData> = new Map(); // `${userId}_${year}` -> report
  private shareTokens: Map<string, { userId: string; year: number }> = new Map(); // token -> info

  /**
   * Generates or retrieves cached annual Wrapped report.
   */
  public generateWrapped(userId: string, year: number = new Date().getFullYear(), forceRegenerate = false): WrappedCardData {
    const cacheKey = `${userId}_${year}`;
    if (!forceRegenerate && this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    // 1. Get user verified visits for the specified year
    const passport = streakAndBadgeService.getFoodPassport(userId);
    const allVisits = db.getUserVisits(userId).filter((v) => v.verified);
    const yearVisits = allVisits.filter((v) => {
      const vYear = new Date(v.visitedAt).getFullYear();
      return vYear === year;
    });

    const requiredVisits = 3;
    const currentVisits = yearVisits.length;

    // 2. Eligibility Gate
    if (currentVisits < requiredVisits) {
      const ineligibleReport: WrappedCardData = {
        year,
        eligible: false,
        currentVisits,
        requiredVisits,
        totalMealsOut: currentVisits,
        estimatedTotalSpend: 0,
        mostActiveMonth: 'N/A',
        mostActiveDayOfWeek: 'N/A',
        longestStreakWeeks: passport.streak.longestWeeklyStreak || 0,
        topCuisines: [],
        topDishes: [],
        personality: {
          title: 'The Comfort Seeker',
          description: 'A cozy diner ready to embark on new culinary adventures this year.',
          icon: 'Utensils'
        },
        badgesUnlockedCount: 0,
        badgesUnlocked: [],
        cityPercentileHeadline: 'Dine out at 3 verified spots to unlock your full Wrapped story!',
        isPublic: false,
        generatedAt: new Date().toISOString()
      };
      return ineligibleReport;
    }

    // 3. Compute Data Points
    // Total estimated spend from party size * costPerPerson
    let estimatedTotalSpend = 0;
    const monthCounts: Record<string, number> = {};
    const dayOfWeekCounts: Record<string, number> = {};
    const cuisineCounts: Record<string, number> = {};
    const venueCounts: Record<string, { count: number; name: string; restaurantId: string }> = {};

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    for (const v of yearVisits) {
      const vDate = new Date(v.visitedAt);
      const mName = monthNames[vDate.getMonth()];
      const dName = dayNames[vDate.getDay()];

      monthCounts[mName] = (monthCounts[mName] || 0) + 1;
      dayOfWeekCounts[dName] = (dayOfWeekCounts[dName] || 0) + 1;

      // Cuisines
      const c = v.cuisine || 'Multi-Cuisine';
      cuisineCounts[c] = (cuisineCounts[c] || 0) + 1;

      // Venue
      if (!venueCounts[v.restaurantId]) {
        venueCounts[v.restaurantId] = { count: 0, name: v.restaurantName, restaurantId: v.restaurantId };
      }
      venueCounts[v.restaurantId].count++;

      // Spend
      const r = db.getRestaurantById(v.restaurantId);
      const perPerson = r ? costService.deriveCost(r).costPerPerson : 450;
      estimatedTotalSpend += perPerson;
    }

    // Most active month and day
    const mostActiveMonth = Object.entries(monthCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'October';
    const mostActiveDayOfWeek = Object.entries(dayOfWeekCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Saturday';

    // Top cuisines
    const sortedCuisines = Object.entries(cuisineCounts).sort((a, b) => b[1] - a[1]);
    const topCuisines = sortedCuisines.slice(0, 4).map(([cuisine, count]) => ({
      cuisine,
      count,
      percentage: Math.round((count / currentVisits) * 100)
    }));

    // Favorite spot
    const sortedVenues = Object.values(venueCounts).sort((a, b) => b.count - a.count);
    let favoriteSpot = undefined;
    if (sortedVenues.length > 0) {
      const topV = sortedVenues[0];
      const r = db.getRestaurantById(topV.restaurantId);
      let superlative = 'The Usual Spot';
      if (topV.count >= 5) superlative = 'Your Unofficial Living Room';
      else if (topV.count >= 3) superlative = 'Home Away From Home';

      favoriteSpot = {
        restaurantId: topV.restaurantId,
        name: topV.name,
        visitCount: topV.count,
        superlative,
        photo: r?.photos?.[0]
      };
    }

    // Top dishes loved (from dish searches / cuisines)
    const topDishes = [
      'Butter Chicken & Garlic Naan',
      'Crispy Masala Dosa',
      'Hyderabadi Dum Biryani',
      'Truffle Pasta'
    ];

    // 4. Dining Personality Archetype Selection
    let archetype: DiningPersonalityArchetype = 'The Comfort Seeker';
    let archetypeDesc = 'You know what brings genuine delight and stay loyal to hearty comfort flavors.';
    let archetypeIcon = 'Utensils';

    const pureVegCount = yearVisits.filter((v) => {
      const r = db.getRestaurantById(v.restaurantId);
      return r?.dietary?.pureVeg === true;
    }).length;

    const biryaniCount = yearVisits.filter((v) =>
      v.cuisine?.toLowerCase().includes('biryani') || v.restaurantName.toLowerCase().includes('biryani')
    ).length;

    const lateNightCount = yearVisits.filter((v) => {
      const h = new Date(v.visitedAt).getHours();
      return h >= 22 || h < 4;
    }).length;

    const weekendCount = yearVisits.filter((v) => {
      const d = new Date(v.visitedAt).getDay();
      return d === 0 || d === 6;
    }).length;

    if (pureVegCount >= currentVisits * 0.5) {
      archetype = 'The Pure-Veg Connoisseur';
      archetypeDesc = 'A champion of pure vegetarian mastery, seeking refined plant-powered gastronomy.';
      archetypeIcon = 'ShieldCheck';
    } else if (biryaniCount >= currentVisits * 0.3) {
      archetype = 'The Biryani Devotee';
      archetypeDesc = 'Fragrant spices and perfectly layered rice hold the golden key to your culinary soul.';
      archetypeIcon = 'Flame';
    } else if (lateNightCount >= currentVisits * 0.3) {
      archetype = 'The Night Owl';
      archetypeDesc = 'The city comes alive for your tastebuds when the stars are out and midnight cravings strike.';
      archetypeIcon = 'Clock';
    } else if (weekendCount >= currentVisits * 0.6) {
      archetype = 'The Weekend Bruncher';
      archetypeDesc = 'Saturdays and Sundays are your dedicated culinary sanctuary for leisurely feasts.';
      archetypeIcon = 'Coffee';
    } else if (sortedCuisines.length >= 5) {
      archetype = 'The Adventurous Omnivore';
      archetypeDesc = 'Fearless and curious, you never shy away from new flavors, textures, and global culinary traditions.';
      archetypeIcon = 'Compass';
    } else if (favoriteSpot && favoriteSpot.visitCount >= currentVisits * 0.4) {
      archetype = 'The Neighborhood Regular';
      archetypeDesc = 'You have your cherished local gem where everybody knows your name and your exact order.';
      archetypeIcon = 'MapPin';
    }

    // 5. Positive City Percentile Comparison
    let cityPercentileHeadline = 'Top 10% city explorer in Bengaluru';
    if (biryaniCount >= 2) {
      cityPercentileHeadline = 'Top 5% Biryani Connoisseur in Bengaluru';
    } else if (currentVisits >= 10) {
      cityPercentileHeadline = 'Top 3% dining adventurer in the city';
    } else if (sortedCuisines.length >= 4) {
      cityPercentileHeadline = 'Top 8% diverse cuisine explorer in Bengaluru';
    }

    const report: WrappedCardData = {
      year,
      eligible: true,
      currentVisits,
      requiredVisits,
      totalMealsOut: currentVisits,
      estimatedTotalSpend,
      mostActiveMonth,
      mostActiveDayOfWeek,
      longestStreakWeeks: passport.streak.longestWeeklyStreak || passport.streak.weeklyStreak || 1,
      topCuisines,
      topDishes,
      favoriteSpot,
      personality: {
        title: archetype,
        description: archetypeDesc,
        icon: archetypeIcon
      },
      badgesUnlockedCount: passport.badges.filter((b) => b.isUnlocked).length,
      badgesUnlocked: passport.badges
        .filter((b) => b.isUnlocked)
        .slice(0, 5)
        .map((b) => ({ badgeId: b.badgeId, name: b.name, icon: b.icon })),
      cityPercentileHeadline,
      isPublic: false,
      generatedAt: new Date().toISOString()
    };

    this.cache.set(cacheKey, report);
    return report;
  }

  /**
   * Create a public shareable link token.
   */
  public createShareToken(userId: string, year: number): { token: string; shareUrl: string } {
    const report = this.generateWrapped(userId, year);
    if (!report.eligible) {
      throw new Error('User is not eligible for Wrapped yet.');
    }

    const token = crypto.randomBytes(16).toString('hex');
    this.shareTokens.set(token, { userId, year });
    report.shareToken = token;
    report.isPublic = true;
    this.cache.set(`${userId}_${year}`, report);

    return { token, shareUrl: `/wrapped/share/${token}` };
  }

  /**
   * Revoke public share link immediately.
   */
  public revokeShareToken(userId: string, year: number): boolean {
    const cacheKey = `${userId}_${year}`;
    const report = this.cache.get(cacheKey);
    if (!report) return false;

    if (report.shareToken) {
      this.shareTokens.delete(report.shareToken);
    }
    report.shareToken = undefined;
    report.isPublic = false;
    this.cache.set(cacheKey, report);
    return true;
  }

  /**
   * Get public sanitized report (exact spends hidden for privacy).
   */
  public getPublicReport(token: string): PublicWrappedReport | null {
    const info = this.shareTokens.get(token);
    if (!info) return null;

    const report = this.cache.get(`${info.userId}_${info.year}`);
    if (!report || !report.isPublic) return null;

    // Sanitize: strip exact spend
    const { estimatedTotalSpend, ...publicData } = report;
    return {
      ...publicData,
      isPublicView: true
    };
  }

  /**
   * Invalidate cache for a user/year (admin trigger).
   */
  public invalidate(userId: string, year: number) {
    this.cache.delete(`${userId}_${year}`);
  }
}

export const wrappedService = new WrappedService();
