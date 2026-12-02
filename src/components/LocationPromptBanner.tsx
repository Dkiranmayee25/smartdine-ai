import React from 'react';
import { Navigation, MapPin, X, ArrowRight, RefreshCw } from 'lucide-react';
import { useLocation } from '../context/LocationContext.js';

export const LocationPromptBanner: React.FC = () => {
  const {
    showInAppPrompt,
    dismissInAppPrompt,
    promptLocationAccess,
    openLocationModal,
    distanceMovedToast,
    confirmMovedLocation,
    dismissMovedToast
  } = useLocation();

  if (distanceMovedToast && distanceMovedToast.show) {
    return (
      <div className="fixed bottom-6 right-6 z-50 max-w-sm w-full p-4 rounded-2xl bg-[var(--surface)]/95 border border-amber-500/40 shadow-2xl backdrop-blur-xl animate-bounce-short">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 shrink-0 border border-amber-500/30">
            <MapPin className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-bold text-white mb-0.5">Location Update</h4>
            <p className="text-xs text-[var(--fg-muted)] font-light mb-3">
              You are now near <strong className="text-amber-300 font-medium">{distanceMovedToast.newLabel}</strong>. Refresh nearby dining results?
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={confirmMovedLocation}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-amber-500/20 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Results</span>
              </button>
              <button
                onClick={dismissMovedToast}
                className="px-3 py-1.5 rounded-xl bg-[var(--surface-hover)] hover:bg-stone-750 text-[var(--fg-muted)] hover:text-white text-xs font-medium cursor-pointer"
              >
                Keep Current
              </button>
            </div>
          </div>
          <button
            onClick={dismissMovedToast}
            className="p-1 text-[var(--fg-subtle)] hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if (!showInAppPrompt) return null;

  return (
    <div className="fixed bottom-6 left-6 right-6 sm:left-auto sm:right-6 z-50 max-w-md w-auto p-4 sm:p-5 rounded-3xl bg-[var(--surface)]/95 border border-amber-500/30 shadow-2xl backdrop-blur-xl animate-fade-in">
      <div className="flex items-start gap-3.5">
        <div className="p-2.5 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 text-amber-400 shrink-0 border border-amber-500/30 shadow-md shadow-amber-500/10">
          <Navigation className="w-5 h-5 text-amber-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
              <span>Find Great Food Near You</span>
            </h4>
            <button
              onClick={dismissInAppPrompt}
              className="p-1 text-[var(--fg-subtle)] hover:text-white rounded-lg transition-colors cursor-pointer"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-[var(--fg-muted)] font-light mb-3.5 leading-relaxed">
            Allow location to see live distance to restaurants, accurate delivery times, and walk-in table availability.
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={promptLocationAccess}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-amber-500/20 cursor-pointer active:scale-95 transition-all"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Use My Location</span>
            </button>
            <button
              onClick={() => {
                dismissInAppPrompt();
                openLocationModal();
              }}
              className="px-3.5 py-2 rounded-xl bg-[var(--surface-hover)] hover:bg-stone-750 text-fg text-xs font-semibold border border-[var(--border)]/80 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>Set Manually</span>
              <ArrowRight className="w-3 h-3 text-[var(--fg-subtle)]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
