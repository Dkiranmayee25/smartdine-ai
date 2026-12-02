import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ReservationsPage } from './ReservationsPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';
import { Restaurant } from '../types/index.js';

export const ReservationsRoutePage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-4 text-left">
      <PageMeta
        title="My Table Reservations"
        description="View, modify, or cancel your confirmed restaurant reservations with instant confirmation codes."
      />

      <Breadcrumbs
        items={[
          { label: 'Reservations', current: true }
        ]}
      />

      <ReservationsPage
        onSelectRestaurant={(r: Restaurant) => navigate(`/restaurant/${r.id}`)}
        onNavigateToDiscovery={() => navigate('/explore')}
        onNavigateToLogin={() => navigate('/login?returnTo=/reservations')}
      />
    </div>
  );
};
