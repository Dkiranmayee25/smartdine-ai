import { db } from '../db.js';
import { realtimeService } from './realtimeService.js';
import { pushService } from './pushService.js';
import { mailer } from './mailer.js';
import { AppNotification, NotificationType } from '../types.js';

export interface NotifyParams {
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, any>;
  skipPushIfSSEActive?: boolean;
  sendEmailFallback?: boolean;
}

export class NotificationDeliveryService {
  public async notify(userId: string, params: NotifyParams): Promise<AppNotification> {
    const deliveredVia: ('sse' | 'push' | 'email')[] = [];

    // 1. Check user preferences for channel enablement if present
    const user = db.getUserById(userId);
    const channels = user?.preferences?.notificationChannels || { inApp: true, push: true, email: true };
    const categories = user?.preferences?.notificationCategories || { foodSuggestions: true, reservations: true, security: true };

    // Category filter check
    if (params.type === 'food_suggestion' && categories.foodSuggestions === false) {
      // User disabled food suggestions
      return db.createNotification({ ...params, userId, deliveredVia: [] });
    }
    if (params.type === 'reservation_update' && categories.reservations === false) {
      return db.createNotification({ ...params, userId, deliveredVia: [] });
    }
    if (params.type === 'security_alert' && categories.security === false) {
      // Security alerts should ideally not be silenced, but we record preference
    }

    // 2. Persist notification to Database FIRST so it is never lost
    const notification = db.createNotification({
      userId,
      type: params.type,
      title: params.title,
      body: params.body,
      data: params.data,
      deliveredVia
    });

    // 3. Try real-time Delivery via SSE (In-App)
    const hasSSE = realtimeService.hasActiveConnection(userId);
    if (hasSSE && channels.inApp !== false) {
      const deliveredSSE = realtimeService.sendToUser(
        userId,
        'notification.new',
        notification,
        notification.id
      );
      if (deliveredSSE) {
        deliveredVia.push('sse');
      }
    }

    // 4. Try Web Push Delivery (when SSE is inactive, or for critical alerts)
    const shouldSendPush = channels.push !== false && (!hasSSE || !params.skipPushIfSSEActive);
    if (shouldSendPush) {
      const pushResult = await pushService.sendPushNotification(userId, {
        title: params.title,
        body: params.body,
        data: {
          ...params.data,
          notificationId: notification.id,
          type: params.type
        }
      });
      if (pushResult.sent > 0) {
        deliveredVia.push('push');
      }
    }

    // 5. Optional Email Fallback for critical notifications
    const isCritical = params.type === 'reservation_update' || params.type === 'security_alert';
    const shouldSendEmail = (params.sendEmailFallback || (isCritical && deliveredVia.length === 0)) && channels.email !== false;

    if (shouldSendEmail && user?.email) {
      try {
        if (params.type === 'reservation_update' && params.data?.restaurantName) {
          await mailer.sendReservationEmail(user.email, user.name, {
            restaurantName: params.data.restaurantName,
            date: params.data.date || 'Upcoming',
            time: params.data.time || '',
            guests: params.data.partySize || 2,
            code: params.data.confirmationCode || ''
          });
          deliveredVia.push('email');
        } else if (params.type === 'security_alert') {
          await mailer.sendSecurityAlertEmail(user.email, user.name, {
            device: params.data?.device,
            ip: params.data?.ip,
            time: params.data?.time
          });
          deliveredVia.push('email');
        }
      } catch (e) {
        console.warn('[NotificationDelivery] Email fallback failed:', e);
      }
    }

    // Update deliveredVia in DB record
    notification.deliveredVia = deliveredVia;
    return notification;
  }
}

export const notificationDelivery = new NotificationDeliveryService();
export const notify = (userId: string, params: NotifyParams) => notificationDelivery.notify(userId, params);
