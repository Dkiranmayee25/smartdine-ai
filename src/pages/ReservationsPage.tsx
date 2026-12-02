import React, { useState, useEffect } from 'react';
import {
  CalendarCheck,
  Calendar,
  Clock,
  Users,
  UtensilsCrossed,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Trash2,
  ChevronRight,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Flame,
  Award,
  Navigation
} from 'lucide-react';
import { TableReservationConfirmation, Restaurant } from '../types/index.js';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../api/client.js';
import { LiveGroupMapModal } from '../components/LiveGroupMapModal.js';

interface ReservationsPageProps {
  onSelectRestaurant: (restaurant: Restaurant) => void;
  onNavigateToDiscovery: () => void;
  onNavigateToLogin?: () => void;
}

export const ReservationsPage: React.FC<ReservationsPageProps> = ({
  onSelectRestaurant,
  onNavigateToDiscovery,
  onNavigateToLogin
}) => {
  const { user } = useAuth();
  const [reservations, setReservations] = useState<TableReservationConfirmation[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [viewTab, setViewTab] = useState<'active' | 'completed'>('active');
  const [liveMapPlanId, setLiveMapPlanId] = useState<string | null>(null);

  const loadReservations = async () => {
    if (!user) {
      setReservations([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await api.getUserReservations();
      setReservations(list);
    } catch (err: unknown) {
      console.error('Failed to load reservations', err);
      const msg = err instanceof Error ? err.message : 'Unable to load table reservations.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReservations();
  }, [user]);

  const handleCancel = async (res: TableReservationConfirmation) => {
    const targetId = res.reservationId || (res as any).id || res.confirmationCode;
    const confirmCancel = window.confirm(
      `Are you sure you want to cancel your table reservation (Confirmation: ${res.confirmationCode}) at ${res.restaurantName}?`
    );
    if (!confirmCancel) return;

    setCancellingId(targetId);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      await api.cancelReservation(targetId);
      setReservations((prev) =>
        prev.filter((r) => (r.reservationId || (r as any).id || r.confirmationCode) !== targetId)
      );
      setSuccessMsg(`Reservation ${res.confirmationCode} at ${res.restaurantName} was successfully cancelled.`);
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to cancel reservation.';
      setErrorMsg(msg);
    } finally {
      setCancellingId(null);
    }
  };

  const handleCompleteEarly = async (res: TableReservationConfirmation) => {
    const targetId = res.reservationId || (res as any).id || res.confirmationCode;
    setCompletingId(targetId);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const result = await api.completeReservation(targetId);
      setSuccessMsg(
        result.message || `Table visit at ${res.restaurantName} completed! Your dining streak has increased and visit was credited to your Food Passport.`
      );
      await loadReservations();
      window.dispatchEvent(new CustomEvent('smartdine:streak-updated'));
      setTimeout(() => setSuccessMsg(null), 6000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to complete reservation.';
      setErrorMsg(msg);
    } finally {
      setCompletingId(null);
    }
  };

  const handleOpenRestaurant = async (restaurantId: string) => {
    try {
      const fetched = await api.getRestaurantById(restaurantId);
      if (fetched) {
        onSelectRestaurant(fetched);
      }
    } catch (err) {
      console.error('Failed to open restaurant detail', err);
    }
  };

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-accent/15 text-accent mx-auto flex items-center justify-center">
          <CalendarCheck className="w-8 h-8" />
        </div>
        <h2 className="font-serif text-2xl font-bold text-fg">Sign In to View Table Reservations</h2>
        <p className="text-xs text-fg-muted max-w-md mx-auto leading-relaxed">
          Your confirmed dining bookings, guaranteed table numbers, and arrival details are securely stored under your account.
        </p>
        {onNavigateToLogin && (
          <button
            onClick={onNavigateToLogin}
            className="px-5 py-2.5 rounded-xl bg-accent hover:bg-accent-hover active:scale-95 text-accent-fg font-bold text-xs transition-all shadow-md cursor-pointer"
          >
            Sign In or Register
          </button>
        )}
      </div>
    );
  }

  const activeReservations = reservations.filter((r) => r.status === 'confirmed');
  const completedReservations = reservations.filter((r) => r.status === 'completed');
  const displayList = viewTab === 'active' ? activeReservations : completedReservations;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-accent mb-1">
            <CalendarCheck className="w-4 h-4" />
            <span>Guaranteed Dining Bookings</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-fg">
            My Table Reservations ({reservations.length})
          </h1>
          <p className="text-xs text-fg-muted mt-1">
            Active bookings automatically complete and increment your streak when your dining slot ends.
          </p>
        </div>

        <div className="flex items-center space-x-2 self-start sm:self-auto">
          <button
            onClick={loadReservations}
            disabled={loading}
            className="px-3.5 py-1.5 rounded-xl bg-surface border border-border hover:border-accent active:scale-95 text-fg-muted hover:text-fg text-xs font-medium transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
            title="Refresh active reservations"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-accent' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={onNavigateToDiscovery}
            className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-accent to-accent-hover active:scale-95 text-accent-fg font-bold text-xs shadow-md transition-all flex items-center space-x-1.5 cursor-pointer"
          >
            <span>Book Another Table</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Segmented Subtabs: Active vs Completed */}
      <div className="flex items-center space-x-2 bg-surface/70 p-1.5 rounded-2xl border border-border w-fit">
        <button
          onClick={() => setViewTab('active')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
            viewTab === 'active'
              ? 'bg-accent text-accent-fg shadow-sm'
              : 'text-fg-muted hover:text-fg'
          }`}
        >
          <CalendarCheck className="w-3.5 h-3.5" />
          <span>Active Bookings ({activeReservations.length})</span>
        </button>
        <button
          onClick={() => setViewTab('completed')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
            viewTab === 'completed'
              ? 'bg-accent text-accent-fg shadow-sm'
              : 'text-fg-muted hover:text-fg'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          <span>Completed & Attended ({completedReservations.length})</span>
        </button>
      </div>

      {/* Success Alert */}
      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-300 text-xs flex items-center space-x-2.5 animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Error Alert */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-600 dark:text-rose-300 text-xs flex items-center space-x-2.5 animate-fade-in">
          <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Content Area */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-2xl border border-border bg-surface/40 animate-pulse" />
          ))}
        </div>
      ) : displayList.length === 0 ? (
        <div className="p-16 text-center bg-surface border border-border rounded-3xl space-y-4 max-w-lg mx-auto shadow-sm">
          <div className="w-16 h-16 rounded-3xl bg-accent/15 text-accent mx-auto flex items-center justify-center">
            {viewTab === 'active' ? <CalendarCheck className="w-8 h-8" /> : <Award className="w-8 h-8" />}
          </div>
          <h3 className="font-serif font-bold text-xl text-fg">
            {viewTab === 'active' ? 'No Active Reservations' : 'No Completed Visits Yet'}
          </h3>
          <p className="text-xs text-fg-muted leading-relaxed">
            {viewTab === 'active'
              ? 'You do not currently have any active table bookings. Book a table at your favourite spot — once your dining slot is done, it will automatically record your visit and grow your streak!'
              : 'Completed table bookings will appear here automatically once your dining time slot has ended, contributing towards your Food Passport badges and weekly dining streaks.'}
          </p>
          {viewTab === 'active' && (
            <button
              onClick={onNavigateToDiscovery}
              className="px-5 py-2.5 rounded-xl bg-accent hover:bg-accent-hover active:scale-95 text-accent-fg font-bold text-xs shadow-md transition-all inline-flex items-center space-x-1.5 cursor-pointer"
            >
              <span>Discover Verified Restaurants</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {displayList.map((res) => {
            const isCompleted = res.status === 'completed';
            return (
              <div
                key={res.reservationId}
                className={`p-5 sm:p-6 rounded-3xl bg-surface border transition-all space-y-4 shadow-sm hover:shadow-md ${
                  isCompleted
                    ? 'border-emerald-500/30 bg-emerald-500/5'
                    : 'border-border hover:border-accent/40'
                }`}
              >
                {/* Header Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border">
                  <div className="flex items-center space-x-2.5">
                    {isCompleted ? (
                      <>
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30 flex items-center space-x-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Slot Done • Visit Credited to Streak</span>
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-accent/15 text-accent border border-accent/30">
                          Confirmed Upcoming Booking
                        </span>
                      </>
                    )}
                    <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-surface-hover text-accent border border-border">
                      Confirmation: {res.confirmationCode}
                    </span>
                  </div>
                  <span className="text-[11px] text-fg-muted font-mono">
                    Booked: {new Date(res.bookedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                </div>

                {/* Restaurant Headline */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <h3
                      onClick={() => handleOpenRestaurant(res.restaurantId)}
                      className="font-serif font-bold text-lg sm:text-xl text-fg hover:text-accent transition-colors cursor-pointer inline-flex items-center space-x-2"
                    >
                      <span>{res.restaurantName}</span>
                      <ExternalLink className="w-4 h-4 text-fg-muted hover:text-accent" />
                    </h3>
                    <p className="text-xs text-fg-muted mt-0.5">
                      Seating Area: <strong className="text-fg">{res.tableNumber}</strong>
                    </p>
                  </div>

                  <div className="flex items-center space-x-2 flex-wrap gap-y-2">
                    <button
                      onClick={() => handleOpenRestaurant(res.restaurantId)}
                      className="px-3 py-1.5 rounded-xl bg-surface-hover hover:bg-surface active:scale-95 text-fg text-xs font-medium border border-border transition-all cursor-pointer"
                    >
                      View Venue
                    </button>

                    {res.planId && !isCompleted && (
                      <button
                        onClick={() => setLiveMapPlanId(res.planId!)}
                        className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 active:scale-95 text-amber-500 border border-amber-500/40 text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer"
                      >
                        <Navigation className="w-3.5 h-3.5 text-amber-500" />
                        <span>Live Map</span>
                      </button>
                    )}

                    {!isCompleted && (
                      <>
                        <button
                          onClick={() => handleCompleteEarly(res)}
                          disabled={completingId === res.reservationId}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 active:scale-95 text-emerald-600 dark:text-emerald-300 border border-emerald-500/40 text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                          title="If you have already finished dining, click to immediately credit your visit and streak"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                          <span>{completingId === res.reservationId ? 'Claiming...' : 'I Finished Dining • Claim Streak'}</span>
                        </button>
                        <button
                          onClick={() => handleCancel(res)}
                          disabled={cancellingId === res.reservationId}
                          className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 active:scale-95 text-rose-600 dark:text-rose-300 border border-rose-500/40 text-xs font-medium transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{cancellingId === res.reservationId ? 'Cancelling...' : 'Cancel Booking'}</span>
                        </button>
                      </>
                    )}

                    {isCompleted && (
                      <span className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500/15 via-orange-500/20 to-red-500/15 text-orange-600 dark:text-orange-400 text-xs font-bold border border-orange-500/30 flex items-center space-x-1.5 shadow-xs">
                        <span className="text-sm">🔥</span>
                        <span>Streak +1 Verified</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Grid of Reservation Parameters */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-surface-hover border border-border text-xs">
                  <div className="flex items-start space-x-2">
                    <Calendar className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[10px] text-fg-muted uppercase block font-semibold">Date</span>
                      <span className="font-semibold text-fg">{res.date}</span>
                    </div>
                  </div>

                  <div className="flex items-start space-x-2">
                    <Clock className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[10px] text-fg-muted uppercase block font-semibold">Time Slot</span>
                      <span className="font-semibold text-fg">{res.timeSlot}</span>
                    </div>
                  </div>

                  <div className="flex items-start space-x-2">
                    <Users className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[10px] text-fg-muted uppercase block font-semibold">Party Size</span>
                      <span className="font-semibold text-fg">{res.partySize} {res.partySize === 1 ? 'Guest' : 'Guests'}</span>
                    </div>
                  </div>

                  <div className="flex items-start space-x-2">
                    <UtensilsCrossed className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <div>
                      <span className="text-[10px] text-fg-muted uppercase block font-semibold">Seating Option</span>
                      <span className="font-semibold text-fg capitalize">{res.seatingPreference || 'Standard'}</span>
                    </div>
                  </div>
                </div>

                {/* Guest & Dietary Notes */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-fg-muted pt-1">
                  <div>
                    <span>Guest: <strong className="text-fg">{res.guestName}</strong></span>
                    {res.guestPhone && <span className="ml-2 font-mono">({res.guestPhone})</span>}
                    {res.specialRequests && (
                      <span className="ml-2 text-fg italic">· &ldquo;{res.specialRequests}&rdquo;</span>
                    )}
                  </div>
                  <div className="flex items-center space-x-1.5 text-emerald-500 text-[11px]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Guaranteed Table & Direct Restaurant Sync</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {liveMapPlanId && (
        <LiveGroupMapModal
          planId={liveMapPlanId}
          onClose={() => setLiveMapPlanId(null)}
        />
      )}
    </div>
  );
};
