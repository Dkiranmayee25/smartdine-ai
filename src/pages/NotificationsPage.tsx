import React, { useState } from 'react';
import { Bell, CheckCheck, Trash2, Send, ExternalLink, Calendar, Sparkles, ShieldAlert, Radio } from 'lucide-react';
import { useRealtime } from '../context/RealtimeContext.js';
import { api } from '../api/client.js';

interface NotificationsPageProps {
  onNavigateToTab?: (tab: string, params?: Record<string, string>) => void;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({ onNavigateToTab }) => {
  const {
    status,
    unreadCount,
    notifications,
    markAsRead,
    markAllAsRead,
    dismissNotification,
    pushPermission,
    pushLoading,
    pushError,
    requestPushPermission,
    isPushSubscribed,
    unsubscribePush
  } = useRealtime();

  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [testing, setTesting] = useState(false);

  const filteredList = notifications.filter((n) => {
    if (filter === 'unread') return !n.read;
    return true;
  });

  const handleTestNotification = async () => {
    setTesting(true);
    try {
      await api.sendTestNotification();
    } catch (e) {
      console.warn('Test notification failed:', e);
    } finally {
      setTesting(false);
    }
  };

  const getStatusBadge = () => {
    switch (status) {
      case 'connected':
        return (
          <span className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-emerald-950/60 border border-emerald-800 text-[11px] text-emerald-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Real-time SSE Live</span>
          </span>
        );
      case 'connecting':
        return (
          <span className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-amber-950/60 border border-amber-800 text-[11px] text-amber-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span>Connecting...</span>
          </span>
        );
      case 'fallback_polling':
        return (
          <span className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-blue-950/60 border border-blue-800 text-[11px] text-blue-400 font-medium">
            <Radio className="w-3 h-3 text-blue-400" />
            <span>Polling Mode</span>
          </span>
        );
      default:
        return (
          <span className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-[var(--surface-hover)] border border-[var(--border)] text-[11px] text-[var(--fg-subtle)] font-medium">
            <span className="w-2 h-2 rounded-full bg-stone-500" />
            <span>Disconnected</span>
          </span>
        );
    }
  };

  const getNotificationIcon = (notif: any) => {
    const type = notif.type || '';
    if (type === 'reservation_update' || notif.data?.reservationId) {
      return <Calendar className="w-5 h-5 text-emerald-400 shrink-0" />;
    }
    if (type === 'security_alert') {
      return <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />;
    }
    return <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />;
  };

  const handleNotificationClick = (notif: any) => {
    if (!notif.read) {
      markAsRead(notif.id);
    }
    if (onNavigateToTab) {
      if (notif.data?.reservationId || notif.type === 'reservation_update') {
        onNavigateToTab('reservations');
      } else if (notif.restaurant?.id || notif.data?.restaurantId) {
        onNavigateToTab('restaurant-detail', { id: notif.restaurant?.id || notif.data?.restaurantId });
      }
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[var(--border)]">
        <div>
          <div className="flex items-center space-x-3">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white">Notification Center</h1>
            {getStatusBadge()}
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-1">
            Real-time table reservation alerts, dining updates, and food recommendations
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="px-3 py-2 rounded-xl bg-stone-850 hover:bg-[var(--surface-hover)] border border-[var(--border)] text-xs font-semibold text-fg transition-colors flex items-center space-x-1.5 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5 text-amber-500" />
              <span>Mark all read</span>
            </button>
          )}

          <button
            type="button"
            disabled={testing}
            onClick={handleTestNotification}
            className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-white transition-colors flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer shadow-lg shadow-amber-600/20"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{testing ? 'Testing...' : 'Test notification'}</span>
          </button>
        </div>
      </div>

      {/* Push Permissions Card */}
      <div className="p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <span className="text-xs font-bold text-white">Browser & Web Push Notifications</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
              isPushSubscribed ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800' : 'bg-[var(--surface-hover)] text-[var(--fg-subtle)]'
            }`}>
              {isPushSubscribed ? 'Subscribed' : 'Not Subscribed'}
            </span>
          </div>
          <p className="text-[11px] text-[var(--fg-subtle)]">
            Allows SmartDine AI to deliver table confirmations and meal-time recommendations even when your browser tab is closed.
          </p>
        </div>

        <div>
          {isPushSubscribed ? (
            <button
              type="button"
              disabled={pushLoading}
              onClick={unsubscribePush}
              className="px-3 py-1.5 rounded-xl border border-[var(--border)] text-xs text-[var(--fg-muted)] hover:text-rose-400 hover:border-rose-900/50 transition-colors cursor-pointer disabled:opacity-50"
            >
              {pushLoading ? 'Updating...' : 'Unsubscribe'}
            </button>
          ) : (
            <button
              type="button"
              disabled={pushLoading}
              onClick={() => {
                if (pushPermission === 'denied') {
                  alert('Push notifications are blocked in your browser. Click the lock / tune icon in your address bar, set Notifications to "Allow", and reload.');
                  return;
                }
                requestPushPermission();
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white transition-colors cursor-pointer shadow-md disabled:opacity-50 flex items-center space-x-1.5 ${
                pushPermission === 'denied'
                  ? 'bg-stone-700 hover:bg-stone-600'
                  : 'bg-amber-600 hover:bg-amber-500 shadow-amber-600/30'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{pushLoading ? 'Enabling...' : pushPermission === 'denied' ? 'Unblock in Browser' : 'Enable Push'}</span>
            </button>
          )}
        </div>
      </div>

      {pushPermission === 'denied' && (
        <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-800/40 text-xs text-rose-300 space-y-1.5">
          <div className="font-semibold text-rose-200 flex items-center space-x-1.5">
            <span>⚠️ Push notifications are blocked in your browser</span>
          </div>
          <p className="text-[var(--fg-muted)] text-[11px] leading-relaxed">
            To unblock: Click the <strong>lock / site settings icon (🔒)</strong> in your browser address bar next to <code className="text-amber-300 bg-black/40 px-1 py-0.5 rounded">http://localhost:3000</code>, change <strong>Notifications</strong> to <strong>Allow</strong>, then refresh this page.
          </p>
          <div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-2.5 py-1 bg-rose-900/70 hover:bg-rose-900 text-rose-100 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              Refresh Page
            </button>
          </div>
        </div>
      )}

      {pushError && pushPermission !== 'denied' && (
        <div className="p-3 rounded-2xl bg-amber-950/40 border border-amber-800/40 text-xs text-amber-300">
          {pushError}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center space-x-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            filter === 'all'
              ? 'bg-amber-600 text-white'
              : 'bg-stone-850 text-[var(--fg-subtle)] hover:text-white'
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            filter === 'unread'
              ? 'bg-amber-600 text-white'
              : 'bg-stone-850 text-[var(--fg-subtle)] hover:text-white'
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {filteredList.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-[var(--surface)] border border-[var(--border)] space-y-2">
            <Bell className="w-8 h-8 text-stone-600 mx-auto" />
            <h3 className="text-sm font-semibold text-[var(--fg-muted)]">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications'}
            </h3>
            <p className="text-xs text-[var(--fg-subtle)]">
              When table reservations change or personalized craving recommendations are ready, they will appear here in real time.
            </p>
          </div>
        ) : (
          filteredList.map((notif: any) => (
            <div
              key={notif.id}
              onClick={() => handleNotificationClick(notif)}
              className={`p-4 rounded-2xl border transition-all flex items-start space-x-4 cursor-pointer group ${
                notif.read
                  ? 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--border)]'
                  : 'bg-amber-950/20 border-amber-900/40 hover:border-amber-700/60 shadow-lg shadow-amber-950/10'
              }`}
            >
              <div className="mt-1">{getNotificationIcon(notif)}</div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between">
                  <h3 className={`text-sm font-bold truncate ${notif.read ? 'text-[var(--fg-muted)]' : 'text-white'}`}>
                    {notif.title || notif.predictedCraving?.dish || 'Dining Notification'}
                  </h3>
                  <div className="flex items-center space-x-2">
                    <span className="text-[11px] text-[var(--fg-subtle)]">
                      {new Date(notif.timestamp || notif.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        dismissNotification(notif.id);
                      }}
                      title="Delete notification"
                      className="text-[var(--fg-subtle)] hover:text-rose-400 p-1 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-[var(--fg-subtle)] leading-relaxed">
                  {notif.body || notif.message}
                </p>

                {(notif.restaurant?.name || notif.data?.restaurantName) && (
                  <div className="pt-1 flex items-center space-x-1 text-xs text-amber-500 font-medium">
                    <span>{notif.restaurant?.name || notif.data?.restaurantName}</span>
                    <ExternalLink className="w-3 h-3" />
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
