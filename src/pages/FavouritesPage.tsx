import React, { useState, useEffect } from 'react';
import { Heart, ChevronRight } from 'lucide-react';
import { Restaurant, FavouriteItem } from '../types/index.js';
import { api } from '../api/client.js';
import { RestaurantCard } from '../components/RestaurantCard.js';
import { useAuth } from '../context/AuthContext.js';

interface FavouritesPageProps {
  onSelectRestaurant: (restaurant: Restaurant) => void;
  onNavigateToDiscovery: () => void;
  onNavigateToLogin?: () => void;
  favourites: string[];
  onToggleFavourite: (id: string) => void;
}

export const FavouritesPage: React.FC<FavouritesPageProps> = ({
  onSelectRestaurant,
  onNavigateToDiscovery,
  onNavigateToLogin,
  favourites,
  onToggleFavourite
}) => {
  const { user } = useAuth();
  const [favouriteItems, setFavouriteItems] = useState<FavouriteItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadFavs() {
      if (!user) {
        setFavouriteItems([]);
        setLoading(false);
        return;
      }
      try {
        const list = await api.getFavourites();
        setFavouriteItems(list);
      } catch (err) {
        console.error('Failed to load favourites', err);
      } finally {
        setLoading(false);
      }
    }
    loadFavs();
  }, [favourites, user]);

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-rose-500/10 text-rose-500 mx-auto flex items-center justify-center">
          <Heart className="w-8 h-8" />
        </div>
        <h2 className="font-serif text-2xl font-bold text-fg">Sign In to View Saved Places</h2>
        <p className="text-xs text-[var(--fg-subtle)] max-w-md mx-auto">
          Your bookmarked restaurants and personal dining notes are saved to your account. Sign in to access your collection.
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div>
          <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-rose-500 mb-1">
            <Heart className="w-4 h-4 fill-current" />
            <span>Saved Places</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-fg">
            Your Favourite Restaurants ({favouriteItems.length})
          </h1>
          <p className="text-xs text-[var(--fg-subtle)] mt-1">
            Quick access to your curated dining collection and personal bookmarks
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 bg-[var(--surface)] rounded-2xl animate-pulse border border-[var(--border)]" />
          ))}
        </div>
      ) : favouriteItems.length === 0 ? (
        <div className="p-16 text-center bg-[var(--surface)] border border-[var(--border)] rounded-3xl space-y-4 max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-3xl bg-rose-500/10 text-rose-500 mx-auto flex items-center justify-center">
            <Heart className="w-8 h-8" />
          </div>
          <h3 className="font-serif font-bold text-xl text-fg">No Favourites Saved Yet</h3>
          <p className="text-xs text-[var(--fg-subtle)] leading-relaxed">
            As you explore restaurants and receive RAG recommendations, click the heart icon on any restaurant card to save it here.
          </p>
          <button
            onClick={onNavigateToDiscovery}
            className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs shadow-md transition-colors inline-flex items-center space-x-1.5"
          >
            <span>Discover Restaurants</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {favouriteItems.map((item) => (
            <div key={item.restaurant.id} className="relative flex flex-col">
              <RestaurantCard
                restaurant={item.restaurant}
                isFavourite={true}
                onToggleFavourite={onToggleFavourite}
                onSelect={onSelectRestaurant}
                showMatchScore={false}
              />
              {item.notes && (
                <div className="mt-2 p-2.5 rounded-xl bg-stone-850 border border-[var(--border)] text-[11px] text-[var(--fg-muted)]">
                  <span className="font-semibold text-amber-400 block mb-0.5">Your Note:</span>
                  <p className="italic">&ldquo;{item.notes}&rdquo;</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
