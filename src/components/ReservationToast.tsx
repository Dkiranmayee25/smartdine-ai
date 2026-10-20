import React, { useEffect, useState } from 'react';
import { CheckCircle2, X, Copy, Check, Calendar, Users, Clock, MapPin } from 'lucide-react';
import { TableReservationConfirmation } from '../types/index.js';

interface ReservationToastProps {
  reservation: TableReservationConfirmation | null;
  onClose: () => void;
  autoDismissMs?: number;
}

export const ReservationToast: React.FC<ReservationToastProps> = ({
  reservation,
  onClose,
  autoDismissMs = 7000
}) => {
  const [copied, setCopied] = useState(false);
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (!reservation) return;

    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, 100 - (elapsed / autoDismissMs) * 100);
      setProgress(remaining);
      if (elapsed >= autoDismissMs) {
        clearInterval(interval);
        onClose();
      }
    }, 50);

    return () => clearInterval(interval);
  }, [reservation, autoDismissMs, onClose]);

  if (!reservation) return null;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(reservation.confirmationCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const formattedDate = (() => {
    try {
      const d = new Date(reservation.date + 'T00:00:00');
      return d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return reservation.date;
    }
  })();

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-md w-full mx-auto px-4 sm:px-0 animate-in fade-in slide-in-from-bottom-5 duration-300 pointer-events-auto"
    >
      <div className="relative overflow-hidden rounded-2xl bg-stone-900 border border-emerald-500/50 shadow-2xl shadow-emerald-950/40 p-4 text-stone-100">
        {/* Progress Bar for Auto-Dismiss */}
        <div
          className="absolute bottom-0 left-0 h-1 bg-gradient-to-r from-emerald-500 to-amber-500 transition-all ease-linear"
          style={{ width: `${progress}%` }}
        />

        <div className="flex items-start space-x-3">
          <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 shrink-0 mt-0.5 border border-emerald-500/30">
            <CheckCircle2 className="w-5 h-5" />
          </div>

          <div className="flex-1 min-w-0 pr-1">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                Table Reserved Successfully
              </span>
              <button
                onClick={onClose}
                className="text-stone-400 hover:text-white p-1 rounded-lg hover:bg-stone-800 transition-colors"
                aria-label="Dismiss confirmation toast"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <h4 className="font-serif font-bold text-base text-white truncate">
              {reservation.restaurantName}
            </h4>

            <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-stone-300 py-2 border-y border-stone-800/80 my-2">
              <div className="flex items-center space-x-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="truncate">{formattedDate}</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="truncate">{reservation.timeSlot}</span>
              </div>
              <div className="flex items-center space-x-1.5">
                <Users className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>{reservation.partySize} {reservation.partySize === 1 ? 'Guest' : 'Guests'}</span>
              </div>
              <div className="flex items-center space-x-1.5 truncate">
                <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className="truncate">{reservation.tableNumber}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="text-[11px] text-stone-400">
                Code: <strong className="font-mono text-emerald-300 text-xs">{reservation.confirmationCode}</strong>
              </div>
              <button
                onClick={handleCopyCode}
                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-750 text-[11px] font-medium text-stone-300 hover:text-white border border-stone-700 transition-colors"
                title="Copy confirmation code"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy Code</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
