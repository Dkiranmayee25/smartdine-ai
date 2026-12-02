import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  Store,
  CalendarCheck,
  UtensilsCrossed,
  Clock,
  ShieldCheck,
  AlertCircle,
  ArrowRight,
  LogIn,
  Users,
  Award,
  TrendingUp,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { PageMeta } from '../components/PageMeta.js';
import { Button } from '../components/ui/Button.js';
import { api } from '../api/client.js';

export const OwnerLoginPage: React.FC = () => {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get('returnTo') || '/owner';
  const errorParam = searchParams.get('error');

  const isDev = import.meta.env.DEV;
  const [allowDemoLogin, setAllowDemoLogin] = useState(false);

  useEffect(() => {
    if (isDev) {
      api.getAuthConfig().then((cfg) => {
        setAllowDemoLogin(Boolean(cfg?.allowDemoLogin));
      }).catch(() => {
        setAllowDemoLogin(false);
      });
    }
  }, [isDev]);

  const [email, setEmail] = useState<string>(isDev ? 'owner@smartdine.ai' : '');
  const [password, setPassword] = useState<string>(isDev ? 'password123' : '');
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [unlinkedCustomer, setUnlinkedCustomer] = useState(false);

  const isAlreadyOwner = Boolean(user && (
    user.role === 'restaurant_owner' ||
    user.role === 'admin' ||
    (user.managedRestaurantIds && user.managedRestaurantIds.length > 0)
  ));
  const isCustomerOnly = Boolean(user && user.role === 'user' && (!user.managedRestaurantIds || user.managedRestaurantIds.length === 0));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setUnlinkedCustomer(false);
    setLoading(true);

    try {
      const res = await login(email, password, rememberMe);
      if (res && res.requires2FA) {
        navigate(`/login?requires2FA=true&userId=${res.userId}&returnTo=${encodeURIComponent(returnTo)}`);
        return;
      }
      const loggedUser = res?.user;
      if (loggedUser && loggedUser.role === 'user' && (!loggedUser.managedRestaurantIds || loggedUser.managedRestaurantIds.length === 0)) {
        setUnlinkedCustomer(true);
      } else {
        navigate(returnTo);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Partner login failed. Please verify credentials.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoPartnerLogin = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await login('owner@smartdine.ai', 'password123', true);
      navigate('/owner');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Demo partner login failed.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-12 space-y-8 text-left">
      <PageMeta
        title="SmartDine for Restaurants — Partner Login"
        description="Restaurant & Hotel Partner Portal for table bookings, floor plans, and live availability."
        noindex
      />

      {/* Header Banner */}
      <div className="text-center space-y-3 max-w-xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-500 text-xs font-bold">
          <Store className="w-3.5 h-3.5" />
          <span>SmartDine for Restaurants</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--fg)] tracking-tight">
          Restaurant & Hotel Partner Portal
        </h1>
        <p className="text-xs sm:text-sm text-[var(--fg-muted)] leading-relaxed">
          Manage live table reservations, update menu & dish pricing, adjust operating schedules, and track guest arrivals in real time.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        {/* Left Side: Partner Capabilities Showcase */}
        <div className="md:col-span-5 space-y-4">
          <div className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--border)] shadow-sm space-y-4">
            <h2 className="font-serif font-bold text-base text-[var(--fg)] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-500" />
              <span>What You Can Manage</span>
            </h2>

            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-3 p-3 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border-subtle)]">
                <CalendarCheck className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-[var(--fg)]">Live Table Reservation Desk</h3>
                  <p className="text-[var(--fg-muted)] mt-0.5 leading-relaxed">
                    Accept or decline table bookings, seat guests, and view party dietary notes.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border-subtle)]">
                <UtensilsCrossed className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-[var(--fg)]">Menu & Dish Pricing</h3>
                  <p className="text-[var(--fg-muted)] mt-0.5 leading-relaxed">
                    Add signature dishes, adjust prices, toggle sold-out items, and set spice levels.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border-subtle)]">
                <Clock className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-[var(--fg)]">Operating Hours & Breaks</h3>
                  <p className="text-[var(--fg-muted)] mt-0.5 leading-relaxed">
                    Set split lunch/dinner shifts, holiday breaks, and local timezone opening hours.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border-subtle)]">
                <Users className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-[var(--fg)]">Privacy-First Group Arrivals</h3>
                  <p className="text-[var(--fg-muted)] mt-0.5 leading-relaxed">
                    Receive privacy-sanitized group headcounts (Arrived vs On the way) without GPS tracking.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Diner redirect card */}
          <div className="p-4 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border)] text-xs flex items-center justify-between">
            <span className="text-[var(--fg-muted)]">Looking to book a table?</span>
            <Link
              to="/"
              className="inline-flex items-center gap-1 font-bold text-amber-500 hover:text-amber-400 hover:underline shrink-0 ml-2"
            >
              <span>Go to SmartDine</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Right Side: Owner Login Form or Current Session Status */}
        <div className="md:col-span-7">
          <div className="p-6 sm:p-8 rounded-3xl bg-[var(--surface)] border border-[var(--border)] shadow-xl space-y-6">
            {isAlreadyOwner ? (
              <div className="text-center py-6 space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div>
                  <h2 className="font-serif font-bold text-xl text-[var(--fg)]">
                    Already Signed In as Partner
                  </h2>
                  <p className="text-xs text-[var(--fg-muted)] mt-1">
                    Signed in as <strong className="text-[var(--fg)]">{user?.name}</strong> ({user?.email})
                  </p>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
                  <button
                    type="button"
                    onClick={() => navigate('/owner')}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs shadow-md shadow-orange-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Store className="w-4 h-4" />
                    <span>Open Owner Dashboard</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await logout();
                      navigate('/partner/login');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[var(--surface-hover)] hover:bg-[var(--surface)] text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border)] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Sign Out & Switch Account
                  </button>
                </div>
              </div>
            ) : (isCustomerOnly || unlinkedCustomer) ? (
              <div className="text-center py-6 space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 mx-auto flex items-center justify-center">
                  <Store className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-serif font-bold text-xl text-[var(--fg)]">
                    This account isn&apos;t linked to a restaurant yet
                  </h2>
                  <p className="text-xs text-[var(--fg-muted)] max-w-md mx-auto leading-relaxed">
                    You are currently signed in as <strong className="text-[var(--fg)]">{user?.email || email}</strong> with a diner account. To access venue management, register your restaurant or claim your existing listing.
                  </p>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
                  <Link to="/partner/register">
                    <Button variant="primary" size="md">
                      Register your restaurant
                    </Button>
                  </Link>
                  <Link to="/partners">
                    <Button variant="secondary" size="md">
                      Claim existing venue
                    </Button>
                  </Link>
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={async () => {
                      await logout();
                      setUnlinkedCustomer(false);
                    }}
                    className="text-xs text-[var(--fg-subtle)] hover:text-amber-500 underline cursor-pointer"
                  >
                    Sign in with a different partner account
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <h2 className="font-serif font-bold text-xl text-[var(--fg)]">
                    Partner Sign In
                  </h2>
                  <p className="text-xs text-[var(--fg-subtle)]">
                    Enter your registered hotel or restaurant partner credentials to continue.
                  </p>
                </div>

                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{errorMsg}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1.5">
                      Partner Email Address
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="owner@restaurant.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-xs text-[var(--fg)] placeholder:[var(--fg-subtle)] focus:outline-none focus:border-amber-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[var(--fg-muted)] mb-1.5">
                      Partner Password
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-xs text-[var(--fg)] placeholder:[var(--fg-subtle)] focus:outline-none focus:border-amber-500 transition-colors"
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-[var(--fg-subtle)] pt-1">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500 bg-[var(--surface-hover)] border-[var(--border)]"
                      />
                      <span>Keep me signed in</span>
                    </label>
                    <Link
                      to="/login?forgot=true"
                      className="text-amber-500 hover:text-amber-400 hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs shadow-lg shadow-orange-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{loading ? 'Authenticating...' : 'Sign In to Partner Portal'}</span>
                  </button>
                </form>

                {/* Quick One-Click Demo Partner Sign In (Development Only) */}
                {isDev && allowDemoLogin && (
                  <div className="pt-2 border-t border-[var(--border-subtle)]">
                    <div className="text-center mb-2">
                      <span className="text-[11px] text-[var(--fg-subtle)] font-medium">Developer & Partner Demo:</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleQuickDemoPartnerLogin}
                      disabled={loading}
                      className="w-full py-2.5 rounded-xl bg-[var(--surface-hover)] hover:bg-amber-500/10 text-amber-500 text-xs font-bold border border-amber-500/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Quick Partner Sign In (Chef Rajesh Sharma • Truffles Bistro)</span>
                    </button>
                  </div>
                )}

                {/* Register & Claim Venue Footer Links */}
                <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
                  <span className="text-[var(--fg-subtle)]">
                    New restaurant partner?{' '}
                    <Link to="/partner/register" className="text-amber-500 font-bold hover:underline">
                      Register here
                    </Link>
                  </span>
                  <Link
                    to="/partners"
                    className="text-[var(--fg-subtle)] hover:text-amber-400 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Claim existing venue</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
