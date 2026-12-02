import React, { useState } from 'react';
import {
  Compass,
  Sparkles,
  Scale,
  Heart,
  History,
  Sliders,
  Award,
  MapPin,
  LogOut,
  LogIn,
  Menu,
  X,
  ShieldCheck,
  ChevronDown,
  CalendarCheck,
  Bell,
  Store,
  Users
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useCompare } from '../context/CompareContext.js';
import { useLocation } from '../context/LocationContext.js';
import { useTheme } from '../context/ThemeContext.js';
import { api } from '../api/client.js';

import { NotificationBell } from './NotificationBell.js';
import { LanguageSwitcher } from './LanguageSwitcher.js';
import { ThemeSwitcher } from './ThemeSwitcher.js';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  currentLocationLabel: string;
  onOpenLocationModal: () => void;
  unreadNotificationCount?: number;
  onOpenNotifications?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentLocationLabel,
  onOpenLocationModal,
  unreadNotificationCount = 0,
  onOpenNotifications
}) => {
  const { user, logout, guestLogin, reloadUser } = useAuth();
  const { compareList } = useCompare();
  const { resolvedTheme } = useTheme();
  const locationCtx = useLocation();
  const displayLocation = currentLocationLabel || locationCtx.label || 'Bengaluru, India';
  const isLive = locationCtx.isAutoDetected;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);

  const handleVerifyNow = async () => {
    setVerifyLoading(true);
    setResendMsg(null);
    try {
      await api.verifyCurrentEmail();
      await reloadUser();
    } catch {
      setResendMsg('Failed to verify. Please try again.');
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setResendLoading(true);
    setResendMsg(null);
    try {
      const res = await api.resendVerification();
      if (!res.hasSmtp) {
        setResendMsg('Link generated! Click "Verify Now" to activate.');
      } else {
        setResendMsg('Verification email sent to your inbox!');
      }
    } catch {
      setResendMsg('Failed to resend. Please try again.');
    } finally {
      setResendLoading(false);
    }
  };

  const navItems = [
    { id: 'landing', label: 'Home', icon: null },
    { id: 'discovery', label: 'Explore Dining', icon: Compass },
    { id: 'plans', label: 'Group Plans', icon: Users },
    { id: 'ai-assistant', label: 'AI Dining Assistant', icon: Sparkles, highlight: true },
    { id: 'compare', label: 'Compare', icon: Scale, badge: compareList.length },
    { id: 'favourites', label: 'Favourites', icon: Heart },
    { id: 'history', label: 'History', icon: History }
  ];

  if (user?.role === 'restaurant_owner') {
    navItems.push({ id: 'owner', label: 'Owner Portal', icon: Store, highlight: true });
  }

  if (user?.role === 'admin') {
    navItems.push({ id: 'admin', label: 'Admin', icon: ShieldCheck, highlight: true });
  }

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-stone-950/80 backdrop-blur-2xl border-b border-stone-800/70 text-stone-100 shadow-2xl shadow-black/50 transition-all">
      {user && user.isEmailVerified === false && (
        <div className="bg-amber-950/95 border-b border-amber-600/40 px-4 py-2 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2 shadow-inner">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
            <span>Please verify your email (<strong>{user.email}</strong>) to unlock table reservations and reviews.</span>
            {resendMsg && (
              <span className="ml-2 text-amber-300 bg-amber-900/60 px-2 py-0.5 rounded text-[11px] font-medium border border-amber-700/50">
                {resendMsg}
              </span>
            )}
          </div>
          <div className="flex items-center space-x-3 text-xs">
            <button
              type="button"
              onClick={handleVerifyNow}
              disabled={verifyLoading}
              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold shadow transition-all cursor-pointer disabled:opacity-50 flex items-center space-x-1"
            >
              <span>{verifyLoading ? 'Verifying...' : '✓ Verify Now (1-Click)'}</span>
            </button>
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={resendLoading}
              className="underline text-stone-300 hover:text-white font-medium disabled:opacity-50 cursor-pointer text-[11px]"
            >
              {resendLoading ? 'Sending...' : 'Resend Link'}
            </button>
          </div>
        </div>
      )}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-18">
          {/* Logo & Brand Identity */}
          <div
            onClick={() => handleNavClick('landing')}
            className="flex items-center space-x-3 cursor-pointer group select-none"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleNavClick('landing');
            }}
            aria-label="SmartDine AI Home"
          >
            <div className="relative w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 via-amber-600 to-amber-700 flex items-center justify-center shadow-lg shadow-amber-600/20 group-hover:scale-105 transition-all duration-300 ring-1 ring-amber-400/30">
              <Sparkles className="w-5 h-5 text-stone-950 drop-shadow-sm" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="font-serif font-bold text-xl tracking-tight text-fg group-hover:text-amber-300 transition-colors">
                  SmartDine
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold">
                  AI
                </span>
              </div>
              <p className="text-[10px] text-stone-400 font-sans tracking-wide -mt-0.5">
                Verified Dining Intelligence
              </p>
            </div>
          </div>

          {/* Location Trigger Pill */}
          <button
            onClick={onOpenLocationModal}
            className="hidden md:flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-stone-900 hover:bg-stone-850 border border-stone-800 hover:border-amber-500/40 text-xs font-medium text-stone-200 hover:text-amber-300 transition-all shadow-inner group cursor-pointer"
            title="Change Dining Location"
            aria-label={`Current location: ${displayLocation}. Click to change.`}
          >
            <MapPin className="w-3.5 h-3.5 text-amber-500 group-hover:scale-110 transition-transform" />
            <span className="max-w-[150px] truncate">{displayLocation}</span>
            {isLive && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400/50" title="Live Auto-Detected Location" />
            )}
            <span className="text-[10px] text-amber-400/80 font-semibold group-hover:underline">Change</span>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`relative flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40 shadow-sm shadow-amber-500/10 font-semibold'
                      : item.highlight
                      ? 'text-amber-400 hover:text-amber-300 hover:bg-amber-500/10'
                      : 'text-stone-300 hover:text-fg hover:bg-stone-900 border border-transparent'
                  }`}
                >
                  {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="ml-1 px-1.5 py-0.2 text-[10px] font-bold bg-amber-500 text-stone-950 rounded-full shadow-sm">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Account Actions */}
          <div className="flex items-center space-x-2.5">
            <ThemeSwitcher onOpenFullPreferences={() => setActiveTab('preferences')} />
            <LanguageSwitcher compact />

            {user && (
              <NotificationBell onNavigateToTab={setActiveTab} />
            )}

            {user ? (
              <div className="relative">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-850 border border-stone-800 hover:border-amber-500/30 text-xs text-stone-200 transition-all shadow-sm"
                  aria-expanded={userDropdownOpen}
                  aria-label="User account menu"
                >
                  <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-amber-600 to-amber-500 text-stone-950 flex items-center justify-center font-bold text-xs shadow-sm">
                    {user.name.charAt(0)}
                  </div>
                  <span className="max-w-[100px] truncate hidden sm:inline font-medium">{user.name.split(' ')[0]}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
                </button>

                {userDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setUserDropdownOpen(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-stone-900/98 backdrop-blur-xl border border-stone-800 shadow-2xl py-1.5 z-50 text-stone-200 text-xs divide-y divide-stone-800">
                      <div className="px-4 py-2.5">
                        <div className="flex items-center justify-between">
                          <p className="font-semibold text-fg">{user.name}</p>
                          {user.role === 'admin' && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9px] font-bold uppercase">
                              Admin
                            </span>
                          )}
                        </div>
                        <p className="text-stone-400 truncate text-[11px] mt-0.5">{user.email}</p>
                      </div>
                      <div className="py-1">
                        {user.role === 'restaurant_owner' && (
                          <button
                            onClick={() => {
                              handleNavClick('owner');
                              setUserDropdownOpen(false);
                            }}
                            className="w-full text-left px-4 py-2 hover:bg-amber-500/10 flex items-center space-x-2.5 text-amber-400 hover:text-amber-300 transition-colors font-semibold"
                          >
                            <Store className="w-3.5 h-3.5" />
                            <span>Owner Dashboard</span>
                          </button>
                        )}
                        {user.role === 'admin' && (
                          <button
                            onClick={() => {
                              handleNavClick('admin');
                              setUserDropdownOpen(false);
                            }}
                            className="w-full text-left px-4 py-2 hover:bg-amber-500/10 flex items-center space-x-2.5 text-amber-400 hover:text-amber-300 transition-colors font-semibold"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Admin Panel</span>
                          </button>
                        )}
                        <button
                          onClick={() => {
                            handleNavClick('reservations');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 hover:bg-stone-800/80 flex items-center space-x-2.5 text-stone-300 hover:text-fg transition-colors"
                        >
                          <CalendarCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span>My Reservations</span>
                        </button>
                        <button
                          onClick={() => {
                            handleNavClick('plans');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 hover:bg-stone-800/80 flex items-center space-x-2.5 text-stone-300 hover:text-fg transition-colors"
                        >
                          <Users className="w-3.5 h-3.5 text-orange-400" />
                          <span>Group Dining Plans</span>
                        </button>
                        <button
                          onClick={() => {
                            handleNavClick('preferences');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 hover:bg-stone-800/80 flex items-center space-x-2.5 text-stone-300 hover:text-fg transition-colors"
                        >
                          <Sliders className="w-3.5 h-3.5 text-amber-500" />
                          <span>Dining Preferences</span>
                        </button>
                        <button
                          onClick={() => {
                            handleNavClick('favourites');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 hover:bg-stone-800/80 flex items-center space-x-2.5 text-stone-300 hover:text-fg transition-colors"
                        >
                          <Heart className="w-3.5 h-3.5 text-rose-500" />
                          <span>Saved Favourites</span>
                        </button>
                        <button
                          onClick={() => {
                            handleNavClick('history');
                            setUserDropdownOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 hover:bg-stone-800/80 flex items-center space-x-2.5 text-stone-300 hover:text-fg transition-colors"
                        >
                          <History className="w-3.5 h-3.5 text-sky-500" />
                          <span>Search History</span>
                        </button>
                      </div>
                      <div className="py-1">
                        <button
                          onClick={async () => {
                            await logout();
                            setUserDropdownOpen(false);
                            setActiveTab('landing');
                          }}
                          className="w-full text-left px-4 py-2 hover:bg-stone-800/80 flex items-center space-x-2.5 text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => handleNavClick('login')}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-stone-950 font-bold text-xs shadow-md shadow-amber-600/20 transition-all flex items-center space-x-1.5 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5 text-stone-950" />
                  <span>Sign In</span>
                </button>
              </div>
            )}

            {/* Mobile Hamburger Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-xl text-stone-400 hover:text-fg hover:bg-stone-900 border border-stone-800/60"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-stone-950/98 border-b border-stone-800 px-4 pt-3 pb-5 space-y-1.5 animate-fade-in shadow-2xl">
          <button
            onClick={() => {
              onOpenLocationModal();
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-stone-900 border border-stone-800 text-stone-200 text-xs mb-3 cursor-pointer"
          >
            <div className="flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-amber-500" />
              <span>{displayLocation}</span>
              {isLive && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400/50" />
              )}
            </div>
            <span className="text-amber-400 font-semibold">Change</span>
          </button>

          <div className="flex items-center justify-between p-2 px-3 rounded-xl bg-stone-900 border border-stone-800 text-xs mb-3">
            <span className="text-stone-300 font-medium">Theme & Language</span>
            <div className="flex items-center space-x-2">
              <ThemeSwitcher onOpenFullPreferences={() => { setMobileMenuOpen(false); setActiveTab('preferences'); }} />
              <LanguageSwitcher compact />
            </div>
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium ${
                  isActive
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold'
                    : 'text-stone-300 hover:bg-stone-900 hover:text-fg'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  {Icon && <Icon className="w-4 h-4" />}
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-500 text-stone-950 rounded-full">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <button
            onClick={() => handleNavClick('reservations')}
            className={`w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium ${
              activeTab === 'reservations'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold'
                : 'text-stone-300 hover:bg-stone-900'
            }`}
          >
            <CalendarCheck className="w-4 h-4 text-emerald-400" />
            <span>My Table Reservations</span>
          </button>

          <button
            onClick={() => handleNavClick('preferences')}
            className="w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-stone-300 hover:bg-stone-900"
          >
            <Sliders className="w-4 h-4 text-amber-500" />
            <span>Dining Preferences</span>
          </button>

          {user ? (
            <button
              onClick={async () => {
                await logout();
                setMobileMenuOpen(false);
                setActiveTab('landing');
              }}
              className="w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-rose-400 hover:bg-stone-900 cursor-pointer pt-2 border-t border-stone-800/80"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                setActiveTab('login');
              }}
              className="w-full flex items-center space-x-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-amber-400 hover:bg-stone-900 cursor-pointer pt-2 border-t border-stone-800/80"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      )}
    </header>
  );
};
