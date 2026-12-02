import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Compass, Sparkles, Users, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.js';

export const MobileBottomNav: React.FC = () => {
  const { user } = useAuth();

  const navItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/explore', label: 'Explore', icon: Compass },
    { to: '/assistant', label: 'Assistant', icon: Sparkles, highlight: true },
    { to: '/plans', label: 'Plans', icon: Users },
    { to: user ? '/profile' : '/login', label: user ? 'Profile' : 'Sign In', icon: User }
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--surface)]/95 backdrop-blur-xl border-t border-[var(--border)] px-2 pt-2 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.15)] select-none"
    >
      <div className="grid grid-cols-5 gap-1 items-center max-w-md mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1.5 px-1 min-h-[44px] rounded-xl transition-all duration-150 ${
                  isActive
                    ? 'text-[var(--accent)] font-bold scale-105'
                    : 'text-[var(--fg-subtle)] hover:text-[var(--fg)] font-medium'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className="relative">
                    <Icon className={`w-5 h-5 ${item.highlight && isActive ? 'animate-pulse' : ''}`} />
                    {isActive && (
                      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[var(--accent)]" />
                    )}
                  </div>
                  <span className="text-[10px] mt-1 tracking-tight truncate max-w-full">
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
