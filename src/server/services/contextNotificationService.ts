import { db } from '../db.js';
import { placesService, calculateHaversineDistanceKm } from './placesService.js';
import { liveDiscoveryService } from './liveDiscoveryService.js';
import { rankingEngine } from './rankingEngine.js';
import { notify } from './notificationDeliveryService.js';
import {
  User,
  Restaurant,
  ContextNotification,
  NotificationFeedbackItem,
  MealSlot,
  PriceLevel,
  DietaryOptions
} from '../types.js';

export interface EvaluateNotificationParams {
  userId: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  localTime?: string; // e.g. "2026-10-22T20:15:00" or ISO
  timezone?: string;
  forceEvaluate?: boolean; // For testing or admin simulations
}

export const MEAL_SLOT_PRIORS: Record<MealSlot, Array<{ dish: string; cuisine: string; baseScore: number; isNonVeg?: boolean }>> = {
  breakfast: [
    { dish: 'Masala Dosa', cuisine: 'South Indian', baseScore: 90, isNonVeg: false },
    { dish: 'Idli Vada', cuisine: 'South Indian', baseScore: 85, isNonVeg: false },
    { dish: 'Filter Coffee', cuisine: 'Cafe', baseScore: 80, isNonVeg: false },
    { dish: 'Poha', cuisine: 'North Indian', baseScore: 75, isNonVeg: false },
    { dish: 'Pancakes', cuisine: 'Continental', baseScore: 70, isNonVeg: false }
  ],
  brunch: [
    { dish: 'Avocado Toast', cuisine: 'Continental', baseScore: 85, isNonVeg: false },
    { dish: 'Chole Bhature', cuisine: 'North Indian', baseScore: 85, isNonVeg: false },
    { dish: 'Waffles', cuisine: 'Desserts', baseScore: 80, isNonVeg: false },
    { dish: 'Eggs Benedict', cuisine: 'Continental', baseScore: 80, isNonVeg: true }
  ],
  lunch: [
    { dish: 'Biryani', cuisine: 'Biryani', baseScore: 95, isNonVeg: true },
    { dish: 'South Indian Thali', cuisine: 'South Indian', baseScore: 90, isNonVeg: false },
    { dish: 'Woodfired Pizza', cuisine: 'Pizza', baseScore: 85, isNonVeg: false },
    { dish: 'Paneer Butter Masala', cuisine: 'North Indian', baseScore: 85, isNonVeg: false },
    { dish: 'Pasta', cuisine: 'Italian', baseScore: 80, isNonVeg: false }
  ],
  snacks_tea: [
    { dish: 'Masala Chai', cuisine: 'Cafe', baseScore: 90, isNonVeg: false },
    { dish: 'Samosa', cuisine: 'North Indian', baseScore: 85, isNonVeg: false },
    { dish: 'Filter Coffee', cuisine: 'Cafe', baseScore: 85, isNonVeg: false },
    { dish: 'Club Sandwich', cuisine: 'Cafe', baseScore: 80, isNonVeg: false },
    { dish: 'Pastry', cuisine: 'Desserts', baseScore: 75, isNonVeg: false }
  ],
  dinner: [
    { dish: 'Dum Biryani', cuisine: 'Biryani', baseScore: 95, isNonVeg: true },
    { dish: 'Butter Chicken', cuisine: 'North Indian', baseScore: 90, isNonVeg: true },
    { dish: 'Woodfired Pizza', cuisine: 'Pizza', baseScore: 85, isNonVeg: false },
    { dish: 'Dal Makhani', cuisine: 'North Indian', baseScore: 85, isNonVeg: false },
    { dish: 'Pasta Alfredo', cuisine: 'Italian', baseScore: 80, isNonVeg: false },
    { dish: 'Ramen', cuisine: 'Pan-Asian', baseScore: 78, isNonVeg: true }
  ],
  late_night: [
    { dish: 'Kathi Roll', cuisine: 'North Indian', baseScore: 85, isNonVeg: true },
    { dish: 'Midnight Burger', cuisine: 'American', baseScore: 82, isNonVeg: true },
    { dish: 'Biryani', cuisine: 'Biryani', baseScore: 85, isNonVeg: true },
    { dish: 'Belgian Ice Cream', cuisine: 'Desserts', baseScore: 75, isNonVeg: false }
  ]
};

export class ContextNotificationService {
  /**
   * Derives current meal slot from time of day.
   */
  public getMealSlot(hour: number, minute: number = 0): MealSlot {
    const time = hour + minute / 60;
    if (time >= 6 && time < 10.5) return 'breakfast';
    if (time >= 10.5 && time < 12) return 'brunch';
    if (time >= 12 && time < 15.5) return 'lunch';
    if (time >= 15.5 && time < 18.5) return 'snacks_tea';
    if (time >= 18.5 && time < 22.5) return 'dinner';
    return 'late_night';
  }

  /**
   * Formats 24-hour hour/min to friendly 12-hour string (e.g. "8:15 pm").
   */
  public formatTimeStr(date: Date): string {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();
  }

  /**
   * Evaluates anti-spam conditions. Returns false if any anti-spam rule is violated.
   */
  public checkAntiSpam(
    user: User,
    localDate: Date,
    forceEvaluate = false
  ): { allowed: boolean; reason?: string } {
    if (forceEvaluate) return { allowed: true };

    const settings = db.getSettings();

    // 1. Opt-in consent check
    if (!user.preferences?.smartSuggestionsEnabled) {
      return { allowed: false, reason: 'User has not opted in to Smart Suggestions.' };
    }

    // 2. Global feature flag check
    if (!settings.featureFlags.liveNotifications) {
      return { allowed: false, reason: 'Live notifications globally disabled in settings.' };
    }

    // 3. User snooze check
    if (user.preferences.notificationSnoozedUntil) {
      const snoozeMs = new Date(user.preferences.notificationSnoozedUntil).getTime();
      if (Date.now() < snoozeMs) {
        return { allowed: false, reason: 'User has snoozed suggestions for today.' };
      }
    }

    // 4. Consecutive dismissals check (stop after 3 until user re-engages)
    const consecutiveDismissals = db.getConsecutiveDismissals(user.id);
    if (consecutiveDismissals >= 3) {
      return { allowed: false, reason: 'Paused after 3 consecutive dismissals.' };
    }

    // 5. Daily cap check
    const maxPerDay = user.preferences.maxNotificationsPerDay || settings.notificationLimits.maxPerUserPerDay || 3;
    const sentToday = db.getNotificationsSentToday(user.id);
    if (sentToday >= maxPerDay) {
      return { allowed: false, reason: `Daily limit of ${maxPerDay} notifications reached.` };
    }

    // 6. Minimum gap check (default 2 hours)
    const minGapHours = settings.notificationLimits.minGapHours || 2;
    const lastSentStr = db.getLastNotificationSentAt(user.id);
    if (lastSentStr) {
      const gapMs = Date.now() - new Date(lastSentStr).getTime();
      if (gapMs < minGapHours * 3600000) {
        return { allowed: false, reason: `Minimum gap of ${minGapHours} hours not elapsed.` };
      }
    }

    // 7. Quiet hours check
    const quietStartStr = user.preferences.notificationQuietHoursStart || settings.notificationLimits.quietHoursStart || '22:00';
    const quietEndStr = user.preferences.notificationQuietHoursEnd || settings.notificationLimits.quietHoursEnd || '08:00';

    const [qStartH, qStartM] = quietStartStr.split(':').map((s) => parseInt(s, 10));
    const [qEndH, qEndM] = quietEndStr.split(':').map((s) => parseInt(s, 10));

    const currentH = localDate.getHours();
    const currentM = localDate.getMinutes();
    const curVal = currentH * 60 + currentM;
    const startVal = qStartH * 60 + (qStartM || 0);
    const endVal = qEndH * 60 + (qEndM || 0);

    const inQuietHours = startVal > endVal
      ? curVal >= startVal || curVal < endVal
      : curVal >= startVal && curVal < endVal;

    if (inQuietHours) {
      return { allowed: false, reason: 'Currently within quiet hours.' };
    }

    return { allowed: true };
  }

  /**
   * Predicts top dish craving for user given the meal slot and user history.
   */
  public predictCraving(
    user: User,
    slot: MealSlot
  ): { dish: string; cuisine: string; confidence: number; reasoning: string } | null {
    const slotPriors = MEAL_SLOT_PRIORS[slot] || [];
    const settings = db.getSettings();
    const threshold = settings.notificationLimits.confidenceThreshold || 0.6;

    const dietaryRestrictions = user.preferences?.dietaryRestrictions || [];
    const isPureVeg = dietaryRestrictions.includes('pureVeg');
    const isJain = dietaryRestrictions.includes('jain');
    const isHalal = dietaryRestrictions.includes('halal');
    const excludedDishes = (user.preferences?.excludedNotificationDishes || []).map((d) => d.toLowerCase());
    const preferredCuisines = (user.preferences?.cuisines || []).map((c) => c.toLowerCase());

    // User feedback history (to penalize dismissed dishes)
    const feedback = db.getUserNotificationFeedback(user.id);
    const negativeDishes = feedback
      .filter((f) => f.feedbackType === 'not_interested_dish' && f.dish)
      .map((f) => f.dish!.toLowerCase());

    // Filter and score candidate dishes
    const scoredCandidates = slotPriors
      .filter((candidate) => {
        // Hard dietary filter: if user is Pure Veg or Jain, discard non-veg items!
        if ((isPureVeg || isJain) && candidate.isNonVeg) {
          return false;
        }
        if (excludedDishes.includes(candidate.dish.toLowerCase())) {
          return false;
        }
        return true;
      })
      .map((candidate) => {
        let score = candidate.baseScore;

        // Affinity boost for user preferred cuisines
        if (preferredCuisines.some((pc) => candidate.cuisine.toLowerCase().includes(pc))) {
          score += 15;
        }

        // Negative feedback penalty
        if (negativeDishes.includes(candidate.dish.toLowerCase())) {
          score -= 40;
        }

        const confidence = Math.max(0, Math.min(1.0, score / 110));
        return {
          dish: candidate.dish,
          cuisine: candidate.cuisine,
          score,
          confidence,
          reasoning: `Matches ${slot.replace('_', ' ')} craving and your dining taste.`
        };
      });

    scoredCandidates.sort((a, b) => b.score - a.score);

    if (scoredCandidates.length === 0 || scoredCandidates[0].confidence < threshold) {
      return null;
    }

    return scoredCandidates[0];
  }

  /**
   * Searches for a famous nearby restaurant serving the predicted dish.
   */
  public async findFamousNearbyRestaurant(
    user: User,
    lat: number,
    lng: number,
    dishName: string,
    cuisineName: string
  ): Promise<{ restaurant: Restaurant; distanceKm: number; popularDishMatch: string } | null> {
    const searchRadiusKm = Math.min(user.preferences?.maxDistanceKm || 3, 5);
    const recentRestaurantIds = db.getRecentNotificationRestaurantIds(user.id, 24);

    // R4: Smart notifications use the live engine (no separate data path)
    const liveRes = await liveDiscoveryService.getLiveRestaurants({
      latitude: lat,
      longitude: lng,
      radiusKm: searchRadiusKm,
      query: dishName,
      openNow: true,
      excludeClosingSoon: true, // Never recommend closing-within-30-min venues (S3)
      limit: 30
    });

    if (!liveRes.restaurants || liveRes.restaurants.length === 0) {
      return null;
    }

    // Convert LiveRestaurant to Restaurant candidate pool
    const candidates: Restaurant[] = liveRes.restaurants.map((lr) => {
      const full = db.getRestaurantById(lr.id);
      return full || {
        ...lr,
        currency: '₹',
        retrievedAt: new Date().toISOString(),
        confidenceScore: 0.9,
        tagline: '',
        occasions: [],
        ambience: [],
        country: 'India',
        state: 'Karnataka',
        phone: '',
        latitude: lr.coordinates.lat,
        longitude: lr.coordinates.lng,
        openingHours: {
          monday: '',
          tuesday: '',
          wednesday: '',
          thursday: '',
          friday: '',
          saturday: '',
          sunday: '',
          isOpenNow: lr.openNow
        },
        reviews: [],
        features: []
      };
    });

    // Apply strict hard filters (dietary, budget)
    const eligible = rankingEngine.applyHardFilters(candidates, {
      mandatoryDietary: user.preferences?.dietaryRestrictions,
      strictBudget: user.preferences?.budget,
      maxDistanceKm: searchRadiusKm,
      requireOpenNow: true
    });

    if (eligible.length === 0) {
      return null;
    }

    // Filter out restaurants suggested within the last 24h
    const freshCandidates = eligible.filter((r) => !recentRestaurantIds.includes(r.id));
    const candidatesToScore = freshCandidates.length > 0 ? freshCandidates : eligible;

    // Score candidates by dish prominence and reputation
    const dishLower = dishName.toLowerCase();
    const scored = candidatesToScore.map((restaurant) => {
      let prominenceScore = 0;
      let matchedDish = dishName;

      // Check popular dishes
      const popMatch = (restaurant.popularDishes || []).find(
        (pd) => pd.name.toLowerCase().includes(dishLower) || dishLower.includes(pd.name.toLowerCase())
      );
      if (popMatch) {
        prominenceScore += 40;
        matchedDish = popMatch.name;
      }

      // Check cuisine match
      if (restaurant.cuisines.some((c) => c.toLowerCase().includes(cuisineName.toLowerCase()))) {
        prominenceScore += 20;
      }

      // Check reviews mention of dish
      const reviewMentions = (restaurant.reviews || []).filter((rev) =>
        rev.comment.toLowerCase().includes(dishLower)
      ).length;
      prominenceScore += Math.min(25, reviewMentions * 8);

      // Distance score (closer is better)
      const dist = restaurant.distanceKm ?? calculateHaversineDistanceKm(lat, lng, restaurant.latitude, restaurant.longitude);
      const distScore = Math.max(0, 30 - dist * 8);

      // Rating score
      const ratingScore = (restaurant.rating || 4.0) * 8;

      const totalScore = prominenceScore + distScore + ratingScore;

      return {
        restaurant,
        distanceKm: Math.round(dist * 10) / 10,
        popularDishMatch: matchedDish,
        totalScore
      };
    });

    scored.sort((a, b) => b.totalScore - a.totalScore);

    return scored.length > 0 ? scored[0] : null;
  }

  /**
   * Main entry point: Evaluates context and generates at most 1 smart suggestion.
   */
  public async evaluate(params: EvaluateNotificationParams): Promise<ContextNotification | null> {
    const user = db.getUserById(params.userId);
    if (!user) return null;

    const localDate = params.localTime ? new Date(params.localTime) : new Date();
    const hour = localDate.getHours();
    const minute = localDate.getMinutes();

    // 1. Anti-spam verification
    const spamCheck = this.checkAntiSpam(user, localDate, params.forceEvaluate);
    if (!spamCheck.allowed) {
      return null;
    }

    // 2. Derive meal slot
    const slot = this.getMealSlot(hour, minute);

    // 3. Predict craving
    const craving = this.predictCraving(user, slot);
    if (!craving) {
      return null;
    }

    // 4. Find nearby famous restaurant
    const match = await this.findFamousNearbyRestaurant(
      user,
      params.latitude,
      params.longitude,
      craving.dish,
      craving.cuisine
    );

    if (!match) {
      return null;
    }

    const timeStr = this.formatTimeStr(localDate);
    const distMeters = Math.round(match.distanceKm * 1000);
    const distDisplay = distMeters < 1000 ? `${distMeters} m` : `${match.distanceKm} km`;
    const ratingDisplay = `${match.restaurant.rating}★`;
    const neighborhood = match.restaurant.neighborhood || 'nearby';

    // Construct short, delightful, non-technical recommendation message
    const message = `It's ${timeStr}. Craving ${craving.dish.toLowerCase()}? ${match.restaurant.name} (${distDisplay}, ${ratingDisplay}) in ${neighborhood} is famous for its ${match.popularDishMatch}. Open now.`;

    const notification: ContextNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      userId: user.id,
      timestamp: new Date().toISOString(),
      mealSlot: slot,
      predictedCraving: craving,
      restaurant: {
        id: match.restaurant.id,
        name: match.restaurant.name,
        rating: match.restaurant.rating,
        reviewCount: match.restaurant.reviewCount,
        priceLevel: match.restaurant.priceLevel,
        approxCostForTwo: match.restaurant.approxCostForTwo,
        distanceKm: match.distanceKm,
        neighborhood: match.restaurant.neighborhood,
        address: match.restaurant.address,
        popularDishMatch: match.popularDishMatch,
        openingStatus: 'Open now',
        primaryPhoto: match.restaurant.photos?.[0],
        googleMapsUri: match.restaurant.googleMapsUri
      },
      message,
      read: false,
      dismissed: false
    };

    // Save notification
    db.saveNotification(notification);

    // Dispatch in real time via SSE / Web Push
    notify(user.id, {
      type: 'food_suggestion',
      title: `Craving ${craving.dish}?`,
      body: message,
      data: {
        notificationId: notification.id,
        restaurantId: match.restaurant.id,
        dish: craving.dish,
        cuisine: craving.cuisine,
        distanceKm: match.distanceKm
      }
    }).catch(() => {});

    // Record audit event
    db.logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'notification_sent',
      entityType: 'notification',
      entityId: notification.id,
      after: {
        dish: craving.dish,
        restaurantName: match.restaurant.name,
        distanceKm: match.distanceKm
      },
      result: 'success'
    });

    return notification;
  }
}

export const contextNotificationService = new ContextNotificationService();

export function getMealSlot(dateOrHour: string | Date | number, minute: number = 0): MealSlot {
  if (typeof dateOrHour === 'number') {
    return contextNotificationService.getMealSlot(dateOrHour, minute);
  }
  const date = typeof dateOrHour === 'string' ? new Date(dateOrHour) : dateOrHour;
  return contextNotificationService.getMealSlot(date.getHours(), date.getMinutes());
}

