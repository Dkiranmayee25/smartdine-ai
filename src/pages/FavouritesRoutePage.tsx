import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FavouritesPage } from './FavouritesPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';
import { useAuth } from '../context/AuthContext.js';
import { api } from '../api/client.js';
import { Restaurant } from '../types/index.js';

export const FavouritesRoutePage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [favourites, setFavourites] = useState<string[]>([]);

  useEffect(() => {
    if (user) {
      api.getFavourites().then((list) => setFavourites(list.map((f) => f.restaurant.id))).catch(() => {});
    }
  }, [user]);

  const handleToggleFavourite = async (restaurantId: string) => {
    try {
      const res = await api.toggleFavourite(restaurantId);
      if (res.isFavourite) setFavourites((prev) => [...prev, restaurantId]);
      else setFavourites((prev) => prev.filter((id) => id !== restaurantId));
    } catch {}
  };

  return (
    <div className="space-y-4 text-left">
      <PageMeta
        title="Saved Favourites & Bookmarked Restaurants"
        description="Your personal collection of saved restaurants, bookmark spots for dates, family outings, and quick lunch."
      />

      <Breadcrumbs
        items={[
          { label: 'Saved Favourites', current: true }
        ]}
      />

      <FavouritesPage
        onSelectRestaurant={(r: Restaurant) => navigate(`/restaurant/${r.id}`)}
        onNavigateToDiscovery={() => navigate('/explore')}
        onNavigateToLogin={() => navigate('/login?returnTo=/favourites')}
        favourites={favourites}
        onToggleFavourite={handleToggleFavourite}
      />
    </div>
  );
};
