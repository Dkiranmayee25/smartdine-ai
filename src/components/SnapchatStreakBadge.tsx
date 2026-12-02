import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../api/client.js';

interface SnapchatStreakBadgeProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const SnapchatStreakBadge: React.FC<SnapchatStreakBadgeProps> = ({
  className = '',
  size = 'md'
}) => {
  const { user } = useAuth();
  const [streakCount, setStreakCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchStreak = async () => {
    if (!user) {
      setStreakCount(0);
      setLoading(false);
      return;
    }
    try {
      const passport = await api.getFoodPassport();
      if (passport?.streak) {
        setStreakCount(passport.streak.weeklyStreak ?? 0);
      }
    } catch {
      // Keep default 0
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStreak();

    // Listen for real-time streak updates across the application
    const handleUpdate = () => {
      fetchStreak();
    };

    window.addEventListener('smartdine:streak-updated', handleUpdate);
    window.addEventListener('smartdine:visit-verified', handleUpdate);

    return () => {
      window.removeEventListener('smartdine:streak-updated', handleUpdate);
      window.removeEventListener('smartdine:visit-verified', handleUpdate);
    };
  }, [user?.id]);

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-[11px] gap-1',
    md: 'px-2.5 py-1 text-xs gap-1.5',
    lg: 'px-3.5 py-1.5 text-sm gap-2'
  };

  const flameSizes = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base'
  };

  return (
    <Link
      to={user ? '/profile?section=passport' : '/login'}
      className={`inline-flex items-center rounded-full font-bold transition-all duration-200 select-none group cursor-pointer ${
        sizeClasses[size]
      } ${
        streakCount > 0
          ? 'bg-gradient-to-r from-amber-500/15 via-orange-500/20 to-red-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/40 shadow-xs hover:border-orange-500/70 hover:scale-105 active:scale-95'
          : 'bg-[var(--surface-hover)] text-[var(--fg-muted)] border border-[var(--border)] hover:border-orange-500/40 hover:text-orange-500 hover:scale-105 active:scale-95'
      } ${className}`}
      title={
        user
          ? streakCount > 0
            ? `🔥 ${streakCount} week dining streak! Tap to view Food Passport`
            : `🔥 0 streak. Dine out once this week to start your Snapchat-style streak!`
          : 'Sign in to start your weekly dining streak 🔥'
      }
      aria-label={`Snapchat streak: ${streakCount} weeks`}
    >
      <span
        className={`leading-none filter drop-shadow-xs transition-transform duration-200 group-hover:scale-125 ${
          flameSizes[size]
        } ${streakCount > 0 ? 'animate-bounce-subtle' : ''}`}
        role="img"
        aria-label="Flame Streak"
      >
        🔥
      </span>
      <span className="font-mono font-black tracking-tight leading-none">
        {loading ? '-' : streakCount}
      </span>
    </Link>
  );
};
