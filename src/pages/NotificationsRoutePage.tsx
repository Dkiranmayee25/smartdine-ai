import React from 'react';
import { useNavigate } from 'react-router-dom';
import { NotificationsPage } from './NotificationsPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';

export const NotificationsRoutePage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-4 text-left">
      <PageMeta
        title="Notifications & Smart Dining Updates"
        description="View your smart craving suggestions, table booking confirmations, and group plan alerts."
      />

      <Breadcrumbs
        items={[
          { label: 'Notifications', current: true }
        ]}
      />

      <NotificationsPage
        onNavigateToTab={(tab, params) => {
          if (tab === 'detail' && params?.restaurantId) navigate(`/restaurant/${params.restaurantId}`);
          else if (tab === 'plans') navigate('/plans');
          else if (tab === 'reservations') navigate('/reservations');
          else if (tab === 'discovery') navigate('/explore');
          else if (tab === 'preferences') navigate('/profile?section=preferences');
        }}
      />
    </div>
  );
};
