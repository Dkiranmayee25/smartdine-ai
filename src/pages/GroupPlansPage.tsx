import React, { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  Calendar,
  Clock,
  MapPin,
  ChevronRight,
  Sparkles,
  Link as LinkIcon,
  Award,
  AlertCircle
} from 'lucide-react';
import { GroupPlan, Restaurant, PriceLevel } from '../types/index.js';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.js';
import { PlanDetailView } from '../components/PlanDetailView.js';

interface GroupPlansPageProps {
  initialCode?: string;
  initialPlanId?: string;
  onBookRestaurant?: (restaurant: Restaurant, initialDate?: string, partySize?: number) => void;
  onNavigateToLogin?: () => void;
}

export const GroupPlansPage: React.FC<GroupPlansPageProps> = ({
  initialCode,
  initialPlanId,
  onBookRestaurant,
  onNavigateToLogin
}) => {
  const { user } = useAuth();
  const [plans, setPlans] = useState<GroupPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(initialPlanId || null);
  const [selectedCode, setSelectedCode] = useState<string | null>(initialCode || null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [creating, setCreating] = useState(false);

  // New plan form
  const [title, setTitle] = useState('');
  const [occasion, setOccasion] = useState('Casual Dining');
  const [dateTime, setDateTime] = useState('');
  const [partySize, setPartySize] = useState(4);
  const [budget, setBudget] = useState<PriceLevel>('moderate');
  const [dietary, setDietary] = useState<string[]>([]);

  const loadPlans = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.getMyPlans();
      setPlans(res.plans || []);
    } catch {
      setPlans([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, [user]);

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      const res = await api.createPlan({
        title: title.trim(),
        occasion,
        dateTime: dateTime ? new Date(dateTime).toISOString() : new Date(Date.now() + 86400000).toISOString(),
        partySizeEstimate: partySize,
        budget,
        dietary
      });
      setCreateModalOpen(false);
      setSelectedPlanId(res.plan.id);
      setSelectedCode(null);
      loadPlans();
    } catch (err: any) {
      alert(err.message || 'Failed to create plan.');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCodeInput.trim().replace(/^.*planCode=/, '');
    if (!clean) return;
    setSelectedCode(clean);
    setSelectedPlanId(null);
  };

  if (selectedPlanId || selectedCode) {
    return (
      <PlanDetailView
        planId={selectedPlanId || ''}
        initialCode={selectedCode || undefined}
        onBack={() => {
          setSelectedPlanId(null);
          setSelectedCode(null);
          loadPlans();
        }}
        onBookRestaurant={onBookRestaurant}
      />
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Users className="w-6 h-6 text-[var(--accent)]" />
            <h1 className="text-3xl font-extrabold tracking-tight text-fg">
              Plan with Friends
            </h1>
          </div>
          <p className="text-sm text-[var(--fg-muted)]">
            Decide where to eat together with live voting, dietary matching, and group chat.
          </p>
        </div>

        <button
          onClick={() => {
            if (!user && onNavigateToLogin) {
              onNavigateToLogin();
              return;
            }
            setCreateModalOpen(true);
          }}
          className="flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold rounded-2xl shadow-lg transition transform active:scale-95 cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          Create New Plan
        </button>
      </div>

      {/* Join Plan by Link/Code Box */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-5 mb-8 shadow-sm">
        <form onSubmit={handleJoinByCode} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex-1 relative">
            <LinkIcon className="w-4 h-4 absolute left-3.5 top-3.5 text-[var(--fg-subtle)]" />
            <input
              type="text"
              placeholder="Have an invite link or plan code? Paste it here..."
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-[var(--surface-hover)] border border-[var(--border-subtle)] rounded-xl text-sm text-fg placeholder:text-[var(--fg-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>
          <button
            type="submit"
            disabled={!joinCodeInput.trim()}
            className="px-5 py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] font-bold rounded-xl text-sm transition disabled:opacity-50 cursor-pointer"
          >
            Open Plan
          </button>
        </form>
      </div>

      {/* Active Plans List */}
      <div>
        <h2 className="text-lg font-bold text-fg mb-4">
          Your Dining Plans ({plans.length})
        </h2>

        {loading ? (
          <p className="text-sm text-[var(--fg-muted)] py-8 text-center">Loading plans...</p>
        ) : plans.length === 0 ? (
          <div className="bg-[var(--surface)] border border-dashed border-[var(--border)] rounded-3xl p-10 text-center">
            <div className="w-14 h-14 bg-[var(--accent)]/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-7 h-7 text-[var(--accent)]" />
            </div>
            <h3 className="text-base font-bold text-fg">No dining plans yet</h3>
            <p className="text-xs text-[var(--fg-muted)] max-w-sm mx-auto mt-1 mb-5">
              Create a group plan to vote on restaurants with coworkers or friends, or paste an invite link above!
            </p>
            <button
              onClick={() => setCreateModalOpen(true)}
              className="px-5 py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-bold rounded-xl transition shadow-md cursor-pointer"
            >
              Start Your First Plan
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {plans.map((p) => {
              const decidedOpt = p.options.find((o) => o.optionId === p.decidedOptionId) || p.options[0];
              return (
                <div
                  key={p.id}
                  onClick={() => {
                    setSelectedPlanId(p.id);
                    setSelectedCode(null);
                  }}
                  className="bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)]/50 rounded-3xl p-5 cursor-pointer transition shadow-sm hover:shadow-md flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${
                        p.status === 'voting' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300' :
                        p.status === 'decided' ? 'bg-blue-500/15 text-blue-600 dark:text-blue-300' :
                        p.status === 'booked' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' :
                        'bg-[var(--surface-hover)] text-[var(--fg-muted)]'
                      }`}>
                        {p.status === 'voting' ? '● Voting' :
                         p.status === 'decided' ? '✓ Decided' :
                         p.status === 'booked' ? '★ Confirmed' : 'Cancelled'}
                      </span>
                      <span className="text-xs text-[var(--fg-subtle)] font-medium">{p.occasion}</span>
                    </div>

                    <h3 className="text-lg font-extrabold text-fg line-clamp-1">
                      {p.title}
                    </h3>

                    {decidedOpt && (
                      <p className="text-xs text-[var(--fg-muted)] mt-1 flex items-center gap-1">
                        <Award className="w-3.5 h-3.5 text-amber-500" />
                        {p.status === 'decided' || p.status === 'booked' ? 'Selected:' : 'Top Option:'}{' '}
                        <span className="font-semibold text-fg">{decidedOpt.restaurant?.name || 'Restaurant'}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between mt-5 pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--fg-subtle)]">
                    <span className="flex items-center gap-1 font-medium">
                      <Calendar className="w-3.5 h-3.5 text-[var(--accent)]" />
                      {new Date(p.dateTime).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </span>
                    <span className="flex items-center gap-1 font-medium">
                      <Users className="w-3.5 h-3.5 text-[var(--accent)]" />
                      {p.members.length} member{p.members.length === 1 ? '' : 's'}
                    </span>
                    <ChevronRight className="w-4 h-4 text-[var(--fg-subtle)]" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Plan Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-[var(--surface)] rounded-3xl p-6 shadow-2xl border border-[var(--border)] text-fg">
            <h3 className="text-xl font-extrabold mb-1">Create Group Dining Plan</h3>
            <p className="text-xs text-[var(--fg-muted)] mb-5">
              Set up the occasion and invite friends with a shareable link.
            </p>

            <form onSubmit={handleCreatePlan} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-fg mb-1">
                  Plan Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Friday Team Lunch, Amit's Birthday"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl text-sm text-fg placeholder:text-[var(--fg-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-fg mb-1">
                    Occasion
                  </label>
                  <select
                    value={occasion}
                    onChange={(e) => setOccasion(e.target.value)}
                    className="w-full px-3 py-2.5 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl text-xs text-fg focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  >
                    <option value="Casual Dining" className="bg-[var(--surface)] text-fg">Casual Dining</option>
                    <option value="Birthday" className="bg-[var(--surface)] text-fg">Birthday Celebration</option>
                    <option value="Team Lunch" className="bg-[var(--surface)] text-fg">Team Lunch</option>
                    <option value="Weekend Brunch" className="bg-[var(--surface)] text-fg">Weekend Brunch</option>
                    <option value="Date Night" className="bg-[var(--surface)] text-fg">Date Night</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-fg mb-1">
                    Party Size
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={30}
                    value={partySize}
                    onChange={(e) => setPartySize(parseInt(e.target.value, 10) || 4)}
                    className="w-full px-3 py-2.5 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl text-xs text-fg focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-fg mb-1">
                  Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={dateTime}
                  onChange={(e) => setDateTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl text-xs text-fg focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-fg mb-1">
                  Budget Level
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['budget', 'moderate', 'expensive', 'luxury'] as PriceLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setBudget(lvl)}
                      className={`py-2 text-xs font-bold rounded-xl capitalize transition cursor-pointer ${
                        budget === lvl
                          ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm'
                          : 'bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--fg-muted)] hover:text-fg'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-fg mb-1">
                  Dietary Preferences
                </label>
                <div className="flex flex-wrap gap-2">
                  {['pureVeg', 'jain', 'halal', 'vegan', 'glutenFree'].map((tag) => {
                    const isSelected = dietary.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          setDietary(
                            isSelected ? dietary.filter((d) => d !== tag) : [...dietary, tag]
                          );
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-[var(--border)] text-[var(--fg-muted)] hover:text-fg'
                        }`}
                      >
                        {isSelected ? '✓ ' : ''}{tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2.5 text-[var(--fg-muted)] hover:text-fg text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || !title.trim()}
                  className="px-5 py-2.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-bold rounded-xl transition shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {creating ? 'Creating...' : 'Create & Get Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
