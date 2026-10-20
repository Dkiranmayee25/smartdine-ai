import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Search,
  MapPin,
  ArrowRight,
  ShieldCheck,
  Compass,
  CheckCircle,
  Star,
  Mic
} from 'lucide-react';
import { Restaurant } from '../types/index.js';
import { api } from '../api/client.js';
import { RestaurantCard } from '../components/RestaurantCard.js';
import { VoiceSearchModal } from '../components/VoiceSearchModal.js';

interface LandingPageProps {
  onSearch: (query: string, source?: 'text' | 'voice', confidence?: number) => void;
  onSelectRestaurant: (restaurant: Restaurant) => void;
  onNavigate: (tab: string) => void;
  currentLocationLabel: string;
  onOpenLocationModal: () => void;
  favourites: string[];
  onToggleFavourite: (id: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onSearch,
  onSelectRestaurant,
  onNavigate,
  currentLocationLabel,
  onOpenLocationModal,
  favourites,
  onToggleFavourite
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [featuredRestaurants, setFeaturedRestaurants] = useState<Restaurant[]>([]);
  const [loadingFeatured, setLoadingFeatured] = useState(true);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);

  useEffect(() => {
    async function loadFeatured() {
      try {
        const res = await api.searchRestaurants({ limit: 6, sortBy: 'rating' });
        setFeaturedRestaurants(res.restaurants);
      } catch (e) {
        console.error('Failed to load featured restaurants', e);
      } finally {
        setLoadingFeatured(false);
      }
    }
    loadFeatured();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchInput.trim() || `Top restaurants in ${currentLocationLabel || 'Bengaluru'}`;
    onSearch(query, 'text');
  };

  const sampleQueries = [
    'Find highly rated vegetarian restaurants within five kilometres under 500 rupees.',
    'Affordable South Indian breakfast spots under ₹ 300',
    'Romantic rooftop Italian restaurant with wine for date night',
    'Authentic Halal biryani and kebabs within 10 km',
    'Quiet cafe with vegan and gluten-free bowls for work'
  ];

  return (
    <div className="space-y-16 pb-16">
      <section className="relative overflow-hidden pt-8 pb-16 md:pt-16 md:pb-24 border-b border-stone-850">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-8">
            <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold mb-6 animate-fade-in">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Retrieval-Augmented Generation (RAG) Architecture</span>
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-white mb-6 leading-[1.15]">
              Your next great meal <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-orange-400 to-amber-200">
                starts here.
              </span>
            </h1>
            <p className="text-base sm:text-lg text-stone-300 font-sans leading-relaxed max-w-2xl mx-auto">
              Discover restaurants that match your taste, budget, location, and occasion with AI-powered recommendations grounded in real restaurant information.
            </p>
          </div>

          <div className="max-w-2xl mx-auto mb-8">
            <form
              onSubmit={handleSearchSubmit}
              className="relative p-2 bg-stone-900 border border-stone-750 hover:border-amber-500/60 rounded-2xl shadow-2xl shadow-black/60 transition-all flex flex-col sm:flex-row gap-2"
            >
              <div className="flex-1 flex items-center px-3 gap-2">
                <Search className="w-5 h-5 text-amber-500 shrink-0" />
                <input
                  type="text"
                  placeholder="e.g. Find highly rated vegetarian restaurants under 500 rupees..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="w-full bg-transparent text-sm text-white placeholder-stone-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIsVoiceModalOpen(true)}
                  title="Search with Voice (Web Speech API)"
                  aria-label="Search with voice"
                  className="p-2 rounded-xl bg-stone-850 hover:bg-amber-500/20 text-stone-400 hover:text-amber-400 border border-stone-750 hover:border-amber-500/40 transition-colors shrink-0"
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenLocationModal}
                className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-stone-850 text-xs text-stone-300 hover:text-white shrink-0 hover:bg-stone-800 transition-colors"
              >
                <MapPin className="w-3.5 h-3.5 text-amber-500" />
                <span className="max-w-[110px] truncate">{currentLocationLabel || 'Bengaluru'}</span>
              </button>

              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-semibold text-xs shadow-lg shadow-orange-600/25 transition-all flex items-center justify-center space-x-2 shrink-0"
              >
                <span>Ask SmartDine</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <VoiceSearchModal
              isOpen={isVoiceModalOpen}
              onClose={() => setIsVoiceModalOpen(false)}
              onConfirmQuery={(spokenQuery, confidence) => {
                setSearchInput(spokenQuery);
                onSearch(spokenQuery, 'voice', confidence);
              }}
              contextHint={currentLocationLabel}
            />

            <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 text-xs text-stone-400">
              <span className="text-[11px] font-medium text-stone-500 mr-1">Try:</span>
              {sampleQueries.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setSearchInput(q);
                    onSearch(q);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-stone-850 hover:bg-stone-800 border border-stone-800 hover:border-amber-500/40 text-stone-300 hover:text-amber-300 transition-colors text-[11px]"
                >
                  &ldquo;{q}&rdquo;
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto pt-4">
            <div
              onClick={() => onNavigate('discovery')}
              className="p-4 rounded-xl bg-stone-900/80 border border-stone-800 hover:border-amber-500/40 cursor-pointer transition-all flex items-center space-x-3 group"
            >
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Compass className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-semibold text-xs text-white group-hover:text-amber-400 transition-colors">Catalog Discovery</h4>
                <p className="text-[11px] text-stone-400">Browse by cuisine, radius & dietary tags</p>
              </div>
            </div>

            <div
              onClick={() => onNavigate('ai-assistant')}
              className="p-4 rounded-xl bg-stone-900/80 border border-stone-800 hover:border-amber-500/40 cursor-pointer transition-all flex items-center space-x-3 group"
            >
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-semibold text-xs text-white group-hover:text-amber-400 transition-colors">Grounded AI RAG</h4>
                <p className="text-[11px] text-stone-400">Conversational assistant with evidence trace</p>
              </div>
            </div>

            <div
              onClick={() => onNavigate('evaluation')}
              className="p-4 rounded-xl bg-stone-900/80 border border-stone-800 hover:border-amber-500/40 cursor-pointer transition-all flex items-center space-x-3 group"
            >
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center group-hover:scale-105 transition-transform">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-semibold text-xs text-white group-hover:text-amber-400 transition-colors">Academic Metrics</h4>
                <p className="text-[11px] text-stone-400">Precision@K, NDCG@K & Latency Benchmarks</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-amber-500 mb-1">
              <Star className="w-4 h-4 fill-amber-500" />
              <span>Verified Top Rated Dining</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-white">
              Featured Restaurant Recommendations
            </h2>
          </div>
          <button
            onClick={() => onNavigate('discovery')}
            className="text-xs font-semibold text-amber-400 hover:text-amber-300 flex items-center space-x-1"
          >
            <span>Explore All Restaurants</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loadingFeatured ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-80 bg-stone-900 rounded-2xl animate-pulse border border-stone-800" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredRestaurants.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                restaurant={restaurant}
                isFavourite={favourites.includes(restaurant.id)}
                onToggleFavourite={onToggleFavourite}
                onSelect={onSelectRestaurant}
                showMatchScore={false}
              />
            ))}
          </div>
        )}
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 sm:p-12 rounded-3xl bg-gradient-to-b from-stone-900 to-stone-950 border border-stone-850">
          <div className="max-w-3xl mx-auto text-center mb-12">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-500 mb-2 block">
              Architectural Distinction
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-white mb-4">
              How SmartDine AI Works: Grounded RAG vs. Generic Chatbots
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              Unlike generic chatbots that hallucinate restaurant facts, prices, and dietary claims from training memory, SmartDine AI executes a strict evidence-first RAG pipeline.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto mb-10">
            <div className="p-6 rounded-2xl bg-stone-950 border border-rose-900/30">
              <h3 className="font-semibold text-rose-400 text-sm mb-3 flex items-center space-x-2">
                <span>Traditional Generic Chatbot</span>
              </h3>
              <ul className="space-y-2 text-xs text-stone-400">
                <li className="flex items-start space-x-2">
                  <span className="text-rose-500 font-bold shrink-0">✕</span>
                  <span>Invents non-existent restaurants or permanently closed spots.</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="text-rose-500 font-bold shrink-0">✕</span>
                  <span>Guesses menu prices and dish availability with outdated memory.</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="text-rose-500 font-bold shrink-0">✕</span>
                  <span>Dangerous assumption of allergen safety and dietary compliance.</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="text-rose-500 font-bold shrink-0">✕</span>
                  <span>No geographic distance bounds or live opening hours validation.</span>
                </li>
              </ul>
            </div>

            <div className="p-6 rounded-2xl bg-amber-950/20 border border-amber-500/40 shadow-xl shadow-amber-500/5">
              <h3 className="font-semibold text-amber-400 text-sm mb-3 flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>SmartDine AI Grounded RAG</span>
              </h3>
              <ul className="space-y-2 text-xs text-stone-300">
                <li className="flex items-start space-x-2">
                  <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Deterministic Candidate Retrieval:</strong> Real coordinates and catalog records.</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Zero Dietary Compromise:</strong> Mandatory restrictions strictly enforced.</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Haversine Geo-Radius:</strong> Exact kilometer distances calculated.</span>
                </li>
                <li className="flex items-start space-x-2">
                  <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Gemini Grounded Synthesis:</strong> Generates rationales based only on retrieved evidence.</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-stone-800 pt-8">
            <h4 className="text-center font-semibold text-xs text-stone-300 uppercase tracking-wider mb-6">
              The 5-Stage RAG Execution Flow
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-center text-xs">
              <div className="p-3 rounded-xl bg-stone-900 border border-stone-800">
                <div className="text-[10px] font-bold text-amber-500 uppercase">Stage 1</div>
                <div className="font-semibold text-white mt-1">Constraint Extraction</div>
                <p className="text-[10px] text-stone-400 mt-1">NLP parses dietary, budget, radius & occasion</p>
              </div>
              <div className="p-3 rounded-xl bg-stone-900 border border-stone-800">
                <div className="text-[10px] font-bold text-amber-500 uppercase">Stage 2</div>
                <div className="font-semibold text-white mt-1">Geo Retrieval</div>
                <p className="text-[10px] text-stone-400 mt-1">Fetches places via Haversine distance index</p>
              </div>
              <div className="p-3 rounded-xl bg-stone-900 border border-stone-800">
                <div className="text-[10px] font-bold text-amber-500 uppercase">Stage 3</div>
                <div className="font-semibold text-white mt-1">Hard Filtering</div>
                <p className="text-[10px] text-stone-400 mt-1">Eliminates non-compliant dietary or budget items</p>
              </div>
              <div className="p-3 rounded-xl bg-stone-900 border border-stone-800">
                <div className="text-[10px] font-bold text-amber-500 uppercase">Stage 4</div>
                <div className="font-semibold text-white mt-1">Weighted Ranking</div>
                <p className="text-[10px] text-stone-400 mt-1">Scores candidates based on preferences</p>
              </div>
              <div className="p-3 rounded-xl bg-stone-900 border border-stone-800">
                <div className="text-[10px] font-bold text-amber-500 uppercase">Stage 5</div>
                <div className="font-semibold text-white mt-1">Gemini Synthesis</div>
                <p className="text-[10px] text-stone-400 mt-1">Generates grounded explanations & audit trace</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
