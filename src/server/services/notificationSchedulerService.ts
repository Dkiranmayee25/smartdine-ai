import { db } from '../db.js';
import { notify } from './notificationDeliveryService.js';
import { contextNotificationService } from './contextNotificationService.js';
import { liveDiscoveryService } from './liveDiscoveryService.js';
import { calculateHaversineDistanceKm } from './placesService.js';

export class NotificationSchedulerService {
  private timer: NodeJS.Timeout | null = null;
  private sentReminderIds = new Set<string>();
  private sentClosingSoonAlerts = new Set<string>();

  public start(intervalMs = 60000): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.tick();
    }, intervalMs);
    // Unref so it does not block Node process exit if running in scripts
    this.timer.unref?.();
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public async tick(): Promise<void> {
    try {
      await this.checkReservationReminders();
      await this.checkMealTimeNudges();
      await this.checkClosingSoonAlerts();
    } catch (err) {
      console.warn('[Scheduler] Tick error:', err);
    }
  }

  /**
   * R3: Closing-soon alerts for saved or planned places, respecting notification preferences.
   */
  public async checkClosingSoonAlerts(): Promise<number> {
    const users = db.getAllUsers();
    if (!users || users.length === 0) return 0;

    let alertsSent = 0;
    const today = new Date().toISOString().slice(0, 10);

    for (const user of users) {
      if (!user.preferences?.smartSuggestionsEnabled) continue;

      const favs = db.getFavourites(user.id);
      if (!favs || favs.length === 0) continue;

      for (const fav of favs) {
        const restaurant = fav.restaurant || db.getRestaurantById((fav as any).restaurantId);
        if (!restaurant) continue;

        const alertKey = `${user.id}_${restaurant.id}_${today}`;
        if (this.sentClosingSoonAlerts.has(alertKey)) continue;

        const hoursState = liveDiscoveryService.computeVenueHoursState(restaurant);
        if (hoursState.closingSoon && hoursState.closesInMinutes !== null && hoursState.closesInMinutes <= 30) {
          this.sentClosingSoonAlerts.add(alertKey);
          alertsSent++;

          await notify(user.id, {
            type: 'closing_soon',
            title: `Saved Spot Closing Soon: ${restaurant.name}`,
            body: `${restaurant.name} closes in ${hoursState.closesInMinutes} minutes (at ${hoursState.closesAt || 'soon'}). If you plan to visit, stop by soon!`,
            data: {
              restaurantId: restaurant.id,
              restaurantName: restaurant.name,
              closesAt: hoursState.closesAt,
              closesInMinutes: hoursState.closesInMinutes
            }
          });
        }
      }
    }

    return alertsSent;
  }

  /**
   * Check for confirmed reservations occurring within the next 2 hours and dispatch reminder.
   */
  public async checkReservationReminders(): Promise<number> {
    const resData = db.getAllReservations();
    const reservations = resData.reservations || [];
    if (!reservations || reservations.length === 0) return 0;

    const now = Date.now();
    const twoHoursFromNow = now + 2 * 60 * 60 * 1000;
    let remindersSent = 0;

    for (const res of reservations) {
      if (res.status !== 'confirmed' || this.sentReminderIds.has(res.id)) {
        continue;
      }

      // Parse date & time (e.g. "2026-10-22" and "20:00")
      try {
        const dateTimeStr = `${res.date}T${res.time || res.timeSlot || '19:00'}:00`;
        const resTime = new Date(dateTimeStr).getTime();
        if (isNaN(resTime)) continue;

        // If reservation is between 30 mins and 2.5 hours from now
        if (resTime > now && resTime <= twoHoursFromNow) {
          this.sentReminderIds.add(res.id);
          remindersSent++;

          await notify(res.userId, {
            type: 'reservation_update',
            title: `Reservation Reminder: ${res.restaurantName}`,
            body: `Your table for ${res.partySize} at ${res.restaurantName} is coming up at ${res.time || res.timeSlot}. Confirmation code: ${res.confirmationCode}`,
            data: {
              reservationId: res.id,
              confirmationCode: res.confirmationCode,
              restaurantName: res.restaurantName,
              date: res.date,
              time: res.time || res.timeSlot,
              partySize: res.partySize,
              status: 'reminder'
            },
            sendEmailFallback: true
          });
        }
      } catch {}
    }

    return remindersSent;
  }

  /**
   * Evaluates meal-time nudges for users who opted in and have stored coarse location history.
   */
  public async checkMealTimeNudges(): Promise<number> {
    const users = db.getAllUsers();
    if (!users || users.length === 0) return 0;

    const now = new Date();
    const hour = now.getHours();
    // Only evaluate during prime meal windows: lunch (12:00 - 13:30) and dinner (19:00 - 20:30)
    const isLunchWindow = hour === 12 || (hour === 13 && now.getMinutes() <= 30);
    const isDinnerWindow = hour === 19 || (hour === 20 && now.getMinutes() <= 30);
    if (!isLunchWindow && !isDinnerWindow) return 0;

    let nudgesSent = 0;

    for (const user of users) {
      if (!user.preferences?.smartSuggestionsEnabled || !user.preferences?.storeLocationHistory) {
        continue;
      }

      // Check user's last search or interaction coordinates
      const history = db.getSearchHistory(user.id);
      if (!history || history.length === 0) continue;

      const lastSearchWithCoords = history.find(h => h.filters && (h.filters as any).latitude && (h.filters as any).longitude);
      if (!lastSearchWithCoords) continue;

      const lat = (lastSearchWithCoords.filters as any).latitude;
      const lng = (lastSearchWithCoords.filters as any).longitude;

      try {
        const notif = await contextNotificationService.evaluate({
          userId: user.id,
          latitude: lat,
          longitude: lng,
          forceEvaluate: false
        });

        if (notif) {
          nudgesSent++;
          await notify(user.id, {
            type: 'food_suggestion',
            title: `Craving ${notif.predictedCraving.dish}?`,
            body: notif.message,
            data: {
              notificationId: notif.id,
              restaurantId: notif.restaurant.id,
              dish: notif.predictedCraving.dish
            }
          });
        }
      } catch {}
    }

    return nudgesSent;
  }
}

export const notificationScheduler = new NotificationSchedulerService();
