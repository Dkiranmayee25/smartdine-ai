import { db } from '../db.js';
import { notify } from './notificationDeliveryService.js';
import { weatherService, WeatherInfo, FoodMoodMapping } from './weatherService.js';
import { placesService, calculateHaversineDistanceKm } from './placesService.js';
import { rankingEngine } from './rankingEngine.js';
import {
  User,
  Restaurant,
  MealSlot,
  ContextNotification,
  ApplicationSettings
} from '../types.js';

export interface MealSlotDefinition {
  slot: MealSlot;
  label: string;
  defaultStartHour: number; // e.g. 7.5 for 7:30
  defaultEndHour: number;   // e.g. 9.5 for 9:30
  weekendsOnly?: boolean;
  optInOnly?: boolean;
  defaultDishes: Array<{ dish: string; cuisine: string; isNonVeg?: boolean; score: number }>;
}

export const MEAL_SLOTS_CONFIG: Record<MealSlot, MealSlotDefinition> = {
  breakfast: {
    slot: 'breakfast',
    label: 'Breakfast',
    defaultStartHour: 7.5, // 07:30
    defaultEndHour: 9.5,   // 09:30
    defaultDishes: [
      { dish: 'Masala Dosa', cuisine: 'South Indian', isNonVeg: false, score: 95 },
      { dish: 'Idli Vada', cuisine: 'South Indian', isNonVeg: false, score: 90 },
      { dish: 'Filter Coffee', cuisine: 'Cafe', isNonVeg: false, score: 88 },
      { dish: 'Poha', cuisine: 'North Indian', isNonVeg: false, score: 85 },
      { dish: 'Aloo Paratha', cuisine: 'North Indian', isNonVeg: false, score: 85 },
      { dish: 'Pancakes', cuisine: 'Continental', isNonVeg: false, score: 80 },
      { dish: 'Scrambled Eggs', cuisine: 'Continental', isNonVeg: true, score: 80 }
    ]
  },
  brunch: {
    slot: 'brunch',
    label: 'Weekend Brunch',
    defaultStartHour: 10.5, // 10:30
    defaultEndHour: 11.5,   // 11:30
    weekendsOnly: true,
    defaultDishes: [
      { dish: 'Chole Bhature', cuisine: 'North Indian', isNonVeg: false, score: 92 },
      { dish: 'Avocado Toast', cuisine: 'Continental', isNonVeg: false, score: 88 },
      { dish: 'Belgian Waffles', cuisine: 'Desserts', isNonVeg: false, score: 85 },
      { dish: 'Eggs Benedict', cuisine: 'Continental', isNonVeg: true, score: 82 }
    ]
  },
  lunch: {
    slot: 'lunch',
    label: 'Lunch',
    defaultStartHour: 12.0, // 12:00
    defaultEndHour: 13.5,   // 13:30
    defaultDishes: [
      { dish: 'Dum Biryani', cuisine: 'Biryani', isNonVeg: true, score: 95 },
      { dish: 'South Indian Thali', cuisine: 'South Indian', isNonVeg: false, score: 92 },
      { dish: 'Executive Lunch Combo', cuisine: 'North Indian', isNonVeg: false, score: 90 },
      { dish: 'Paneer Butter Masala', cuisine: 'North Indian', isNonVeg: false, score: 88 },
      { dish: 'Woodfired Pizza', cuisine: 'Pizza', isNonVeg: false, score: 85 },
      { dish: 'Hakka Noodles', cuisine: 'Pan-Asian', isNonVeg: false, score: 82 }
    ]
  },
  snacks_tea: {
    slot: 'snacks_tea',
    label: 'Snacks & Tea',
    defaultStartHour: 16.5, // 16:30
    defaultEndHour: 18.0,   // 18:00
    defaultDishes: [
      { dish: 'Masala Chai', cuisine: 'Cafe', isNonVeg: false, score: 95 },
      { dish: 'Hot Samosas', cuisine: 'Street Food', isNonVeg: false, score: 92 },
      { dish: 'Onion Pakoras', cuisine: 'Street Food', isNonVeg: false, score: 90 },
      { dish: 'Filter Coffee', cuisine: 'Cafe', isNonVeg: false, score: 88 },
      { dish: 'Pani Puri / Chaat', cuisine: 'Street Food', isNonVeg: false, score: 85 },
      { dish: 'Club Sandwich', cuisine: 'Cafe', isNonVeg: false, score: 82 },
      { dish: 'Croissant & Pastry', cuisine: 'Desserts', isNonVeg: false, score: 80 }
    ]
  },
  dinner: {
    slot: 'dinner',
    label: 'Dinner',
    defaultStartHour: 19.0, // 19:00
    defaultEndHour: 21.0,   // 21:00
    defaultDishes: [
      { dish: 'Tandoori Platters', cuisine: 'North Indian', isNonVeg: true, score: 95 },
      { dish: 'Dum Biryani', cuisine: 'Biryani', isNonVeg: true, score: 94 },
      { dish: 'Butter Chicken & Naan', cuisine: 'North Indian', isNonVeg: true, score: 92 },
      { dish: 'Dal Makhani', cuisine: 'North Indian', isNonVeg: false, score: 90 },
      { dish: 'Woodfired Pizza', cuisine: 'Pizza', isNonVeg: false, score: 88 },
      { dish: 'Pasta Alfredo', cuisine: 'Italian', isNonVeg: false, score: 85 },
      { dish: 'Ramen Bowl', cuisine: 'Pan-Asian', isNonVeg: true, score: 82 }
    ]
  },
  late_night: {
    slot: 'late_night',
    label: 'Late Night Cravings',
    defaultStartHour: 22.0, // 22:00
    defaultEndHour: 23.5,   // 23:30
    optInOnly: true,
    defaultDishes: [
      { dish: 'Kathi Roll', cuisine: 'Street Food', isNonVeg: true, score: 92 },
      { dish: 'Midnight Burger', cuisine: 'Fast Food', isNonVeg: true, score: 88 },
      { dish: 'Midnight Biryani', cuisine: 'Biryani', isNonVeg: true, score: 86 },
      { dish: 'Belgian Ice Cream', cuisine: 'Desserts', isNonVeg: false, score: 84 },
      { dish: 'Maggi & Chai', cuisine: 'Cafe', isNonVeg: false, score: 82 }
    ]
  }
};

export class MealSchedulerService {
  private timer: NodeJS.Timeout | null = null;
  private isProcessing = false;

  public start(intervalMs = 5 * 60 * 1000): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.tick().catch((err) => console.warn('[MealScheduler] Tick error:', err));
    }, intervalMs);
    this.timer.unref?.();
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /**
   * Main scheduler tick running every 5 minutes.
   */
  public async tick(): Promise<number> {
    if (this.isProcessing) return 0;
    this.isProcessing = true;
    let sentCount = 0;

    try {
      const settings = db.getSettings();
      // Check master live notification feature flag
      if (!settings.featureFlags.liveNotifications) {
        return 0;
      }
      if (settings.mealSlotsConfig && settings.mealSlotsConfig.enabled === false) {
        return 0;
      }

      const users = db.getAllUsers();
      if (!users || users.length === 0) return 0;

      for (const user of users) {
        try {
          const sent = await this.evaluateUserForCurrentSlot(user as any, settings);
          if (sent) sentCount++;
        } catch (uErr) {
          console.warn(`[MealScheduler] Error evaluating user ${user.id}:`, uErr);
        }
      }
    } finally {
      this.isProcessing = false;
    }

    return sentCount;
  }

  /**
   * Calculates the user's local date/time components using their IANA timezone.
   */
  public getUserLocalDateTime(
    timezone = 'Asia/Kolkata',
    referenceDate = new Date()
  ): {
    hour: number;
    minute: number;
    decimalHour: number;
    dayOfWeek: number; // 0=Sun, 1=Mon, ..., 6=Sat
    dateStr: string;   // YYYY-MM-DD
    timeStr: string;   // "8:30 am"
    isWeekend: boolean;
    localDate: Date;
  } {
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      });
      const parts = formatter.formatToParts(referenceDate);
      const partMap: Record<string, string> = {};
      for (const p of parts) partMap[p.type] = p.value;

      const year = partMap.year;
      const month = partMap.month;
      const day = partMap.day;
      const hour = parseInt(partMap.hour, 10);
      const minute = parseInt(partMap.minute, 10);
      const decimalHour = hour + minute / 60;
      const dateStr = `${year}-${month}-${day}`;

      // Weekday in user's timezone
      const dayFormatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        weekday: 'short'
      });
      const weekdayStr = dayFormatter.format(referenceDate);
      const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      const dayOfWeek = dayMap[weekdayStr] ?? referenceDate.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

      // 12-hour friendly time string
      const time12Formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
      const timeStr = time12Formatter.format(referenceDate).toLowerCase();

      return {
        hour,
        minute,
        decimalHour,
        dayOfWeek,
        dateStr,
        timeStr,
        isWeekend,
        localDate: referenceDate
      };
    } catch {
      // Fallback if timezone string is invalid
      const hour = referenceDate.getHours();
      const minute = referenceDate.getMinutes();
      const decimalHour = hour + minute / 60;
      const dayOfWeek = referenceDate.getDay();
      const dateStr = referenceDate.toISOString().split('T')[0];
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      return {
        hour,
        minute,
        decimalHour,
        dayOfWeek,
        dateStr,
        timeStr: `${hour}:${minute < 10 ? '0' : ''}${minute}`,
        isWeekend,
        localDate: referenceDate
      };
    }
  }

  /**
   * Identifies which meal slot matches the user's current local time,
   * taking into account user adjustments and weekend rules.
   */
  public resolveActiveMealSlot(
    user: User,
    decimalHour: number,
    isWeekend: boolean,
    settings?: ApplicationSettings
  ): MealSlot | null {
    const slotsConfig = settings?.mealSlotsConfig?.slots;
    const userSlotPrefs = user.preferences?.mealSlotPreferences;

    // Check each defined slot
    const slotKeys: MealSlot[] = ['breakfast', 'brunch', 'lunch', 'snacks_tea', 'dinner', 'late_night'];

    for (const key of slotKeys) {
      const def = MEAL_SLOTS_CONFIG[key];
      const adminConfig = slotsConfig?.[key];

      // Admin enabled check
      if (adminConfig && adminConfig.enabled === false) {
        continue;
      }

      // User enabled check
      const userPref = userSlotPrefs?.[key];
      if (userPref && userPref.enabled === false) {
        continue;
      }

      // Opt-in only check (e.g. late_night)
      if (def.optInOnly && (!userPref || userPref.enabled !== true)) {
        continue;
      }

      // Weekend only check (e.g. brunch)
      if ((def.weekendsOnly || adminConfig?.weekendsOnly) && !isWeekend) {
        continue;
      }

      // Start and End hours (with user shift +/- 1 hour)
      let startH = adminConfig?.startHour ?? def.defaultStartHour;
      let endH = adminConfig?.endHour ?? def.defaultEndHour;

      if (userPref?.shiftHours) {
        const shift = Math.max(-1, Math.min(1, userPref.shiftHours));
        startH += shift;
        endH += shift;
      }

      if (decimalHour >= startH && decimalHour <= endH) {
        return key;
      }
    }

    return null;
  }

  /**
   * Deterministic minute offset inside the window so users don't all get notified at the exact same minute.
   */
  public isUserScheduledTime(userId: string, slot: MealSlot, dateStr: string, decimalHour: number, windowStartH: number, windowEndH: number): boolean {
    const windowLengthMinutes = Math.max(30, (windowEndH - windowStartH) * 60);
    // Hash userId + slot + dateStr
    let hash = 0;
    const str = `${userId}-${slot}-${dateStr}`;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    const targetOffsetMinutes = Math.abs(hash) % Math.floor(windowLengthMinutes * 0.75); // Send within first 75% of window
    const currentOffsetMinutes = (decimalHour - windowStartH) * 60;

    // Allow trigger if we have reached or passed the target offset
    return currentOffsetMinutes >= targetOffsetMinutes;
  }

  /**
   * Evaluates and dispatches a notification for the active slot for a single user.
   */
  public async evaluateUserForCurrentSlot(
    user: User,
    settings: ApplicationSettings,
    options?: {
      overrideTime?: Date;
      overrideSlot?: MealSlot;
      overrideLat?: number;
      overrideLng?: number;
      forceSend?: boolean;
    }
  ): Promise<ContextNotification | null> {
    // 1. Opt-in verification (bypassed if forceSend is set for testing/simulation)
    if (!options?.forceSend) {
      if (user.preferences?.smartSuggestionsEnabled === false) {
        return null;
      }
      if (user.preferences?.notificationCategories?.foodSuggestions === false) {
        return null;
      }
    }

    const timezone = user.preferences?.timezone || 'Asia/Kolkata';
    const localInfo = this.getUserLocalDateTime(timezone, options?.overrideTime || new Date());

    // 2. Identify active slot
    const slot = options?.overrideSlot || this.resolveActiveMealSlot(user, localInfo.decimalHour, localInfo.isWeekend, settings);
    if (!slot) {
      return null;
    }

    // 3. Frequency & anti-spam checks (skip if forceSend)
    if (!options?.forceSend) {
      // One per slot per day check
      if (db.hasSentMealSlotToday(user.id, slot, localInfo.dateStr)) {
        return null;
      }

      // Slot paused check (e.g. after 3 consecutive dismissals)
      if (db.isMealSlotPaused(user.id, slot)) {
        return null;
      }

      // Snooze check
      if (user.preferences?.notificationSnoozedUntil) {
        if (Date.now() < new Date(user.preferences.notificationSnoozedUntil).getTime()) {
          return null;
        }
      }

      // Daily cap check
      const maxPerDay = user.preferences?.maxNotificationsPerDay || settings.notificationLimits.maxPerUserPerDay || 3;
      const sentToday = db.getNotificationsSentToday(user.id);
      if (sentToday >= maxPerDay) {
        return null;
      }

      // Quiet hours check
      const quietStart = user.preferences?.notificationQuietHoursStart || settings.notificationLimits.quietHoursStart || '22:00';
      const quietEnd = user.preferences?.notificationQuietHoursEnd || settings.notificationLimits.quietHoursEnd || '08:00';
      if (this.isWithinQuietHours(localInfo.hour, localInfo.minute, quietStart, quietEnd)) {
        return null;
      }

      // Recent app interaction check: skip if active within last 30 minutes
      const lastActive = db.getLastUserActivityAt(user.id);
      if (lastActive && Date.now() - lastActive < 30 * 60 * 1000) {
        return null;
      }

      // Randomized window timing check
      const def = MEAL_SLOTS_CONFIG[slot];
      const startH = def.defaultStartHour;
      const endH = def.defaultEndHour;
      if (!this.isUserScheduledTime(user.id, slot, localInfo.dateStr, localInfo.decimalHour, startH, endH)) {
        return null;
      }
    }

    // 4. Resolve best location for offline user
    let lat: number = typeof options?.overrideLat === 'number' ? options.overrideLat : 12.9716;
    let lng: number = typeof options?.overrideLng === 'number' ? options.overrideLng : 77.5946;

    if (options?.overrideLat === undefined || options?.overrideLng === undefined) {
      const loc = db.getUserEffectiveLocation(user.id, slot, localInfo.dayOfWeek);
      if (loc) {
        lat = loc.latitude;
        lng = loc.longitude;
      } else if (user.preferences?.lastKnownLocation?.latitude && user.preferences?.lastKnownLocation?.longitude) {
        lat = user.preferences.lastKnownLocation.latitude;
        lng = user.preferences.lastKnownLocation.longitude;
      }
    }

    // 5. Fetch real-time weather (Open-Meteo) with fallback
    let weather: WeatherInfo | null = null;
    try {
      weather = await weatherService.getWeather(lat, lng);
    } catch {
      weather = null;
    }

    const weatherMood = weatherService.mapWeatherToFoodMood(
      weather,
      localInfo.hour,
      localInfo.isWeekend
    );

    // Weather change alert check (e.g. rain starting soon)
    const isWeatherAlert = Boolean(weather?.rainExpectedSoon && user.preferences?.weatherAlertsEnabled !== false);

    // 6. Find and Rank Restaurants
    const radiusKm = user.preferences?.notificationRadiusKm || 2.0;
    let candidates = await this.findAndRankCandidates({
      user,
      lat,
      lng,
      radiusKm,
      slot,
      weather,
      weatherMood
    });

    if (candidates.length === 0) {
      // Broaden radius for simulation/test fallback if initial narrow radius yielded 0 matches
      candidates = await this.findAndRankCandidates({
        user,
        lat,
        lng,
        radiusKm: Math.max(radiusKm * 3, 10.0),
        slot,
        weather,
        weatherMood
      });
    }

    if (candidates.length === 0) {
      return null;
    }

    const topPick = candidates[0];
    const topThreePicks = candidates.slice(0, 3);

    // 7. Generate delightful Zomato-style message copy
    const copy = this.generateZomatoCopy({
      user,
      slot,
      topPick,
      weather,
      weatherMood,
      isWeekend: localInfo.isWeekend,
      dayOfWeek: localInfo.dayOfWeek,
      isWeatherAlert
    });

    // 8. Assemble ContextNotification object
    const notification: ContextNotification = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      userId: user.id,
      timestamp: new Date().toISOString(),
      mealSlot: slot,
      weatherSummary: weather ? weather.summary : undefined,
      weather: weather || undefined,
      predictedCraving: {
        dish: topPick.matchedDish,
        cuisine: topPick.restaurant.cuisines[0] || 'Multi-Cuisine',
        confidence: Math.round(topPick.score) / 100,
        reasoning: weather ? `${weatherMood.moodTitle} in ${weather.summary}` : `${MEAL_SLOTS_CONFIG[slot].label} craving`
      },
      restaurant: {
        id: topPick.restaurant.id,
        name: topPick.restaurant.name,
        rating: topPick.restaurant.rating,
        reviewCount: topPick.restaurant.reviewCount,
        priceLevel: topPick.restaurant.priceLevel,
        approxCostForTwo: topPick.restaurant.approxCostForTwo,
        distanceKm: topPick.distanceKm,
        neighborhood: topPick.restaurant.neighborhood || 'nearby',
        address: topPick.restaurant.address,
        popularDishMatch: topPick.matchedDish,
        openingStatus: 'Open now',
        primaryPhoto: topPick.restaurant.photos?.[0]
          ? `/api/places/photo?ref=${encodeURIComponent(topPick.restaurant.photos[0])}`
          : undefined,
        googleMapsUri: topPick.restaurant.googleMapsUri
      },
      topPicks: topThreePicks.map((c) => ({
        id: c.restaurant.id,
        name: c.restaurant.name,
        rating: c.restaurant.rating,
        priceLevel: c.restaurant.priceLevel,
        distanceKm: c.distanceKm,
        popularDishMatch: c.matchedDish,
        neighborhood: c.restaurant.neighborhood,
        primaryPhoto: c.restaurant.photos?.[0]
          ? `/api/places/photo?ref=${encodeURIComponent(c.restaurant.photos[0])}`
          : undefined,
        googleMapsUri: c.restaurant.googleMapsUri
      })),
      actions: [
        { action: 'open', title: 'Open', url: `/restaurant/${topPick.restaurant.id}` },
        { action: 'book', title: 'Book table', url: `/restaurant/${topPick.restaurant.id}?tab=reserve` },
        { action: 'directions', title: 'Directions', url: topPick.restaurant.googleMapsUri },
        { action: 'not_interested', title: 'Not interested' }
      ],
      message: copy.body,
      read: false,
      dismissed: false
    };

    // Save to Database
    db.saveNotification(notification);

    // 9. Dispatch via unified notify pipeline
    await notify(user.id, {
      type: 'food_suggestion',
      title: copy.title,
      body: copy.body,
      data: {
        notificationId: notification.id,
        restaurantId: topPick.restaurant.id,
        restaurantName: topPick.restaurant.name,
        slot,
        dish: topPick.matchedDish,
        distanceKm: topPick.distanceKm,
        weatherCondition: weather?.condition,
        weatherSummary: weather?.summary,
        topPicks: notification.topPicks
      },
      skipPushIfSSEActive: true
    });

    // Record audit event
    db.logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'meal_notification_sent',
      entityType: 'notification',
      entityId: notification.id,
      after: {
        slot,
        restaurantName: topPick.restaurant.name,
        dish: topPick.matchedDish,
        distanceKm: topPick.distanceKm,
        weather: weather?.summary || 'Standard'
      },
      result: 'success'
    });

    return notification;
  }

  /**
   * Retrieves and ranks restaurant candidates within radius, applying hard filters and novelty checks.
   */
  public async findAndRankCandidates(params: {
    user: User;
    lat: number;
    lng: number;
    radiusKm: number;
    slot: MealSlot;
    weather: WeatherInfo | null;
    weatherMood: FoodMoodMapping;
  }): Promise<Array<{ restaurant: Restaurant; distanceKm: number; matchedDish: string; score: number }>> {
    const { user, lat, lng, radiusKm, slot, weather, weatherMood } = params;

    // Search open places within radius
    const placesRes = await placesService.searchRestaurants({
      latitude: lat,
      longitude: lng,
      radiusKm: Math.max(radiusKm, 1),
      openNow: true,
      limit: 35
    });

    const rawList = placesRes.restaurants || [];
    if (rawList.length === 0) return [];

    // Apply strict hard filters (Dietary restrictions are NEVER compromised by weather)
    const eligible = rankingEngine.applyHardFilters(rawList, {
      mandatoryDietary: user.preferences?.dietaryRestrictions,
      strictBudget: user.preferences?.budget,
      maxDistanceKm: radiusKm,
      requireOpenNow: true
    });

    if (eligible.length === 0) return [];

    // Exclude venues suggested in the last 3 days (Novelty rule)
    const recentSuggestedIds = db.getRecentSuggestedRestaurantIds(user.id, 72);
    let candidatePool = eligible.filter((r) => !recentSuggestedIds.includes(r.id));
    if (candidatePool.length === 0) {
      // If all venues in radius were shown recently, fall back to eligible to avoid starving the user
      candidatePool = eligible;
    }

    // Determine target dishes for slot + weather
    const slotDef = MEAL_SLOTS_CONFIG[slot];
    const isPureVeg = user.preferences?.dietaryRestrictions?.includes('pureVeg') || user.preferences?.dietaryRestrictions?.includes('jain');
    const slotDishes = slotDef.defaultDishes.filter((d) => !isPureVeg || !d.isNonVeg);
    const weatherDishes = weatherMood.recommendedDishes;

    // Rank candidates
    const scored = candidatePool.map((restaurant) => {
      let score = 0;
      let bestDish = restaurant.popularDishes?.[0]?.name || slotDishes[0]?.dish || 'Signature Special';

      // 1. Weather dish match boost
      for (const wd of weatherDishes) {
        const wdLower = wd.toLowerCase();
        const hasDish = (restaurant.popularDishes || []).some((pd) => pd.name.toLowerCase().includes(wdLower));
        const reviewMentions = (restaurant.reviews || []).some((rev) => rev.comment.toLowerCase().includes(wdLower));
        if (hasDish || reviewMentions) {
          score += 35;
          bestDish = wd;
          break;
        }
      }

      // 2. Slot dish match
      for (const sd of slotDishes) {
        const sdLower = sd.dish.toLowerCase();
        const hasDish = (restaurant.popularDishes || []).some((pd) => pd.name.toLowerCase().includes(sdLower));
        if (hasDish) {
          score += 25;
          if (!weatherDishes.includes(bestDish)) {
            bestDish = sd.dish;
          }
          break;
        }
      }

      // 3. Bayesian rating & review count
      const rating = restaurant.rating || 4.0;
      const reviews = Math.min(restaurant.reviewCount || 10, 500);
      score += rating * 12 + Math.log10(reviews + 1) * 8;

      // 4. Distance proximity score (closer is better)
      const dist = restaurant.distanceKm ?? calculateHaversineDistanceKm(lat, lng, restaurant.latitude, restaurant.longitude);
      const roundedDist = Math.round(dist * 10) / 10;
      score += Math.max(0, 30 - roundedDist * 8);

      // 5. User preferred cuisines boost
      const preferredCuisines = (user.preferences?.cuisines || []).map((c) => c.toLowerCase());
      if (restaurant.cuisines.some((c) => preferredCuisines.includes(c.toLowerCase()))) {
        score += 15;
      }

      // 6. Ambience boost (e.g. rooftop for pleasant evenings)
      if (weatherMood.ambienceFilters) {
        const matchesAmbience = (restaurant.ambience || []).some((a) =>
          weatherMood.ambienceFilters!.some((af) => af.toLowerCase() === a.toLowerCase())
        );
        if (matchesAmbience) {
          score += 20;
        }
      }

      // 7. Friday / Saturday evening date-night boost
      const day = new Date().getDay();
      if ((day === 5 || day === 6) && slot === 'dinner') {
        const isFineDining = restaurant.priceLevel === 'expensive' || restaurant.priceLevel === 'luxury';
        const isRomantic = (restaurant.occasions || []).includes('Date Night') || (restaurant.ambience || []).includes('Romantic');
        if (isFineDining || isRomantic) {
          score += 25;
        }
      }

      return {
        restaurant,
        distanceKm: roundedDist,
        matchedDish: bestDish,
        score
      };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored;
  }

  /**
   * Generates short, friendly, Zomato-style copy.
   */
  public generateZomatoCopy(params: {
    user: User;
    slot: MealSlot;
    topPick: { restaurant: Restaurant; distanceKm: number; matchedDish: string };
    weather: WeatherInfo | null;
    weatherMood: FoodMoodMapping;
    isWeekend: boolean;
    dayOfWeek: number;
    isWeatherAlert: boolean;
  }): { title: string; body: string } {
    const { user, slot, topPick, weather, weatherMood, isWeekend, dayOfWeek, isWeatherAlert } = params;
    const firstName = user.name ? user.name.split(' ')[0] : 'there';
    const distMeters = Math.round(topPick.distanceKm * 1000);
    const distStr = distMeters < 1000 ? `${distMeters} m` : `${topPick.distanceKm} km`;
    const ratingStr = `${topPick.restaurant.rating}★`;
    const name = topPick.restaurant.name;
    const dish = topPick.matchedDish;

    const userLang = ((user as any)?.preferences?.language || 'en') as string;

    // Multilingual Notification Templates
    if (userLang === 'hi') {
      if (weather?.isRaining || weather?.condition === 'rain' || isWeatherAlert) {
        return {
          title: 'बारिश का मौसम! 🌧️',
          body: `गरमा-गरम ${dish} और चाय का आनंद लें ${name} (${distStr}, ${ratingStr}) पर।`
        };
      }
      if (weather && weather.temperature > 34) {
        return {
          title: 'गर्मी में ठंडक का अहसास! 🥤',
          body: `ठंडक और ताज़गी के लिए ${dish} का आनंद लें ${name} (${distStr}, ${ratingStr}) पर।`
        };
      }
      if (slot === 'lunch') {
        return {
          title: 'दोपहर के भोजन का समय! 🍛',
          body: `भूख लगी है? ${name} (${distStr}, ${ratingStr}) पर स्वादिष्ट ${dish} उपलब्ध है।`
        };
      }
      if (slot === 'dinner') {
        return {
          title: `रात के भोजन की योजना, ${firstName}? 🍽️`,
          body: `${name} (${distStr}, ${ratingStr}) पर स्वादिष्ट ${dish} का आनंद लें।`
        };
      }
      if (slot === 'breakfast') {
        return {
          title: `शुभ प्रभात, ${firstName}! ☕`,
          body: `दिन की शुरुआत: ${name} (${distStr}, ${ratingStr}) अपने ${dish} के लिए प्रसिद्ध है।`
        };
      }
    } else if (userLang === 'kn') {
      if (weather?.isRaining || weather?.condition === 'rain' || isWeatherAlert) {
        return {
          title: 'ಮಳೆಯ ವಾತಾವರಣ! 🌧️',
          body: `ಮಳೆಗೆ ಬಿಸಿ ಬಿಸಿ ${dish} ಮತ್ತು ಚಹಾ ಆನಂದಿಸಿ ${name} (${distStr}, ${ratingStr}) ನಲ್ಲಿ.`
        };
      }
      if (weather && weather.temperature > 34) {
        return {
          title: 'ಬಿಸಿಲಿಗೆ ತಂಪು ಪಾನೀಯ! 🥤',
          body: `ಬಿಸಿಲಿಗೆ ತಂಪು ನೀಡುವ ${dish} ಸವಿಯಿರಿ ${name} (${distStr}, ${ratingStr}) ನಲ್ಲಿ.`
        };
      }
      if (slot === 'lunch') {
        return {
          title: 'ಮಧ್ಯಾಹ್ನದ ಊಟದ ಸಮಯ! 🍛',
          body: `ಹಸಿದಿದ್ದೀರಾ? ${name} (${distStr}, ${ratingStr}) ನಲ್ಲಿ ರುಚಿಕರ ${dish} ಸವಿಯಿರಿ.`
        };
      }
      if (slot === 'dinner') {
        return {
          title: `ರಾತ್ರಿಯ ಊಟದ ಯೋಜನೆ, ${firstName}? 🍽️`,
          body: `${name} (${distStr}, ${ratingStr}) ನಲ್ಲಿ ರುಚಿಯಾದ ${dish} ಸವಿಯಿರಿ.`
        };
      }
      if (slot === 'breakfast') {
        return {
          title: `ಶುಭೋದಯ, ${firstName}! ☕`,
          body: `${name} (${distStr}, ${ratingStr}) ತನ್ನ ವಿಶೇಷ ${dish} ಗೆ ಪ್ರಸಿದ್ಧವಾಗಿದೆ.`
        };
      }
    } else if (userLang === 'te') {
      if (weather?.isRaining || weather?.condition === 'rain' || isWeatherAlert) {
        return {
          title: 'వర్షపు సమయం! 🌧️',
          body: `వేడి వేడి ${dish} మరియు టీ ఆస్వాదించండి ${name} (${distStr}, ${ratingStr}) వద్ద.`
        };
      }
      if (weather && weather.temperature > 34) {
        return {
          title: 'ఎండ తీవ్రతకు చల్లని పానీయాలు! 🥤',
          body: `చల్లదనమిచ్చే ${dish} ఆస్వాదించండి ${name} (${distStr}, ${ratingStr}) వద్ద.`
        };
      }
      if (slot === 'lunch') {
        return {
          title: 'మధ్యాహ్న భోజన సమయం! 🍛',
          body: `ఆకలిగా ఉందా? ${name} (${distStr}, ${ratingStr}) వద్ద రుచికరమైన ${dish} లభిస్తుంది.`
        };
      }
      if (slot === 'dinner') {
        return {
          title: `రాత్రి భోజన ప్రణాళిక, ${firstName}? 🍽️`,
          body: `${name} (${distStr}, ${ratingStr}) వద్ద రుచికరమైన ${dish} ఆస్వాదించండి.`
        };
      }
      if (slot === 'breakfast') {
        return {
          title: `శుభోదయం, ${firstName}! ☕`,
          body: `${name} (${distStr}, ${ratingStr}) తన ప్రత్యేకమైన ${dish} కు ప్రసిద్ధి చెందింది.`
        };
      }
    } else if (userLang === 'ta') {
      if (weather?.isRaining || weather?.condition === 'rain' || isWeatherAlert) {
        return {
          title: 'மழைக்கால சுவை! 🌧️',
          body: `சூடான ${dish} மற்றும் தேநீரை ${name} (${distStr}, ${ratingStr}) இல் சுவையுங்கள்.`
        };
      }
      if (weather && weather.temperature > 34) {
        return {
          title: 'வெயிலுக்கு இதமான உணவுகள்! 🥤',
          body: `குளிர்ச்சியான ${dish} மற்றும் பானங்களை ${name} (${distStr}, ${ratingStr}) இல் பருகுங்கள்.`
        };
      }
      if (slot === 'lunch') {
        return {
          title: 'மதிய உணவு நேரம்! 🍛',
          body: `பசியாற சிறந்த தேர்வு: ${name} (${distStr}, ${ratingStr}) இல் சுவையான ${dish}.`
        };
      }
      if (slot === 'dinner') {
        return {
          title: `இரவு உணவு திட்டம், ${firstName}? 🍽️`,
          body: `${name} (${distStr}, ${ratingStr}) இல் சுவையான ${dish} உண்டு மகிழுங்கள்.`
        };
      }
      if (slot === 'breakfast') {
        return {
          title: `காலை வணக்கம், ${firstName}! ☕`,
          body: `${name} (${distStr}, ${ratingStr}) தனது அருமையான ${dish} உணவிற்கு புகழ்பெற்றது.`
        };
      }
    }

    // Weather change alert
    if (isWeatherAlert) {
      return {
        title: `Rain coming soon! 🌧️`,
        body: `Clouds gathering nearby! Grab hot ${dish} and chai at ${name} (${distStr}, ${ratingStr}) before the shower.`
      };
    }

    // Weather-driven copies
    if (weather?.isRaining || weather?.condition === 'rain') {
      const titles = [
        'Rainy day craving? 🌧️',
        'Pitter-patter & hot food! ☕',
        'Rain outside = hot snacks! 🥟'
      ];
      const title = titles[Math.floor(Math.random() * titles.length)];
      return {
        title,
        body: `Pair the rain with hot ${dish} at ${name}, just ${distStr} away (${ratingStr}). Freshly prepared & open now!`
      };
    }

    if (weather && weather.temperature > 34) {
      return {
        title: `Beating the ${Math.round(weather.temperature)}°C heat? ☀️`,
        body: `Cool down with ${dish} and chilled refreshments at ${name} (${distStr}, ${ratingStr}).`
      };
    }

    if (weather && weather.temperature < 18) {
      return {
        title: `Chilly ${Math.round(weather.temperature)}°C vibes! ❄️`,
        body: `Warm up your evening with steaming hot ${dish} at ${name} (${distStr}, ${ratingStr}).`
      };
    }

    // Friday/Saturday Dinner Treat
    if ((dayOfWeek === 5 || dayOfWeek === 6) && slot === 'dinner') {
      return {
        title: `Weekend treat, ${firstName}! ✨`,
        body: `Candlelit vibes and signature ${dish} at ${name} (${distStr}, ${ratingStr}). Tap to book your table.`
      };
    }

    // Slot-specific standard copies
    switch (slot) {
      case 'breakfast':
        return {
          title: `Good morning, ${firstName}! ☀️`,
          body: `Start your day right: ${name} (${distStr}, ${ratingStr}) is famous for its ${dish}. Open now.`
        };
      case 'brunch':
        return {
          title: `Brunch o'clock! 🥑`,
          body: `Relaxed weekend vibes at ${name} (${distStr}, ${ratingStr}) serving delightful ${dish}.`
        };
      case 'lunch':
        return {
          title: `Lunch time! 🍽️`,
          body: `Hungry? Top lunch pick: ${name} (${distStr}, ${ratingStr}) for delicious ${dish}.`
        };
      case 'snacks_tea':
        return {
          title: `Tea time! ☕`,
          body: `Freshly brewed beverages & hot ${dish} at ${name}, ${distStr} away (${ratingStr}).`
        };
      case 'dinner':
        return {
          title: `Dinner plans, ${firstName}? 🌙`,
          body: `Enjoy delicious ${dish} at ${name} (${distStr}, ${ratingStr}). Perfect for a relaxed dinner.`
        };
      case 'late_night':
        return {
          title: `Midnight craving? 🦉`,
          body: `Open late: grab ${dish} at ${name} (${distStr}, ${ratingStr}). Delivery and dine-in open.`
        };
      default:
        return {
          title: `Craving ${dish}?`,
          body: `${name} (${distStr}, ${ratingStr}) is famous for its ${dish}. Open now nearby!`
        };
    }
  }

  /**
   * Quiet hours check helper.
   */
  public isWithinQuietHours(currentHour: number, currentMinute: number, quietStart: string, quietEnd: string): boolean {
    const [startH, startM] = quietStart.split(':').map((s) => parseInt(s, 10));
    const [endH, endM] = quietEnd.split(':').map((s) => parseInt(s, 10));

    const curVal = currentHour * 60 + currentMinute;
    const startVal = startH * 60 + (startM || 0);
    const endVal = endH * 60 + (endM || 0);

    return startVal > endVal
      ? curVal >= startVal || curVal < endVal
      : curVal >= startVal && curVal < endVal;
  }
}

export const mealSchedulerService = new MealSchedulerService();
