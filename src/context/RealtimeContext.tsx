import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext.js';
import { api } from '../api/client.js';
import { ContextNotification } from '../types/index.js';

export type RealtimeStatus = 'connected' | 'connecting' | 'disconnected' | 'fallback_polling';

export interface ToastItem {
  id: string;
  title: string;
  body: string;
  type: string;
  timestamp: string;
  data?: Record<string, any>;
}

interface RealtimeContextType {
  status: RealtimeStatus;
  unreadCount: number;
  notifications: ContextNotification[];
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  dismissNotification: (id: string) => Promise<void>;
  refreshNotifications: () => Promise<void>;
  pushPermission: NotificationPermission | 'unsupported';
  pushLoading: boolean;
  pushError: string | null;
  requestPushPermission: () => Promise<boolean>;
  isPushSubscribed: boolean;
  unsubscribePush: () => Promise<void>;
}

const RealtimeContext = createContext<RealtimeContextType | undefined>(undefined);

export const RealtimeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [status, setStatus] = useState<RealtimeStatus>('disconnected');
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifications, setNotifications] = useState<ContextNotification[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [pushLoading, setPushLoading] = useState<boolean>(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [isPushSubscribed, setIsPushSubscribed] = useState<boolean>(false);

  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef<number>(0);
  const lastEventIdRef = useRef<string | null>(null);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  // Initialize Notification & Push permission status and sync on window focus
  useEffect(() => {
    const syncStatus = () => {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        const perm = Notification.permission;
        setPushPermission(perm);
        if (perm === 'granted') {
          setPushError((prev) => (prev && prev.includes('blocked') ? null : prev));
        } else if (perm === 'denied') {
          setPushError(
            'Notifications are blocked in your browser settings. To enable them, click the lock or tune icon in your browser address bar next to http://localhost:3000, set Notifications to "Allow", and reload this page.'
          );
        }
        // Check existing service worker registration
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.ready.then((reg) => {
            reg.pushManager.getSubscription().then((sub) => {
              setIsPushSubscribed(Boolean(sub));
            });
          }).catch(() => {});
        }
      } else {
        setPushPermission('unsupported');
      }
    };

    syncStatus();
    window.addEventListener('focus', syncStatus);
    return () => window.removeEventListener('focus', syncStatus);
  }, []);

  // Multi-tab sync via BroadcastChannel
  useEffect(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
    const channel = new BroadcastChannel('smartdine_realtime');
    broadcastChannelRef.current = channel;

    channel.onmessage = (event) => {
      const { type, data } = event.data || {};
      if (type === 'notification.read') {
        setNotifications((prev) =>
          prev.map((n) => (n.id === data.id ? { ...n, read: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } else if (type === 'notification.read_all') {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        setUnreadCount(0);
      } else if (type === 'notification.dismissed') {
        setNotifications((prev) => prev.filter((n) => n.id !== data.id));
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    };

    return () => {
      channel.close();
      broadcastChannelRef.current = null;
    };
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const [list, countData] = await Promise.all([
        api.getNotifications(),
        api.getUnreadNotificationCount()
      ]);
      setNotifications(list);
      setUnreadCount(countData.unreadCount ?? list.filter((n) => !n.read).length);
    } catch {
      // Graceful fallback
    }
  }, [user]);

  // Dismiss in-app toast
  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Helper: show in-app toast notification
  const addToast = useCallback((toast: ToastItem) => {
    setToasts((prev) => [toast, ...prev.slice(0, 4)]);
    setTimeout(() => {
      dismissToast(toast.id);
    }, 6000);
  }, [dismissToast]);

  // Connect SSE Stream
  const connectSSE = useCallback(() => {
    if (!user || typeof window === 'undefined' || !('EventSource' in window)) {
      setStatus('disconnected');
      return;
    }

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    setStatus('connecting');
    let url = api.getRealtimeStreamUrl();
    if (lastEventIdRef.current) {
      url += `?lastEventId=${encodeURIComponent(lastEventIdRef.current)}`;
    }

    try {
      const es = new EventSource(url, { withCredentials: true });
      eventSourceRef.current = es;

      es.onopen = () => {
        setStatus('connected');
        reconnectAttemptsRef.current = 0;
        // Clear polling fallback if active
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
      };

      es.addEventListener('ping', () => {
        // Keepalive received
      });

      es.addEventListener('notification.new', (event: MessageEvent) => {
        try {
          if (event.lastEventId) {
            lastEventIdRef.current = event.lastEventId;
          }
          const notif = JSON.parse(event.data);
          const normalized: ContextNotification = {
            id: notif.id,
            userId: notif.userId || user.id,
            timestamp: notif.createdAt || new Date().toISOString(),
            mealSlot: notif.data?.mealSlot || 'lunch',
            predictedCraving: {
              dish: notif.data?.dish || notif.title || 'Recommended Dish',
              cuisine: notif.data?.cuisine || 'General',
              confidence: 0.9,
              reasoning: notif.body || ''
            },
            restaurant: notif.data?.restaurant || {
              id: notif.data?.restaurantId || 'rest-blr-01',
              name: notif.data?.restaurantName || 'SmartDine Spot',
              rating: 4.5,
              reviewCount: 100,
              priceLevel: 'moderate',
              approxCostForTwo: 800,
              distanceKm: notif.data?.distanceKm || 1.5,
              neighborhood: 'Bengaluru',
              address: 'Bengaluru',
              popularDishMatch: notif.data?.dish || 'Special Dish',
              openingStatus: 'Open now'
            },
            message: notif.body || notif.title || 'New dining update',
            read: false,
            dismissed: false
          };

          setNotifications((prev) => [normalized, ...prev.filter((n) => n.id !== normalized.id)]);
          setUnreadCount((c) => c + 1);

          // Add in-app toast
          addToast({
            id: notif.id || `toast-${Date.now()}`,
            title: notif.title || 'Dining Update',
            body: notif.body || notif.message || '',
            type: notif.type || 'food_suggestion',
            timestamp: notif.createdAt || new Date().toISOString(),
            data: notif.data
          });
        } catch (e) {
          console.warn('[SSE] Error parsing notification:', e);
        }
      });

      es.addEventListener('notification.read', (event: MessageEvent) => {
        try {
          const { id } = JSON.parse(event.data);
          setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, read: true } : n))
          );
          setUnreadCount((c) => Math.max(0, c - 1));
        } catch {}
      });

      es.addEventListener('notification.read_all', () => {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        setUnreadCount(0);
      });

      es.addEventListener('notification.dismissed', (event: MessageEvent) => {
        try {
          const { id } = JSON.parse(event.data);
          setNotifications((prev) => prev.filter((n) => n.id !== id));
          setUnreadCount((c) => Math.max(0, c - 1));
        } catch {}
      });

      es.addEventListener('reservation.updated', (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data);
          addToast({
            id: `res-${Date.now()}`,
            title: data.title || 'Reservation Update',
            body: data.body || `Reservation ${data.status || 'updated'}`,
            type: 'reservation_update',
            timestamp: new Date().toISOString(),
            data
          });
          refreshNotifications();
        } catch {}
      });

      es.addEventListener('session.revoked', () => {
        es.close();
        setStatus('disconnected');
        window.dispatchEvent(new CustomEvent('smartdine:session-expired'));
      });

      const registerPlanEvent = (type: string) => {
        es.addEventListener(type, (event: MessageEvent) => {
          try {
            const data = JSON.parse(event.data);
            window.dispatchEvent(new CustomEvent(`smartdine:${type}`, { detail: data }));
            window.dispatchEvent(new CustomEvent('smartdine:plan_updated', { detail: { type, ...data } }));
          } catch {}
        });
      };

      registerPlanEvent('plan.option_removed');
      registerPlanEvent('plan.option_restored');
      registerPlanEvent('plan.option_added');
      registerPlanEvent('plan.vote_changed');
      registerPlanEvent('plan.decided');
      registerPlanEvent('plan.booked');
      registerPlanEvent('plan.member_joined');
      registerPlanEvent('plan.message');

      es.onerror = () => {
        es.close();
        eventSourceRef.current = null;
        reconnectAttemptsRef.current++;

        if (reconnectAttemptsRef.current > 5) {
          // Switch to polling fallback if repeated SSE failures occur
          setStatus('fallback_polling');
          if (!pollingIntervalRef.current) {
            pollingIntervalRef.current = setInterval(refreshNotifications, 20000);
          }
        } else {
          setStatus('connecting');
          // Exponential backoff with jitter: min(30s, 1s * 2^attempts + jitter)
          const jitter = Math.random() * 1000;
          const delay = Math.min(30000, 1000 * Math.pow(2, reconnectAttemptsRef.current) + jitter);
          reconnectTimeoutRef.current = setTimeout(connectSSE, delay);
        }
      };
    } catch {
      setStatus('fallback_polling');
      if (!pollingIntervalRef.current) {
        pollingIntervalRef.current = setInterval(refreshNotifications, 20000);
      }
    }
  }, [user, addToast, refreshNotifications]);

  // Connect on user login, disconnect on user logout
  useEffect(() => {
    if (user) {
      refreshNotifications();
      connectSSE();
    } else {
      setStatus('disconnected');
      setNotifications([]);
      setUnreadCount(0);
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    }

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, [user, connectSSE, refreshNotifications]);

  // Actions
  const markAsRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    broadcastChannelRef.current?.postMessage({ type: 'notification.read', data: { id } });
    await api.markNotificationRead(id).catch(() => {});
  };

  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    broadcastChannelRef.current?.postMessage({ type: 'notification.read_all' });
    await api.markAllNotificationsRead().catch(() => {});
  };

  const dismissNotification = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setUnreadCount((c) => Math.max(0, c - 1));
    broadcastChannelRef.current?.postMessage({ type: 'notification.dismissed', data: { id } });
    await api.dismissNotification(id).catch(() => {});
  };

  // Web Push Subscription Handlers
  const requestPushPermission = async (): Promise<boolean> => {
    setPushError(null);
    if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
      setPushPermission('unsupported');
      setPushError('Push notifications are not supported on this browser or platform.');
      return false;
    }

    setPushLoading(true);

    try {
      if (Notification.permission === 'denied') {
        setPushPermission('denied');
        setPushError('Notifications are blocked in your browser settings. To enable them, click the lock or tune icon in your address bar, set Notifications to "Allow", and reload this page.');
        setPushLoading(false);
        return false;
      }

      const permission = await Notification.requestPermission();
      setPushPermission(permission);
      if (permission !== 'granted') {
        if (permission === 'denied') {
          setPushError('Notifications are blocked in your browser settings. To enable them, click the lock or tune icon in your address bar, set Notifications to "Allow", and reload this page.');
        } else {
          setPushError('Notification permission was dismissed or not granted.');
        }
        setPushLoading(false);
        return false;
      }

      // Register SW if not already registered
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      // Fetch VAPID public key
      const vapidConfig = await api.getVapidPublicKey();
      if (!vapidConfig.enabled || !vapidConfig.publicKey) {
        setPushError('Web Push is currently offline or not configured on this server.');
        setPushLoading(false);
        return false;
      }

      // Convert VAPID key to Uint8Array
      const padding = '='.repeat((4 - (vapidConfig.publicKey.length % 4)) % 4);
      const base64 = (vapidConfig.publicKey + padding).replace(/-/g, '+').replace(/_/g, '/');
      const rawData = window.atob(base64);
      const outputArray = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
      }

      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: outputArray
      });

      await api.subscribePush(subscription.toJSON());
      setIsPushSubscribed(true);
      setPushError(null);
      return true;
    } catch (err: any) {
      console.warn('Push subscription failed:', err);
      const errMsg = String(err?.message || '');
      const isDenied =
        (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'denied') ||
        err?.name === 'NotAllowedError' ||
        errMsg.toLowerCase().includes('permission denied') ||
        errMsg.toLowerCase().includes('not allowed') ||
        errMsg.toLowerCase().includes('denied');

      if (isDenied) {
        setPushPermission('denied');
        setPushError(
          'Notifications are blocked in your browser settings. To enable them, click the lock or tune icon in your address bar next to http://localhost:3000, set Notifications to "Allow", and reload this page.'
        );
      } else {
        setPushError(errMsg || 'Failed to enable push notifications.');
      }
      return false;
    } finally {
      setPushLoading(false);
    }
  };

  const unsubscribePush = async () => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    setPushLoading(true);
    setPushError(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await api.unsubscribePush(sub.endpoint);
        await sub.unsubscribe();
        setIsPushSubscribed(false);
      }
    } catch (err: any) {
      console.warn('Failed to unsubscribe push:', err);
      setPushError(err?.message || 'Failed to unsubscribe.');
    } finally {
      setPushLoading(false);
    }
  };

  return (
    <RealtimeContext.Provider
      value={{
        status,
        unreadCount,
        notifications,
        toasts,
        dismissToast,
        markAsRead,
        markAllAsRead,
        dismissNotification,
        refreshNotifications,
        pushPermission,
        pushLoading,
        pushError,
        requestPushPermission,
        isPushSubscribed,
        unsubscribePush
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
};

export function useRealtime() {
  const context = useContext(RealtimeContext);
  if (!context) {
    throw new Error('useRealtime must be used within a RealtimeProvider');
  }
  return context;
}
