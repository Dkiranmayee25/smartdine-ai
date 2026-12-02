import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Restaurant } from '../types/index.js';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.js';
import { DetailPage } from './DetailPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';
import { Skeleton } from '../components/ui/Skeleton.js';
import { NotFoundPage } from './NotFoundPage.js';

export const RestaurantDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [favourites, setFavourites] = useState<string[]>([]);

  useEffect(() => {
    if (user) {
      api.getFavourites().then((list) => {
        setFavourites(list.map((f) => f.restaurant.id));
      }).catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(false);
    api.getRestaurantById(id)
      .then((res) => {
        if (res) {
          setRestaurant(res);
        } else {
          setError(true);
        }
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [id]);

  const handleToggleFavourite = async (restaurantId: string) => {
    if (!user) {
      navigate(`/login?returnTo=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    try {
      const res = await api.toggleFavourite(restaurantId);
      if (res.isFavourite) {
        setFavourites((prev) => [...prev, restaurantId]);
      } else {
        setFavourites((prev) => prev.filter((favId) => favId !== restaurantId));
      }
    } catch {}
  };

  if (loading) {
    return (
      <div className="space-y-6 text-left animate-pulse">
        <Skeleton height={24} width={200} />
        <Skeleton height={320} className="w-full rounded-3xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <Skeleton height={40} width="60%" />
            <Skeleton height={20} width="40%" />
            <Skeleton height={150} className="w-full rounded-2xl" />
          </div>
          <Skeleton height={350} className="w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !restaurant) {
    return <NotFoundPage />;
  }

  // Generate structured data (JSON-LD) for SEO
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: restaurant.name,
    image: restaurant.photos?.[0],
    address: {
      '@type': 'PostalAddress',
      streetAddress: restaurant.address,
      addressLocality: restaurant.neighborhood,
      addressRegion: restaurant.city || 'Bengaluru',
      addressCountry: 'IN'
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: restaurant.latitude,
      longitude: restaurant.longitude
    },
    telephone: restaurant.phone,
    servesCuisine: restaurant.cuisines,
    priceRange: restaurant.priceRange || '₹₹',
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: restaurant.rating,
      reviewCount: restaurant.reviewCount || 10
    }
  };

  return (
    <div className="space-y-4 text-left">
      <PageMeta
        title={restaurant.name}
        description={`${restaurant.name} in ${restaurant.neighborhood}, Bengaluru. Cuisines: ${restaurant.cuisines?.join(', ')}. Rating: ${restaurant.rating} ★. Book guaranteed tables instantly.`}
        ogType="restaurant"
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Breadcrumbs
        items={[
          { label: 'Explore', href: '/explore' },
          { label: restaurant.neighborhood, href: `/explore?area=${encodeURIComponent(restaurant.neighborhood)}` },
          { label: restaurant.name, current: true }
        ]}
      />

      <DetailPage
        restaurant={restaurant}
        onBack={() => navigate('/explore')}
        onSelectRestaurant={(r) => navigate(`/restaurant/${r.id}`)}
        isFavourite={favourites.includes(restaurant.id)}
        onToggleFavourite={handleToggleFavourite}
        favourites={favourites}
        onNavigateToLogin={() => navigate('/login')}
        onNavigateToReservations={() => navigate('/reservations')}
        onPlanWithFriends={(r) => navigate(`/plans?restaurantId=${r.id}`)}
      />
    </div>
  );
};
