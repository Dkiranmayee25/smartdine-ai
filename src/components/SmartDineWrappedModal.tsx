import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Share2,
  Copy,
  Download,
  Check,
  Flame,
  Utensils,
  MapPin,
  Compass,
  Trophy,
  Coffee,
  Clock,
  ShieldCheck,
  Pause,
  Play,
  Table,
  Eye,
  Lock
} from 'lucide-react';
import { WrappedCardData } from '../types/index.js';
import { api } from '../api/client.js';
import { useLanguage } from '../context/LanguageContext.js';

interface SmartDineWrappedModalProps {
  isOpen: boolean;
  onClose: () => void;
  year?: number;
  initialReport?: WrappedCardData;
}

export const SmartDineWrappedModal: React.FC<SmartDineWrappedModalProps> = ({
  isOpen,
  onClose,
  year = new Date().getFullYear(),
  initialReport
}) => {
  const { t, formatCurrency } = useLanguage();
  const [report, setReport] = useState<WrappedCardData | null>(initialReport || null);
  const [loading, setLoading] = useState<boolean>(!initialReport);
  const [error, setError] = useState<string | null>(null);

  // Story state
  const [currentSlide, setCurrentSlide] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [showSummaryTable, setShowSummaryTable] = useState<boolean>(false);

  // Sharing states
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const SLIDE_DURATION = 6000; // 6 seconds per card

  // Check prefers-reduced-motion
  const prefersReducedMotion = typeof window !== 'undefined'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;

  const totalSlides = 7;

  const fetchReport = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getWrapped(year);
      setReport(res);
    } catch (err: any) {
      setError(err.message || 'Could not load your SmartDine Wrapped.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && !initialReport) {
      fetchReport();
    }
  }, [isOpen, year, initialReport]);

  const handleNext = useCallback(() => {
    setProgress(0);
    setCurrentSlide((prev) => (prev < totalSlides - 1 ? prev + 1 : prev));
  }, [totalSlides]);

  const handlePrev = useCallback(() => {
    setProgress(0);
    setCurrentSlide((prev) => (prev > 0 ? prev - 1 : 0));
  }, []);

  // Story auto-advance timer (disabled if paused or prefers reduced motion)
  useEffect(() => {
    if (!isOpen || !report || !report.eligible || isPaused || prefersReducedMotion) return;

    const interval = 50; // update progress every 50ms
    const step = (interval / SLIDE_DURATION) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          handleNext();
          return 0;
        }
        return prev + step;
      });
    }, interval);

    return () => clearInterval(timer);
  }, [isOpen, report, currentSlide, isPaused, prefersReducedMotion, handleNext]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') handleNext();
      else if (e.key === 'ArrowLeft') handlePrev();
      else if (e.key === 'Escape') onClose();
      else if (e.key === ' ') {
        e.preventDefault();
        setIsPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleNext, handlePrev, onClose]);

  if (!isOpen) return null;

  // Share handlers
  const handleToggleShare = async () => {
    if (!report) return;
    setShareLoading(true);
    try {
      if (report.isPublic && report.shareToken) {
        await api.revokeWrappedShare(year);
        setReport({ ...report, isPublic: false, shareToken: undefined });
        setShareUrl(null);
      } else {
        const res = await api.shareWrapped(year);
        const fullUrl = `${window.location.origin}/wrapped/share/${res.token}`;
        setReport({ ...report, isPublic: true, shareToken: res.token });
        setShareUrl(fullUrl);
        navigator.clipboard.writeText(fullUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      }
    } catch (err: any) {
      alert(err.message || 'Share operation failed.');
    } finally {
      setShareLoading(false);
    }
  };

  const handleCopyLink = () => {
    if (shareUrl) {
      navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleShareWhatsApp = () => {
    if (!report) return;
    const text = encodeURIComponent(
      `✨ Check out my ${year} SmartDine Wrapped! I enjoyed ${report.totalMealsOut} dining adventures and unlocked "${report.personality.title}"! 🍽️`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-lg">
      <div className="relative w-full max-w-md h-[680px] max-h-[95vh] bg-stone-950 border border-stone-850 rounded-3xl shadow-2xl overflow-hidden flex flex-col select-none">
        {/* Loading state */}
        {loading && (
          <div className="m-auto text-center space-y-3 p-6">
            <div className="w-12 h-12 border-3 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-sm font-semibold text-stone-300">Generating your {year} Wrapped story...</p>
          </div>
        )}

        {/* Error or Ineligible state */}
        {!loading && report && !report.eligible && (
          <div className="m-auto text-center p-8 space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-amber-500/10 text-amber-400 mx-auto flex items-center justify-center border border-amber-500/20">
              <Sparkles className="w-8 h-8 text-amber-400" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-serif font-bold text-white">
                {t('wrapped.title', { year })}
              </h2>
              <p className="text-xs text-stone-400 max-w-xs mx-auto font-light">
                {t('wrapped.eligibilityNote', { year })}
              </p>
              <div className="pt-2">
                <span className="px-3 py-1 rounded-full bg-stone-900 border border-stone-800 text-xs font-mono font-bold text-amber-400">
                  {report.currentVisits} / {report.requiredVisits} Verified Visits
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="px-6 py-2 rounded-xl bg-amber-500 text-stone-950 font-bold text-xs"
            >
              {t('common.close')}
            </button>
          </div>
        )}

        {/* Story Active Flow */}
        {!loading && report && report.eligible && (
          <>
            {/* Top Progress Segment Bars */}
            <div className="absolute top-3 left-3 right-3 z-30 flex items-center space-x-1.5 pointer-events-none">
              {Array.from({ length: totalSlides }).map((_, idx) => {
                let fill = 0;
                if (idx < currentSlide) fill = 100;
                else if (idx === currentSlide) fill = progress;
                return (
                  <div key={idx} className="flex-1 h-1 bg-white/20 rounded-full overflow-hidden backdrop-blur-sm">
                    <div
                      className="h-full bg-white transition-all duration-75"
                      style={{ width: `${fill}%` }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Top Overlay Controls */}
            <div className="absolute top-6 left-4 right-4 z-30 flex items-center justify-between text-white/80">
              <span className="text-[11px] font-bold tracking-widest uppercase opacity-75">
                SmartDine • {year}
              </span>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowSummaryTable((prev) => !prev)}
                  className="p-1.5 rounded-full bg-black/40 hover:bg-black/70 backdrop-blur-md transition"
                  title="Toggle accessible summary table"
                >
                  <Table className="w-3.5 h-3.5 text-white" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsPaused((prev) => !prev)}
                  className="p-1.5 rounded-full bg-black/40 hover:bg-black/70 backdrop-blur-md transition"
                  title={isPaused ? 'Resume Story' : 'Pause Story'}
                >
                  {isPaused ? <Play className="w-3.5 h-3.5 text-white" /> : <Pause className="w-3.5 h-3.5 text-white" />}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-full bg-black/40 hover:bg-black/70 backdrop-blur-md transition"
                >
                  <X className="w-4 h-4 text-white" />
                </button>
              </div>
            </div>

            {/* Tap Zones for Navigation */}
            <div
              className="absolute inset-y-16 left-0 w-1/3 z-20 cursor-pointer"
              onClick={handlePrev}
              onPointerDown={() => setIsPaused(true)}
              onPointerUp={() => setIsPaused(false)}
            />
            <div
              className="absolute inset-y-16 right-0 w-1/3 z-20 cursor-pointer"
              onClick={handleNext}
              onPointerDown={() => setIsPaused(true)}
              onPointerUp={() => setIsPaused(false)}
            />

            {/* Main Story Content Slide */}
            <div className="relative flex-1 flex flex-col justify-between p-6 sm:p-8 pt-16 z-10 overflow-hidden">
              {showSummaryTable ? (
                /* Accessible Summary Table Alternative */
                <div className="my-auto space-y-4 bg-stone-900/90 p-5 rounded-2xl border border-stone-800 text-xs">
                  <h3 className="font-bold text-white text-sm">Your {year} Dining Summary</h3>
                  <table className="w-full text-left">
                    <tbody>
                      <tr className="border-b border-stone-800 py-1.5">
                        <td className="text-stone-400 py-1.5">Total Visits</td>
                        <td className="text-white font-mono font-bold text-right">{report.totalMealsOut}</td>
                      </tr>
                      <tr className="border-b border-stone-800 py-1.5">
                        <td className="text-stone-400 py-1.5">Estimated Spend</td>
                        <td className="text-amber-400 font-mono font-bold text-right">{formatCurrency(report.estimatedTotalSpend)}</td>
                      </tr>
                      <tr className="border-b border-stone-800 py-1.5">
                        <td className="text-stone-400 py-1.5">Longest Streak</td>
                        <td className="text-orange-400 font-mono font-bold text-right">{report.longestStreakWeeks} weeks</td>
                      </tr>
                      <tr className="border-b border-stone-800 py-1.5">
                        <td className="text-stone-400 py-1.5">Personality</td>
                        <td className="text-cyan-400 font-bold text-right">{report.personality.title}</td>
                      </tr>
                      <tr className="py-1.5">
                        <td className="text-stone-400 py-1.5">Favorite Spot</td>
                        <td className="text-white font-bold text-right">{report.favoriteSpot?.name || 'N/A'}</td>
                      </tr>
                    </tbody>
                  </table>
                  <button
                    onClick={() => setShowSummaryTable(false)}
                    className="w-full py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl font-bold transition"
                  >
                    Return to Story Flow
                  </button>
                </div>
              ) : currentSlide === 0 ? (
                /* Slide 1: Intro */
                <div className="my-auto text-center space-y-6">
                  <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Annual Dining Story</span>
                  </div>
                  <h2 className="text-4xl sm:text-5xl font-serif font-extrabold text-transparent bg-clip-text bg-gradient-to-br from-amber-200 via-amber-400 to-orange-500 leading-tight">
                    {year}: The Year on Your Plate
                  </h2>
                  <p className="text-sm text-stone-300 font-light max-w-xs mx-auto">
                    A celebration of your culinary discoveries, favorite tables, and shared bites.
                  </p>
                  <div className="pt-4">
                    <span className="text-[11px] text-stone-400 font-mono">Tap right to begin →</span>
                  </div>
                </div>
              ) : currentSlide === 1 ? (
                /* Slide 2: The Big Numbers */
                <div className="my-auto space-y-6">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">The Big Numbers</span>
                  <h3 className="text-2xl font-serif font-bold text-white">You lived deliciously in {year}</h3>
                  <div className="space-y-3">
                    <div className="p-4 rounded-2xl bg-stone-900/80 border border-stone-800 flex items-center justify-between">
                      <span className="text-stone-400 text-xs">Meals Eaten Out</span>
                      <span className="text-2xl font-mono font-extrabold text-amber-400">{report.totalMealsOut}</span>
                    </div>
                    <div className="p-4 rounded-2xl bg-stone-900/80 border border-stone-800 flex items-center justify-between">
                      <span className="text-stone-400 text-xs">Est. Dining Total</span>
                      <span className="text-2xl font-mono font-extrabold text-emerald-400">{formatCurrency(report.estimatedTotalSpend)}</span>
                    </div>
                    <div className="p-4 rounded-2xl bg-stone-900/80 border border-stone-800 flex items-center justify-between">
                      <span className="text-stone-400 text-xs">Longest Streak</span>
                      <span className="text-2xl font-mono font-extrabold text-orange-400">{report.longestStreakWeeks} wks</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-stone-400 text-center">
                    Most active on <span className="text-white font-bold">{report.mostActiveDayOfWeek}s</span> in <span className="text-white font-bold">{report.mostActiveMonth}</span>.
                  </p>
                </div>
              ) : currentSlide === 2 ? (
                /* Slide 3: Top Cuisines */
                <div className="my-auto space-y-5">
                  <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">Flavor Profile</span>
                  <h3 className="text-2xl font-serif font-bold text-white">Your Cuisines of the Year</h3>
                  <div className="space-y-3">
                    {report.topCuisines.map((c, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-stone-200">{c.cuisine}</span>
                          <span className="text-cyan-400 font-mono">{c.percentage}%</span>
                        </div>
                        <div className="w-full h-2 bg-stone-900 rounded-full overflow-hidden border border-stone-800">
                          <div
                            className="h-full bg-gradient-to-r from-cyan-600 to-amber-400 rounded-full"
                            style={{ width: `${c.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="p-3 rounded-xl bg-cyan-950/40 border border-cyan-800/40 text-cyan-200 text-xs text-center">
                    ✨ {report.cityPercentileHeadline}
                  </div>
                </div>
              ) : currentSlide === 3 ? (
                /* Slide 4: Favorite Venue */
                <div className="my-auto space-y-5 text-center">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Your Go-To Spot</span>
                  {report.favoriteSpot ? (
                    <div className="p-5 rounded-3xl bg-stone-900/90 border border-stone-800 space-y-4">
                      {report.favoriteSpot.photo ? (
                        <img
                          src={report.favoriteSpot.photo}
                          alt={report.favoriteSpot.name}
                          className="w-full h-36 object-cover rounded-2xl"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-400 mx-auto flex items-center justify-center">
                          <Utensils className="w-8 h-8" />
                        </div>
                      )}
                      <div>
                        <span className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 font-bold text-[11px] border border-amber-500/40 inline-block mb-1">
                          👑 {report.favoriteSpot.superlative}
                        </span>
                        <h4 className="text-xl font-serif font-bold text-white">{report.favoriteSpot.name}</h4>
                        <p className="text-xs text-stone-400 mt-1">
                          Visited {report.favoriteSpot.visitCount} times in {year}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-stone-400">You spread the love across many great spots!</p>
                  )}
                </div>
              ) : currentSlide === 4 ? (
                /* Slide 5: Dining Personality */
                <div className="my-auto text-center space-y-5">
                  <span className="text-xs font-bold uppercase tracking-wider text-purple-400">Culinary DNA</span>
                  <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-purple-500/20 to-amber-500/20 border border-purple-500/40 text-purple-300 mx-auto flex items-center justify-center shadow-lg">
                    <Sparkles className="w-10 h-10" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-serif font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-purple-300 via-amber-200 to-orange-400">
                      {report.personality.title}
                    </h3>
                    <p className="text-xs text-stone-300 mt-2 max-w-xs mx-auto leading-relaxed">
                      {report.personality.description}
                    </p>
                  </div>
                </div>
              ) : currentSlide === 5 ? (
                /* Slide 6: Badges & Milestones */
                <div className="my-auto space-y-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Achievements</span>
                  <h3 className="text-2xl font-serif font-bold text-white">
                    {report.badgesUnlockedCount} Badges Unlocked
                  </h3>
                  <div className="grid grid-cols-2 gap-2.5">
                    {report.badgesUnlocked.map((b) => (
                      <div
                        key={b.badgeId}
                        className="p-3 rounded-2xl bg-stone-900/80 border border-stone-800 flex items-center space-x-2.5"
                      >
                        <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="text-xs font-bold text-stone-200 truncate">{b.name}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-stone-400 text-center pt-2">
                    Level up your Food Passport in the new year!
                  </p>
                </div>
              ) : (
                /* Slide 7: Outro & Share */
                <div className="my-auto text-center space-y-5">
                  <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                    <span>Here's to {year + 1}!</span>
                  </div>
                  <h3 className="text-3xl font-serif font-extrabold text-white">Share Your Dining Story</h3>
                  <p className="text-xs text-stone-400 max-w-xs mx-auto">
                    Show friends your culinary year on SmartDine.
                  </p>

                  <div className="space-y-2 pt-2">
                    <button
                      type="button"
                      onClick={handleShareWhatsApp}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center space-x-2 shadow-lg shadow-emerald-900/30 transition cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Share on WhatsApp</span>
                    </button>

                    <button
                      type="button"
                      disabled={shareLoading}
                      onClick={handleToggleShare}
                      className="w-full py-2.5 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-300 border border-stone-800 font-bold text-xs flex items-center justify-center space-x-2 transition cursor-pointer"
                    >
                      {report.isPublic ? <Lock className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      <span>{report.isPublic ? 'Revoke Public Link' : 'Create Public Share Link'}</span>
                    </button>

                    {report.isPublic && (
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="w-full py-2 px-4 rounded-xl bg-stone-900/80 hover:bg-stone-800 text-stone-300 border border-stone-800 font-medium text-xs flex items-center justify-center space-x-2 transition cursor-pointer"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedLink ? 'Link Copied!' : 'Copy Shareable Link'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Navigation Chevrons */}
            <div className="p-4 border-t border-stone-900 flex items-center justify-between text-xs text-stone-400 z-30">
              <button
                type="button"
                onClick={handlePrev}
                disabled={currentSlide === 0}
                className="flex items-center space-x-1 p-1 hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prev</span>
              </button>

              <span className="font-mono text-[11px] text-stone-500">
                {currentSlide + 1} / {totalSlides}
              </span>

              <button
                type="button"
                onClick={handleNext}
                disabled={currentSlide === totalSlides - 1}
                className="flex items-center space-x-1 p-1 hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
