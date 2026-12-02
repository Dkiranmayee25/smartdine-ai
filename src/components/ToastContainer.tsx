import React from 'react';
import { X, Sparkles, Calendar, ShieldAlert } from 'lucide-react';
import { useRealtime, ToastItem } from '../context/RealtimeContext.js';

interface ToastContainerProps {
  onNavigateToTab?: (tab: string, params?: Record<string, string>) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ onNavigateToTab }) => {
  const { toasts, dismissToast } = useRealtime();

  if (toasts.length === 0) return null;

  const getToastIcon = (toast: ToastItem) => {
    if (toast.type === 'reservation_update' || toast.data?.reservationId) {
      return <Calendar className="w-5 h-5 text-emerald-400 shrink-0" />;
    }
    if (toast.type === 'security_alert') {
      return <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />;
    }
    return <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />;
  };

  const handleToastClick = (toast: ToastItem) => {
    dismissToast(toast.id);
    if (onNavigateToTab) {
      if (toast.data?.reservationId || toast.type === 'reservation_update') {
        onNavigateToTab('reservations');
      } else if (toast.data?.restaurantId) {
        onNavigateToTab('restaurant-detail', { id: toast.data.restaurantId });
      }
    }
  };

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-5 right-5 z-50 flex flex-col space-y-3 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          onClick={() => handleToastClick(toast)}
          className="pointer-events-auto p-4 rounded-2xl bg-stone-900/95 border border-amber-600/30 text-white shadow-2xl backdrop-blur-md flex items-start space-x-3 cursor-pointer hover:border-amber-500/60 transition-all transform animate-in slide-in-from-bottom-5 duration-200"
        >
          <div className="mt-0.5">{getToastIcon(toast)}</div>

          <div className="flex-1 min-w-0 space-y-1">
            <h4 className="text-xs font-bold text-white tracking-wide truncate">{toast.title}</h4>
            <p className="text-xs text-stone-300 leading-snug line-clamp-2">{toast.body}</p>
            <span className="text-[10px] text-stone-500 block pt-0.5">
              {new Date(toast.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              dismissToast(toast.id);
            }}
            title="Dismiss notification"
            className="text-stone-400 hover:text-white p-1 rounded-lg hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
