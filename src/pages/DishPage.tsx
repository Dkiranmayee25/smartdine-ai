import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Utensils, Compass, Star, MapPin, Sparkles } from 'lucide-react';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';
import { Chip } from '../components/ui/Chip.js';
import { Skeleton } from '../components/ui/Skeleton.js';
import { RestaurantCard } from '../components/RestaurantCard.js';
import { api } from '../api/client.js';
import { Restaurant } from '../types/index.js';
import { useAuth } from '../context/AuthContext.js';

export const DishPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const dishName = (slug || 'dish').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterVegOnly, setFilterVegOnly] = useState(false);
  const [filterHighRating, setFilterHighRating] = useState(false);
  const [favourites, setFavourites] = useState<string[]>([]);

  useEffect(() => {
    if (user) {
      api.getFavourites().then((list) => setFavourites(list.map((f) => f.restaurant.id))).catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    setLoading(true);
    api.searchRestaurants({ query: dishName })
      .then((res) => {
        setRestaurants(res.restaurants || []);
      })
      .catch(() => setRestaurants([]))
      .finally(() => setLoading(false));
  }, [dishName]);

  const filtered = restaurants.filter((r) => {
    if (filterVegOnly && !r.dietary?.pureVeg) return false;
    if (filterHighRating && r.rating < 4.5) return false;
    return true;
  });

  return (
    <div className="space-y-6 text-left max-w-7xl mx-auto">
      <PageMeta
        title={`Best ${dishName} in Bengaluru`}
        description={`Find top-rated restaurants, authentic places, and menus famous for ${dishName} near you.`}
      />

      <Breadcrumbs
        items={[
          { label: 'Explore', href: '/explore' },
          { label: 'Dishes', href: '/explore' },
          { label: dishName, current: true }
        ]}
      />

      {/* Dish Hero Block */}
      <div className="p-6 sm:p-8 rounded-[var(--radius-card)] bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-sm)] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--accent)]/15 text-[var(--accent)] text-xs font-bold uppercase tracking-wider">
            <Utensils className="w-3.5 h-3.5" />
            <span>Famous For This Dish</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--fg)] tracking-tight">
            Best {dishName} Near You
          </h1>
          <p className="text-xs sm:text-sm text-[var(--fg-muted)] leading-relaxed">
            Curated list of restaurants and food joints verified for serving authentic, high-quality {dishName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Chip
            selected={filterVegOnly}
            onClick={() => setFilterVegOnly((prev) => !prev)}
            variant="default"
          >
            Pure Veg Only
          </Chip>
          <Chip
            selected={filterHighRating}
            onClick={() => setFilterHighRating((prev) => !prev)}
            variant="default"
          >
            4.5+ Rating
          </Chip>
        </div>
      </div>

      {/* Results List */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="space-y-3">
              <Skeleton height={200} className="w-full rounded-2xl" />
              <Skeleton height={20} width="70%" />
              <Skeleton height={14} width="40%" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 space-y-4">
          <div className="w-14 h-14 rounded-full bg-[var(--surface-hover)] border border-[var(--border)] flex items-center justify-center text-[var(--accent)] mx-auto">
            <Compass className="w-7 h-7" />
          </div>
          <h3 className="font-serif text-lg font-bold text-[var(--fg)]">No Spots Found for "{dishName}"</h3>
          <p className="text-xs text-[var(--fg-subtle)] max-w-md mx-auto">
            Try adjusting your filters or search across all dining categories in Explore.
          </p>
          <button
            onClick={() => navigate('/explore')}
            className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
          >
            Go to Explore
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((r) => (
            <RestaurantCard
              key={r.id}
              restaurant={r}
              onSelect={() => navigate(`/restaurant/${r.id}`)}
              isFavourite={favourites.includes(r.id)}
              onToggleFavourite={() => {}}
              viewMode="grid"
            />
          ))}
        </div>
      )}
    </div>
  );
};
