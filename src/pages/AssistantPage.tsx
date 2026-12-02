import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AIAssistantPage } from './AIAssistantPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';
import { useAuth } from '../context/AuthContext.js';
import { useLocation } from '../context/LocationContext.js';
import { api } from '../api/client.js';
import { Restaurant } from '../types/index.js';

export const AssistantPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const { user } = useAuth();
  const locationCtx = useLocation();
  const [favourites, setFavourites] = useState<string[]>([]);

  const currentCoords = locationCtx.coords || { lat: 12.9716, lng: 77.5946 };
  const currentLocationLabel = locationCtx.label || 'Bengaluru, India';

  useEffect(() => {
    if (user) {
      api.getFavourites().then((list) => setFavourites(list.map((f) => f.restaurant.id))).catch(() => {});
    }
  }, [user]);

  const handleToggleFavourite = async (restaurantId: string) => {
    if (!user) {
      navigate(`/login?returnTo=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    try {
      const res = await api.toggleFavourite(restaurantId);
      if (res.isFavourite) setFavourites((prev) => [...prev, restaurantId]);
      else setFavourites((prev) => prev.filter((id) => id !== restaurantId));
    } catch {}
  };

  return (
    <div className="space-y-4 text-left">
      <PageMeta
        title="AI Dining Assistant & RAG Recommendation Agent"
        description="Ask SmartDine AI in natural language for dining recommendations, dietary constraints, romantic dinner spots, or budget meals."
      />

      <Breadcrumbs
        items={[
          { label: 'AI Dining Assistant', current: true }
        ]}
      />

      <AIAssistantPage
        onSelectRestaurant={(r: Restaurant) => navigate(`/restaurant/${r.id}`)}
        currentLocationLabel={currentLocationLabel}
        currentCoords={currentCoords}
        favourites={favourites}
        onToggleFavourite={handleToggleFavourite}
        initialQuery={query}
        initialQuerySource="text"
        onClearInitialQuery={() => {}}
      />
    </div>
  );
};
