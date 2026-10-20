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
  User as UserIcon,
  LogOut,
  LogIn,
  Menu,
  X,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';
import { useCompare } from '../context/CompareContext.js';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  currentLocationLabel: string;
  onOpenLocationModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentLocationLabel,
  onOpenLocationModal
}) => {
  const { user, logout, guestLogin } = useAuth();
  const { compareList } = useCompare();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const navItems = [
    { id: 'landing', label: 'Home', icon: null },
    { id: 'discovery', label: 'Discover', icon: Compass },
    { id: 'ai-assistant', label: 'AI RAG Assistant', icon: Sparkles, highlight: true },
    { id: 'compare', label: 'Compare', icon: Scale, badge: compareList.length },
    { id: 'favourites', label: 'Favourites', icon: Heart },
    { id: 'history', label: 'History', icon: History },
    { id: 'evaluation', label: 'Academic Evaluation', icon: Award }
  ];

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-stone-900/95 backdrop-blur-md border-b border-stone-800 text-stone-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div
            onClick={() => handleNavClick('landing')}
            className="flex items-center space-x-3 cursor-pointer group select-none"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-600 to-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/20 group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="font-serif font-bold text-xl tracking-tight text-white">SmartDine</span>
              </div>
              <p className="text-[10px] text-stone-400 -mt-0.5 font-sans">Location-Aware & Grounded</p>
            </div>
          </div>

          <button
            onClick={onOpenLocationModal}
            className="hidden md:flex items-center space-x-2 px-3 py-1.5 rounded-full bg-stone-800/80 hover:bg-stone-800 border border-stone-700/60 text-xs font-medium text-stone-200 hover:text-amber-400 transition-colors shadow-sm"
            title="Change Dining Location"
          >
            <MapPin className="w-3.5 h-3.5 text-amber-500" />
            <span className="max-w-[140px] truncate">{currentLocationLabel || 'Bengaluru, India'}</span>
            <span className="text-[10px] text-stone-400 underline">Change</span>
          </button>

          <nav className="hidden lg:flex items-center space-x-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`relative flex items-center space-x-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30 font-semibold'
                      : item.highlight
                      ? 'text-amber-400 hover:text-amber-300 hover:bg-amber-500/10'
                      : 'text-stone-300 hover:text-white hover:bg-stone-800'
                  }`}
                >
                  {Icon && <Icon className="w-4 h-4" />}
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="ml-1 px-1.5 py-0.2 text-[10px] font-bold bg-amber-400 text-stone-900 rounded-full">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center space-x-3">
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-750 border border-stone-700 text-xs text-stone-200 transition-colors"
                >
                  <div className="w-6 h-6 rounded-full bg-amber-600/30 text-amber-400 flex items-center justify-center font-bold text-xs">
                    {user.name.charAt(0)}
                  </div>
                  <span className="max-w-[100px] truncate hidden sm:inline">{user.name.split(' ')[0]}</span>
                </button>

                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl bg-stone-900 border border-stone-800 shadow-2xl py-1 z-50 text-stone-200 text-xs">
                    <div className="px-4 py-2 border-b border-stone-800">
                      <p className="font-semibold text-stone-100">{user.name}</p>
                      <p className="text-stone-400 truncate text-[11px]">{user.email}</p>
                    </div>
                    <button
                      onClick={() => {
                        handleNavClick('preferences');
                        setUserDropdownOpen(false);
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-stone-800 flex items-center space-x-2 text-stone-300 hover:text-white"
                    >
                      <Sliders className="w-4 h-4 text-amber-500" />
                      <span>Dining Preferences</span>
                    </button>
                    <button
                      onClick={() => {
                        handleNavClick('favourites');
                        setUserDropdownOpen(false);
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-stone-800 flex items-center space-x-2 text-stone-300 hover:text-white"
                    >
                      <Heart className="w-4 h-4 text-rose-500" />
                      <span>Saved Favourites</span>
                    </button>
                    <button
                      onClick={() => {
                        handleNavClick('history');
                        setUserDropdownOpen(false);
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-stone-800 flex items-center space-x-2 text-stone-300 hover:text-white"
                    >
                      <History className="w-4 h-4 text-sky-500" />
                      <span>Search History</span>
                    </button>
                    <div className="border-t border-stone-800 my-1"></div>
                    <button
                      onClick={() => {
                        logout();
                        setUserDropdownOpen(false);
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-stone-800 flex items-center space-x-2 text-rose-400 hover:text-rose-300"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <button
                  onClick={guestLogin}
                  className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium border border-stone-700 transition-colors hidden sm:inline-flex items-center space-x-1"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Demo Mode</span>
                </button>
                <button
                  onClick={() => handleNavClick('login')}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow-sm transition-colors flex items-center space-x-1"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
              </div>
            )}

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-stone-900 border-b border-stone-800 px-4 pt-2 pb-4 space-y-1">
          <button
            onClick={() => {
              onOpenLocationModal();
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center justify-between p-2.5 rounded-lg bg-stone-800 text-stone-200 text-xs mb-2"
          >
            <div className="flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-amber-500" />
              <span>{currentLocationLabel || 'Bengaluru, India'}</span>
            </div>
            <span className="text-amber-400 font-medium">Change Location</span>
          </button>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
                  isActive
                    ? 'bg-amber-600 text-white'
                    : 'text-stone-300 hover:bg-stone-800 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-2">
                  {Icon && <Icon className="w-4 h-4" />}
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="px-2 py-0.5 text-xs font-bold bg-amber-400 text-stone-900 rounded-full">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <button
            onClick={() => handleNavClick('preferences')}
            className="w-full flex items-center space-x-2 px-3 py-2.5 rounded-lg text-sm font-medium text-stone-300 hover:bg-stone-800"
          >
            <Sliders className="w-4 h-4 text-amber-500" />
            <span>Dining Preferences</span>
          </button>
        </div>
      )}
    </header>
  );
};
