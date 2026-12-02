import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DiscoveryPage } from './DiscoveryPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';
import { useAuth } from '../context/AuthContext.js';
import { useLocation } from '../context/LocationContext.js';
import { api } from '../api/client.js';
import { Restaurant } from '../types/index.js';

export const ExplorePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q') || searchParams.get('area') || '';
  const { user } = useAuth();
  const locationCtx = useLocation();
  const [favourites, setFavourites] = useState<string[]>([]);

  const currentCoords = locationCtx.coords || { lat: 12.9716, lng: 77.5946 };
  const currentLocationLabel = locationCtx.label || 'Bengaluru, India';
  const currentRadius = locationCtx.radiusKm;

  useEffect(() => {
    if (user) {
      api.getFavourites().then((list) => {
        setFavourites(list.map((f) => f.restaurant.id));
      }).catch(() => {});
    } else {
      setFavourites([]);
    }
  }, [user]);

  const handleToggleFavourite = async (restaurantId: string) => {
    if (!user) {
      navigate(`/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    try {
      const res = await api.toggleFavourite(restaurantId);
      if (res.isFavourite) {
        setFavourites((prev) => [...prev, restaurantId]);
      } else {
        setFavourites((prev) => prev.filter((id) => id !== restaurantId));
      }
    } catch {}
  };

  return (
    <div className="space-y-4 text-left">
      <PageMeta
        title={query ? `Explore Restaurants for "${query}"` : 'Explore Top Restaurants & Cuisines'}
        description={`Explore restaurants, filter by pure veg, ratings, distance, and book tables in ${currentLocationLabel}.`}
      />

      <Breadcrumbs
        items={[
          { label: 'Explore Dining', current: !query },
          ...(query ? [{ label: query, current: true }] : [])
        ]}
      />

      <DiscoveryPage
        onSelectRestaurant={(r: Restaurant) => navigate(`/restaurant/${r.id}`)}
        currentLocationLabel={currentLocationLabel}
        currentCoords={currentCoords}
        currentRadius={currentRadius}
        onOpenLocationModal={() => locationCtx.openLocationModal()}
        favourites={favourites}
        onToggleFavourite={handleToggleFavourite}
        initialQuery={query}
        initialQuerySource="text"
      />
    </div>
  );
};
