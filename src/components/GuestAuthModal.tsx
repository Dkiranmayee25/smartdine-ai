import React from 'react';
import { LogIn, UserPlus, X, Sparkles, Heart, CalendarCheck, Star } from 'lucide-react';

interface GuestAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSignIn: () => void;
  onRegister: () => void;
  actionName?: string; // e.g. "save favourites", "reserve a table", "write a review"
}

export const GuestAuthModal: React.FC<GuestAuthModalProps> = ({
  isOpen,
  onClose,
  onSignIn,
  onRegister,
  actionName = 'continue'
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 shadow-2xl text-fg"
        role="dialog"
        aria-modal="true"
        aria-labelledby="guest-auth-title"
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[var(--fg-subtle)] hover:text-white hover:bg-[var(--surface-hover)] transition-colors"
          aria-label="Close dialog"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 id="guest-auth-title" className="text-lg font-serif font-bold text-white">
              Sign in to SmartDine AI
            </h3>
            <p className="text-xs text-[var(--fg-subtle)]">Personalized dining at your fingertips</p>
          </div>
        </div>

        <div className="my-5 p-3.5 bg-[var(--bg-elevated)]/70 border border-[var(--border)]/80 rounded-xl space-y-2">
          <p className="text-xs text-[var(--fg-muted)]">
            Please sign in or create an account to <span className="font-semibold text-amber-400">{actionName}</span>.
          </p>
          <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] text-[var(--fg-subtle)]">
            <div className="flex items-center space-x-1.5">
              <Heart className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>Save spots</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <CalendarCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Instant booking</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <Star className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>Diner reviews</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col space-y-2.5">
          <button
            onClick={() => {
              onClose();
              onSignIn();
            }}
            className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm transition-colors shadow-lg shadow-amber-500/20"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In to Continue</span>
          </button>

          <button
            onClick={() => {
              onClose();
              onRegister();
            }}
            className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl bg-[var(--surface-hover)] hover:bg-stone-700 text-fg font-semibold text-sm transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            <span>Create Free Account</span>
          </button>

          <button
            onClick={onClose}
            className="w-full py-2 text-xs text-[var(--fg-subtle)] hover:text-[var(--fg-muted)] transition-colors"
          >
            Continue browsing as guest
          </button>
        </div>
      </div>
    </div>
  );
};
