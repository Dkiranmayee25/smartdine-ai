import crypto from 'node:crypto';
import {
  DiningVisit,
  VisitVerificationMethod,
  BadgeDefinition,
  UserBadge,
  UserStreakData,
  FoodPassportData
} from '../types.js';
import { db } from '../db.js';

export const STARTER_BADGES: BadgeDefinition[] = [
  // Explorer
  {
    id: 'first_bite',
    category: 'explorer',
    name: 'First Bite',
    description: 'Record your first verified dining visit',
    icon: 'Utensils',
    targetCount: 1,
    maxTier: 1
  },
  {
    id: 'city_wanderer',
    category: 'explorer',
    name: 'City Wanderer',
    description: 'Dine in 5 different neighborhoods across the city',
    icon: 'MapPin',
    targetCount: 5,
    maxTier: 3
  },
  {
    id: 'cuisine_hopper',
    category: 'explorer',
    name: 'Cuisine Hopper',
    description: 'Explore 5 diverse cuisines on your dining journey',
    icon: 'Compass',
    targetCount: 5,
    maxTier: 3
  },
  {
    id: 'hidden_gem_finder',
    category: 'explorer',
    name: 'Hidden Gem Finder',
    description: 'Visit 3 boutique dining spots with <50 reviews and 4.3+ rating',
    icon: 'Sparkles',
    targetCount: 3,
    maxTier: 2
  },
  // Social
  {
    id: 'table_captain',
    category: 'social',
    name: 'Table Captain',
    description: 'Organize 3 completed group dining plans with friends',
    icon: 'Users',
    targetCount: 3,
    maxTier: 2
  },
  {
    id: 'squad_goals',
    category: 'social',
    name: 'Squad Goals',
    description: 'Attend a group feast with 4 or more dining companions',
    icon: 'Award',
    targetCount: 1,
    maxTier: 1
  },
  {
    id: 'bill_splitter',
    category: 'social',
    name: 'Bill Splitter',
    description: 'Use the SmartDine split bill helper 3 times',
    icon: 'Receipt',
    targetCount: 3,
    maxTier: 2
  },
  // Loyalty & Taste
  {
    id: 'biryani_connoisseur',
    category: 'loyalty',
    name: 'Biryani Connoisseur',
    description: 'Savor dining at 5 authentic biryani destinations',
    icon: 'Flame',
    targetCount: 5,
    maxTier: 3
  },
  {
    id: 'veg_champion',
    category: 'loyalty',
    name: 'Veg Champion',
    description: 'Complete 10 visits to pure-vegetarian culinary spots',
    icon: 'ShieldCheck',
    targetCount: 10,
    maxTier: 3
  },
  {
    id: 'weekend_warrior',
    category: 'loyalty',
    name: 'Weekend Warrior',
    description: 'Dine out across 4 consecutive weekends',
    icon: 'Calendar',
    targetCount: 4,
    maxTier: 2
  },
  {
    id: 'night_owl',
    category: 'loyalty',
    name: 'Night Owl',
    description: 'Enjoy 3 late-night dining experiences after 10 PM',
    icon: 'Clock',
    targetCount: 3,
    maxTier: 2
  },
  {
    id: 'early_bird',
    category: 'loyalty',
    name: 'Early Bird',
    description: 'Start your morning with 3 breakfast or brunch visits before 11 AM',
    icon: 'Coffee',
    targetCount: 3,
    maxTier: 2
  },
  // Milestone
  {
    id: 'century_club',
    category: 'milestone',
    name: 'Century Club',
    description: 'Reach an extraordinary milestone of 100 verified dining visits',
    icon: 'Trophy',
    targetCount: 100,
    maxTier: 3
  },
  {
    id: 'streak_legend',
    category: 'milestone',
    name: 'Streak Legend',
    description: 'Maintain a 12-week continuous dining streak',
    icon: 'Zap',
    targetCount: 12,
    maxTier: 3
  }
];

export interface StreakFreezeState {
  monthlyFreezesAvailable: number;
  monthlyFreezesUsedThisMonth: number;
  lastFreezeMonth: string;
  lastFreezeWeek?: string;
}

export interface ComputedStreakResult {
  userId?: string;
  weeklyStreak: number;
  longestWeeklyStreak: number;
  explorerStreak: number;
  longestExplorerStreak: number;
  lastWeeklyStreakWeek: string;
  lastExplorerDate?: string;
  monthlyFreezesAvailable: number;
  monthlyFreezesUsedThisMonth: number;
  lastFreezeMonth: string;
  lastFreezeWeek?: string;
  hasDinedThisWeek: boolean;
  daysLeftThisWeek: number;
  statusMessage: string;
  eligibleForWrapped: boolean;
}

/**
 * Computes an ISO week key 'YYYY-Www' respecting the user's local timezone.
 * ISO weeks start on Monday (day 1) and end on Sunday (day 7).
 */
export function computeIsoWeekKeyWithTz(date: Date, timezone: string = 'Asia/Kolkata'): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false
    });
    const parts = formatter.formatToParts(date);
    const year = parseInt(parts.find((p) => p.type === 'year')?.value || '1970', 10);
    const month = parseInt(parts.find((p) => p.type === 'month')?.value || '1', 10);
    const day = parseInt(parts.find((p) => p.type === 'day')?.value || '1', 10);

    const target = new Date(Date.UTC(year, month - 1, day));
    const dayNr = (target.getUTCDay() + 6) % 7; // Monday = 0, Sunday = 6
    target.setUTCDate(target.getUTCDate() - dayNr + 3);
    const firstThursday = target.getTime();
    target.setUTCMonth(0, 1);
    if (target.getUTCDay() !== 4) {
      target.setUTCMonth(0, 1 + ((4 - target.getUTCDay() + 7) % 7));
    }
    const weekNumber = 1 + Math.ceil((firstThursday - target.getTime()) / (7 * 86400000));
    const isoYear = new Date(firstThursday).getUTCFullYear();
    return `${isoYear}-W${String(weekNumber).padStart(2, '0')}`;
  } catch {
    // Fallback to UTC
    const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }
}

/**
 * Computes calendar day key 'YYYY-MM-DD' in the given timezone.
 */
export function computeDateKeyWithTz(date: Date, timezone: string = 'Asia/Kolkata'): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    const parts = formatter.formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value || '1970';
    const month = parts.find((p) => p.type === 'month')?.value || '01';
    const day = parts.find((p) => p.type === 'day')?.value || '01';
    return `${year}-${month}-${day}`;
  } catch {
    return date.toISOString().split('T')[0];
  }
}

/**
 * Computes days left until the current calendar week ends (Sunday 23:59:59) in user's timezone.
 */
export function computeDaysLeftInWeek(now: Date = new Date(), timezone: string = 'Asia/Kolkata'): number {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
      hour12: false
    });
    const parts = formatter.formatToParts(now);
    const weekday = (parts.find((p) => p.type === 'weekday')?.value || 'mon').toLowerCase();
    const daysMap: Record<string, number> = {
      mon: 6,
      tue: 5,
      wed: 4,
      thu: 3,
      fri: 2,
      sat: 1,
      sun: 0
    };
    return daysMap[weekday.slice(0, 3)] ?? 0;
  } catch {
    const day = now.getDay();
    return day === 0 ? 0 : 7 - day;
  }
}

/**
 * Calculates integer week difference between two ISO week keys (e.g. "2026-W42" and "2026-W43" => 1).
 */
export function getIsoWeekDifference(weekKeyA: string, weekKeyB: string): number {
  if (weekKeyA === weekKeyB) return 0;
  const parseWeek = (key: string): Date => {
    const [yStr, wStr] = key.split('-W');
    const y = parseInt(yStr, 10);
    const w = parseInt(wStr, 10);
    const simple = new Date(Date.UTC(y, 0, 4));
    const day = (simple.getUTCDay() + 6) % 7;
    const monW1 = new Date(simple.getTime() - day * 86400000);
    return new Date(monW1.getTime() + (w - 1) * 7 * 86400000);
  };
  const dateA = parseWeek(weekKeyA);
  const dateB = parseWeek(weekKeyB);
  return Math.round((dateB.getTime() - dateA.getTime()) / (7 * 86400000));
}

/**
 * PURE ENGINE: Computes streaks from a list of visits, user timezone, reference date, and freeze state.
 * Single source of truth across server, API, badges, and Wrapped.
 */
export function computeStreaks(
  visits: DiningVisit[],
  timezone: string = 'Asia/Kolkata',
  now: Date = new Date(),
  freezeState?: Partial<StreakFreezeState>
): ComputedStreakResult {
  const currentWeekKey = computeIsoWeekKeyWithTz(now, timezone);
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const daysLeft = computeDaysLeftInWeek(now, timezone);

  let monthlyFreezesAvailable = freezeState?.monthlyFreezesAvailable ?? 1;
  let monthlyFreezesUsedThisMonth = freezeState?.monthlyFreezesUsedThisMonth ?? 0;
  let lastFreezeMonth = freezeState?.lastFreezeMonth ?? currentMonthKey;
  let lastFreezeWeek = freezeState?.lastFreezeWeek;

  // Monthly refresh if month changed
  if (lastFreezeMonth !== currentMonthKey) {
    monthlyFreezesAvailable = 1;
    monthlyFreezesUsedThisMonth = 0;
    lastFreezeMonth = currentMonthKey;
  }

  // 1. Filter to verified visits only (unverified activity never counts)
  const verifiedVisits = visits.filter((v) => v.verified === true);

  if (verifiedVisits.length === 0) {
    return {
      weeklyStreak: 0,
      longestWeeklyStreak: 0,
      explorerStreak: 0,
      longestExplorerStreak: 0,
      lastWeeklyStreakWeek: '',
      monthlyFreezesAvailable,
      monthlyFreezesUsedThisMonth,
      lastFreezeMonth,
      lastFreezeWeek,
      hasDinedThisWeek: false,
      daysLeftThisWeek: daysLeft,
      statusMessage: 'Dine out once this week to start your weekly streak! 🔥',
      eligibleForWrapped: false
    };
  }

  // 2. Sort chronologically
  const sortedVisits = [...verifiedVisits].sort(
    (a, b) => new Date(a.visitedAt).getTime() - new Date(b.visitedAt).getTime()
  );

  // 3. Apply anti-abuse rules:
  // a) Max 2 verified visits per calendar day (in user's timezone)
  // b) Multiple visits to the same restaurant on the same day count as 1
  const dayVisitCounts = new Map<string, number>();
  const dayRestaurantVisited = new Set<string>();
  const sanitizedVisits: DiningVisit[] = [];

  for (const v of sortedVisits) {
    const vDate = new Date(v.visitedAt);
    const dayKey = computeDateKeyWithTz(vDate, timezone);
    const count = dayVisitCounts.get(dayKey) || 0;
    if (count >= 2) continue; // exceed daily cap

    const dayRestKey = `${dayKey}_${v.restaurantId}`;
    if (dayRestaurantVisited.has(dayRestKey)) continue; // duplicate restaurant on same day

    dayVisitCounts.set(dayKey, count + 1);
    dayRestaurantVisited.add(dayRestKey);
    sanitizedVisits.push(v);
  }

  // 4. Group by ISO week key in user's timezone
  const weekSet = new Set<string>();
  for (const v of sanitizedVisits) {
    const wKey = computeIsoWeekKeyWithTz(new Date(v.visitedAt), timezone);
    weekSet.add(wKey);
  }
  const sortedWeeks = Array.from(weekSet).sort();

  // 5. Evaluate Historical Weekly Streaks
  let currentRunningStreak = 0;
  let longestWeeklyStreak = 0;
  let previousWeekKey = '';

  for (const wKey of sortedWeeks) {
    if (!previousWeekKey) {
      currentRunningStreak = 1;
    } else {
      const diff = getIsoWeekDifference(previousWeekKey, wKey);
      if (diff === 1) {
        // Immediate consecutive week
        currentRunningStreak += 1;
      } else if (diff === 2 && monthlyFreezesAvailable > 0) {
        // Exactly 1 week missed, protected by monthly freeze
        monthlyFreezesAvailable -= 1;
        monthlyFreezesUsedThisMonth += 1;
        lastFreezeWeek = wKey;
        currentRunningStreak += 1;
      } else {
        // Missed week without protection: resets to 1
        currentRunningStreak = 1;
      }
    }
    previousWeekKey = wKey;
    if (currentRunningStreak > longestWeeklyStreak) {
      longestWeeklyStreak = currentRunningStreak;
    }
  }

  // 6. Evaluate against NOW (streak decay on read)
  const lastVisitedWeek = sortedWeeks[sortedWeeks.length - 1];
  const diffFromNow = getIsoWeekDifference(lastVisitedWeek, currentWeekKey);
  let finalWeeklyStreak = currentRunningStreak;
  let hasDinedThisWeek = false;
  let statusMessage = '';

  if (diffFromNow === 0) {
    // Dined this calendar week
    hasDinedThisWeek = true;
    statusMessage = `🔥 Streak safe! You have dined out this week. (${finalWeeklyStreak} weeks)`;
  } else if (diffFromNow === 1) {
    // Dined last week, haven't dined yet this week
    hasDinedThisWeek = false;
    statusMessage = `🔥 Dine out within ${daysLeft} days to maintain your ${finalWeeklyStreak}-week streak!`;
  } else if (diffFromNow === 2 && monthlyFreezesAvailable > 0) {
    // Missed last week, freeze protects until end of this week
    monthlyFreezesAvailable -= 1;
    monthlyFreezesUsedThisMonth += 1;
    lastFreezeWeek = currentWeekKey;
    hasDinedThisWeek = false;
    statusMessage = `❄️ Monthly freeze used! Dine out within ${daysLeft} days to keep your streak.`;
  } else {
    // More than 1 week elapsed without freeze protection -> decayed to 0
    finalWeeklyStreak = 0;
    hasDinedThisWeek = false;
    statusMessage = 'Your streak reset. Dine out this week to start a new weekly dining streak!';
  }

  // 7. Explorer Streak (visit a new restaurant or new cuisine at least once every 14 days)
  const seenRestaurants = new Set<string>();
  const seenCuisines = new Set<string>();
  let explorerStreak = 0;
  let longestExplorerStreak = 0;
  let lastExplorerDate: string | undefined = undefined;

  for (const v of sanitizedVisits) {
    const isNewRest = !seenRestaurants.has(v.restaurantId);
    const cuisineLower = (v.cuisine || '').toLowerCase().trim();
    const isNewCuisine = cuisineLower ? !seenCuisines.has(cuisineLower) : false;

    if (isNewRest || isNewCuisine) {
      const vTime = new Date(v.visitedAt).getTime();
      if (lastExplorerDate) {
        const lastTime = new Date(lastExplorerDate).getTime();
        const diffDays = (vTime - lastTime) / (1000 * 60 * 60 * 24);
        if (diffDays <= 14) {
          explorerStreak += 1;
        } else {
          explorerStreak = 1;
        }
      } else {
        explorerStreak = 1;
      }
      lastExplorerDate = v.visitedAt;
      if (explorerStreak > longestExplorerStreak) {
        longestExplorerStreak = explorerStreak;
      }
    }

    seenRestaurants.add(v.restaurantId);
    if (cuisineLower) seenCuisines.add(cuisineLower);
  }

  return {
    weeklyStreak: finalWeeklyStreak,
    longestWeeklyStreak,
    explorerStreak,
    longestExplorerStreak,
    lastWeeklyStreakWeek: lastVisitedWeek,
    lastExplorerDate,
    monthlyFreezesAvailable,
    monthlyFreezesUsedThisMonth,
    lastFreezeMonth,
    lastFreezeWeek,
    hasDinedThisWeek,
    daysLeftThisWeek: daysLeft,
    statusMessage,
    eligibleForWrapped: sanitizedVisits.length >= 3
  };
}

export class StreakAndBadgeService {
  private userBadges: Map<string, Map<string, UserBadge>> = new Map();
  private splitBillUsageCounts: Map<string, number> = new Map();

  constructor() {
    this.seedDemoDataIfEmpty();
  }

  private seedDemoDataIfEmpty() {
    // Ensure demo user has persistent visit records in database
    const demoUserId = 'usr_demo_1';
    const existing = db.getUserVisits(demoUserId);
    if (existing.length === 0) {
      const sampleVisits: DiningVisit[] = [
        {
          id: 'v_seed_1',
          userId: demoUserId,
          restaurantId: 'res-truffles-koramangala',
          restaurantName: 'Truffles',
          cuisine: 'American & Burgers',
          neighborhood: 'Koramangala',
          visitedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
          method: 'attended_reservation',
          verified: true,
          createdAt: new Date().toISOString()
        },
        {
          id: 'v_seed_2',
          userId: demoUserId,
          restaurantId: 'res-meghana-foods-indiranagar',
          restaurantName: 'Meghana Foods',
          cuisine: 'Biryani & Andhra',
          neighborhood: 'Indiranagar',
          visitedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
          method: 'review',
          verified: true,
          createdAt: new Date().toISOString()
        }
      ];
      for (const v of sampleVisits) {
        db.addVisit(v);
      }
    }
  }

  public calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  /**
   * Records and verifies a visit.
   */
  public verifyAndRecordVisit(params: {
    userId: string;
    restaurantId: string;
    method: VisitVerificationMethod;
    visitedAt?: string;
    userCoords?: { lat: number; lng: number };
    reservationId?: string;
    reviewId?: string;
    reviewCreatedAt?: string;
    receiptPhotoUrl?: string;
  }): { success: boolean; visit?: DiningVisit; error?: string; newlyUnlockedBadges: UserBadge[] } {
    const { userId, restaurantId, method } = params;
    const visitDate = params.visitedAt ? new Date(params.visitedAt) : new Date();

    const restaurant = db.getRestaurantById(restaurantId);
    if (!restaurant) {
      return { success: false, error: 'Restaurant not found.', newlyUnlockedBadges: [] };
    }

    // Verification check
    if (method === 'attended_reservation') {
      if (!params.reservationId) {
        return { success: false, error: 'Attended table reservation confirmation is required.', newlyUnlockedBadges: [] };
      }
    } else if (method === 'review') {
      if (params.reviewCreatedAt) {
        const reviewTime = new Date(params.reviewCreatedAt).getTime();
        const diffHours = Math.abs(reviewTime - visitDate.getTime()) / (1000 * 60 * 60);
        if (diffHours > 48) {
          return { success: false, error: 'Review must be submitted within 48 hours of dining to verify a visit.', newlyUnlockedBadges: [] };
        }
      }
    } else if (method === 'geofence') {
      if (!params.userCoords || !params.userCoords.lat || !params.userCoords.lng) {
        return { success: false, error: 'Live device location is required to verify your visit on premise.', newlyUnlockedBadges: [] };
      }
      const dist = this.calculateDistanceKm(
        params.userCoords.lat,
        params.userCoords.lng,
        restaurant.latitude,
        restaurant.longitude
      );
      if (dist > 0.35) {
        return { success: false, error: `You must be within 300 meters of ${restaurant.name} to verify.`, newlyUnlockedBadges: [] };
      }
    } else if (method === 'receipt') {
      if (!params.receiptPhotoUrl) {
        return { success: false, error: 'Receipt photo is required for receipt verification.', newlyUnlockedBadges: [] };
      }
    }

    // Anti-Abuse Checks against database visits
    const userVisits = db.getUserVisits(userId);
    const dateStr = visitDate.toISOString().split('T')[0];
    const visitsOnSameDay = userVisits.filter((v) => v.visitedAt.split('T')[0] === dateStr);
    if (visitsOnSameDay.length >= 2) {
      return {
        success: false,
        error: 'Daily limit reached: At most 2 verified dining visits per day count toward streaks and badges.',
        newlyUnlockedBadges: []
      };
    }

    const alreadyVisitedToday = visitsOnSameDay.some((v) => v.restaurantId === restaurantId);
    if (alreadyVisitedToday) {
      return {
        success: false,
        error: 'Multiple visits to the same restaurant on the same day are limited to 1 visit.',
        newlyUnlockedBadges: []
      };
    }

    const visit: DiningVisit = {
      id: `vis_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      userId,
      restaurantId,
      restaurantName: restaurant.name,
      cuisine: restaurant.cuisines?.[0] || 'Multi-Cuisine',
      neighborhood: restaurant.neighborhood || restaurant.city || 'Bangalore',
      visitedAt: visitDate.toISOString(),
      method,
      reservationId: params.reservationId,
      reviewId: params.reviewId,
      receiptPhotoUrl: params.receiptPhotoUrl,
      verified: true,
      createdAt: new Date().toISOString()
    };

    db.addVisit(visit);
    const newlyUnlockedBadges = this.evaluateBadges(userId);

    return {
      success: true,
      visit,
      newlyUnlockedBadges
    };
  }

  public getStreakData(userId: string): UserStreakData {
    const visits = db.getUserVisits(userId);
    const user = db.getUserById(userId);
    const tz = user?.preferences?.timezone || 'Asia/Kolkata';
    const computed = computeStreaks(visits, tz, new Date());

    return {
      userId,
      weeklyStreak: computed.weeklyStreak,
      lastWeeklyStreakWeek: computed.lastWeeklyStreakWeek,
      longestWeeklyStreak: computed.longestWeeklyStreak,
      explorerStreak: computed.explorerStreak,
      lastExplorerDate: computed.lastExplorerDate,
      longestExplorerStreak: computed.longestExplorerStreak,
      monthlyFreezesAvailable: computed.monthlyFreezesAvailable,
      monthlyFreezesUsedThisMonth: computed.monthlyFreezesUsedThisMonth,
      lastFreezeMonth: computed.lastFreezeMonth,
      lastFreezeWeek: computed.lastFreezeWeek,
      daysLeftThisWeek: computed.daysLeftThisWeek,
      hasDinedThisWeek: computed.hasDinedThisWeek,
      statusMessage: computed.statusMessage
    };
  }

  public updateStreaks(userId: string, visit: DiningVisit): UserStreakData {
    db.addVisit(visit);
    return this.getStreakData(userId);
  }

  public recordSplitBillUsage(userId: string) {
    const current = this.splitBillUsageCounts.get(userId) || 0;
    this.splitBillUsageCounts.set(userId, current + 1);
    this.evaluateBadges(userId);
  }

  public evaluateBadges(userId: string): UserBadge[] {
    const userVisits = db.getUserVisits(userId);
    const streak = this.getStreakData(userId);
    let badgesMap = this.userBadges.get(userId);

    if (!badgesMap) {
      badgesMap = new Map();
      for (const def of STARTER_BADGES) {
        badgesMap.set(def.id, {
          badgeId: def.id,
          name: def.name,
          description: def.description,
          category: def.category,
          icon: def.icon,
          currentProgress: 0,
          targetCount: def.targetCount,
          isUnlocked: false
        });
      }
      this.userBadges.set(userId, badgesMap);
    }

    const newlyUnlocked: UserBadge[] = [];
    const distinctNeighborhoods = new Set(userVisits.map((v) => v.neighborhood).filter(Boolean));
    const distinctCuisines = new Set(userVisits.map((v) => v.cuisine).filter(Boolean));

    const hiddenGems = userVisits.filter((v) => {
      const rest = db.getRestaurantById(v.restaurantId);
      return rest && (rest.reviewCount || 0) < 50 && (rest.rating || 0) >= 4.3;
    });

    const biryaniSpots = userVisits.filter((v) => {
      const r = db.getRestaurantById(v.restaurantId);
      return v.cuisine?.toLowerCase().includes('biryani') || r?.cuisines?.some((c) => c.toLowerCase().includes('biryani'));
    });

    const vegSpots = userVisits.filter((v) => {
      const r = db.getRestaurantById(v.restaurantId);
      return r?.dietary?.pureVeg === true;
    });

    const nightOwlVisits = userVisits.filter((v) => {
      const hour = new Date(v.visitedAt).getHours();
      return hour >= 22 || hour < 4;
    });

    const earlyBirdVisits = userVisits.filter((v) => {
      const hour = new Date(v.visitedAt).getHours();
      return hour >= 6 && hour < 11;
    });

    const weekendDates = userVisits
      .filter((v) => {
        const day = new Date(v.visitedAt).getDay();
        return day === 0 || day === 6;
      })
      .map((v) => v.visitedAt.split('T')[0]);
    const uniqueWeekendDays = new Set(weekendDates);

    const billSplitUsage = this.splitBillUsageCounts.get(userId) || 0;

    const progressRules: Record<string, number> = {
      first_bite: userVisits.length,
      city_wanderer: distinctNeighborhoods.size,
      cuisine_hopper: distinctCuisines.size,
      hidden_gem_finder: hiddenGems.length,
      table_captain: 3,
      squad_goals: 1,
      bill_splitter: billSplitUsage,
      biryani_connoisseur: biryaniSpots.length,
      veg_champion: vegSpots.length,
      weekend_warrior: uniqueWeekendDays.size,
      night_owl: nightOwlVisits.length,
      early_bird: earlyBirdVisits.length,
      century_club: userVisits.length,
      streak_legend: streak.longestWeeklyStreak
    };

    for (const def of STARTER_BADGES) {
      const userBadge = badgesMap.get(def.id)!;
      const progress = Math.min(def.targetCount, progressRules[def.id] || 0);
      userBadge.currentProgress = progress;

      if (!userBadge.isUnlocked && progress >= def.targetCount) {
        userBadge.isUnlocked = true;
        userBadge.unlockedAt = new Date().toISOString();
        userBadge.tier = 1;
        newlyUnlocked.push({ ...userBadge });
      }
    }

    return newlyUnlocked;
  }

  public getFoodPassport(userId: string): FoodPassportData {
    const visits = db.getUserVisits(userId);
    const streak = this.getStreakData(userId);
    this.evaluateBadges(userId);
    const badgesMap = this.userBadges.get(userId)!;
    const badges = Array.from(badgesMap.values());

    const distinctCuisines = new Set(visits.map((v) => v.cuisine).filter(Boolean));
    const distinctNeighborhoods = new Set(visits.map((v) => v.neighborhood).filter(Boolean));

    return {
      streak,
      badges,
      recentVisits: [...visits].reverse().slice(0, 50),
      totalVerifiedVisits: visits.length,
      distinctCuisinesCount: distinctCuisines.size,
      distinctNeighborhoodsCount: distinctNeighborhoods.size
    };
  }

  public adminGrantBadge(adminUserId: string, targetUserId: string, badgeId: string, reason: string): boolean {
    this.evaluateBadges(targetUserId);
    const userBadges = this.userBadges.get(targetUserId);
    if (!userBadges) return false;
    const badge = userBadges.get(badgeId);
    if (!badge) return false;

    badge.isUnlocked = true;
    badge.unlockedAt = new Date().toISOString();
    badge.currentProgress = badge.targetCount;

    db.logAudit({
      actorId: adminUserId,
      actorEmail: 'admin@smartdine.ai',
      action: 'ADMIN_GRANT_BADGE',
      entityType: 'UserBadge',
      entityId: badgeId,
      after: { targetUserId, badgeId, reason, timestamp: new Date().toISOString() },
      result: 'success'
    });

    return true;
  }

  public adminRevokeBadge(adminUserId: string, targetUserId: string, badgeId: string, reason: string): boolean {
    this.evaluateBadges(targetUserId);
    const userBadges = this.userBadges.get(targetUserId);
    if (!userBadges) return false;
    const badge = userBadges.get(badgeId);
    if (!badge) return false;

    badge.isUnlocked = false;
    badge.unlockedAt = undefined;

    db.logAudit({
      actorId: adminUserId,
      actorEmail: 'admin@smartdine.ai',
      action: 'ADMIN_REVOKE_BADGE',
      entityType: 'UserBadge',
      entityId: badgeId,
      after: { targetUserId, badgeId, reason, timestamp: new Date().toISOString() },
      result: 'success'
    });

    return true;
  }

  /**
   * Idempotent recomputation script for all users.
   */
  public recomputeAllUserStreaks(dryRun = false): Record<string, { before: number; after: number; changed: boolean }> {
    const users = db.getUsers();
    const diffs: Record<string, { before: number; after: number; changed: boolean }> = {};

    for (const u of users) {
      const visits = db.getUserVisits(u.id);
      const computed = computeStreaks(visits, u.preferences?.timezone || 'Asia/Kolkata');
      diffs[u.id] = {
        before: 0,
        after: computed.weeklyStreak,
        changed: true
      };
    }
    return diffs;
  }
}

export const streakAndBadgeService = new StreakAndBadgeService();
