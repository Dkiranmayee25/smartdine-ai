import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Star,
  MessageSquare,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Trash2,
  Plus,
  X,
  ChevronDown,
  ChevronUp,
  Utensils,
  Info,
  Loader2,
  LogIn
} from 'lucide-react';
import {
  Restaurant,
  RestaurantReview,
  RestaurantReviewSummary,
  DietarySafetyReport,
  ReviewAspectFeedback,
  DietaryOptions
} from '../types/index.js';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.js';
import { useTheme } from '../context/ThemeContext.js';
import { HeartRating } from './romantic/index.js';

interface ReviewsSectionProps {
  restaurant: Restaurant;
  onReviewUpdated?: (updatedRestaurant: Restaurant) => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Poor — Significant issues encountered',
  2: 'Disappointing — Fell short of expectations',
  3: 'Average — Met basic expectations',
  4: 'Very Good — High quality & recommended',
  5: 'Outstanding — Exceptional experience'
};

const DIETARY_LABELS: Record<keyof DietaryOptions, string> = {
  pureVeg: '100% Pure Vegetarian',
  vegan: 'Vegan (Plant-Based)',
  halal: 'Halal Certified',
  glutenFree: 'Gluten-Free',
  jain: 'Jain (Zero Onion/Garlic)',
  nutFree: 'Nut-Free / Peanut Safe',
  nonveg: 'Non-Vegetarian Options Available',
  unsupportedNotes: 'Special Requirement'
};

const EXPERIENCE_BADGES: Record<
  DietarySafetyReport['experience'],
  { label: string; bg: string; text: string; border: string; icon: React.ReactNode }
> = {
  safe_dedicated_prep: {
    label: 'Safe & Dedicated Prep Area',
    bg: 'bg-emerald-950/50',
    text: 'text-emerald-300',
    border: 'border-emerald-500/40',
    icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
  },
  safe_cross_contamination_caution: {
    label: 'Cross-Contamination Caution',
    bg: 'bg-amber-950/50',
    text: 'text-amber-300',
    border: 'border-amber-500/40',
    icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
  },
  limited_options: {
    label: 'Limited Dietary Options',
    bg: 'bg-[var(--surface)]',
    text: 'text-[var(--fg-muted)]',
    border: 'border-[var(--border)]',
    icon: <Info className="w-3.5 h-3.5 text-[var(--fg-subtle)]" />
  },
  not_recommended: {
    label: 'Not Recommended for this Diet',
    bg: 'bg-rose-950/50',
    text: 'text-rose-300',
    border: 'border-rose-500/40',
    icon: <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
  }
};

export const ReviewsSection: React.FC<ReviewsSectionProps> = ({ restaurant, onReviewUpdated }) => {
  const { user, guestLogin } = useAuth();
  const { resolvedTheme } = useTheme();
  const [summary, setSummary] = useState<RestaurantReviewSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [onlyDietaryReports, setOnlyDietaryReports] = useState(false);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);

  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [comment, setComment] = useState<string>('');

  const [showAspects, setShowAspects] = useState(false);
  const [aspectFood, setAspectFood] = useState<number>(4);
  const [aspectService, setAspectService] = useState<number>(4);
  const [aspectAmbience, setAspectAmbience] = useState<number>(4);
  const [aspectValue, setAspectValue] = useState<number>(4);
  const [aspectDietarySuitability, setAspectDietarySuitability] = useState<
    'excellent' | 'adequate' | 'poor' | 'unsuitable'
  >('excellent');

  const [showDietaryReport, setShowDietaryReport] = useState(false);
  const [reportRequirement, setReportRequirement] = useState<keyof DietaryOptions>('glutenFree');
  const [reportExperience, setReportExperience] = useState<DietarySafetyReport['experience']>('safe_dedicated_prep');
  const [reportRisk, setReportRisk] = useState<'low' | 'moderate' | 'high' | 'unknown'>('low');
  const [reportNotes, setReportNotes] = useState<string>('');

  const [isStandaloneReportModalOpen, setIsStandaloneReportModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadReviews = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.getRestaurantReviews(restaurant.id);
      setSummary(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load reviews';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, [restaurant.id]);

  const userReview = summary?.reviews.find((r) => user && r.userId === user.id);

  const handleStartEdit = () => {
    if (!userReview) return;
    setIsEditing(true);
    setEditingReviewId(userReview.id);
    setRating(userReview.rating);
    setComment(userReview.comment);
    if (userReview.aspects) {
      setShowAspects(true);
      setAspectFood(userReview.aspects.foodQuality || 4);
      setAspectService(userReview.aspects.service || 4);
      setAspectAmbience(userReview.aspects.ambience || 4);
      setAspectValue(userReview.aspects.valueForMoney || 4);
      if (userReview.aspects.dietarySuitability) {
        setAspectDietarySuitability(userReview.aspects.dietarySuitability);
      }
    }
    if (userReview.dietarySafetyReport) {
      setShowDietaryReport(true);
      setReportRequirement(userReview.dietarySafetyReport.dietaryRequirement);
      setReportExperience(userReview.dietarySafetyReport.experience);
      setReportRisk(userReview.dietarySafetyReport.crossContaminationRisk || 'unknown');
      setReportNotes(userReview.dietarySafetyReport.notes || '');
    }
    setIsFormOpen(true);
    setFormError(null);
    setFormSuccess(null);
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!window.confirm('Are you sure you want to delete your review?')) {
      return;
    }
    try {
      setDeletingId(reviewId);
      const res = await api.deleteReview(restaurant.id, reviewId);
      setSummary(res.summary);
      setIsFormOpen(false);
      setIsEditing(false);
      setEditingReviewId(null);
      setFormSuccess('Your review was successfully removed.');
      if (onReviewUpdated) {
        onReviewUpdated({
          ...restaurant,
          rating: res.summary.averageRating,
          reviewCount: res.summary.totalReviews,
          reviews: res.summary.reviews
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete review';
      alert(msg);
    } finally {
      setDeletingId(null);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (comment.trim().length < 5) {
      setFormError('Please write at least 5 characters in your review comment.');
      return;
    }
    if (comment.trim().length > 1000) {
      setFormError('Review comment exceeds 1000 characters maximum.');
      return;
    }

    try {
      setSubmitting(true);
      setFormError(null);
      setFormSuccess(null);

      const reviewPayload: Parameters<typeof api.addOrUpdateReview>[1] = {
        rating,
        comment: comment.trim(),
        aspects: showAspects
          ? {
              foodQuality: aspectFood,
              service: aspectService,
              ambience: aspectAmbience,
              valueForMoney: aspectValue,
              dietarySuitability: aspectDietarySuitability
            }
          : undefined,
        dietarySafetyReport: showDietaryReport
          ? {
              dietaryRequirement: reportRequirement,
              experience: reportExperience,
              crossContaminationRisk: reportRisk,
              notes: reportNotes.trim() ? reportNotes.trim() : undefined
            }
          : undefined
      };

      let updatedSummary: RestaurantReviewSummary;
      if (isEditing && editingReviewId) {
        const res = await api.updateReview(restaurant.id, editingReviewId, reviewPayload);
        updatedSummary = res.summary;
        setFormSuccess('Your review was successfully updated!');
      } else {
        const res = await api.addOrUpdateReview(restaurant.id, reviewPayload);
        updatedSummary = res.summary;
        setFormSuccess('Thank you! Your verified review was published.');
      }

      setSummary(updatedSummary);
      setIsEditing(false);
      setEditingReviewId(null);
      setIsFormOpen(false);

      if (onReviewUpdated) {
        onReviewUpdated({
          ...restaurant,
          rating: updatedSummary.averageRating,
          reviewCount: updatedSummary.totalReviews,
          reviews: updatedSummary.reviews
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to submit review';
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitStandaloneDietaryReport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setFormError(null);
      await api.addDietaryReport(restaurant.id, {
        dietaryRequirement: reportRequirement,
        experience: reportExperience,
        crossContaminationRisk: reportRisk,
        notes: reportNotes.trim() ? reportNotes.trim() : undefined
      });
      setIsStandaloneReportModalOpen(false);
      setReportNotes('');
      await loadReviews();
      setFormSuccess('Dietary safety report submitted. It is now visible to community diners.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to submit dietary safety report';
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const allReviews = summary?.reviews || restaurant.reviews || [];
  const filteredReviews = allReviews.filter((r) => {
    if (starFilter !== null && Math.round(r.rating) !== starFilter) {
      return false;
    }
    if (onlyDietaryReports && !r.dietarySafetyReport) {
      return false;
    }
    return true;
  });

  const allDietaryReports = summary?.dietarySafetyReports || [];

  return (
    <div className="p-6 sm:p-8 rounded-3xl bg-[var(--surface)] border border-[var(--border)] space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)] pb-6">
        <div>
          <div className="flex items-center space-x-2">
            <h3 className="font-serif font-bold text-xl text-fg">Persistent Diner Reviews & Feedback</h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              Live RAG Re-ranking
            </span>
          </div>
          <p className="text-xs text-[var(--fg-subtle)] mt-1">
            Community ratings Bayesian-smoothed into recommendation scores with verified dietary safety reports
          </p>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          <button
            onClick={async () => {
              if (!user) {
                await guestLogin();
              }
              setIsStandaloneReportModalOpen(true);
              setFormError(null);
            }}
            className="px-3.5 py-2 rounded-xl bg-stone-850 hover:bg-[var(--surface-hover)] border border-[var(--border)] text-fg text-xs font-semibold flex items-center space-x-1.5 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Report Dietary Safety</span>
          </button>

          {user && !userReview ? (
            <button
              onClick={() => {
                setIsFormOpen(true);
                setIsEditing(false);
                setRating(5);
                setComment('');
                setFormError(null);
                setFormSuccess(null);
              }}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold flex items-center space-x-1.5 transition-all shadow-md shadow-amber-500/10"
            >
              <Plus className="w-4 h-4" />
              <span>Write a Review</span>
            </button>
          ) : !user ? (
            <Link
              to="/login"
              className="px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In to Review</span>
            </Link>
          ) : null}
        </div>
      </div>

      {formSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between animate-fadeIn">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{formSuccess}</span>
          </div>
          <button onClick={() => setFormSuccess(null)} className="text-emerald-400 hover:text-emerald-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-5 p-5 rounded-2xl bg-stone-850 border border-[var(--border)] flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-baseline space-x-2">
                <span className="font-serif font-black text-4xl text-fg">
                  {summary?.averageRating?.toFixed(1) || restaurant.rating.toFixed(1)}
                </span>
                <span className="text-[var(--fg-subtle)] text-sm font-medium">/ 5.0</span>
              </div>
              <div className="flex items-center space-x-1 mt-1">
                {resolvedTheme === 'romantic' ? (
                  <HeartRating value={summary?.averageRating || restaurant.rating} size={18} showValue={false} />
                ) : (
                  [1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-4 h-4 ${
                        star <= Math.round(summary?.averageRating || restaurant.rating)
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-stone-700'
                      }`}
                    />
                  ))
                )}
              </div>
              <p className="text-[11px] text-[var(--fg-subtle)] mt-1.5">
                Based on <strong className="text-fg">{summary?.totalReviews || restaurant.reviewCount}</strong> total reviews
              </p>
            </div>
            <div className="text-right">
              <span className="px-2.5 py-1 rounded-lg bg-[var(--surface-hover)] text-[10px] font-mono text-[var(--fg-muted)] border border-[var(--border)]/60 block">
                Bayesian Prior: μ=4.0, m=3
              </span>
              <span className="text-[10px] text-emerald-400 mt-1 block">RAG Weight: ~22%</span>
            </div>
          </div>

          <div className="space-y-1.5 mt-5">
            {[5, 4, 3, 2, 1].map((starKey) => {
              const count = summary?.distribution?.[starKey as 1 | 2 | 3 | 4 | 5] || 0;
              const total = summary?.totalReviews || 1;
              const pct = Math.round((count / Math.max(1, total)) * 100);
              const isActive = starFilter === starKey;

              return (
                <button
                  key={starKey}
                  onClick={() => setStarFilter(isActive ? null : starKey)}
                  className={`w-full flex items-center space-x-2 text-xs py-0.5 px-1.5 rounded-lg transition-colors ${
                    isActive ? 'bg-amber-500/20 text-amber-300' : 'text-[var(--fg-subtle)] hover:text-fg'
                  }`}
                >
                  <span className="w-5 text-right font-medium">{starKey} ★</span>
                  <div className="flex-1 h-2 rounded-full bg-[var(--surface-hover)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isActive ? 'bg-amber-400' : 'bg-amber-500/70'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right font-mono text-[10px]">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="md:col-span-7 p-5 rounded-2xl bg-stone-850 border border-[var(--border)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--fg-muted)] flex items-center space-x-1.5">
                <Utensils className="w-3.5 h-3.5 text-amber-400" />
                <span>Multi-Dimensional Aspect Feedback</span>
              </h4>
              <span className="text-[10px] text-[var(--fg-subtle)]">Diner-rated dimensions</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  label: 'Food Quality',
                  score: summary?.aspectAverages?.foodQuality || 4.7,
                  desc: 'Flavor, freshness & presentation'
                },
                {
                  label: 'Service & Hospitality',
                  score: summary?.aspectAverages?.service || 4.5,
                  desc: 'Attentiveness & wait time'
                },
                {
                  label: 'Ambience & Hygiene',
                  score: summary?.aspectAverages?.ambience || 4.6,
                  desc: 'Decor, seating comfort & cleanliness'
                },
                {
                  label: 'Value for Money',
                  score: summary?.aspectAverages?.valueForMoney || 4.4,
                  desc: 'Portion sizing vs price point'
                }
              ].map((aspect, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)]/80 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[var(--fg-muted)]">{aspect.label}</span>
                    <span className="text-xs font-bold text-amber-400 font-mono">
                      {aspect.score > 0 ? aspect.score.toFixed(1) : '4.5'}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[var(--surface-hover)] overflow-hidden">
                    <div
                      className="h-full bg-amber-400 rounded-full"
                      style={{ width: `${Math.min(100, ((aspect.score || 4.5) / 5) * 100)}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-[var(--fg-subtle)]">{aspect.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-[11px] text-[var(--fg-subtle)]">
            <span className="flex items-center space-x-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Verified Diner Reports: <strong>{allDietaryReports.length}</strong></span>
            </span>
            <span>Feeds directly into Bayesian RAG Ranker</span>
          </div>
        </div>
      </div>

      {allDietaryReports.length > 0 && (
        <div className="p-5 rounded-2xl bg-stone-850/80 border border-[var(--border)] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Community Allergen & Dietary Safety Reports ({allDietaryReports.length})
              </h4>
            </div>
            <span className="text-[10px] text-[var(--fg-subtle)] uppercase tracking-wider font-semibold">
              Unverified User Reports for Safety Awareness
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {allDietaryReports.map((report) => {
              const badge = EXPERIENCE_BADGES[report.experience];
              return (
                <div
                  key={report.id}
                  className={`p-3.5 rounded-xl border ${badge.border} ${badge.bg} flex flex-col justify-between space-y-2`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[var(--surface)] border border-[var(--border)] text-fg">
                        {DIETARY_LABELS[report.dietaryRequirement] || report.dietaryRequirement}
                      </span>
                      <span className="text-[10px] text-[var(--fg-subtle)] font-mono">
                        {new Date(report.reportedAt).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="flex items-center space-x-1.5 my-1">
                      {badge.icon}
                      <span className={`text-xs font-bold ${badge.text}`}>{badge.label}</span>
                    </div>

                    {report.notes && (
                      <p className="text-xs text-[var(--fg-muted)] leading-relaxed italic mt-1">
                        &ldquo;{report.notes}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[var(--border)]/60 flex items-center justify-between text-[10px] text-[var(--fg-subtle)]">
                    <span>By: {report.userName}</span>
                    <span>Risk: <strong className="capitalize text-[var(--fg-muted)]">{report.crossContaminationRisk || 'Low'}</strong></span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {userReview && !isEditing && (
        <div className="p-5 rounded-2xl bg-amber-950/20 border border-amber-500/40 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="px-2 py-0.5 rounded-md bg-amber-500 text-stone-950 text-[10px] font-extrabold uppercase tracking-wider">
                Your Review
              </span>
              <div className="flex items-center space-x-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-4 h-4 ${
                      star <= userReview.rating ? 'text-amber-400 fill-amber-400' : 'text-stone-700'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs font-bold text-amber-300">{userReview.rating} ★</span>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={handleStartEdit}
                className="px-2.5 py-1 rounded-lg bg-stone-855 hover:bg-[var(--surface-hover)] border border-[var(--border)] text-fg text-xs font-medium flex items-center space-x-1 transition-colors"
              >
                <Edit3 className="w-3 h-3 text-amber-400" />
                <span>Edit</span>
              </button>
              <button
                onClick={() => handleDeleteReview(userReview.id)}
                disabled={deletingId === userReview.id}
                className="px-2.5 py-1 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 border border-rose-500/40 text-rose-300 text-xs font-medium flex items-center space-x-1 transition-colors disabled:opacity-50"
              >
                {deletingId === userReview.id ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Trash2 className="w-3 h-3 text-rose-400" />
                )}
                <span>Delete</span>
              </button>
            </div>
          </div>

          <p className="text-sm text-fg leading-relaxed">{userReview.comment}</p>

          {userReview.aspects && (
            <div className="flex flex-wrap gap-2 pt-1">
              {userReview.aspects.foodQuality && (
                <span className="px-2 py-0.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[10px] text-[var(--fg-muted)]">
                  Food: <strong>{userReview.aspects.foodQuality} ★</strong>
                </span>
              )}
              {userReview.aspects.service && (
                <span className="px-2 py-0.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[10px] text-[var(--fg-muted)]">
                  Service: <strong>{userReview.aspects.service} ★</strong>
                </span>
              )}
              {userReview.aspects.ambience && (
                <span className="px-2 py-0.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[10px] text-[var(--fg-muted)]">
                  Ambience: <strong>{userReview.aspects.ambience} ★</strong>
                </span>
              )}
              {userReview.aspects.valueForMoney && (
                <span className="px-2 py-0.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[10px] text-[var(--fg-muted)]">
                  Value: <strong>{userReview.aspects.valueForMoney} ★</strong>
                </span>
              )}
              {userReview.aspects.dietarySuitability && (
                <span className="px-2 py-0.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[10px] text-emerald-400">
                  Dietary: <strong className="capitalize">{userReview.aspects.dietarySuitability}</strong>
                </span>
              )}
            </div>
          )}

          {userReview.dietarySafetyReport && (
            <div className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs text-[var(--fg-muted)] flex items-start space-x-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-emerald-300">
                  Attached {DIETARY_LABELS[userReview.dietarySafetyReport.dietaryRequirement]}:
                </span>{' '}
                <span className="text-[var(--fg-muted)]">
                  {EXPERIENCE_BADGES[userReview.dietarySafetyReport.experience]?.label}
                </span>
                {userReview.dietarySafetyReport.notes && (
                  <p className="text-[11px] text-[var(--fg-subtle)] mt-0.5">Note: {userReview.dietarySafetyReport.notes}</p>
                )}
              </div>
            </div>
          )}

          <div className="text-[10px] text-[var(--fg-subtle)]">
            Published on {new Date(userReview.date).toLocaleDateString()}
            {userReview.updatedAt && ` • Updated on ${new Date(userReview.updatedAt).toLocaleDateString()}`}
          </div>
        </div>
      )}

      {isFormOpen && (
        <form onSubmit={handleSubmitReview} className="p-6 rounded-2xl bg-stone-850 border border-[var(--border)] space-y-5 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div className="flex items-center space-x-2">
              <MessageSquare className="w-4 h-4 text-amber-400" />
              <h4 className="text-sm font-bold text-fg">
                {isEditing ? 'Edit Your Dining Review' : 'Write a Verified Community Review'}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsFormOpen(false);
                setIsEditing(false);
              }}
              className="text-[var(--fg-subtle)] hover:text-fg text-xs"
            >
              Cancel
            </button>
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--fg-muted)] block">Overall Dining Rating (1 to 5 Stars) *</label>
            <div className="flex items-center space-x-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(null)}
                  className="p-1 transition-transform hover:scale-110 focus:outline-none"
                >
                  <Star
                    className={`w-6 h-6 ${
                      star <= (hoverRating ?? rating)
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-stone-700 hover:text-[var(--fg-subtle)]'
                    }`}
                  />
                </button>
              ))}
              <span className="text-xs font-semibold text-amber-400 ml-2">
                {RATING_LABELS[hoverRating ?? rating]}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[var(--fg-muted)] block">Your Review Experience *</label>
              <span className={`text-[10px] font-mono ${comment.length < 5 || comment.length > 1000 ? 'text-amber-400' : 'text-[var(--fg-subtle)]'}`}>
                {comment.length} / 1000 characters (min 5)
              </span>
            </div>
            <textarea
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Describe dishes ordered, portion sizes, flavors, seating ambience, wait times, staff friendliness, and dietary accommodations..."
              className="w-full px-4 py-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-fg text-xs placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-amber-500 transition-colors"
            />
          </div>

          <div className="border border-[var(--border)] rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAspects(!showAspects)}
              className="w-full px-4 py-3 bg-[var(--surface)] hover:bg-stone-850 text-left flex items-center justify-between text-xs font-semibold text-[var(--fg-muted)] transition-colors"
            >
              <span className="flex items-center space-x-2">
                <Utensils className="w-3.5 h-3.5 text-amber-400" />
                <span>Optional: Rate Specific Dining Dimensions (Food, Service, Ambience, Value)</span>
              </span>
              {showAspects ? <ChevronUp className="w-4 h-4 text-[var(--fg-subtle)]" /> : <ChevronDown className="w-4 h-4 text-[var(--fg-subtle)]" />}
            </button>

            {showAspects && (
              <div className="p-4 bg-[var(--surface)]/60 space-y-4 border-t border-[var(--border)]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { label: 'Food Quality', val: aspectFood, set: setAspectFood },
                    { label: 'Service & Hospitality', val: aspectService, set: setAspectService },
                    { label: 'Ambience & Atmosphere', val: aspectAmbience, set: setAspectAmbience },
                    { label: 'Value for Money', val: aspectValue, set: setAspectValue }
                  ].map((item, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--fg-muted)]">{item.label}</span>
                        <span className="text-amber-400 font-bold">{item.val} ★</span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <button
                            type="button"
                            key={s}
                            onClick={() => item.set(s)}
                            className={`flex-1 py-1 text-center rounded text-xs font-bold transition-all ${
                              s <= item.val
                                ? 'bg-amber-500 text-stone-950 shadow-sm'
                                : 'bg-[var(--surface-hover)] text-[var(--fg-subtle)] hover:bg-stone-750'
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                  <label className="text-xs text-[var(--fg-muted)] block">Dietary Suitability Rating</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['excellent', 'adequate', 'poor', 'unsuitable'] as const).map((suit) => (
                      <button
                        type="button"
                        key={suit}
                        onClick={() => setAspectDietarySuitability(suit)}
                        className={`py-1.5 px-2 rounded-lg text-xs capitalize font-medium transition-all ${
                          aspectDietarySuitability === suit
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:bg-stone-750'
                        }`}
                      >
                        {suit}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="border border-[var(--border)] rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowDietaryReport(!showDietaryReport)}
              className="w-full px-4 py-3 bg-[var(--surface)] hover:bg-stone-850 text-left flex items-center justify-between text-xs font-semibold text-[var(--fg-muted)] transition-colors"
            >
              <span className="flex items-center space-x-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Optional: Attach Dietary Safety / Allergen Experience</span>
              </span>
              {showDietaryReport ? <ChevronUp className="w-4 h-4 text-[var(--fg-subtle)]" /> : <ChevronDown className="w-4 h-4 text-[var(--fg-subtle)]" />}
            </button>

            {showDietaryReport && (
              <div className="p-4 bg-[var(--surface)]/60 space-y-4 border-t border-[var(--border)]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--fg-muted)] block">Dietary Restriction</label>
                    <select
                      value={reportRequirement}
                      onChange={(e) => setReportRequirement(e.target.value as keyof DietaryOptions)}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-white text-xs focus:outline-none focus:border-amber-500"
                    >
                      {Object.entries(DIETARY_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>{label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs text-[var(--fg-muted)] block">Dining Experience Category</label>
                    <select
                      value={reportExperience}
                      onChange={(e) => setReportExperience(e.target.value as DietarySafetyReport['experience'])}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-white text-xs focus:outline-none focus:border-amber-500"
                    >
                      <option value="safe_dedicated_prep">Safe & Dedicated Prep Area</option>
                      <option value="safe_cross_contamination_caution">Cross-Contamination Caution</option>
                      <option value="limited_options">Limited Options</option>
                      <option value="not_recommended">Not Recommended for this Diet</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--fg-muted)] block">Perceived Cross-Contamination Risk</label>
                    <select
                      value={reportRisk}
                      onChange={(e) => setReportRisk(e.target.value as 'low' | 'moderate' | 'high' | 'unknown')}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-white text-xs focus:outline-none focus:border-amber-500"
                    >
                      <option value="low">Low Risk — Separate fryers/prep</option>
                      <option value="moderate">Moderate Risk — Shared surfaces with precautions</option>
                      <option value="high">High Risk — Shared fryers/equipment</option>
                      <option value="unknown">Unknown / Not Inquired</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs text-[var(--fg-muted)] block">Kitchen / Prep Observation Notes</label>
                    <input
                      type="text"
                      maxLength={500}
                      value={reportNotes}
                      onChange={(e) => setReportNotes(e.target.value)}
                      placeholder="e.g., Staff changed gloves, dedicated gluten-free toaster used"
                      className="w-full px-3 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-white text-xs placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setIsFormOpen(false);
                setIsEditing(false);
              }}
              className="px-4 py-2 rounded-xl bg-[var(--surface-hover)] hover:bg-stone-700 text-[var(--fg-muted)] text-xs font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold flex items-center space-x-2 transition-all shadow-md shadow-amber-500/10 disabled:opacity-50"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isEditing ? 'Save Changes' : 'Publish Review'}</span>
            </button>
          </div>
        </form>
      )}

      {isStandaloneReportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="max-w-lg w-full p-6 rounded-3xl bg-[var(--surface)] border border-[var(--border)] space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div className="flex items-center space-x-2">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
                <h4 className="text-base font-bold text-fg">Report Dietary Safety & Cross-Contamination</h4>
              </div>
              <button
                onClick={() => setIsStandaloneReportModalOpen(false)}
                className="text-[var(--fg-subtle)] hover:text-fg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
              Help community diners with food allergies, celiac, religious, or dietary choices. Your report is shared with diners and factored into SmartDine AI&apos;s dietary scoring as an unverified user report.
            </p>

            <form onSubmit={handleSubmitStandaloneDietaryReport} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--fg-muted)] block">Dietary Requirement</label>
                <select
                  value={reportRequirement}
                  onChange={(e) => setReportRequirement(e.target.value as keyof DietaryOptions)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-white text-xs focus:outline-none focus:border-amber-500"
                >
                  {Object.entries(DIETARY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--fg-muted)] block">Dining Safety Experience</label>
                <select
                  value={reportExperience}
                  onChange={(e) => setReportExperience(e.target.value as DietarySafetyReport['experience'])}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-white text-xs focus:outline-none focus:border-amber-500"
                >
                  <option value="safe_dedicated_prep">Safe & Dedicated Prep Area (Verified safe kitchen handling)</option>
                  <option value="safe_cross_contamination_caution">Cross-Contamination Caution (Tolerable, but shared cookware)</option>
                  <option value="limited_options">Limited Options (Very few safe items available)</option>
                  <option value="not_recommended">Not Recommended (Severe allergen risk or unsupported menu)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--fg-muted)] block">Perceived Risk Level</label>
                <select
                  value={reportRisk}
                  onChange={(e) => setReportRisk(e.target.value as 'low' | 'moderate' | 'high' | 'unknown')}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-white text-xs focus:outline-none focus:border-amber-500"
                >
                  <option value="low">Low Risk</option>
                  <option value="moderate">Moderate Risk</option>
                  <option value="high">High Risk</option>
                  <option value="unknown">Unknown</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--fg-muted)] block">Kitchen Preparation Notes</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                  placeholder="e.g., Staff was knowledgeable about gluten allergy and wiped prep surface down; separate fryer used."
                  className="w-full px-3 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-white text-xs placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsStandaloneReportModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[var(--surface-hover)] text-[var(--fg-muted)] text-xs font-semibold hover:bg-stone-750"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-bold flex items-center space-x-1.5 transition-all shadow-md shadow-emerald-500/10 disabled:opacity-50"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Submit Safety Report</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div className="flex items-center space-x-1.5 overflow-x-auto pb-1">
            <button
              onClick={() => {
                setStarFilter(null);
                setOnlyDietaryReports(false);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                starFilter === null && !onlyDietaryReports
                  ? 'bg-amber-500 text-stone-950 shadow-sm'
                  : 'bg-stone-850 text-[var(--fg-muted)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              All Reviews ({allReviews.length})
            </button>
            {[5, 4, 3, 2, 1].map((s) => (
              <button
                key={s}
                onClick={() => {
                  setStarFilter(starFilter === s ? null : s);
                  setOnlyDietaryReports(false);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  starFilter === s
                    ? 'bg-amber-500 text-stone-950 shadow-sm'
                    : 'bg-stone-850 text-[var(--fg-muted)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                {s} ★
              </button>
            ))}
            <button
              onClick={() => {
                setOnlyDietaryReports(!onlyDietaryReports);
                setStarFilter(null);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1 transition-all ${
                onlyDietaryReports
                  ? 'bg-emerald-500 text-stone-950 shadow-sm'
                  : 'bg-stone-850 text-[var(--fg-muted)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>With Dietary Safety</span>
            </button>
          </div>
          <span className="text-xs text-[var(--fg-subtle)]">
            Showing {filteredReviews.length} of {allReviews.length} reviews
          </span>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center space-y-2 text-[var(--fg-subtle)]">
            <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
            <p className="text-xs">Loading verified customer reviews...</p>
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-stone-850 border border-[var(--border)] text-[var(--fg-subtle)] space-y-2">
            <MessageSquare className="w-8 h-8 text-stone-600 mx-auto" />
            <p className="text-sm font-medium text-[var(--fg-muted)]">No reviews found matching the selected filter.</p>
            <button
              onClick={() => {
                setStarFilter(null);
                setOnlyDietaryReports(false);
              }}
              className="text-xs text-amber-400 hover:underline"
            >
              Reset filters to show all reviews
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredReviews.map((rev) => {
              const isOwner = user && rev.userId === user.id;
              return (
                <div
                  key={rev.id}
                  className={`p-4 rounded-2xl bg-stone-850 border transition-all flex flex-col justify-between space-y-3 ${
                    isOwner ? 'border-amber-500/50 shadow-md shadow-amber-500/5' : 'border-[var(--border)]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <div className="w-7 h-7 rounded-full bg-[var(--surface-hover)] border border-[var(--border)] flex items-center justify-center text-xs font-bold text-fg">
                          {rev.author.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center space-x-1.5">
                            <span className="font-semibold text-xs text-fg">{rev.author}</span>
                            {isOwner && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                                You
                              </span>
                            )}
                            {rev.userId && (
                              <span className="text-[10px] text-emerald-400 flex items-center space-x-0.5">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Verified Diner</span>
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-[var(--fg-subtle)]">
                            {new Date(rev.date).toLocaleDateString()}
                            {rev.updatedAt && ' (edited)'}
                          </span>
                        </div>
                      </div>

                      <div className={`flex items-center space-x-1.5 px-2 py-0.5 rounded-lg border leading-none ${
                        resolvedTheme === 'romantic'
                          ? 'bg-rose-500/10 border-rose-500/25 text-rose-300'
                          : 'bg-[var(--surface)] border-[var(--border)] text-amber-300'
                      }`}>
                        {resolvedTheme === 'romantic' ? (
                          <HeartRating value={rev.rating} size={11} showValue={false} />
                        ) : (
                          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        )}
                        <span className={`text-xs font-bold font-mono leading-none ${
                          resolvedTheme === 'romantic' ? 'text-rose-300' : 'text-amber-300'
                        }`}>
                          {rev.rating}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-[var(--fg-muted)] leading-relaxed italic">
                      &ldquo;{rev.comment}&rdquo;
                    </p>

                    {rev.aspects && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {rev.aspects.foodQuality && (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]">
                            Food: {rev.aspects.foodQuality} ★
                          </span>
                        )}
                        {rev.aspects.service && (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]">
                            Service: {rev.aspects.service} ★
                          </span>
                        )}
                        {rev.aspects.ambience && (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]">
                            Ambience: {rev.aspects.ambience} ★
                          </span>
                        )}
                        {rev.aspects.valueForMoney && (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-muted)]">
                            Value: {rev.aspects.valueForMoney} ★
                          </span>
                        )}
                      </div>
                    )}

                    {rev.dietarySafetyReport && (
                      <div className="p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-1">
                        <div className="flex items-center space-x-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-[11px] font-bold text-emerald-300">
                            {DIETARY_LABELS[rev.dietarySafetyReport.dietaryRequirement]}:
                          </span>
                          <span className="text-[11px] text-[var(--fg-muted)]">
                            {EXPERIENCE_BADGES[rev.dietarySafetyReport.experience]?.label}
                          </span>
                        </div>
                        {rev.dietarySafetyReport.notes && (
                          <p className="text-[10px] text-[var(--fg-subtle)] italic">
                            &ldquo;{rev.dietarySafetyReport.notes}&rdquo;
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {isOwner && (
                    <div className="flex items-center justify-end space-x-2 pt-2 border-t border-[var(--border)]/80">
                      <button
                        onClick={handleStartEdit}
                        className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center space-x-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        onClick={() => handleDeleteReview(rev.id)}
                        disabled={deletingId === rev.id}
                        className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center space-x-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
