import React, { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Compass,
  CalendarCheck,
  Heart,
  Users,
  User,
  Sliders,
  LogOut,
  LogIn,
  UserPlus,
  ShieldCheck,
  Store,
  Menu,
  X,
  Search,
  Bell
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useCompare } from '../context/CompareContext.js';
import { LanguageSwitcher } from './LanguageSwitcher.js';
import { ThemeSwitcher } from './ThemeSwitcher.js';
import { NotificationBell } from './NotificationBell.js';
import { HeaderSearchBar } from './HeaderSearchBar.js';
import { Dropdown } from './ui/Dropdown.js';
import { Avatar } from './ui/Avatar.js';
import { Button } from './ui/Button.js';
import { SnapchatStreakBadge } from './SnapchatStreakBadge.js';

export interface HeaderProps {
  onOpenLocationModal: () => void;
  unreadNotificationCount?: number;
  onOpenNotifications?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenLocationModal,
  unreadNotificationCount = 0,
  onOpenNotifications
}) => {
  const { user, logout } = useAuth();
  const { compareList } = useCompare();
  const navigate = useNavigate();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const primaryNavItems = [
    { to: '/explore', label: 'Explore', icon: Compass },
    { to: '/assistant', label: 'AI Assistant', icon: Sparkles, highlight: true },
    { to: '/plans', label: 'Group Plans', icon: Users },
    { to: '/reservations', label: 'Reservations', icon: CalendarCheck },
    { to: '/favourites', label: 'Favourites', icon: Heart }
  ];

  const isOwnerOrStaff = user?.role === 'restaurant_owner' || (user?.managedRestaurantIds && user.managedRestaurantIds.length > 0);
  const isAdmin = user?.role === 'admin';

  const userMenuItems = user
    ? [
        ...(isAdmin
          ? [
              {
                id: 'admin',
                label: 'Admin',
                icon: <ShieldCheck className="w-4 h-4 text-amber-400" />,
                onClick: () => navigate('/admin')
              },
              { id: 'div-admin', label: '', divider: true }
            ]
          : []),
        ...(isOwnerOrStaff && !isAdmin
          ? [
              {
                id: 'owner',
                label: 'Restaurant dashboard',
                icon: <Store className="w-4 h-4 text-emerald-400" />,
                onClick: () => navigate('/owner')
              },
              { id: 'div-owner', label: '', divider: true }
            ]
          : []),
        {
          id: 'profile',
          label: (
            <div className="flex flex-col">
              <span className="font-bold text-[var(--fg)]">{user.name.replace(/\s*\(Scholar\)/g, '').trim()}</span>
              <span className="text-[10px] text-[var(--fg-subtle)] truncate">{user.email}</span>
            </div>
          ),
          icon: <User className="w-4 h-4 text-[var(--accent)]" />,
          onClick: () => navigate('/profile')
        },
        { id: 'div-1', label: '', divider: true },
        {
          id: 'reservations',
          label: 'My Reservations',
          icon: <CalendarCheck className="w-4 h-4" />,
          onClick: () => navigate('/reservations')
        },
        {
          id: 'favourites',
          label: 'Saved Favourites',
          icon: <Heart className="w-4 h-4" />,
          onClick: () => navigate('/favourites')
        },
        {
          id: 'plans',
          label: 'Group Dining Plans',
          icon: <Users className="w-4 h-4" />,
          onClick: () => navigate('/plans')
        },
        {
          id: 'preferences',
          label: 'Dining Preferences',
          icon: <Sliders className="w-4 h-4" />,
          onClick: () => navigate('/profile?section=preferences')
        },
        {
          id: 'settings',
          label: 'Settings',
          icon: <Sliders className="w-4 h-4" />,
          onClick: () => navigate('/profile?section=security')
        },
        { id: 'div-2', label: '', divider: true },
        {
          id: 'logout',
          label: 'Sign Out',
          icon: <LogOut className="w-4 h-4" />,
          danger: true,
          onClick: async () => {
            await logout();
            navigate('/');
          }
        }
      ]
    : [];

  return (
    <header
      className={`sticky top-0 z-40 w-full transition-all duration-200 border-b ${
        isScrolled
          ? 'bg-[var(--surface)]/95 backdrop-blur-xl border-[var(--border)] shadow-[var(--shadow-md)] py-1.5'
          : 'bg-[var(--surface)] border-[var(--border-subtle)] py-2'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main top bar (64px) */}
        <div className="flex items-center justify-between gap-4 h-14 md:h-16">
          {/* Brand Logo */}
          <Link
            to="/"
            className="flex items-center gap-2.5 shrink-0 group select-none focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] rounded-xl"
            aria-label="SmartDine AI Home"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--accent)] to-[var(--accent-hover)] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform duration-200 ring-1 ring-[var(--accent)]/30">
              <Sparkles className="w-5 h-5 text-[var(--accent-fg)]" />
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <div className="flex items-center gap-1.5">
                <span className="font-serif font-bold text-xl tracking-tight text-[var(--fg)] group-hover:text-[var(--accent)] transition-colors">
                  SmartDine
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] font-semibold border border-[var(--accent)]/30">
                  AI
                </span>
              </div>
              <span className="text-[10px] text-[var(--fg-subtle)] tracking-wide font-medium -mt-0.5">
                Verified Dining Intelligence
              </span>
            </div>
          </Link>

          {/* Desktop Search Bar with integrated Location Selector */}
          <div className="hidden md:flex flex-1 justify-center px-4">
            <HeaderSearchBar onOpenLocationModal={onOpenLocationModal} />
          </div>

          {/* Right utility actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Mobile search trigger */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              className="md:hidden p-2 rounded-full text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
              aria-label="Open search"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Snapchat-style dining streak badge */}
            <SnapchatStreakBadge />

            {/* Notification Bell */}
            <NotificationBell
              onNavigateToTab={(tab, params) => {
                if (params?.restaurantId) navigate(`/restaurant/${params.restaurantId}`);
                else if (tab === 'discovery') navigate('/explore');
                else navigate(`/${tab}`);
              }}
            />

            {/* Language & Theme switchers */}
            <div className="hidden sm:flex items-center gap-1">
              <LanguageSwitcher />
              <ThemeSwitcher />
            </div>

            {/* User Avatar Menu or Auth Buttons */}
            {user ? (
              <Dropdown
                align="right"
                trigger={
                  <div className="flex items-center gap-2 p-1 rounded-full hover:bg-[var(--surface-hover)] transition-colors">
                    <Avatar name={user.name} size="sm" status="online" />
                  </div>
                }
                items={userMenuItems}
              />
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/partners"
                  className="hidden md:inline-flex items-center text-xs text-[var(--fg-subtle)] hover:text-[var(--fg)] px-2.5 py-1.5 rounded-lg transition-colors font-medium mr-1"
                >
                  For restaurants
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate('/login')}
                  leftIcon={<LogIn className="w-3.5 h-3.5" />}
                >
                  Log In
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate('/register')}
                  leftIcon={<UserPlus className="w-3.5 h-3.5" />}
                  className="hidden sm:inline-flex"
                >
                  Sign Up
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Primary Desktop Navigation Bar */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 pb-1 text-xs"
        >
          <div className="flex items-center gap-1">
            {primaryNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full font-medium transition-colors select-none ${
                      isActive
                        ? 'bg-[var(--accent)]/15 text-[var(--accent)] font-semibold border border-[var(--accent)]/30'
                        : 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)]'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            {compareList.length > 0 && (
              <Link
                to="/compare"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--surface-hover)] text-[var(--fg)] border border-[var(--border)] hover:border-[var(--accent)] transition-colors"
              >
                <span>Compare Tray</span>
                <span className="w-4 h-4 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] flex items-center justify-center font-bold">
                  {compareList.length}
                </span>
              </Link>
            )}
          </div>
        </nav>
      </div>

      {/* Mobile Full-Screen Search Modal Overlay */}
      {mobileSearchOpen && (
        <div className="fixed inset-0 z-50 bg-[var(--bg)] p-4 flex flex-col md:hidden animate-in fade-in duration-200">
          <div className="flex items-center justify-between mb-4">
            <span className="font-serif font-bold text-base text-[var(--fg)]">Search SmartDine</span>
            <button
              type="button"
              onClick={() => setMobileSearchOpen(false)}
              className="p-2 rounded-full text-[var(--fg-muted)] hover:text-[var(--fg)]"
              aria-label="Close search"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <HeaderSearchBar
            onOpenLocationModal={() => {
              setMobileSearchOpen(false);
              onOpenLocationModal();
            }}
          />
        </div>
      )}
    </header>
  );
};
