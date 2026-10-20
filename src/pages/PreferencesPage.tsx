import React, { useState, useEffect } from 'react';
import { Sliders, Save, CheckCircle, ShieldCheck } from 'lucide-react';
import { PriceLevel, DietaryOptions } from '../types/index.js';
import { useAuth } from '../context/AuthContext.js';

interface PreferencesPageProps {
  onNavigateToLogin?: () => void;
}

export const PreferencesPage: React.FC<PreferencesPageProps> = ({ onNavigateToLogin }) => {
  const { user, updatePreferences } = useAuth();
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [budget, setBudget] = useState<PriceLevel[]>([]);
  const [dietary, setDietary] = useState<Array<keyof DietaryOptions>>([]);
  const [strictDietaryOnly, setStrictDietaryOnly] = useState<boolean>(false);
  const [minRating, setMinRating] = useState<number>(4.0);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(15);
  const [preferredAmbience, setPreferredAmbience] = useState<string[]>([]);
  const [occasions, setOccasions] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (user?.preferences) {
      setCuisines(user.preferences.cuisines || []);
      setBudget(user.preferences.budget || ['budget', 'moderate']);
      setDietary(user.preferences.dietaryRestrictions || []);
      setStrictDietaryOnly(user.preferences.strictDietaryOnly || false);
      setMinRating(user.preferences.minRating || 4.0);
      setMaxDistanceKm(user.preferences.maxDistanceKm || 15);
      setPreferredAmbience(user.preferences.preferredAmbience || []);
      setOccasions(user.preferences.occasions || []);
    }
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-amber-500/10 text-amber-500 mx-auto flex items-center justify-center">
          <Sliders className="w-8 h-8" />
        </div>
        <h2 className="font-serif text-2xl font-bold text-white">Sign In to Customize Preferences</h2>
        <p className="text-xs text-stone-400 max-w-md mx-auto">
          Personalized dietary restrictions, budget tiers, and favorite cuisines are linked to your secure user account.
        </p>
        {onNavigateToLogin && (
          <button
            onClick={onNavigateToLogin}
            className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs transition-colors shadow-md"
          >
            Sign In or Register
          </button>
        )}
      </div>
    );
  }

  const availableCuisines = [
    'South Indian',
    'North Indian',
    'Continental',
    'Italian',
    'Pan-Asian',
    'Biryani',
    'Healthy Food',
    'European',
    'American',
    'Japanese',
    'Mediterranean',
    'Desserts'
  ];

  const availableDietary: Array<{ key: keyof DietaryOptions; label: string; desc: string }> = [
    { key: 'pureVeg', label: 'Pure Vegetarian', desc: '100% vegetarian premises only' },
    { key: 'jain', label: 'Jain Compliant', desc: 'Strictly zero root vegetables (no onion, no garlic)' },
    { key: 'halal', label: 'Halal Certified', desc: 'Verified Halal certified meat sourcing' },
    { key: 'vegan', label: 'Vegan / Plant-Based', desc: 'Zero dairy, eggs, or animal by-products' },
    { key: 'glutenFree', label: 'Gluten-Free', desc: 'Celiac safe, dedicated gluten-free options' },
    { key: 'nutFree', label: 'Nut-Free Safety', desc: 'Allergen caution for peanut / tree nut allergies' }
  ];

  const availableAmbience = ['Cozy', 'Romantic', 'Lively', 'Quiet', 'Outdoor Seating', 'Fine Dining', 'Historic', 'Casual'];
  const availableOccasions = ['Casual Dining', 'Date Night', 'Family Gathering', 'Business Lunch', 'Celebration', 'Breakfast'];

  const toggleArrayItem = <T,>(item: T, list: T[], setList: (val: T[]) => void) => {
    if (list.includes(item)) {
      setList(list.filter((x) => x !== item));
    } else {
      setList([...list, item]);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);

    try {
      await updatePreferences({
        cuisines,
        budget,
        dietaryRestrictions: dietary,
        strictDietaryOnly,
        minRating,
        maxDistanceKm,
        preferredAmbience,
        occasions
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3500);
    } catch (err) {
      console.error('Failed to update preferences', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="pb-4 border-b border-stone-800">
        <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-amber-500 mb-1">
          <Sliders className="w-4 h-4" />
          <span>Personalization Engine</span>
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white">
          Personal Dining Preferences
        </h1>
        <p className="text-xs text-stone-400 mt-1">
          Your profile automatically steers RAG recommendations and multi-factor ranking weights.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-8">
        {saveSuccess && (
          <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 text-xs flex items-center space-x-2 animate-fade-in">
            <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>Preferences saved successfully! Future RAG recommendations will automatically incorporate these preferences.</span>
          </div>
        )}

        <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-base text-white flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Dietary Restrictions & Allergies</span>
              </h3>
              <p className="text-xs text-stone-400">Enforced strictly by the deterministic hard-filtering layer</p>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-xs text-stone-300">Strict Enforcement</span>
              <button
                type="button"
                onClick={() => setStrictDietaryOnly(!strictDietaryOnly)}
                className={`w-11 h-6 rounded-full transition-colors relative ${
                  strictDietaryOnly ? 'bg-emerald-600' : 'bg-stone-700'
                }`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    strictDietaryOnly ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {availableDietary.map((d) => {
              const active = dietary.includes(d.key);
              return (
                <div
                  key={d.key}
                  onClick={() => toggleArrayItem(d.key, dietary, setDietary)}
                  className={`p-3.5 rounded-2xl border text-xs cursor-pointer transition-all ${
                    active
                      ? 'bg-emerald-950/40 border-emerald-500/60 text-emerald-200 shadow-md'
                      : 'bg-stone-850 border-stone-800 text-stone-300 hover:bg-stone-800'
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold mb-1">
                    <span>{d.label}</span>
                    {active && <span className="text-emerald-400 font-bold">✓ Active</span>}
                  </div>
                  <p className="text-[11px] text-stone-400">{d.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 space-y-4 shadow-xl">
          <h3 className="font-serif font-bold text-base text-white">Default Budget Range</h3>
          <p className="text-xs text-stone-400">Select one or more tiers you prefer dining in</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { val: 'budget' as PriceLevel, label: '₹ Budget', desc: '< ₹ 400 for two' },
              { val: 'moderate' as PriceLevel, label: '₹₹ Mid-Range', desc: '₹ 700 - ₹ 1,500' },
              { val: 'expensive' as PriceLevel, label: '₹₹₹ Premium', desc: '₹ 2,000 - ₹ 3,000' },
              { val: 'luxury' as PriceLevel, label: '₹₹₹₹ Luxury', desc: '> ₹ 3,500' }
            ].map((b) => {
              const active = budget.includes(b.val);
              return (
                <button
                  type="button"
                  key={b.val}
                  onClick={() => toggleArrayItem(b.val, budget, setBudget)}
                  className={`p-3.5 rounded-2xl border text-center transition-all ${
                    active
                      ? 'bg-amber-600 border-amber-500 text-white shadow-md'
                      : 'bg-stone-850 border-stone-800 text-stone-300 hover:bg-stone-800'
                  }`}
                >
                  <span className="block font-bold text-xs">{b.label}</span>
                  <span className="block text-[10px] text-stone-400 mt-1">{b.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 space-y-4 shadow-xl">
          <h3 className="font-serif font-bold text-base text-white">Preferred Cuisines</h3>
          <p className="text-xs text-stone-400">Weighted higher in the multi-factor scoring formula</p>
          <div className="flex flex-wrap gap-2">
            {availableCuisines.map((c) => {
              const active = cuisines.includes(c);
              return (
                <button
                  type="button"
                  key={c}
                  onClick={() => toggleArrayItem(c, cuisines, setCuisines)}
                  className={`px-3.5 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                    active
                      ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                      : 'bg-stone-850 border-stone-800 text-stone-300 hover:bg-stone-800'
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 space-y-3 shadow-xl">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-white">Default Search Radius</span>
              <span className="font-bold text-amber-400">{maxDistanceKm} km</span>
            </div>
            <input
              type="range"
              min="2"
              max="40"
              step="1"
              value={maxDistanceKm}
              onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
              className="w-full accent-amber-500 h-1.5 bg-stone-700 rounded-lg cursor-pointer"
            />
            <p className="text-[10px] text-stone-400">Calculated via Haversine distance from your location</p>
          </div>

          <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 space-y-3 shadow-xl">
            <div className="flex justify-between items-center text-xs">
              <span className="font-semibold text-white">Minimum Rating Cutoff</span>
              <span className="font-bold text-amber-400">{minRating} ★+</span>
            </div>
            <input
              type="range"
              min="3.0"
              max="4.8"
              step="0.1"
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              className="w-full accent-amber-500 h-1.5 bg-stone-700 rounded-lg cursor-pointer"
            />
            <p className="text-[10px] text-stone-400">Disqualifies restaurants below this verified score</p>
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-stone-900 border border-stone-800 space-y-5 shadow-xl">
          <div>
            <h3 className="font-serif font-bold text-base text-white mb-2">Preferred Dining Ambience</h3>
            <div className="flex flex-wrap gap-2">
              {availableAmbience.map((a) => {
                const active = preferredAmbience.includes(a);
                return (
                  <button
                    type="button"
                    key={a}
                    onClick={() => toggleArrayItem(a, preferredAmbience, setPreferredAmbience)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                      active
                        ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                        : 'bg-stone-850 border-stone-800 text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    {a}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="font-serif font-bold text-base text-white mb-2">Frequent Dining Occasions</h3>
            <div className="flex flex-wrap gap-2">
              {availableOccasions.map((o) => {
                const active = occasions.includes(o);
                return (
                  <button
                    type="button"
                    key={o}
                    onClick={() => toggleArrayItem(o, occasions, setOccasions)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-all ${
                      active
                        ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                        : 'bg-stone-850 border-stone-800 text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    {o}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs shadow-xl shadow-orange-600/25 transition-all flex items-center justify-center space-x-2"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Saving Profile...' : 'Save Dining Preferences'}</span>
        </button>
      </form>
    </div>
  );
};
