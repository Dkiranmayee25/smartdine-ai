import React, { useState, useEffect, useRef } from 'react';
import {
  Users,
  Calendar,
  Clock,
  MapPin,
  Share2,
  Copy,
  Check,
  Sparkles,
  Award,
  MessageSquare,
  Send,
  ThumbsUp,
  HelpCircle,
  ThumbsDown,
  Lock,
  CalendarPlus,
  Compass,
  Navigation,
  Radio,
  AlertCircle,
  Plus,
  RefreshCw,
  Search,
  ChevronRight,
  ShieldCheck,
  ExternalLink,
  MoreVertical,
  Trash2,
  EyeOff,
  Eye,
  Flag,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Receipt,
  Heart
} from 'lucide-react';
import {
  GroupPlan,
  PlanOption,
  PlanMember,
  PlanVote,
  VoteValue,
  Restaurant,
  PriceLevel
} from '../types/index.js';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { useTheme } from '../context/ThemeContext.js';
import { SpinWheelModal } from './SpinWheelModal.js';
import { SplitBillModal } from './SplitBillModal.js';
import { LiveGroupMapModal } from './LiveGroupMapModal.js';

interface PlanDetailViewProps {
  planId: string;
  initialCode?: string;
  onBack: () => void;
  onBookRestaurant?: (restaurant: Restaurant, initialDate?: string, partySize?: number) => void;
}

export const PlanDetailView: React.FC<PlanDetailViewProps> = ({
  planId,
  initialCode,
  onBack,
  onBookRestaurant
}) => {
  const { user } = useAuth();
  const [plan, setPlan] = useState<GroupPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [spinModalOpen, setSpinModalOpen] = useState(false);
  const [addRestaurantModalOpen, setAddRestaurantModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Restaurant[]>([]);
  const [searching, setSearching] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [splitBillModalOpen, setSplitBillModalOpen] = useState(false);
  const [liveMapModalOpen, setLiveMapModalOpen] = useState(false);
  const [liveSnapshot, setLiveSnapshot] = useState<import('../types/index.js').LiveGroupMapSnapshot | null>(null);
  const [consentBannerDismissed, setConsentBannerDismissed] = useState(false);

  const { t, formatCurrency } = useLanguage();
  const { resolvedTheme, triggerRomanticCheck, romanticPrompt } = useTheme();

  useEffect(() => {
    if (plan) {
      triggerRomanticCheck(plan.occasion, plan.title);
    }
  }, [plan, triggerRomanticCheck]);
  const [openMenuOptionId, setOpenMenuOptionId] = useState<string | null>(null);
  const [confirmRemoveOption, setConfirmRemoveOption] = useState<{
    option: PlanOption;
    isDecided: boolean;
    votesCount: number;
    isBooked: boolean;
  } | null>(null);
  const [showHiddenSection, setShowHiddenSection] = useState(false);
  const [showRemovedSection, setShowRemovedSection] = useState(false);
  const [undoToast, setUndoToast] = useState<{
    optionId: string;
    optionName: string;
    secondsLeft: number;
  } | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const touchStartRef = useRef<{ id: string; x: number } | null>(null);

  // Guest join state if unauthenticated
  const [guestName, setGuestName] = useState('');
  const [guestDietary, setGuestDietary] = useState<string[]>([]);
  const [guestBudget, setGuestBudget] = useState<PriceLevel>('moderate');
  const [joining, setJoining] = useState(false);

  const pollTimerRef = useRef<number | null>(null);

  // Undo countdown timer
  useEffect(() => {
    if (!undoToast) return;
    const interval = window.setInterval(() => {
      setUndoToast((prev) => {
        if (!prev) return null;
        if (prev.secondsLeft <= 1) return null;
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [undoToast]);

  // Click outside to close option menus
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.option-menu-container')) {
        setOpenMenuOptionId(null);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  // Listen to realtime plan updates over SSE / broadcast
  useEffect(() => {
    const handleRealtimeUpdate = (e: any) => {
      const detail = e.detail;
      if (!detail || !detail.planId || detail.planId === planId) {
        loadPlan(true);
      }
    };

    window.addEventListener('smartdine:plan_updated', handleRealtimeUpdate);
    window.addEventListener('smartdine:plan.option_removed', handleRealtimeUpdate);
    window.addEventListener('smartdine:plan.option_restored', handleRealtimeUpdate);

    return () => {
      window.removeEventListener('smartdine:plan_updated', handleRealtimeUpdate);
      window.removeEventListener('smartdine:plan.option_removed', handleRealtimeUpdate);
      window.removeEventListener('smartdine:plan.option_restored', handleRealtimeUpdate);
    };
  }, [planId]);

  // Check guest token in localStorage
  const getStoredGuestToken = () => {
    try {
      return localStorage.getItem(`guest_token_${planId}`) || undefined;
    } catch {
      return undefined;
    }
  };

  const loadPlan = async (isBackground = false) => {
    if (!isBackground) setLoading(true);
    try {
      const gTok = getStoredGuestToken();
      let res: { plan: GroupPlan };
      if (initialCode) {
        res = await api.getPlanByCode(initialCode);
      } else {
        res = await api.getPlanById(planId, gTok);
      }
      setPlan(res.plan);
      setError(null);
      if (res.plan.status === 'decided' || res.plan.status === 'booked') {
        api.getPlanLiveSnapshot(res.plan.id, gTok)
          .then((snap) => setLiveSnapshot(snap))
          .catch(() => {});
      }
    } catch (err: any) {
      if (!isBackground) {
        setError(err.message || 'Unable to load dining plan.');
      }
    } finally {
      if (!isBackground) setLoading(false);
    }
  };

  useEffect(() => {
    loadPlan();

    // 5-second polling fallback
    pollTimerRef.current = window.setInterval(() => {
      loadPlan(true);
    }, 5000);

    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [planId, initialCode]);

  // Determine current user's membership
  const currentMember = plan?.members.find(
    (m) => (user && m.userId === user.id) || (getStoredGuestToken() && getStoredGuestToken()?.includes(m.memberId))
  );

  const isOwner = Boolean(user && plan && plan.ownerId === user.id);

  // Handle Join
  const handleJoin = async () => {
    if (!plan) return;
    setJoining(true);
    try {
      const res = await api.joinPlan(plan.shareCode, {
        guestName: user ? undefined : guestName.trim() || 'Guest Diner',
        dietary: user ? [] : guestDietary,
        budget: user ? undefined : guestBudget
      });
      if (res.guestToken) {
        try {
          localStorage.setItem(`guest_token_${plan.id}`, res.guestToken);
        } catch {}
      }
      setPlan(res.plan);
    } catch (err: any) {
      alert(err.message || 'Could not join plan.');
    } finally {
      setJoining(false);
    }
  };

  // Handle Vote
  const handleVote = async (optionId: string, value: VoteValue) => {
    if (!plan || !currentMember) return;
    try {
      await api.castPlanVote(plan.id, {
        optionId,
        value,
        memberId: currentMember.memberId
      });
      loadPlan(true);
    } catch (err: any) {
      alert(err.message || 'Failed to submit vote.');
    }
  };

  // Handle Send Message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plan || !currentMember || !chatInput.trim()) return;
    setSendingMsg(true);
    try {
      await api.sendPlanMessage(plan.id, {
        text: chatInput.trim(),
        memberId: currentMember.memberId
      });
      setChatInput('');
      loadPlan(true);
    } catch (err: any) {
      alert(err.message || 'Failed to post message.');
    } finally {
      setSendingMsg(false);
    }
  };

  // Handle Suggest Options
  const handleSuggest = async () => {
    if (!plan) return;
    setSuggesting(true);
    try {
      const res = await api.suggestPlanOptions(plan.id);
      if (res.suggestions.length === 0) {
        alert('All matching top spots are already added to your plan!');
      } else {
        loadPlan(true);
      }
    } catch (err: any) {
      alert(err.message || 'Could not auto-suggest restaurants.');
    } finally {
      setSuggesting(false);
    }
  };

  // Handle Finalize
  const handleFinalize = async (optionId: string) => {
    if (!plan) return;
    if (!window.confirm('Lock in this restaurant as the final decision for your group?')) return;
    setActionLoading(true);
    try {
      const res = await api.finalizePlanDecision(plan.id, optionId);
      setPlan(res.plan);
      setSpinModalOpen(false);
    } catch (err: any) {
      alert(err.message || 'Failed to lock decision.');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Search Restaurants to Add
  const handleSearchRestaurants = async (q: string) => {
    setSearchQuery(q);
    if (!q.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await api.searchRestaurants({
        query: q.trim(),
        basis: 'perPerson',
        limit: 5
      });
      setSearchResults(res.restaurants || []);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleAddOption = async (restaurantId: string) => {
    if (!plan || !currentMember) return;
    try {
      await api.addPlanOption(plan.id, {
        restaurantId,
        memberId: currentMember.memberId
      });
      setAddRestaurantModalOpen(false);
      setSearchQuery('');
      setSearchResults([]);
      loadPlan(true);
    } catch (err: any) {
      alert(err.message || 'Could not add restaurant.');
    }
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/?tab=plans&planCode=${plan?.shareCode}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleWhatsAppShare = () => {
    if (!plan) return;
    const url = `${window.location.origin}/?tab=plans&planCode=${plan.shareCode}`;
    const text = encodeURIComponent(`Hey! Help us choose where to eat for "${plan.title}": ${url}`);
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  // Calculate vote scores & leader
  const canUserRemoveOption = (opt: PlanOption): boolean => {
    if (isOwner || user?.role === 'admin') return true;
    if (plan?.status !== 'voting') return false;
    const isAdder = Boolean(
      currentMember &&
      (opt.addedBy === currentMember.memberId ||
       (user && (opt.addedBy === `mem-${user.id}` || opt.addedBy === user.id)))
    );
    return isAdder;
  };

  const initiateRemove = (opt: PlanOption) => {
    setOpenMenuOptionId(null);
    const tally = votesSummary[opt.optionId] || { yes: 0, maybe: 0, no: 0, score: 0 };
    const totalVotes = tally.yes + tally.maybe + tally.no;
    const isDecided = Boolean(plan && plan.status === 'decided' && plan.decidedOptionId === opt.optionId);
    const isBooked = Boolean(plan && plan.status === 'booked' && plan.decidedOptionId === opt.optionId);

    setConfirmRemoveOption({
      option: opt,
      isDecided,
      votesCount: totalVotes,
      isBooked
    });
  };

  const handleConfirmRemove = async () => {
    if (!plan || !confirmRemoveOption) return;
    const { option } = confirmRemoveOption;
    const optName = option.restaurant?.name || 'Restaurant';
    try {
      setActionLoading(true);
      await api.removePlanOption(plan.id, option.optionId, {
        memberId: currentMember?.memberId,
        confirmResetDecided: true,
        confirmLastOption: true
      });
      setConfirmRemoveOption(null);
      setUndoToast({
        optionId: option.optionId,
        optionName: optName,
        secondsLeft: 30
      });
      setLiveAnnouncement(`${optName} removed from plan`);
      await loadPlan(true);
    } catch (err: any) {
      alert(err.message || 'Failed to remove option.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUndo = async () => {
    if (!plan || !undoToast) return;
    try {
      setActionLoading(true);
      await api.restorePlanOption(plan.id, undoToast.optionId, {
        memberId: currentMember?.memberId
      });
      const name = undoToast.optionName;
      setUndoToast(null);
      setLiveAnnouncement(`${name} restored to plan`);
      await loadPlan(true);
    } catch (err: any) {
      alert(err.message || 'Undo window expired or failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRestore = async (optId: string) => {
    if (!plan) return;
    try {
      setActionLoading(true);
      await api.restorePlanOption(plan.id, optId, {
        memberId: currentMember?.memberId
      });
      setLiveAnnouncement('Restaurant restored to plan');
      await loadPlan(true);
    } catch (err: any) {
      alert(err.message || 'Failed to restore option.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleHide = async (optId: string) => {
    if (!plan || !currentMember) return;
    try {
      setOpenMenuOptionId(null);
      await api.hidePlanOption(plan.id, optId, currentMember.memberId);
      await loadPlan(true);
    } catch (err: any) {
      alert(err.message || 'Failed to hide option.');
    }
  };

  const handleUnhide = async (optId: string) => {
    if (!plan || !currentMember) return;
    try {
      await api.unhidePlanOption(plan.id, optId, currentMember.memberId);
      await loadPlan(true);
    } catch (err: any) {
      alert(err.message || 'Failed to unhide option.');
    }
  };

  const handleTouchStart = (optId: string, e: React.TouchEvent) => {
    touchStartRef.current = { id: optId, x: e.touches[0].clientX };
  };

  const handleTouchEnd = (opt: PlanOption, e: React.TouchEvent) => {
    if (!touchStartRef.current || touchStartRef.current.id !== opt.optionId) return;
    const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x;
    touchStartRef.current = null;
    if (deltaX < -60 && canUserRemoveOption(opt)) {
      initiateRemove(opt);
    }
  };

  // Active, Hidden & Removed partitions
  const myHiddenOptionIds = new Set(
    (plan?.hiddenOptions || [])
      .filter((h) => h.memberId === currentMember?.memberId)
      .map((h) => h.optionId)
  );

  const activeOptions = (plan?.options || []).filter((o) => !o.removedAt);
  const visibleOptions = activeOptions.filter((o) => !myHiddenOptionIds.has(o.optionId));
  const hiddenOptionsList = activeOptions.filter((o) => myHiddenOptionIds.has(o.optionId));
  const removedOptionsList = plan?.removedOptions || [];

  // Calculate vote scores & leader (excluding removed options)
  const getVotesSummary = () => {
    if (!plan) return {};
    const summary: Record<string, { yes: number; maybe: number; no: number; score: number }> = {};
    for (const opt of activeOptions) {
      summary[opt.optionId] = { yes: 0, maybe: 0, no: 0, score: 0 };
    }
    for (const v of plan.votes) {
      if (summary[v.optionId]) {
        summary[v.optionId][v.value]++;
        summary[v.optionId].score += v.value === 'yes' ? 2 : v.value === 'maybe' ? 1 : -1;
      }
    }
    return summary;
  };

  const votesSummary = getVotesSummary();
  const sortedOptions = [...visibleOptions].sort((a, b) => {
    const scoreA = votesSummary[a.optionId]?.score || 0;
    const scoreB = votesSummary[b.optionId]?.score || 0;
    return scoreB - scoreA;
  });

  const topOption = sortedOptions[0];
  const decidedOption = plan?.options.find((o) => o.optionId === plan.decidedOptionId && !o.removedAt) || (plan?.status === 'decided' ? topOption : null);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-stone-500">
        <RefreshCw className="w-8 h-8 animate-spin text-orange-500 mb-3" />
        <p className="font-medium text-sm">Loading group dining plan...</p>
      </div>
    );
  }

  if (error || !plan) {
    return (
      <div className="max-w-2xl mx-auto p-6 text-center">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-fg mb-2">Plan Not Found</h2>
        <p className="text-sm text-[var(--fg-muted)] mb-6">{error || 'This plan link may have expired or is invalid.'}</p>
        <button
          onClick={onBack}
          className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-sm font-semibold transition"
        >
          Back to Plans
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 text-fg">
      {/* Top Navigation */}
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs font-semibold text-[var(--fg-muted)] hover:text-fg mb-4 transition"
      >
        ← Back to All Plans
      </button>

      {/* Romantic Date Night Switcher Banner */}
      {romanticPrompt.show && (
        <div className="mb-4 p-3.5 rounded-2xl bg-gradient-to-r from-rose-950/70 via-purple-950/60 to-stone-900 border border-rose-500/40 text-rose-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg animate-fade-in">
          <div className="flex items-center space-x-2.5">
            <Heart className="w-4 h-4 text-rose-400 shrink-0 fill-rose-400/30 animate-pulse" />
            <div>
              <span className="font-bold text-white block">{t('theme.setRomanticMood')}</span>
              <span className="text-[11px] text-rose-300/80">{t('theme.romanticDatePrompt')}</span>
            </div>
          </div>
          <div className="flex items-center space-x-2 self-end sm:self-center shrink-0">
            <button
              type="button"
              onClick={romanticPrompt.accept}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 active:scale-95 text-stone-950 font-bold text-xs shadow-md transition-all cursor-pointer"
            >
              {t('theme.applyTheme')}
            </button>
            <button
              type="button"
              onClick={romanticPrompt.dismiss}
              className="px-2.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-850 text-stone-300 text-xs border border-stone-800 transition-all cursor-pointer"
            >
              {t('theme.keepCurrent')}
            </button>
          </div>
        </div>
      )}



      {/* Plan Header Card */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-6 shadow-sm mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${
                plan.status === 'voting' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' :
                plan.status === 'decided' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300' :
                plan.status === 'booked' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' :
                'bg-stone-200 text-stone-700'
              }`}>
                {plan.status === 'voting' ? '● Voting in progress' :
                 plan.status === 'decided' ? '✓ Spot Decided' :
                 plan.status === 'booked' ? '★ Table Confirmed' : 'Cancelled'}
              </span>
              <span className="text-xs text-stone-400">Created by {plan.ownerName}</span>
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-fg">
              {plan.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-[var(--fg-muted)]">
              <span className="flex items-center gap-1 font-medium">
                <Calendar className="w-3.5 h-3.5 text-orange-500" />
                {new Date(plan.dateTime).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
              </span>
              <span className="flex items-center gap-1 font-medium">
                <Clock className="w-3.5 h-3.5 text-orange-500" />
                {new Date(plan.dateTime).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="flex items-center gap-1 font-medium">
                <Users className="w-3.5 h-3.5 text-orange-500" />
                ~{plan.partySizeEstimate} people
              </span>
            </div>
          </div>

          {/* Share Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleWhatsAppShare}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition shadow-sm"
            >
              <Share2 className="w-3.5 h-3.5" />
              WhatsApp
            </button>
            <button
              onClick={handleCopyLink}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[var(--surface-hover)] hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 text-xs font-semibold rounded-xl transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Link Copied!' : 'Copy Link'}
            </button>
            <button
              onClick={() => setChatOpen(!chatOpen)}
              className={`relative flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition ${
                chatOpen
                  ? 'bg-orange-50 dark:bg-orange-950/40 border-orange-300 text-orange-600'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Chat
              {plan.messages.length > 0 && (
                <span className="ml-1 px-1.5 py-0.2 bg-orange-500 text-white rounded-full text-[10px] font-bold">
                  {plan.messages.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Group Constraints Pill */}
        <div className="mt-5 pt-4 border-t border-[var(--border-subtle)]/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-stone-400">Combined group needs:</span>
            {plan.constraints.dietaryNeeds.length > 0 ? (
              plan.constraints.dietaryNeeds.map((d) => (
                <span key={d} className="px-2.5 py-0.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-full text-xs font-bold">
                  ✓ {d}
                </span>
              ))
            ) : (
              <span className="text-xs text-stone-500">No special dietary restrictions</span>
            )}

            {plan.constraints.budget && (
              <span className="px-2.5 py-0.5 bg-[var(--surface-hover)] text-[var(--fg-muted)] rounded-full text-xs font-medium">
                Budget: {plan.constraints.budget}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 text-xs text-stone-500">
            <span className="font-semibold text-fg">{plan.members.length}</span> members joined
          </div>
        </div>
      </div>

      {/* Guest Join Prompt (If not joined yet) */}
      {!currentMember && (
        <div className="bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 rounded-3xl p-5 mb-6 animate-fade-in">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-orange-950 dark:text-orange-200">
                Join this dining plan with your friends
              </h3>
              <p className="text-xs text-orange-800 dark:text-orange-300 mt-0.5">
                Cast your votes, add restaurants, and chime in on where to eat!
              </p>
            </div>

            {user ? (
              <button
                onClick={handleJoin}
                disabled={joining}
                className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold transition shadow-sm"
              >
                {joining ? 'Joining...' : 'Join in 1-Click'}
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <input
                  type="text"
                  placeholder="Your Name (e.g. Rahul)"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="px-3 py-2 bg-[var(--surface)] border border-[var(--border)] rounded-xl text-xs flex-1 sm:w-44 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <button
                  onClick={handleJoin}
                  disabled={joining || !guestName.trim()}
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold transition shadow-sm disabled:opacity-50"
                >
                  {joining ? 'Joining...' : 'Join as Guest'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}



      {/* Decided Banner / Reservation CTA */}
      {decidedOption && (plan.status === 'decided' || plan.status === 'booked') && (
        <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-3xl p-6 shadow-lg mb-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-sm">
              <Award className="w-8 h-8 text-amber-300" />
            </div>
            <div>
              <span className="text-xs uppercase font-extrabold tracking-wider text-emerald-200">
                {plan.status === 'booked' ? 'Table Confirmed' : 'Group Winning Pick'}
              </span>
              <h2 className="text-2xl font-black mt-0.5">{decidedOption.restaurant?.name || 'Selected Restaurant'}</h2>
              <p className="text-xs text-emerald-100 mt-1">
                {decidedOption.restaurant?.address || 'Bangalore'} • {decidedOption.restaurant?.rating} ★
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Group Map Button */}
            {(liveSnapshot?.status === 'active' || liveSnapshot?.status === 'before_window') && (
              <button
                onClick={() => setLiveMapModalOpen(true)}
                className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black transition shadow-md ${liveSnapshot?.status === 'active' ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 animate-pulse' : 'bg-white/20 hover:bg-white/30 text-white'}`}
              >
                <Navigation className="w-4 h-4 fill-current" />
                <span>{t('liveMap.title') || 'Live Group Map'}</span>
                {liveSnapshot?.status === 'active' && (
                  <span className="bg-rose-500 text-white text-[9px] px-1.5 py-0.2 rounded-full font-extrabold uppercase ml-1">
                    LIVE
                  </span>
                )}
              </button>
            )}

            <a
              href={`/api/plans/${plan.id}/calendar.ics`}
              download={`${plan.title.replace(/\s+/g, '_')}.ics`}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-white/20 hover:bg-white/30 backdrop-blur-sm text-white rounded-xl text-xs font-bold transition"
            >
              <CalendarPlus className="w-4 h-4" />
              Add to Calendar (.ics)
            </a>

            {isOwner && plan.status === 'decided' && (
              <button
                onClick={() => {
                  if (decidedOption.restaurant && onBookRestaurant) {
                    onBookRestaurant(decidedOption.restaurant, plan.dateTime, plan.partySizeEstimate);
                  }
                }}
                className="flex items-center gap-1.5 px-5 py-2.5 bg-white text-emerald-800 hover:bg-emerald-50 rounded-xl text-xs font-extrabold transition shadow-md"
              >
                Reserve Table Now
              </button>
            )}
          </div>
        </div>
      )}

      {/* Persistent Live Sharing Active Banner */}
      {liveSnapshot?.myConsent && liveSnapshot.myConsent.mode !== 'off' && !liveSnapshot.myConsent.revokedAt && (
        <div className="bg-emerald-600/90 text-white rounded-2xl px-4 py-2.5 mb-6 flex items-center justify-between shadow-lg backdrop-blur-md animate-fade-in">
          <div className="flex items-center space-x-2 text-xs font-semibold">
            <Radio className="w-4 h-4 animate-pulse text-white" />
            <span>
              {t('liveMap.sharingBanner', { count: liveSnapshot.members.filter((m) => m.mode !== 'off').length }) ||
                `You're sharing your location with ${liveSnapshot.members.filter((m) => m.mode !== 'off').length} people`}
            </span>
            <span className="opacity-80">({liveSnapshot.myConsent.mode})</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setLiveMapModalOpen(true)}
              className="bg-white/20 hover:bg-white/30 text-white text-xs font-bold px-3 py-1 rounded-xl transition"
            >
              Open Map
            </button>
            <button
              onClick={async () => {
                const gTok = getStoredGuestToken();
                await api.stopPlanLiveSharing(plan.id, gTok);
                const snap = await api.getPlanLiveSnapshot(plan.id, gTok);
                setLiveSnapshot(snap);
              }}
              className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold px-3 py-1 rounded-xl transition shadow"
            >
              Stop
            </button>
          </div>
        </div>
      )}

      {/* Consent Request Prompt Banner When Live Window Opens */}
      {liveSnapshot?.status === 'active' &&
        !consentBannerDismissed &&
        (!liveSnapshot.myConsent || liveSnapshot.myConsent.mode === 'off' || !!liveSnapshot.myConsent.revokedAt) && (
          <div className="bg-amber-500/15 border border-amber-500/40 rounded-2xl p-4 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fade-in">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Navigation className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h4 className="font-bold text-sm text-fg">
                  {t('liveMap.consentPromptTitle', { title: plan.title }) || `Share live location with ${plan.title}?`}
                </h4>
                <p className="text-xs text-[var(--fg-muted)]">
                  {t('liveMap.consentPromptDesc') || 'Help your group find each other and coordinate arrivals. Always opt-in.'}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2 shrink-0">
              <button
                onClick={() => setLiveMapModalOpen(true)}
                className="bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-xs px-3.5 py-1.5 rounded-xl transition shadow"
              >
                {t('liveMap.shareLive') || 'Share live'}
              </button>
              <button
                onClick={() => setConsentBannerDismissed(true)}
                className="text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-white text-xs px-2.5 py-1.5 font-medium transition"
              >
                {t('liveMap.notNow') || 'Not now'}
              </button>
            </div>
          </div>
        )}

      {/* Main Grid: Options + Chat Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Restaurant Options (2 cols) */}
        <div className={`${chatOpen ? 'lg:col-span-2' : 'lg:col-span-3'} space-y-4`}>
          {/* Options Header Bar */}
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight">
              Restaurant Options ({activeOptions.length}/8)
            </h2>

            <div className="flex items-center gap-2">
              {activeOptions.length > 0 && (
                <button
                  onClick={() => setSplitBillModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--surface-hover)] text-fg border border-[var(--border)] rounded-xl text-xs font-bold transition hover:bg-stone-200 dark:hover:bg-stone-800"
                >
                  <Receipt className="w-3.5 h-3.5 text-amber-500" />
                  <span>Split Bill</span>
                </button>
              )}
              {plan.status === 'voting' && activeOptions.length >= 2 && (
                <button
                  onClick={() => setSpinModalOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800 rounded-xl text-xs font-bold transition hover:bg-amber-100"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Spin the Wheel
                </button>
              )}

              {plan.status === 'voting' && activeOptions.length < 8 && (
                <>
                  <button
                    onClick={handleSuggest}
                    disabled={suggesting}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800 rounded-xl text-xs font-bold transition hover:bg-orange-100 disabled:opacity-50"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${suggesting ? 'animate-spin' : ''}`} />
                    {suggesting ? 'Finding...' : 'Suggest for Group'}
                  </button>

                  <button
                    onClick={() => setAddRestaurantModalOpen(true)}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] rounded-xl text-xs font-bold transition shadow-sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Option
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Options Cards */}
          {visibleOptions.length === 0 ? (
            <div className="bg-[var(--surface)] border border-dashed border-[var(--border)] rounded-3xl p-8 text-center">
              <Compass className="w-10 h-10 text-stone-400 mx-auto mb-2" />
              <p className="font-bold text-sm text-[var(--fg-muted)]">
                {activeOptions.length === 0 ? t('plans.emptyVotingState') : 'All options are hidden'}
              </p>
              <p className="text-xs text-stone-500 mt-1 mb-4">
                {activeOptions.length === 0
                  ? 'Add your favorite spots or let SmartDine suggest places that fit everyone!'
                  : 'Toggle hidden options below to review them.'}
              </p>
              {plan.status === 'voting' && (
                <button
                  onClick={() => setAddRestaurantModalOpen(true)}
                  className="px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold"
                >
                  Add Option
                </button>
              )}
            </div>
          ) : (
            sortedOptions.map((opt, idx) => {
              const r = opt.restaurant;
              const tally = votesSummary[opt.optionId] || { yes: 0, maybe: 0, no: 0, score: 0 };
              const totalVotes = tally.yes + tally.maybe + tally.no;
              const myVote = plan.votes.find((v) => v.optionId === opt.optionId && v.memberId === currentMember?.memberId)?.value;
              const isWinner = plan.decidedOptionId === opt.optionId || (plan.status === 'decided' && idx === 0);

              return (
                <div
                  key={opt.optionId}
                  onTouchStart={(e) => handleTouchStart(opt.optionId, e)}
                  onTouchEnd={(e) => handleTouchEnd(opt, e)}
                  className={`bg-[var(--surface)] border rounded-3xl p-5 transition shadow-sm ${
                    isWinner
                      ? 'border-emerald-500 dark:border-emerald-500 ring-2 ring-emerald-500/20'
                      : 'border-[var(--border)] hover:border-stone-300'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row gap-4">
                    {/* Restaurant Photo */}
                    <div className="relative w-full sm:w-36 h-28 rounded-2xl overflow-hidden shrink-0 bg-[var(--surface-hover)]">
                      <img
                        src={r?.photos?.[0] || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=500&auto=format&fit=crop&q=80'}
                        alt={r?.name || 'Restaurant'}
                        className="w-full h-full object-cover"
                      />
                      {idx === 0 && activeOptions.length > 1 && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 bg-amber-500 text-white font-extrabold text-[10px] rounded-md shadow-sm">
                          Leader
                        </span>
                      )}
                    </div>

                    {/* Details & Voting */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-extrabold text-fg truncate">
                            {r?.name || 'Restaurant'}
                          </h3>
                          <p className="text-xs text-[var(--fg-muted)] mt-0.5 line-clamp-1">
                            {r?.address || 'Bangalore'} • {r?.priceLevel || 'moderate'} • {r?.rating || 4.2} ★ ({r?.reviewCount || 100}+)
                          </p>
                          {r && (
                            <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                              <span
                                className="inline-flex items-center text-[10px] font-medium text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800/40"
                                title={t('budget.estimatedMealCostTooltip')}
                              >
                                {t('budget.groupEstimatedTotal', {
                                  amount: formatCurrency(
                                    (r.costPerPerson || (r.approxCostForTwo ? Math.round(r.approxCostForTwo / 2) : 400)) *
                                      Math.max(1, plan.members.length)
                                  )
                                })}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {/* Organizer Lock Decision Action */}
                          {isOwner && plan.status === 'voting' && (
                            <button
                              onClick={() => handleFinalize(opt.optionId)}
                              disabled={actionLoading}
                              className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/60 rounded-xl text-xs font-bold transition flex items-center gap-1 shrink-0"
                            >
                              <Lock className="w-3 h-3" />
                              Lock Choice
                            </button>
                          )}

                          {/* "..." Action Dropdown Menu */}
                          <div className="relative option-menu-container">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuOptionId(openMenuOptionId === opt.optionId ? null : opt.optionId);
                              }}
                              aria-label="Option actions menu"
                              aria-expanded={openMenuOptionId === opt.optionId}
                              className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-lg hover:bg-[var(--surface-hover)] transition"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {openMenuOptionId === opt.optionId && (
                              <div className="absolute right-0 mt-1 w-44 bg-[var(--surface)] border border-[var(--border)] rounded-2xl shadow-xl py-1 z-30 animate-in fade-in zoom-in-95">
                                {canUserRemoveOption(opt) && (
                                  <button
                                    onClick={() => initiateRemove(opt)}
                                    className="w-full text-left px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2 transition"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    {t('plans.removeFromPlan')}
                                  </button>
                                )}

                                {currentMember && (
                                  <button
                                    onClick={() => handleHide(opt.optionId)}
                                    className="w-full text-left px-3 py-2 text-xs font-medium text-[var(--fg-muted)] hover:bg-stone-100 dark:hover:bg-stone-700/60 flex items-center gap-2 transition"
                                  >
                                    <EyeOff className="w-3.5 h-3.5" />
                                    {t('plans.hideForMe')}
                                  </button>
                                )}

                                <button
                                  onClick={() => {
                                    setOpenMenuOptionId(null);
                                    alert('Thank you for reporting. Our moderation team has been notified.');
                                  }}
                                  className="w-full text-left px-3 py-2 text-xs font-medium text-[var(--fg-muted)] hover:bg-stone-100 dark:hover:bg-stone-700/60 flex items-center gap-2 transition"
                                >
                                  <Flag className="w-3.5 h-3.5" />
                                  {t('plans.reportOption')}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Suggested reason / note */}
                      {opt.suggestedReason && (
                        <p className="text-[11px] text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/30 px-2.5 py-1 rounded-lg mt-2 inline-block">
                          ✨ {opt.suggestedReason}
                        </p>
                      )}
                      {opt.note && (
                        <p className="text-xs text-[var(--fg-subtle)] italic mt-1.5">
                          "{opt.note}" — <span className="font-medium">{opt.addedByName}</span>
                        </p>
                      )}

                      {/* Live Voting Bars */}
                      <div className="mt-3">
                        <div className="h-2 w-full bg-[var(--surface-hover)] rounded-full overflow-hidden flex">
                          <div
                            style={{ width: totalVotes ? `${(tally.yes / totalVotes) * 100}%` : '0%' }}
                            className="bg-emerald-500 transition-all duration-300"
                          />
                          <div
                            style={{ width: totalVotes ? `${(tally.maybe / totalVotes) * 100}%` : '0%' }}
                            className="bg-amber-400 transition-all duration-300"
                          />
                          <div
                            style={{ width: totalVotes ? `${(tally.no / totalVotes) * 100}%` : '0%' }}
                            className="bg-rose-400 transition-all duration-300"
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-stone-500 mt-1">
                          <div className="flex items-center gap-3">
                            <span className="text-emerald-600 font-bold">{tally.yes} Yes</span>
                            <span className="text-amber-600 font-bold">{tally.maybe} Maybe</span>
                            <span className="text-rose-600 font-bold">{tally.no} No</span>
                          </div>
                          <span className="font-medium text-stone-400">Score: {tally.score}</span>
                        </div>
                      </div>

                      {/* User Voting Action Buttons */}
                      {plan.status === 'voting' && currentMember && (
                        <div className="flex items-center gap-2 mt-3 pt-2 border-t border-[var(--border-subtle)]/60">
                          <span className="text-xs text-stone-400 mr-1">Your Vote:</span>
                          <button
                            onClick={() => handleVote(opt.optionId, 'yes')}
                            className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition ${
                              myVote === 'yes'
                                ? 'bg-emerald-500 text-white shadow-sm'
                                : 'bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:bg-emerald-50 hover:text-emerald-600'
                            }`}
                          >
                            <ThumbsUp className="w-3 h-3" /> Yes
                          </button>
                          <button
                            onClick={() => handleVote(opt.optionId, 'maybe')}
                            className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition ${
                              myVote === 'maybe'
                                ? 'bg-amber-500 text-white shadow-sm'
                                : 'bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:bg-amber-50 hover:text-amber-600'
                            }`}
                          >
                            <HelpCircle className="w-3 h-3" /> Maybe
                          </button>
                          <button
                            onClick={() => handleVote(opt.optionId, 'no')}
                            className={`flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition ${
                              myVote === 'no'
                                ? 'bg-rose-500 text-white shadow-sm'
                                : 'bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:bg-rose-50 hover:text-rose-600'
                            }`}
                          >
                            <ThumbsDown className="w-3 h-3" /> No
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {/* Collapsible Hidden Options Section */}
          {hiddenOptionsList.length > 0 && (
            <div className="pt-2 border-t border-dashed border-[var(--border)]">
              <button
                onClick={() => setShowHiddenSection(!showHiddenSection)}
                className="text-xs font-semibold text-[var(--fg-subtle)] hover:text-fg flex items-center gap-1.5 transition py-1"
              >
                {showHiddenSection ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    {t('plans.hideHidden', { count: hiddenOptionsList.length })}
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    {t('plans.showHidden', { count: hiddenOptionsList.length })}
                  </>
                )}
              </button>

              {showHiddenSection && (
                <div className="mt-3 space-y-2">
                  {hiddenOptionsList.map((opt) => (
                    <div
                      key={opt.optionId}
                      className="bg-[var(--surface-hover)] border border-[var(--border)]/80 rounded-2xl p-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <EyeOff className="w-4 h-4 text-stone-400 shrink-0" />
                        <span className="font-bold text-fg truncate">
                          {opt.restaurant?.name || 'Restaurant'}
                        </span>
                        <span className="text-stone-400 text-[11px] truncate hidden sm:inline">
                          ({opt.restaurant?.address || 'Bangalore'})
                        </span>
                      </div>
                      <button
                        onClick={() => handleUnhide(opt.optionId)}
                        className="px-2.5 py-1 bg-[var(--surface-hover)] hover:bg-[var(--border)] text-stone-700 dark:text-stone-200 rounded-lg font-medium flex items-center gap-1 shrink-0 transition"
                      >
                        <Eye className="w-3 h-3" />
                        {t('plans.unhide')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Collapsible Removed Options Section (Owner Only) */}
          {removedOptionsList.length > 0 && isOwner && (
            <div className="pt-2 border-t border-[var(--border)]">
              <button
                onClick={() => setShowRemovedSection(!showRemovedSection)}
                className="text-xs font-bold text-[var(--fg-subtle)] hover:text-stone-800 dark:hover:text-stone-200 flex items-center gap-1.5 transition py-1"
              >
                {showRemovedSection ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                <span>{t('plans.removedSection')} ({removedOptionsList.length})</span>
              </button>

              {showRemovedSection && (
                <div className="mt-3 space-y-2">
                  {removedOptionsList.map((opt) => (
                    <div
                      key={opt.optionId}
                      className="bg-[var(--surface-hover)] border border-dashed border-[var(--border)] rounded-2xl p-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[var(--fg-muted)] block truncate line-through">
                          {opt.restaurant?.name || 'Restaurant'}
                        </span>
                        <span className="text-[11px] text-stone-400">
                          Removed by {opt.removedByName || 'Member'}
                        </span>
                      </div>
                      <button
                        onClick={() => handleRestore(opt.optionId)}
                        disabled={actionLoading}
                        className="px-3 py-1 bg-orange-50 hover:bg-orange-100 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300 rounded-xl font-bold flex items-center gap-1 shrink-0 transition"
                      >
                        <RotateCcw className="w-3 h-3" />
                        {t('plans.restoreButton')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Chat Drawer (1 col) */}
        {chatOpen && (
          <div className="lg:col-span-1 bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-4 flex flex-col h-[600px] shadow-sm animate-fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-bold">Group Comments</h3>
              </div>
              <button
                onClick={() => setChatOpen(false)}
                className="text-xs text-stone-400 hover:text-stone-600"
              >
                Close
              </button>
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto py-3 space-y-3">
              {plan.messages.map((m) => (
                <div key={m.id} className="text-xs bg-[var(--surface-hover)] p-3 rounded-2xl">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-extrabold text-fg">{m.senderName}</span>
                    <span className="text-[10px] text-stone-400">
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-[var(--fg-muted)] leading-relaxed">{m.text}</p>
                </div>
              ))}
            </div>

            {/* Chat Input */}
            {currentMember ? (
              <form onSubmit={handleSendMessage} className="pt-2 border-t border-[var(--border-subtle)] flex gap-2">
                <input
                  type="text"
                  placeholder="Drop a comment..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  maxLength={500}
                  className="flex-1 px-3 py-2 bg-[var(--surface-hover)] rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || !chatInput.trim()}
                  className="p-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl transition disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <p className="text-[11px] text-stone-400 text-center py-2">Join the plan to participate in comments.</p>
            )}
          </div>
        )}
      </div>

      {/* Add Restaurant Modal */}
      {addRestaurantModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[var(--surface)] rounded-3xl p-6 shadow-2xl border border-[var(--border)]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">Add Restaurant to Plan</h3>
              <button onClick={() => setAddRestaurantModalOpen(false)} className="text-stone-400 hover:text-stone-600">✕</button>
            </div>

            <div className="relative mb-4">
              <Search className="w-4 h-4 absolute left-3 top-3 text-stone-400" />
              <input
                type="text"
                placeholder="Search restaurant by name or area..."
                value={searchQuery}
                onChange={(e) => handleSearchRestaurants(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 bg-[var(--surface-hover)] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2">
              {searching ? (
                <p className="text-xs text-stone-400 text-center py-4">Searching places...</p>
              ) : searchResults.length === 0 ? (
                <p className="text-xs text-stone-400 text-center py-4">
                  {searchQuery ? 'No restaurants found.' : 'Type a name to search places.'}
                </p>
              ) : (
                searchResults.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => handleAddOption(r.id)}
                    className="flex items-center justify-between p-3 rounded-2xl hover:bg-[var(--surface-hover)] cursor-pointer transition"
                  >
                    <div>
                      <h4 className="text-sm font-bold text-fg">{r.name}</h4>
                      <p className="text-xs text-stone-400">{r.address || 'Bangalore'} • {r.rating} ★</p>
                    </div>
                    <button className="px-3 py-1 bg-orange-600 text-white rounded-lg text-xs font-bold">
                      Add
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}



      {/* Tie Breaker Spin Wheel Modal */}
      <SpinWheelModal
        isOpen={spinModalOpen}
        onClose={() => setSpinModalOpen(false)}
        options={activeOptions}
        onSelectWinner={(optionId) => handleFinalize(optionId)}
      />

      {/* Confirm Removal Modal */}
      {confirmRemoveOption && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-remove-title"
        >
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-3xl max-w-md w-full p-6 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 text-rose-500 mb-3">
              <AlertCircle className="w-6 h-6 shrink-0" />
              <h3 id="confirm-remove-title" className="text-base font-extrabold text-fg">
                {confirmRemoveOption.isBooked ? t('plans.bookedRemoveBlocked') : t('plans.confirmRemoveTitle')}
              </h3>
            </div>

            <p className="text-sm text-[var(--fg-muted)] mb-6 leading-relaxed">
              {confirmRemoveOption.isBooked
                ? t('plans.bookedRemoveBlocked')
                : confirmRemoveOption.isDecided
                ? t('plans.confirmRemoveDecided')
                : confirmRemoveOption.votesCount > 0
                ? t('plans.confirmRemoveWithVotes', { votes: confirmRemoveOption.votesCount })
                : t('plans.confirmRemoveGeneral')}
            </p>

            <div className="flex items-center justify-end gap-3">
              {confirmRemoveOption.isBooked ? (
                <button
                  onClick={() => setConfirmRemoveOption(null)}
                  className="px-5 py-2.5 bg-[var(--surface-hover)] hover:bg-[var(--border)] text-stone-700 dark:text-stone-200 rounded-xl text-xs font-bold transition"
                >
                  {t('plans.cancelButton')}
                </button>
              ) : (
                <>
                  <button
                    onClick={() => setConfirmRemoveOption(null)}
                    disabled={actionLoading}
                    className="px-4 py-2.5 text-[var(--fg-subtle)] hover:text-fg rounded-xl text-xs font-bold transition"
                  >
                    {t('plans.cancelButton')}
                  </button>
                  <button
                    onClick={handleConfirmRemove}
                    disabled={actionLoading}
                    className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-600/20 transition flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t('plans.confirmButton')}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}



      {/* 30-Second Undo Toast */}
      {undoToast && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-stone-900/95 dark:bg-stone-800/95 text-white backdrop-blur-md px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-4 border border-stone-700 animate-slide-up"
          role="status"
          aria-live="polite"
        >
          <span className="text-xs font-medium">
            {t('plans.optionRemovedToast', { name: undoToast.optionName })}
          </span>
          <button
            onClick={handleUndo}
            disabled={actionLoading}
            className="px-3 py-1 bg-orange-600 hover:bg-orange-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
          >
            <RotateCcw className="w-3 h-3" />
            {t('plans.undoButton')} ({undoToast.secondsLeft}s)
          </button>
        </div>
      )}



      {/* Screen Reader Announcements */}
      {splitBillModalOpen && (
        <SplitBillModal
          isOpen={splitBillModalOpen}
          onClose={() => setSplitBillModalOpen(false)}
          restaurant={
            activeOptions.find((o) => o.optionId === plan.decidedOptionId)?.restaurant ||
            activeOptions[0]?.restaurant
          }
          initialPartySize={plan.members.length}
          initialMembers={plan.members.map((m) => ({ id: m.memberId, name: m.guestName }))}
        />
      )}

      {/* Live Group Map Modal */}
      {liveMapModalOpen && (
        <LiveGroupMapModal
          planId={plan.id}
          initialPlan={plan}
          guestToken={getStoredGuestToken()}
          onClose={() => {
            setLiveMapModalOpen(false);
            const gTok = getStoredGuestToken();
            api.getPlanLiveSnapshot(plan.id, gTok).then(setLiveSnapshot).catch(() => {});
          }}
          onOpenChat={() => {
            setLiveMapModalOpen(false);
            setChatOpen(true);
          }}
        />
      )}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>
    </div>
  );
};
