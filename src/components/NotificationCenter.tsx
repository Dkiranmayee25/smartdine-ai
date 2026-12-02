import React from 'react';
import {
  Bell,
  X,
  Sparkles,
  MapPin,
  Star,
  ThumbsUp,
  ThumbsDown,
  Clock,
  ChevronRight,
  RefreshCw,
  Sliders,
  Check
} from 'lucide-react';
import { ContextNotification, Restaurant } from '../types/index.js';

interface NotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: ContextNotification[];
  onMarkRead: (id: string) => void;
  onDismiss: (id: string) => void;
  onSendFeedback: (
    id: string,
    action: 'interested' | 'not_interested_dish' | 'not_interested_restaurant' | 'dismissed',
    dish?: string,
    restaurantId?: string
  ) => void;
  onSelectRestaurantId: (restaurantId: string) => void;
  onOpenPreferences: () => void;
  onManualCheck: (force?: boolean) => void;
  permissionStatus: NotificationPermission | 'unsupported';
  onRequestPermission: () => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkRead,
  onDismiss,
  onSendFeedback,
  onSelectRestaurantId,
  onOpenPreferences,
  onManualCheck,
  permissionStatus,
  onRequestPermission
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden animate-fade-in">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[var(--bg-elevated)]/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <aside className="w-screen max-w-md bg-[var(--surface)] border-l border-[var(--border)] shadow-2xl flex flex-col z-50">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-[var(--border)] bg-[var(--bg-elevated)]/80 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center justify-center">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-serif font-bold text-base text-white">Smart Suggestions</h2>
                <p className="text-[11px] text-[var(--fg-subtle)]">Context & mealtime recommendations</p>
              </div>
            </div>

            <div className="flex items-center space-x-1.5">
              <button
                onClick={() => onManualCheck(true)}
                title="Check for suggestions now"
                className="p-2 rounded-xl bg-stone-850 hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-amber-400 border border-stone-750 transition-colors text-xs flex items-center space-x-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={onOpenPreferences}
                title="Suggestion preferences"
                className="p-2 rounded-xl bg-stone-850 hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-amber-400 border border-stone-750 transition-colors text-xs flex items-center space-x-1 cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-stone-850 hover:bg-[var(--surface-hover)] text-[var(--fg-subtle)] hover:text-white border border-stone-750 transition-colors cursor-pointer"
                aria-label="Close suggestions panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Browser Notification Permission Banner */}
          {permissionStatus === 'default' && (
            <div className="p-3 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between gap-2 text-xs">
              <span className="text-amber-300">Enable alerts for mealtimes near you</span>
              <button
                onClick={onRequestPermission}
                className="px-2.5 py-1 rounded-lg bg-amber-500 text-stone-950 font-semibold text-[11px] hover:bg-amber-400 shrink-0 cursor-pointer"
              >
                Allow
              </button>
            </div>
          )}

          {/* Notifications List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 divide-y divide-stone-850">
            {notifications.length === 0 ? (
              <div className="text-center py-12 px-4 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-stone-850 text-[var(--fg-subtle)] flex items-center justify-center mx-auto border border-[var(--border)]">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="font-serif font-bold text-sm text-fg">No suggestions right now</h3>
                <p className="text-xs text-[var(--fg-subtle)] leading-relaxed max-w-xs mx-auto">
                  SmartDine automatically suggests dishes and nearby spots based on the time of day and your culinary preferences.
                </p>
                <button
                  onClick={() => onManualCheck(true)}
                  className="mt-2 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs transition-colors cursor-pointer"
                >
                  Find Suggestions Now
                </button>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`pt-3.5 first:pt-0 group relative p-4 rounded-2xl transition-all ${
                    notif.read
                      ? 'bg-[var(--bg-elevated)]/40 border border-stone-850 text-[var(--fg-muted)]'
                      : 'bg-stone-850/70 border border-amber-500/30 text-white shadow-lg shadow-black/20'
                  }`}
                >
                  {/* Top Bar: Slot & Time & Dismiss */}
                  <div className="flex items-center justify-between mb-2">
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      <Clock className="w-3 h-3" />
                      <span>{notif.mealSlot.replace('_', ' ')} suggestion</span>
                    </span>

                    <button
                      onClick={() => onDismiss(notif.id)}
                      title="Dismiss notification"
                      className="p-1 text-[var(--fg-subtle)] hover:text-rose-400 rounded transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Predicted Craving Message */}
                  <div className="mb-2.5">
                    <h4 className="font-bold text-sm text-white flex items-center space-x-1.5">
                      <span>Craving {notif.predictedCraving.dish}?</span>
                    </h4>
                    <p className="text-xs text-[var(--fg-muted)] mt-1 leading-relaxed">
                      {notif.message}
                    </p>
                  </div>

                  {/* Restaurant Summary Card */}
                  <div
                    onClick={() => {
                      onMarkRead(notif.id);
                      onSelectRestaurantId(notif.restaurant.id);
                      onClose();
                    }}
                    role="button"
                    tabIndex={0}
                    className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:border-amber-500/40 transition-all cursor-pointer flex items-center justify-between gap-3 group/rest"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center space-x-1.5">
                        <span className="font-semibold text-xs text-white group-hover/rest:text-amber-300 truncate">
                          {notif.restaurant.name}
                        </span>
                        <div className="flex items-center space-x-0.5 text-amber-400 text-[11px] font-bold">
                          <Star className="w-3 h-3 fill-amber-400" />
                          <span>{notif.restaurant.rating.toFixed(1)}</span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2 text-[11px] text-[var(--fg-subtle)] mt-0.5">
                        <span className="flex items-center">
                          <MapPin className="w-3 h-3 mr-0.5 text-amber-500" />
                          {notif.restaurant.distanceKm.toFixed(1)} km
                        </span>
                        <span>•</span>
                        <span>{notif.restaurant.neighborhood}</span>
                      </div>
                    </div>

                    <ChevronRight className="w-4 h-4 text-[var(--fg-subtle)] group-hover/rest:text-amber-400 group-hover/rest:translate-x-0.5 transition-all shrink-0" />
                  </div>

                  {/* Feedback Controls */}
                  <div className="mt-3 pt-2.5 border-t border-[var(--border)]/60 flex items-center justify-between text-[11px]">
                    <span className="text-[var(--fg-subtle)]">Helpful suggestion?</span>
                    <div className="flex items-center space-x-1.5">
                      <button
                        onClick={() =>
                          onSendFeedback(
                            notif.id,
                            'interested',
                            notif.predictedCraving.dish,
                            notif.restaurant.id
                          )
                        }
                        className={`px-2 py-1 rounded-lg border text-xs flex items-center space-x-1 transition-all ${
                          notif.userFeedback === 'interested'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-bold'
                            : 'bg-[var(--surface)] text-[var(--fg-muted)] hover:text-emerald-300 border-[var(--border)]'
                        }`}
                        title="Interested in this suggestion"
                      >
                        <ThumbsUp className="w-3 h-3" />
                        <span>Interested</span>
                      </button>

                      <button
                        onClick={() =>
                          onSendFeedback(
                            notif.id,
                            'not_interested_dish',
                            notif.predictedCraving.dish,
                            notif.restaurant.id
                          )
                        }
                        className={`px-2 py-1 rounded-lg border text-xs flex items-center space-x-1 transition-all ${
                          notif.userFeedback === 'not_interested_dish'
                            ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 font-bold'
                            : 'bg-[var(--surface)] text-[var(--fg-muted)] hover:text-rose-300 border-[var(--border)]'
                        }`}
                        title="Not interested in this dish"
                      >
                        <ThumbsDown className="w-3 h-3" />
                        <span>Not today</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
