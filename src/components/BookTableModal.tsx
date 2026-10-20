import React, { useState, useEffect } from 'react';
import {
  X,
  Calendar,
  Clock,
  Users,
  UtensilsCrossed,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Phone,
  Mail,
  User as UserIcon,
  MessageSquare,
  AlertTriangle,
  Lock,
  LogIn,
  Plus,
  Minus
} from 'lucide-react';
import { Restaurant, TableReservationConfirmation } from '../types/index.js';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.js';
import { CalendarPicker } from './CalendarPicker.js';

interface BookTableModalProps {
  restaurant: Restaurant;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (confirmation: TableReservationConfirmation) => void;
  onError?: (error: string) => void;
  onNavigateToLogin?: () => void;
}

export const BookTableModal: React.FC<BookTableModalProps> = ({
  restaurant,
  isOpen,
  onClose,
  onSuccess,
  onError,
  onNavigateToLogin
}) => {
  const { user, login, guestLogin } = useAuth();

  // Helper dates (Today, Tomorrow, Day After)
  const getISODate = (offsetDays: number = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().split('T')[0];
  };

  const todayISO = getISODate(0);
  const tomorrowISO = getISODate(1);
  const dayAfterISO = getISODate(2);

  const [date, setDate] = useState<string>(todayISO);
  const [timeSlot, setTimeSlot] = useState<string>('19:30');
  const [partySize, setPartySize] = useState<number>(2);
  const [partySizeError, setPartySizeError] = useState<string | null>(null);
  const [seatingPreference, setSeatingPreference] = useState<'any' | 'indoor' | 'outdoor' | 'window' | 'rooftop' | 'quiet'>('any');
  const [guestName, setGuestName] = useState<string>('');
  const [guestEmail, setGuestEmail] = useState<string>('');
  const [guestPhone, setGuestPhone] = useState<string>('');
  const [specialRequests, setSpecialRequests] = useState<string>('');
  const [dietaryNotes, setDietaryNotes] = useState<string>('');
  const [simulateError, setSimulateError] = useState<boolean>(false);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Inline auth state for unauthenticated users
  const [authEmail, setAuthEmail] = useState<string>('kiran413kiranmayee@gmail.com');
  const [authPassword, setAuthPassword] = useState<string>('password123');
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Sync user info from auth context
  useEffect(() => {
    if (user) {
      setGuestName(user.name);
      setGuestEmail(user.email);
    }
  }, [user]);

  // Reset error when modal opens or closes
  useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      setAuthError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleInlineLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      await login(authEmail, authPassword);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed. Please check credentials.';
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleInlineDemoLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await guestLogin();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Demo login failed.';
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePartySizeChange = (newSize: number) => {
    setPartySize(newSize);
    if (newSize <= 0 || isNaN(newSize)) {
      setPartySizeError('Invalid party size: Please select a party size of at least 1 guest.');
    } else if (newSize > 10) {
      setPartySizeError('Invalid party size: Maximum online reservation size is 10 guests. For larger parties, please contact the restaurant directly.');
    } else {
      setPartySizeError(null);
    }
  };

  const lunchSlots = ['12:00', '12:30', '13:00', '13:30', '14:00', '14:30'];
  const dinnerSlots = ['18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30', '22:00'];

  const formatTimeSlotDisplay = (slot24: string) => {
    if (!slot24) return '';
    const [h, m] = slot24.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return slot24;
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${m.toString().padStart(2, '0')} ${period}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validate party size
    if (partySize <= 0 || isNaN(partySize)) {
      const err = 'Invalid party size: Please select a party size of at least 1 guest.';
      setPartySizeError(err);
      setErrorMessage(err);
      onError?.(err);
      return;
    }

    if (partySize > 10) {
      const err = 'Invalid party size: Maximum online reservation size is 10 guests. For larger private dining groups, please call the restaurant.';
      setPartySizeError(err);
      setErrorMessage(err);
      onError?.(err);
      return;
    }

    // Validate date and time
    if (!date) {
      const err = 'Please select a reservation date from the calendar.';
      setErrorMessage(err);
      onError?.(err);
      return;
    }

    if (!timeSlot) {
      const err = 'Please select a dining time slot.';
      setErrorMessage(err);
      onError?.(err);
      return;
    }

    if (!guestName.trim()) {
      const err = 'Please enter the primary guest name.';
      setErrorMessage(err);
      onError?.(err);
      return;
    }

    if (!guestPhone.trim() && !guestEmail.trim()) {
      const err = 'Please provide a phone number or email for reservation confirmation.';
      setErrorMessage(err);
      onError?.(err);
      return;
    }

    setIsSubmitting(true);
    try {
      const confirmation = await api.bookTable({
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        date,
        timeSlot: formatTimeSlotDisplay(timeSlot),
        partySize,
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        guestPhone: guestPhone.trim(),
        seatingPreference,
        specialRequests: specialRequests.trim() || undefined,
        dietaryNotes: dietaryNotes.trim() || undefined,
        simulateError
      });

      onSuccess(confirmation);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to confirm table booking. Please try again.';
      setErrorMessage(msg);
      onError?.(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-table-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
    >
      <div className="relative w-full max-w-xl rounded-3xl bg-stone-900 border border-stone-800 shadow-2xl p-6 sm:p-7 text-stone-100 my-8">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-stone-800 pb-4 mb-5">
          <div>
            <div className="flex items-center space-x-2 text-xs text-amber-500 font-semibold mb-1">
              <UtensilsCrossed className="w-3.5 h-3.5" />
              <span>Instant Table Reservation</span>
              <span aria-hidden="true">·</span>
              <span className="text-stone-400">Guaranteed Seating</span>
            </div>
            <h2 id="book-table-title" className="font-serif text-2xl font-bold text-white">
              Book a Table at {restaurant.name}
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              {restaurant.neighborhood}, {restaurant.city} · {restaurant.priceRange} (Avg {restaurant.currency}{restaurant.approxCostForTwo} for two)
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
            aria-label="Close booking modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 p-4 rounded-2xl bg-rose-950/70 border border-rose-500/60 text-rose-200 shadow-xl space-y-2 animate-fade-in"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center space-x-2 text-rose-300 font-bold text-xs uppercase tracking-wider">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>Reservation Notice</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-rose-400 hover:text-white p-1 rounded hover:bg-rose-900/40 transition-colors"
                aria-label="Dismiss error message"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-rose-100 leading-relaxed">{errorMessage}</p>
            <div className="pt-2 border-t border-rose-900/60 flex items-center justify-between text-[11px] text-stone-300">
              <span>Direct venue phone: <strong className="text-amber-400 font-mono">{restaurant.phone}</strong></span>
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setSimulateError(false);
                }}
                className="text-amber-400 hover:text-amber-300 font-semibold underline"
              >
                Clear Alert & Retry
              </button>
            </div>
          </div>
        )}

        {!user ? (
          <div className="space-y-6 py-2">
            <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 text-amber-400">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-semibold text-white text-sm">
                  Sign In Required to Book a Table
                </h3>
                <p className="text-xs text-stone-300 leading-relaxed">
                  Table reservations at <strong className="text-white">{restaurant.name}</strong> require an authenticated SmartDine account to secure your table hold, deliver SMS/email booking confirmations, and protect against duplicate bookings.
                </p>
              </div>
            </div>

            {authError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-800 text-rose-200 text-xs flex items-center space-x-2"
              >
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <div className="p-5 rounded-2xl bg-stone-850 border border-stone-800 space-y-4">
              <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
                <span className="text-xs font-semibold text-stone-200 uppercase tracking-wider">
                  Account Sign In
                </span>
                <span className="text-[11px] text-stone-400">
                  Quick sign-in to unlock booking form
                </span>
              </div>

              <form onSubmit={handleInlineLogin} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] text-stone-400 mb-1">Email Address</label>
                  <div className="relative">
                    <Mail className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full bg-stone-900 border border-stone-750 rounded-xl pl-9 pr-3 py-2 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-stone-400 mb-1">Password</label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      required
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-stone-900 border border-stone-750 rounded-xl pl-9 pr-3 py-2 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  {onNavigateToLogin ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigateToLogin();
                      }}
                      className="text-xs text-amber-400 hover:text-amber-300 font-medium hover:underline"
                    >
                      Need an account? Sign Up
                    </button>
                  ) : <span />}

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-amber-500/50 text-stone-950 font-bold text-xs shadow-md transition-all flex items-center space-x-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{authLoading ? 'Signing In...' : 'Sign In & Reserve'}</span>
                  </button>
                </div>
              </form>
            </div>

            <div className="border-t border-stone-800 pt-4 space-y-2 text-center">
              <span className="text-[11px] text-stone-400 block">
                Testing reservation flow in AI Studio?
              </span>
              <button
                type="button"
                onClick={handleInlineDemoLogin}
                disabled={authLoading}
                className="w-full py-2.5 px-4 rounded-xl bg-stone-800 hover:bg-stone-750 text-stone-200 font-semibold text-xs border border-stone-700 transition-colors flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>One-Click Scholar Demo Sign-In (Instant Test)</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Authenticated User Banner */}
            <div className="p-3 rounded-2xl bg-stone-850/90 border border-emerald-500/30 flex items-center justify-between">
              <div className="flex items-center space-x-2 text-xs text-stone-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Booking as <strong className="text-white">{user.name}</strong>{' '}
                  <span className="text-stone-400">({user.email})</span>
                </span>
              </div>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/50 shrink-0">
                Logged In
              </span>
            </div>

            {/* Party Size Stepper & Dropdown Selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-stone-300 uppercase tracking-wider">
                  Party Size (Number of Diners)
                </label>
                <span className="text-[11px] text-amber-400 font-medium bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                  Max 10 Diners Online
                </span>
              </div>

              {partySizeError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/60 text-rose-200 text-xs flex items-center space-x-2 animate-fade-in"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{partySizeError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                {/* Interactive Stepper Component */}
                <div className="flex items-center justify-between p-2 rounded-2xl bg-stone-850 border border-stone-800 shadow-inner">
                  <button
                    type="button"
                    onClick={() => handlePartySizeChange(partySize - 1)}
                    disabled={partySize <= 1}
                    className="w-10 h-10 rounded-xl bg-stone-800 hover:bg-stone-750 disabled:opacity-30 disabled:cursor-not-allowed text-stone-200 hover:text-white flex items-center justify-center font-bold transition-all active:scale-95"
                    aria-label="Decrease party size"
                  >
                    <Minus className="w-4 h-4" />
                  </button>

                  <div className="flex flex-col items-center">
                    <div className="flex items-center space-x-1.5 text-white font-bold text-base">
                      <Users className="w-4 h-4 text-amber-400" />
                      <span className="font-mono text-lg">{partySize}</span>
                    </div>
                    <span className="text-[10px] text-stone-400">
                      {partySize === 1 ? 'Solo Guest' : `${partySize} Guests`}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePartySizeChange(partySize + 1)}
                    disabled={partySize >= 10}
                    className="w-10 h-10 rounded-xl bg-stone-800 hover:bg-stone-750 disabled:opacity-30 disabled:cursor-not-allowed text-stone-200 hover:text-white flex items-center justify-center font-bold transition-all active:scale-95"
                    aria-label="Increase party size"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {/* Dropdown Selector Component */}
                <div>
                  <select
                    value={partySize}
                    onChange={(e) => handlePartySizeChange(Number(e.target.value))}
                    className="w-full bg-stone-850 border border-stone-800 rounded-2xl px-3.5 py-3 text-xs text-stone-200 focus:outline-none focus:border-amber-500 transition-colors cursor-pointer"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                      <option key={num} value={num} className="bg-stone-900 text-stone-100">
                        {num} {num === 1 ? 'Guest (Individual)' : `${num} Guests`} {num === 2 ? '· Pair / Date' : num === 4 ? '· Family Table' : num === 10 ? '· Maximum Online' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quick party size pill buttons */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[1, 2, 3, 4, 5, 6, 8, 10].map((size) => (
                  <button
                    type="button"
                    key={size}
                    onClick={() => handlePartySizeChange(size)}
                    className={`py-1 px-2.5 rounded-lg text-[11px] font-medium border transition-all ${
                      partySize === size
                        ? 'bg-amber-500 text-stone-950 border-amber-400 font-bold shadow-sm'
                        : 'bg-stone-850 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                    }`}
                  >
                    {size} {size === 1 ? 'Guest' : 'Guests'}
                  </button>
                ))}
              </div>
            </div>

            {/* Calendar Component for Date Selection */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-300 uppercase tracking-wider">
                Select Reservation Date (Interactive Calendar)
              </label>
              <CalendarPicker
                selectedDate={date}
                onSelectDate={(newDate) => {
                  setDate(newDate);
                  setErrorMessage(null);
                }}
                minDate={todayISO}
              />
            </div>

            {/* Time Slot Selection */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-stone-300 uppercase tracking-wider">
                  Select Dining Time Slot
                </label>
                <div className="flex items-center space-x-1.5 text-xs text-amber-400 font-semibold bg-amber-500/10 px-2.5 py-1 rounded-xl border border-amber-500/25">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Selected: {formatTimeSlotDisplay(timeSlot)}</span>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <span className="text-[11px] font-medium text-stone-400 block mb-1.5">
                    Dinner Slots (Popular Evening Dining)
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {dinnerSlots.map((slot) => (
                      <button
                        type="button"
                        key={slot}
                        onClick={() => setTimeSlot(slot)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-medium border text-center transition-all ${
                          timeSlot === slot
                            ? 'bg-amber-500 text-stone-950 border-amber-400 font-bold shadow-md shadow-amber-500/25 scale-[1.02]'
                            : 'bg-stone-850 border-stone-800 text-stone-300 hover:border-stone-700 hover:text-white'
                        }`}
                      >
                        {formatTimeSlotDisplay(slot)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-medium text-stone-400 block mb-1.5">
                    Lunch Slots (Afternoon Dining)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {lunchSlots.map((slot) => (
                      <button
                        type="button"
                        key={slot}
                        onClick={() => setTimeSlot(slot)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-medium border text-center transition-all ${
                          timeSlot === slot
                            ? 'bg-amber-500 text-stone-950 border-amber-400 font-bold shadow-md shadow-amber-500/25 scale-[1.02]'
                            : 'bg-stone-850 border-stone-800 text-stone-300 hover:border-stone-700 hover:text-white'
                        }`}
                      >
                        {formatTimeSlotDisplay(slot)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

          {/* Seating Preference */}
          <div>
            <label className="block text-xs font-semibold text-stone-300 uppercase tracking-wider mb-2">
              Seating Preference
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: 'any', label: 'First Available Table' },
                { id: 'indoor', label: 'Indoor / Main Hall' },
                { id: 'outdoor', label: 'Open-Air Patio' },
                { id: 'window', label: 'Window / View Table' },
                { id: 'rooftop', label: 'Rooftop Terrace' },
                { id: 'quiet', label: 'Quiet Alcove' }
              ].map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => setSeatingPreference(opt.id as any)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-medium border text-left transition-all ${
                    seatingPreference === opt.id
                      ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                      : 'bg-stone-850 border-stone-800 text-stone-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Guest Contact Information */}
          <div className="space-y-3 pt-2 border-t border-stone-800">
            <span className="text-xs font-semibold text-stone-300 uppercase tracking-wider block">
              Guest Contact Details
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-stone-400 mb-1">Primary Guest Name *</label>
                <div className="relative">
                  <UserIcon className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="e.g. Kiran Mayee"
                    className="w-full bg-stone-850 border border-stone-800 rounded-xl pl-9 pr-3 py-2 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-stone-400 mb-1">Phone Number (for SMS confirmation)</label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-2.5" />
                  <input
                    type="tel"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full bg-stone-850 border border-stone-800 rounded-xl pl-9 pr-3 py-2 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-stone-400 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-2.5" />
                <input
                  type="email"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  className="w-full bg-stone-850 border border-stone-800 rounded-xl pl-9 pr-3 py-2 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-stone-400 mb-1">Special Requests or Dietary Accommodations</label>
              <div className="relative">
                <MessageSquare className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="e.g. Birthday celebration, anniversary, high-chair needed, pure-veg prep"
                  className="w-full bg-stone-850 border border-stone-800 rounded-xl pl-9 pr-3 py-2 text-xs text-stone-200 placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>
            </div>
          </div>

          {/* Submission and Policies */}
          <div className="pt-2 border-t border-stone-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-stone-400">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Free instant confirmation · Tables held for 15 mins · No cancellation fee</span>
              </div>
              <label className="flex items-center space-x-1.5 cursor-pointer text-stone-500 hover:text-stone-400">
                <input
                  type="checkbox"
                  checked={simulateError}
                  onChange={(e) => setSimulateError(e.target.checked)}
                  className="rounded border-stone-700 bg-stone-900 text-amber-500 focus:ring-0 w-3.5 h-3.5 cursor-pointer"
                />
                <span className="text-[10px]">Test error alert scenario</span>
              </label>
            </div>

            <div className="flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-750 text-stone-300 hover:text-white text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-amber-500/50 text-stone-950 font-bold text-xs shadow-lg shadow-amber-500/20 transition-all flex items-center space-x-2"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
                    <span>Confirming Table...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirm & Book Table</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
        )}
      </div>
    </div>
  );
};
