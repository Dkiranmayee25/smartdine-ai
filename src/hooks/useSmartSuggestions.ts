import { useState, useEffect, useCallback, useRef } from 'react';
import { ContextNotification, User } from '../types/index.js';
import { api } from '../api/client.js';

interface UseSmartSuggestionsOptions {
  user: User | null;
  currentCoords?: { lat: number; lng: number };
}

export function useSmartSuggestions({ user, currentCoords }: UseSmartSuggestionsOptions) {
  const [notifications, setNotifications] = useState<ContextNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const lastEvaluatedAtRef = useRef<number>(0);

  // Check browser Notification support and initial permission
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPermissionStatus(Notification.permission);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch((err) => {
          console.warn('[ServiceWorker] Registration failed:', err);
        });
      }
    }
  }, []);

  // Fetch active notifications for logged-in user
  const loadNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      return;
    }
    try {
      const list = await api.getNotifications();
      setNotifications(list);
    } catch (e) {
      console.warn('Failed to load notifications:', e);
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  // Request browser notification permission
  const requestNotificationPermission = useCallback(async (): Promise<NotificationPermission> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'denied';
    }
    try {
      const permission = await Notification.requestPermission();
      setPermissionStatus(permission);
      return permission;
    } catch {
      return 'denied';
    }
  }, []);

  // In-browser notification trigger helper
  const showBrowserNotification = useCallback((notification: ContextNotification) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    try {
      const title = `SmartDine Craving Match: ${notification.predictedCraving.dish}`;
      const options: NotificationOptions = {
        body: notification.message,
        icon: notification.restaurant.primaryPhoto || '/favicon.ico',
        tag: `smartdine-${notification.id}`,
        data: {
          url: `/?restaurantId=${encodeURIComponent(notification.restaurant.id)}`
        }
      };

      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then((reg) => {
          reg.showNotification(title, options);
        });
      } else {
        new Notification(title, options);
      }
    } catch (err) {
      console.warn('Failed to display browser notification:', err);
    }
  }, []);

  const userRef = useRef(user);
  userRef.current = user;
  const coordsRef = useRef(currentCoords);
  coordsRef.current = currentCoords;

  // Evaluate smart context notifications
  const evaluate = useCallback(
    async (forceTrigger = false) => {
      const currentUser = userRef.current;
      if (!currentUser) return;

      const smartPrefs = currentUser.preferences?.smartSuggestions;
      if (smartPrefs && smartPrefs.enabled === false && !forceTrigger) {
        return;
      }

      // Check quiet hours
      const now = new Date();
      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();
      const currentTimeVal = currentHour * 60 + currentMinute;

      const [startH, startM] = (smartPrefs?.quietHoursStart || '22:00').split(':').map(Number);
      const [endH, endM] = (smartPrefs?.quietHoursEnd || '08:00').split(':').map(Number);
      const quietStartVal = (startH || 22) * 60 + (startM || 0);
      const quietEndVal = (endH || 8) * 60 + (endM || 0);

      const isQuietHours =
        quietStartVal > quietEndVal
          ? currentTimeVal >= quietStartVal || currentTimeVal < quietEndVal
          : currentTimeVal >= quietStartVal && currentTimeVal < quietEndVal;

      if (isQuietHours && !forceTrigger) {
        return;
      }

      // Prevent redundant rapid calls (min gap 60 seconds unless forced)
      const nowMs = Date.now();
      if (!forceTrigger && nowMs - lastEvaluatedAtRef.current < 60000) {
        return;
      }
      lastEvaluatedAtRef.current = nowMs;

      try {
        const coords = coordsRef.current;
        const result = await api.evaluateNotifications({
          lat: coords?.lat ?? 12.9716,
          lng: coords?.lng ?? 77.5946,
          clientNowIso: now.toISOString(),
          forceTrigger
        });

        if (result && result.notification) {
          setNotifications((prev) => {
            const exists = prev.some((n) => n.id === result.notification!.id);
            if (exists) return prev;
            return [result.notification!, ...prev];
          });
          showBrowserNotification(result.notification);
        }
      } catch (err) {
        console.warn('Notification evaluation failed:', err);
      }
    },
    [showBrowserNotification]
  );

  // Trigger evaluation on initial load or user change (throttled)
  useEffect(() => {
    if (user?.id) {
      const timer = setTimeout(() => {
        evaluate(false);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [user?.id, evaluate]);

  // Actions
  const markRead = useCallback(async (id: string) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    } catch (e) {
      console.warn('Failed to mark notification read:', e);
    }
  }, []);

  const dismiss = useCallback(async (id: string) => {
    try {
      await api.dismissNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      await api.sendNotificationFeedback(id, 'dismissed');
    } catch (e) {
      console.warn('Failed to dismiss notification:', e);
    }
  }, []);

  const sendFeedback = useCallback(
    async (
      id: string,
      action: 'interested' | 'not_interested_dish' | 'not_interested_restaurant' | 'dismissed',
      dish?: string,
      restaurantId?: string
    ) => {
      try {
        await api.sendNotificationFeedback(id, action, dish, restaurantId);
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, userFeedback: action as any, read: true } : n))
        );
      } catch (e) {
        console.warn('Failed to send notification feedback:', e);
      }
    },
    []
  );

  const unreadCount = notifications.filter((n) => !n.read && !n.dismissed).length;

  return {
    notifications,
    unreadCount,
    isNotificationCenterOpen: isOpen,
    openNotificationCenter: () => setIsOpen(true),
    closeNotificationCenter: () => setIsOpen(false),
    markRead,
    dismiss,
    sendFeedback,
    requestNotificationPermission,
    permissionStatus,
    triggerManualCheck: evaluate
  };
}
