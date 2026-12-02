import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Store,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Lock,
  Mail,
  User,
  Phone,
  MapPin,
  Building2
} from 'lucide-react';
import { PageMeta } from '../components/PageMeta.js';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../api/client.js';

export const PartnerRegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [restaurantName, setRestaurantName] = useState('');
  const [managerName, setManagerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [password, setPassword] = useState('');
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!authorized) {
      setErrorMsg('Please confirm that you are an authorized representative of this restaurant.');
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    try {
      // Register account
      const res = await register(managerName, email, password, true);

      // Attempt to submit initial restaurant claim / onboarding request
      try {
        await api.submitRestaurantClaim({
          restaurantName: restaurantName.trim(),
          ownerName: managerName.trim(),
          contactEmail: email.trim(),
          contactPhone: phone.trim(),
          city: city.trim(),
          documentProofType: 'business_registration'
        } as any);
      } catch {
        // If claim submission needs further onboarding, user account is still created
      }

      setSuccessMsg(res.message || 'Restaurant registration submitted successfully! Redirecting to partner dashboard...');
      setTimeout(() => {
        navigate('/owner');
      }, 1500);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Partner registration failed. Please try again.';
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12 space-y-8 text-left">
      <PageMeta
        title="Register Your Restaurant — SmartDine for Restaurants"
        description="Join SmartDine AI to list your restaurant, manage real-time table reservations, and reach verified diners."
        noindex
      />

      {/* Top Banner */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-500 text-xs font-bold">
          <Store className="w-3.5 h-3.5" />
          <span>SmartDine for Restaurants</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--fg)] tracking-tight">
          Register Your Restaurant
        </h1>
        <p className="text-xs sm:text-sm text-[var(--fg-muted)] max-w-lg mx-auto">
          Start receiving verified diners with instant table reservations, live seating controls, and dietary matching.
        </p>
      </div>

      <div className="p-6 sm:p-8 rounded-3xl bg-[var(--surface)] border border-[var(--border)] shadow-xl space-y-6">
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[var(--fg-muted)] mb-1.5">
              Restaurant / Venue Name
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-3" />
              <input
                type="text"
                required
                placeholder="e.g. Olive Bistro & Terrace"
                value={restaurantName}
                onChange={(e) => setRestaurantName(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg)] placeholder:[var(--fg-subtle)] focus:outline-none focus:border-amber-500 transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[var(--fg-muted)] mb-1.5">
                Manager / Owner Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  placeholder="e.g. Priya Sharma"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg)] placeholder:[var(--fg-subtle)] focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[var(--fg-muted)] mb-1.5">
                City / Dining Hub
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  placeholder="e.g. Bengaluru, Mumbai, Delhi..."
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg)] placeholder:[var(--fg-subtle)] focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[var(--fg-muted)] mb-1.5">
                Business Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  placeholder="manager@restaurant.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg)] placeholder:[var(--fg-subtle)] focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[var(--fg-muted)] mb-1.5">
                Phone Number (for reservation alerts)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-3" />
                <input
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg)] placeholder:[var(--fg-subtle)] focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[var(--fg-muted)] mb-1.5">
              Password (min. 8 characters)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--fg-subtle)] absolute left-3.5 top-3" />
              <input
                type="password"
                required
                minLength={8}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg)] placeholder:[var(--fg-subtle)] focus:outline-none focus:border-amber-500 transition-colors"
              />
            </div>
          </div>

          <div className="pt-2">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[var(--fg-muted)] select-none">
              <input
                type="checkbox"
                required
                checked={authorized}
                onChange={(e) => setAuthorized(e.target.checked)}
                className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500 mt-0.5 bg-[var(--surface-hover)] border-[var(--border)]"
              />
              <span>
                I confirm I am an authorized owner, manager, or representative of this restaurant and agree to SmartDine Partner Terms.
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs shadow-lg shadow-orange-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{loading ? 'Submitting Registration...' : 'Complete Restaurant Registration'}</span>
          </button>
        </form>

        <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span className="text-[var(--fg-subtle)]">
            Already registered your restaurant?{' '}
            <Link to="/partner/login" className="text-amber-500 font-bold hover:underline">
              Partner log in
            </Link>
          </span>

          <Link
            to="/"
            className="text-[var(--fg-subtle)] hover:text-[var(--fg)] hover:underline inline-flex items-center gap-1"
          >
            <span>Looking to book a table? Go to SmartDine</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
