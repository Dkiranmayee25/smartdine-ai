import React, { useState, useRef, useEffect } from 'react';
import { Bell, CheckCheck, X, Sparkles, Calendar, ShieldAlert, Radio, Send, ExternalLink } from 'lucide-react';
import { useRealtime } from '../context/RealtimeContext.js';
import { api } from '../api/client.js';

interface NotificationBellProps {
  onNavigateToTab?: (tab: string, params?: Record<string, string>) => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ onNavigateToTab }) => {
  const {
    status,
    unreadCount,
    notifications,
    markAsRead,
    markAllAsRead,
    dismissNotification,
    pushPermission,
    pushLoading,
    requestPushPermission,
    isPushSubscribed
  } = useRealtime();

  const [isOpen, setIsOpen] = useState(false);
  const [testing, setTesting] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen]);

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
          <span className="flex items-center space-x-1 text-[10px] text-emerald-400 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Live</span>
          </span>
        );
      case 'connecting':
        return (
          <span className="flex items-center space-x-1 text-[10px] text-amber-400 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            <span>Connecting</span>
          </span>
        );
      case 'fallback_polling':
        return (
          <span className="flex items-center space-x-1 text-[10px] text-blue-400 font-medium">
            <Radio className="w-2.5 h-2.5 text-blue-400" />
            <span>Polling</span>
          </span>
        );
      default:
        return (
          <span className="flex items-center space-x-1 text-[10px] text-stone-500 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-stone-500" />
            <span>Offline</span>
          </span>
        );
    }
  };

  const getNotificationIcon = (notif: any) => {
    const type = notif.type || '';
    if (type === 'reservation_update' || notif.data?.reservationId) {
      return <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />;
    }
    if (type === 'security_alert') {
      return <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />;
    }
    return <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />;
  };

  const handleNotificationClick = (notif: any) => {
    if (!notif.read) {
      markAsRead(notif.id);
    }
    if (onNavigateToTab) {
      if (notif.data?.reservationId || notif.type === 'reservation_update') {
        onNavigateToTab('reservations');
        setIsOpen(false);
      } else if (notif.restaurant?.id || notif.data?.restaurantId) {
        onNavigateToTab('restaurant-detail', { id: notif.restaurant?.id || notif.data?.restaurantId });
        setIsOpen(false);
      }
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={isOpen}
        className="relative p-2 rounded-xl text-stone-300 hover:text-white hover:bg-stone-800/80 transition-colors focus:outline-none cursor-pointer"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-amber-600 rounded-full shadow-lg shadow-amber-600/50 animate-in fade-in zoom-in-75">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-stone-900 border border-stone-800 shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Header */}
          <div className="p-3.5 border-b border-stone-800 flex items-center justify-between bg-stone-900/90 backdrop-blur">
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-xs text-white">Notifications</span>
              {getStatusBadge()}
            </div>
            <div className="flex items-center space-x-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  title="Mark all as read"
                  className="px-2 py-1 rounded-lg text-[11px] text-stone-400 hover:text-amber-400 hover:bg-stone-800 transition-colors flex items-center space-x-1 cursor-pointer"
                >
                  <CheckCheck className="w-3 h-3" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>
          </div>

          {/* Web Push Prompt banner if not subscribed */}
          {pushPermission !== 'granted' && pushPermission !== 'unsupported' && pushPermission !== 'denied' && (
            <div className="p-3 bg-amber-950/40 border-b border-amber-900/50 flex items-center justify-between text-xs">
              <div className="text-[11px] text-amber-200">
                Receive dining updates even when the app is closed.
              </div>
              <button
                type="button"
                disabled={pushLoading}
                onClick={requestPushPermission}
                className="px-2 py-1 text-[10px] font-bold rounded-lg bg-amber-600 hover:bg-amber-500 text-white shrink-0 ml-2 cursor-pointer transition-colors disabled:opacity-50"
              >
                {pushLoading ? 'Enabling...' : 'Enable Push'}
              </button>
            </div>
          )}

          {pushPermission === 'denied' && (
            <div className="p-2.5 bg-rose-950/40 border-b border-rose-900/40 text-[11px] text-rose-300 flex items-center justify-between">
              <span>Push notifications blocked. Allow in address bar (lock icon 🔒) to receive alerts.</span>
            </div>
          )}

          {/* Notifications List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-stone-800/60">
            {notifications.length === 0 ? (
              <div className="py-8 text-center space-y-1">
                <Bell className="w-7 h-7 text-stone-600 mx-auto" />
                <p className="text-xs text-stone-400">No notifications yet</p>
                <p className="text-[10px] text-stone-500">We'll alert you on table updates and famous cravings nearby</p>
              </div>
            ) : (
              notifications.map((notif: any) => (
                <div
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`p-3.5 transition-colors flex items-start space-x-3 cursor-pointer group ${
                    notif.read ? 'bg-stone-900/60 hover:bg-stone-850' : 'bg-amber-950/20 hover:bg-amber-950/30'
                  }`}
                >
                  <div className="mt-0.5">{getNotificationIcon(notif)}</div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between">
                      <p className={`text-xs font-semibold truncate ${notif.read ? 'text-stone-300' : 'text-white'}`}>
                        {notif.title || notif.predictedCraving?.dish || 'Dining Alert'}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          dismissNotification(notif.id);
                        }}
                        title="Dismiss"
                        className="text-stone-500 hover:text-stone-300 opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>

                    <p className="text-[11px] text-stone-400 line-clamp-2 leading-relaxed">
                      {notif.body || notif.message}
                    </p>

                    <div className="flex items-center justify-between pt-0.5">
                      <span className="text-[10px] text-stone-500">
                        {new Date(notif.timestamp || notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {(notif.restaurant?.name || notif.data?.restaurantName) && (
                        <span className="text-[10px] text-amber-500 flex items-center space-x-0.5">
                          <span>{notif.restaurant?.name || notif.data?.restaurantName}</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer with Test button */}
          <div className="p-2.5 border-t border-stone-800 bg-stone-900/90 flex items-center justify-between text-xs">
            <button
              type="button"
              disabled={testing}
              onClick={handleTestNotification}
              className="text-[11px] text-stone-400 hover:text-amber-400 transition-colors flex items-center space-x-1 disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3 h-3" />
              <span>{testing ? 'Sending test...' : 'Send test notification'}</span>
            </button>

            {onNavigateToTab && (
              <button
                type="button"
                onClick={() => {
                  onNavigateToTab('notifications');
                  setIsOpen(false);
                }}
                className="text-[11px] text-stone-400 hover:text-white transition-colors cursor-pointer"
              >
                View all
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
