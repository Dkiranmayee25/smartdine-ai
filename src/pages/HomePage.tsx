import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LandingPage } from './LandingPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { useAuth } from '../context/AuthContext.js';
import { useLocation } from '../context/LocationContext.js';
import { api } from '../api/client.js';
import { Restaurant } from '../types/index.js';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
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
      navigate(`/login?returnTo=${encodeURIComponent('/')}`);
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

  const handleNavigate = (tab: string) => {
    switch (tab) {
      case 'discovery':
        navigate('/explore');
        break;
      case 'plans':
        navigate('/plans');
        break;
      case 'ai-assistant':
        navigate('/assistant');
        break;
      case 'reservations':
        navigate('/reservations');
        break;
      case 'favourites':
        navigate('/favourites');
        break;
      case 'compare':
        navigate('/compare');
        break;
      case 'preferences':
        navigate('/profile?section=preferences');
        break;
      case 'owner':
        navigate('/owner');
        break;
      case 'admin':
        navigate('/admin');
        break;
      case 'login':
        navigate('/login');
        break;
      case 'register':
        navigate('/register');
        break;
      case 'theme-preview':
        navigate('/dev/layout');
        break;
      default:
        navigate('/explore');
        break;
    }
  };

  return (
    <>
      <PageMeta
        title="Find Top Restaurants & Verified Dining Near You"
        description="SmartDine AI helps you discover authentic local restaurants, pure vegetarian spots, trending cafes, and group dining options with live availability."
      />
      <LandingPage
        onSearch={(q) => navigate(`/explore?q=${encodeURIComponent(q)}`)}
        onSelectRestaurant={(r: Restaurant) => navigate(`/restaurant/${r.id}`)}
        onNavigate={handleNavigate}
        currentLocationLabel={currentLocationLabel}
        currentCoords={currentCoords}
        currentRadius={currentRadius}
        onOpenLocationModal={() => locationCtx.openLocationModal()}
        favourites={favourites}
        onToggleFavourite={handleToggleFavourite}
      />
    </>
  );
};
