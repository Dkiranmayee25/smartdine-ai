import React, { useState, useEffect } from 'react';
import {
  Flame,
  Compass,
  ShieldCheck,
  Award,
  Sparkles,
  MapPin,
  Calendar,
  Clock,
  Coffee,
  Trophy,
  Zap,
  Users,
  Receipt,
  Utensils,
  CheckCircle2,
  Lock,
  Snowflake,
  AlertTriangle,
  RotateCcw,
  ChevronRight
} from 'lucide-react';
import { FoodPassportData, UserBadge, BadgeCategory } from '../types/index.js';
import { api } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.js';
import { SmartDineWrappedModal } from './SmartDineWrappedModal.js';

interface FoodPassportProps {
  initialData?: FoodPassportData;
  onSelectRestaurant?: (restaurantId: string) => void;
}

export const FoodPassport: React.FC<FoodPassportProps> = ({
  initialData,
  onSelectRestaurant
}) => {
  const { t, formatDate } = useLanguage();
  const [data, setData] = useState<FoodPassportData | null>(initialData || null);
  const [loading, setLoading] = useState<boolean>(!initialData);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<BadgeCategory | 'all'>('all');
  const [isWrappedOpen, setIsWrappedOpen] = useState<boolean>(false);

  const fetchPassport = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getFoodPassport();
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Unable to load Food Passport.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!initialData) {
      fetchPassport();
    }
  }, [initialData]);

  if (loading && !data) {
    return (
      <div className="p-8 text-center space-y-4 bg-surface rounded-3xl border border-border shadow-sm">
        <div className="w-10 h-10 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-fg-muted font-medium">Loading your Food Passport...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 text-center space-y-3 bg-surface rounded-3xl border border-border shadow-sm">
        <AlertTriangle className="w-8 h-8 text-accent mx-auto" />
        <p className="text-xs text-rose-500 font-medium">{error || 'Could not load Food Passport'}</p>
        <button
          onClick={fetchPassport}
          className="px-4 py-2 rounded-xl bg-accent text-accent-fg font-bold text-xs shadow-sm hover:bg-accent-hover cursor-pointer"
        >
          {t('common.retry')}
        </button>
      </div>
    );
  }

  const streak = data?.streak || {
    weeklyStreak: 0,
    longestWeeklyStreak: 0,
    explorerStreak: 0,
    longestExplorerStreak: 0,
    monthlyFreezesAvailable: 1,
    freezesUsedThisMonth: 0,
    lastFreezeWeek: undefined
  };
  const badges = Array.isArray(data?.badges) ? data.badges : [];
  const recentVisits = Array.isArray(data?.recentVisits) ? data.recentVisits : [];
  const totalVerifiedVisits = data?.totalVerifiedVisits ?? 0;
  const distinctCuisinesCount = data?.distinctCuisinesCount ?? 0;
  const distinctNeighborhoodsCount = data?.distinctNeighborhoodsCount ?? 0;

  const filteredBadges = selectedCategory === 'all'
    ? badges
    : badges.filter((b) => b?.category === selectedCategory);

  const unlockedCount = badges.filter((b) => b?.isUnlocked).length;

  const getBadgeIcon = (iconName: string) => {
    switch (iconName) {
      case 'Flame': return <Flame className="w-5 h-5 text-orange-500" />;
      case 'MapPin': return <MapPin className="w-5 h-5 text-amber-500" />;
      case 'Compass': return <Compass className="w-5 h-5 text-cyan-500" />;
      case 'Sparkles': return <Sparkles className="w-5 h-5 text-yellow-500" />;
      case 'Users': return <Users className="w-5 h-5 text-blue-500" />;
      case 'Award': return <Award className="w-5 h-5 text-emerald-500" />;
      case 'Receipt': return <Receipt className="w-5 h-5 text-rose-500" />;
      case 'ShieldCheck': return <ShieldCheck className="w-5 h-5 text-lime-600 dark:text-lime-400" />;
      case 'Calendar': return <Calendar className="w-5 h-5 text-amber-500" />;
      case 'Clock': return <Clock className="w-5 h-5 text-purple-500" />;
      case 'Coffee': return <Coffee className="w-5 h-5 text-amber-600" />;
      case 'Trophy': return <Trophy className="w-5 h-5 text-yellow-500" />;
      case 'Zap': return <Zap className="w-5 h-5 text-yellow-600" />;
      default: return <Utensils className="w-5 h-5 text-accent" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Header & Passport Metrics */}
      <div className="relative overflow-hidden rounded-3xl bg-surface border border-border p-6 sm:p-8 shadow-sm">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/15 border border-accent/30 text-accent text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Verified Dining Milestones</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-fg">
              {t('streaks.foodPassport')}
            </h1>
            <p className="text-xs sm:text-sm text-fg-muted max-w-md font-normal leading-relaxed">
              Your verified culinary journey. Earn streaks, collect dining badges, and preserve your dining heritage.
            </p>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-3 gap-3 bg-surface-hover p-3.5 rounded-2xl border border-border text-center shrink-0">
            <div className="p-2">
              <span className="block text-xl font-bold font-mono text-accent">{totalVerifiedVisits}</span>
              <span className="text-xs text-fg-muted font-semibold uppercase tracking-wider">Visits</span>
            </div>
            <div className="p-2 border-x border-border">
              <span className="block text-xl font-bold font-mono text-cyan-600 dark:text-cyan-400">{distinctCuisinesCount}</span>
              <span className="text-xs text-fg-muted font-semibold uppercase tracking-wider">Cuisines</span>
            </div>
            <div className="p-2">
              <span className="block text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">{distinctNeighborhoodsCount}</span>
              <span className="text-xs text-fg-muted font-semibold uppercase tracking-wider">Areas</span>
            </div>
          </div>
        </div>
      </div>

      {/* Wrapped 2026 Celebration Banner */}
      <div
        onClick={() => setIsWrappedOpen(true)}
        className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-amber-600 via-orange-600 to-rose-600 border border-orange-500/40 shadow-md cursor-pointer hover:shadow-lg hover:scale-[1.01] transition-all flex items-center justify-between text-white"
      >
        <div className="flex items-center space-x-3.5">
          <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="font-serif font-extrabold text-base sm:text-lg text-white">
              {t('wrapped.title', { year: new Date().getFullYear() })}
            </h3>
            <p className="text-xs text-white/90 font-medium">
              {t('wrapped.subtitle')}
            </p>
          </div>
        </div>
        <button
          type="button"
          className="px-4 py-2 rounded-xl bg-white text-stone-950 font-bold text-xs shadow-md transition shrink-0 cursor-pointer"
        >
          {t('wrapped.openStory', { year: new Date().getFullYear() })}
        </button>
      </div>

      {/* Streaks Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Weekly Dining Streak Card */}
        <div className="p-5 rounded-3xl bg-surface border border-border space-y-3 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500/20 via-orange-500/20 to-red-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center border border-orange-500/30 text-xl shadow-xs">
                🔥
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-fg text-sm">{t('streaks.weeklyDiningStreak')}</h3>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-orange-500/15 text-orange-500 border border-orange-500/30">
                    Snapchat Streak
                  </span>
                </div>
                <span className="text-xs text-fg-muted font-medium">1 visit every calendar week</span>
              </div>
            </div>
            <div className="inline-flex items-center gap-1 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/20 to-red-500/15 border border-orange-500/30 text-orange-600 dark:text-orange-400 shadow-xs">
              <span className="text-2xl filter drop-shadow-xs">🔥</span>
              <span className="text-2xl font-mono font-black tracking-tight">{streak.weeklyStreak}</span>
            </div>
          </div>

          {/* Freeze Status Pill */}
          <div className="flex items-center justify-between pt-2.5 border-t border-border text-xs">
            <div className="flex items-center space-x-1.5 text-cyan-600 dark:text-cyan-300 font-medium">
              <Snowflake className="w-3.5 h-3.5" />
              <span>
                {streak.monthlyFreezesAvailable > 0
                  ? t('streaks.streakFreezeAvailable')
                  : t('streaks.streakFreezeUsed')}
              </span>
            </div>
            {streak.lastFreezeWeek && (
              <span className="text-xs text-fg-muted font-medium">
                Freeze used ({streak.lastFreezeWeek})
              </span>
            )}
          </div>
        </div>

        {/* Explorer Streak Card */}
        <div className="p-5 rounded-3xl bg-surface border border-border space-y-3 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center border border-cyan-500/30 text-xl shadow-xs">
                🧭
              </div>
              <div>
                <h3 className="font-bold text-fg text-sm">{t('streaks.explorerStreak')}</h3>
                <span className="text-xs text-fg-muted font-medium">Try a new restaurant every 2 weeks</span>
              </div>
            </div>
            <div className="inline-flex items-center gap-1 px-3 py-1.5 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-600 dark:text-cyan-400 shadow-xs">
              <span className="text-xl">🧭</span>
              <span className="text-2xl font-mono font-black tracking-tight">{streak.explorerStreak}</span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2.5 border-t border-border text-xs text-fg-muted">
            <span>Longest streak:</span>
            <span className="font-mono font-bold text-fg">{streak.longestExplorerStreak} new spots</span>
          </div>
        </div>
      </div>

      {/* Badges Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-serif font-bold text-fg flex items-center gap-2">
              <Trophy className="w-5 h-5 text-accent" />
              <span>{t('streaks.badgesTitle')}</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-accent/15 text-accent font-sans border border-accent/30 font-bold">
                {t('streaks.earnedBadges', { count: unlockedCount })} / {badges.length}
              </span>
            </h2>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 text-xs font-semibold">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'explorer', label: 'Explorer' },
                { id: 'social', label: 'Social' },
                { id: 'loyalty', label: 'Taste & Loyalty' },
                { id: 'milestone', label: 'Milestones' }
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition cursor-pointer font-bold ${
                  selectedCategory === cat.id
                    ? 'bg-accent text-accent-fg shadow-sm'
                    : 'bg-surface border border-border text-fg-muted hover:text-fg'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Badges Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredBadges.map((badge) => {
            const progressPercent = Math.min(100, Math.round((badge.currentProgress / badge.targetCount) * 100));
            return (
              <div
                key={badge.badgeId}
                className={`p-4 rounded-2xl border transition-all ${
                  badge.isUnlocked
                    ? 'bg-surface border-accent/40 shadow-sm'
                    : 'bg-surface-hover/70 border-border opacity-85'
                }`}
              >
                <div className="flex items-start space-x-3">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                      badge.isUnlocked
                        ? 'bg-accent/15 border-accent/40 shadow-sm'
                        : 'bg-surface border-border'
                    }`}
                  >
                    {getBadgeIcon(badge.icon)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className="font-bold text-fg text-xs truncate">{badge.name}</h4>
                      {badge.isUnlocked ? (
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Unlocked</span>
                        </span>
                      ) : (
                        <span className="text-xs text-fg-muted font-medium flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>{badge.currentProgress}/{badge.targetCount}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-fg-muted mt-1 line-clamp-2 leading-relaxed font-normal">
                      {badge.description}
                    </p>

                    {/* Progress Bar */}
                    {!badge.isUnlocked && (
                      <div className="mt-2.5">
                        <div className="w-full h-1.5 bg-surface-hover rounded-full overflow-hidden border border-border">
                          <div
                            className="h-full bg-gradient-to-r from-accent to-accent-hover rounded-full transition-all"
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Verified Visits Timeline */}
      <div className="space-y-3 pt-2">
        <h3 className="font-serif font-bold text-base text-fg">
          {t('streaks.recentVisits')} ({recentVisits.length})
        </h3>

        {recentVisits.length === 0 ? (
          <div className="p-8 text-center bg-surface rounded-3xl border border-border text-fg-muted text-xs font-medium">
            No verified dining visits recorded yet. Check in with "I went here" or book a table to begin!
          </div>
        ) : (
          <div className="space-y-2">
            {recentVisits.map((visit) => (
              <div
                key={visit.id}
                onClick={() => onSelectRestaurant?.(visit.restaurantId)}
                className="p-3.5 rounded-2xl bg-surface hover:bg-surface-hover border border-border flex items-center justify-between gap-3 transition cursor-pointer shadow-sm"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-xl bg-accent/15 text-accent flex items-center justify-center border border-accent/25">
                    <Utensils className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-fg text-xs">{visit.restaurantName}</h4>
                    <span className="text-xs text-fg-muted font-medium">
                      {visit.neighborhood} • {visit.cuisine}
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-2 text-right">
                  <span className="text-xs text-fg-muted font-medium">
                    {formatDate(visit.visitedAt, { month: 'short', day: 'numeric' })}
                  </span>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-md">
                    Verified
                  </span>
                  <ChevronRight className="w-4 h-4 text-fg-muted" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {isWrappedOpen && (
        <SmartDineWrappedModal
          isOpen={isWrappedOpen}
          onClose={() => setIsWrappedOpen(false)}
        />
      )}
    </div>
  );
};
