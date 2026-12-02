import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Store,
  ArrowRight,
  ShieldCheck,
  CalendarCheck,
  UtensilsCrossed,
  Clock,
  Users,
  CheckCircle2,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Sparkles,
  ArrowLeft,
  Search
} from 'lucide-react';
import { PageMeta } from '../components/PageMeta.js';
import { Button } from '../components/ui/Button.js';
import { useAuth } from '../context/AuthContext.js';

export const PartnersPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [claimSearch, setClaimSearch] = useState('');

  const benefits = [
    {
      icon: <ShieldCheck className="w-5 h-5 text-emerald-400" />,
      title: 'High-Intent Dietary Diners',
      desc: 'Connect with diners actively searching for verified pure-veg, Jain, halal, and allergen-safe meals with zero guesswork.'
    },
    {
      icon: <CalendarCheck className="w-5 h-5 text-amber-400" />,
      title: 'Real-Time Table Control',
      desc: 'Seat guests, manage turns, and eliminate double-booking with transactional availability and capacity enforcement.'
    },
    {
      icon: <Clock className="w-5 h-5 text-blue-400" />,
      title: 'Flexible Shifts & Hours',
      desc: 'Define split lunch and dinner schedules, holiday overrides, and instant busy-hour pause controls.'
    },
    {
      icon: <UtensilsCrossed className="w-5 h-5 text-orange-400" />,
      title: 'Live Menu Management',
      desc: 'Update dish pricing, mark daily sold-out items, and highlight chef specials with immediate search updates.'
    },
    {
      icon: <Users className="w-5 h-5 text-purple-400" />,
      title: 'Privacy-First Group Insights',
      desc: 'Track group dining arrivals and headcount in real time while maintaining diner privacy.'
    }
  ];

  const steps = [
    {
      number: '01',
      title: 'Claim or Register Your Venue',
      desc: 'Search our verified dining directory to claim an existing restaurant profile or register a new venue with business proof.'
    },
    {
      number: '02',
      title: 'Configure Menu & Tables',
      desc: 'Define your dining areas, table numbers, booking lead times, operating shifts, and dietary allergen tags.'
    },
    {
      number: '03',
      title: 'Welcome Guests & Grow',
      desc: 'Accept live table reservations, view upcoming guest covers, respond to reviews, and review performance analytics.'
    }
  ];

  const faqs = [
    {
      q: 'How much does it cost to list a restaurant on SmartDine?',
      a: 'Basic listing and claiming your venue is completely free. We do not charge upfront setup fees or subscription lock-ins.'
    },
    {
      q: 'How do dietary accuracy safeguards work for our menu?',
      a: 'When highlighting dietary attributes such as 100% Pure Veg or Jain friendly, our system records verification dates and ingredients to ensure diner safety and trust.'
    },
    {
      q: 'Can one account manage multiple restaurant locations?',
      a: 'Yes. SmartDine supports multi-restaurant ownership with an instant restaurant switcher in the owner dashboard.'
    },
    {
      q: 'How do reservations reach our restaurant staff?',
      a: 'Your team gets real-time audio and visual notifications on the live table reservation desk, accessible from any tablet, computer, or phone.'
    }
  ];

  const handleClaimSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (claimSearch.trim()) {
      navigate(`/explore?q=${encodeURIComponent(claimSearch.trim())}`);
    }
  };

  return (
    <div className="space-y-16 pb-20 text-left">
      <PageMeta
        title="SmartDine for Restaurants — Partner Portal"
        description="List your restaurant, manage live table bookings, update menu pricing, and attract diners with verified dietary safety."
      />

      {/* Top back to diner site link */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--fg-subtle)] hover:text-[var(--fg)] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to SmartDine</span>
        </Link>
      </div>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-4 pb-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--surface)] border border-amber-500/30 text-amber-500 text-xs font-bold shadow-xs">
            <Store className="w-4 h-4" />
            <span>SmartDine for Restaurants</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-[var(--fg)] leading-tight">
            Fill Every Table with{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-300 to-orange-400">
              High-Intent Diners
            </span>
          </h1>

          <p className="text-sm sm:text-base text-[var(--fg-muted)] leading-relaxed max-w-2xl mx-auto font-light">
            SmartDine AI connects your restaurant with local diners searching for exact dietary filters, real-time table availability, and unforgettable dining experiences.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link to="/partner/register">
              <Button
                variant="primary"
                size="lg"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                className="font-bold shadow-lg shadow-amber-500/20"
              >
                Register your restaurant
              </Button>
            </Link>

            <Link to="/partner/login">
              <Button variant="secondary" size="lg" className="font-semibold">
                Partner log in
              </Button>
            </Link>
          </div>

          {user && (user.role === 'restaurant_owner' || user.role === 'admin') && (
            <p className="text-xs text-emerald-400 pt-1">
              Signed in as partner: <Link to="/owner" className="underline font-bold">Open Dashboard →</Link>
            </p>
          )}
        </div>
      </section>

      {/* Benefits Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--fg)]">
            Built for Modern Hospitality
          </h2>
          <p className="text-xs sm:text-sm text-[var(--fg-subtle)]">
            Everything you need to run your reservation desk, menu, and guest relationships smoothly.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {benefits.map((b, i) => (
            <div
              key={i}
              className="p-6 rounded-3xl bg-[var(--surface)] border border-[var(--border)] shadow-xs hover:border-amber-500/40 transition-all space-y-3"
            >
              <div className="w-10 h-10 rounded-2xl bg-[var(--surface-hover)] border border-[var(--border-subtle)] flex items-center justify-center">
                {b.icon}
              </div>
              <h3 className="font-serif font-bold text-base text-[var(--fg)]">{b.title}</h3>
              <p className="text-xs text-[var(--fg-muted)] leading-relaxed">{b.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works in 3 steps */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 sm:p-12 rounded-3xl bg-[var(--surface)] border border-[var(--border)] shadow-sm space-y-10">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <span className="text-[11px] font-bold text-amber-500 uppercase tracking-wider">
              Simple 3-Step Setup
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--fg)]">
              How SmartDine Works for Partners
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {steps.map((s) => (
              <div key={s.number} className="relative space-y-3">
                <span className="font-mono text-3xl font-bold text-amber-500/30 block">
                  {s.number}
                </span>
                <h3 className="font-serif font-bold text-base text-[var(--fg)]">{s.title}</h3>
                <p className="text-xs text-[var(--fg-muted)] leading-relaxed font-light">{s.desc}</p>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-[var(--fg-subtle)]">
              Already listed in our directory? Find your restaurant to claim ownership.
            </div>
            <form onSubmit={handleClaimSearch} className="flex gap-2 w-full sm:w-auto">
              <input
                type="text"
                placeholder="Search restaurant to claim..."
                value={claimSearch}
                onChange={(e) => setClaimSearch(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-xs text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-amber-500 flex-1 sm:w-64"
              />
              <Button type="submit" variant="secondary" size="sm" leftIcon={<Search className="w-3.5 h-3.5" />}>
                Find Venue
              </Button>
            </form>
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="text-center space-y-2">
          <h2 className="font-serif text-2xl font-bold text-[var(--fg)]">Frequently Asked Questions</h2>
          <p className="text-xs text-[var(--fg-subtle)]">Common questions about joining the SmartDine partner network.</p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div
                key={index}
                className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                  className="w-full p-4 text-left flex items-center justify-between gap-4 cursor-pointer text-xs font-semibold text-[var(--fg)] hover:text-amber-400"
                >
                  <span>{faq.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--fg-subtle)] shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 pt-1 text-xs text-[var(--fg-muted)] leading-relaxed border-t border-[var(--border-subtle)]">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="p-8 sm:p-12 rounded-3xl bg-gradient-to-br from-amber-500/10 via-[var(--surface)] to-orange-500/10 border border-amber-500/30 space-y-4 max-w-3xl mx-auto">
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--fg)]">
            Ready to Welcome More Diners?
          </h2>
          <p className="text-xs sm:text-sm text-[var(--fg-muted)] leading-relaxed max-w-xl mx-auto">
            Join top restaurants already running table bookings and menu discovery on SmartDine AI.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link to="/partner/register">
              <Button variant="primary" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
                Register your restaurant
              </Button>
            </Link>
            <Link to="/partner/login">
              <Button variant="secondary" size="md">
                Partner log in
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
