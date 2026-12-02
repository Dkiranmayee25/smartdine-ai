import webpush from 'web-push';
import { db } from '../db.js';
import { PushSubscriptionData, PushSubscriptionRecord } from '../types.js';

export interface PushNotificationPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  data?: Record<string, any>;
  tag?: string;
}

export class PushService {
  private vapidPublicKey: string;
  private vapidPrivateKey: string;
  private vapidSubject: string;
  private initialized = false;

  constructor() {
    // Read from env or auto-generate fallback keys for seamless dev experience
    const envPublic = process.env.VAPID_PUBLIC_KEY;
    const envPrivate = process.env.VAPID_PRIVATE_KEY;
    const envSubject = process.env.VAPID_SUBJECT || 'mailto:notifications@smartdine.ai';

    if (envPublic && envPrivate) {
      this.vapidPublicKey = envPublic;
      this.vapidPrivateKey = envPrivate;
      this.vapidSubject = envSubject;
      this.initWebPush();
    } else {
      // Generate consistent VAPID keys if not explicitly defined in env
      try {
        const generated = webpush.generateVAPIDKeys();
        this.vapidPublicKey = generated.publicKey;
        this.vapidPrivateKey = generated.privateKey;
        this.vapidSubject = envSubject;
        this.initWebPush();
      } catch (err) {
        console.warn('[PushService] Could not generate VAPID keys:', err);
        this.vapidPublicKey = '';
        this.vapidPrivateKey = '';
        this.vapidSubject = envSubject;
      }
    }
  }

  private initWebPush(): void {
    if (!this.vapidPublicKey || !this.vapidPrivateKey) return;
    try {
      webpush.setVapidDetails(
        this.vapidSubject,
        this.vapidPublicKey,
        this.vapidPrivateKey
      );
      this.initialized = true;
    } catch (err) {
      console.warn('[PushService] Failed to set VAPID details:', err);
    }
  }

  public getPublicKey(): string {
    return this.vapidPublicKey;
  }

  public isAvailable(): boolean {
    return this.initialized && Boolean(this.vapidPublicKey);
  }

  public subscribe(userId: string, sessionId: string, subscription: PushSubscriptionData, userAgent?: string): PushSubscriptionRecord {
    return db.savePushSubscription(userId, sessionId, subscription, userAgent);
  }

  public unsubscribe(userId: string, endpoint: string): boolean {
    return db.removePushSubscription(userId, endpoint);
  }

  public unsubscribeSession(userId: string, sessionId: string): number {
    return db.removePushSubscriptionsBySession(userId, sessionId);
  }

  public async sendPushNotification(
    userId: string,
    payload: PushNotificationPayload
  ): Promise<{ sent: number; failed: number }> {
    if (!this.isAvailable()) {
      return { sent: 0, failed: 0 };
    }

    const subscriptions = db.getUserPushSubscriptions(userId);
    if (!subscriptions || subscriptions.length === 0) {
      return { sent: 0, failed: 0 };
    }

    const payloadString = JSON.stringify({
      title: payload.title,
      body: payload.body,
      icon: payload.icon || '/favicon.ico',
      badge: payload.badge || '/favicon.ico',
      data: payload.data || {},
      tag: payload.tag || 'smartdine-notification'
    });

    let sent = 0;
    let failed = 0;

    const pushPromises = subscriptions.map(async (subRecord) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subRecord.subscription.endpoint,
            keys: {
              p256dh: subRecord.subscription.keys.p256dh,
              auth: subRecord.subscription.keys.auth
            }
          },
          payloadString
        );
        sent++;
      } catch (err: any) {
        failed++;
        // Prune expired or unregistered endpoints (HTTP 404 or 410)
        if (err && (err.statusCode === 404 || err.statusCode === 410)) {
          console.log(`[PushService] Pruning expired push subscription for user ${userId}: ${subRecord.subscription.endpoint}`);
          db.prunePushSubscription(subRecord.subscription.endpoint);
        } else {
          console.warn(`[PushService] Push error for user ${userId}:`, err?.message || err);
        }
      }
    });

    await Promise.allSettled(pushPromises);
    return { sent, failed };
  }
}

export const pushService = new PushService();
