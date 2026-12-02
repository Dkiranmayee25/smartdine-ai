import React from 'react';
import { useNavigate } from 'react-router-dom';
import { OwnerDashboardPage } from './OwnerDashboardPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';

export const OwnerRoutePage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-4 text-left">
      <PageMeta
        title="Restaurant Owner Portal"
        description="Manage your claimed restaurant profile, table bookings, customer reviews, and analytics."
        noindex
      />

      <Breadcrumbs
        items={[
          { label: 'Restaurant Owner Portal', current: true }
        ]}
      />

      <OwnerDashboardPage
        onNavigateToDiscovery={() => navigate('/explore')}
        onNavigateToLogin={() => navigate('/login?returnTo=/owner')}
      />
    </div>
  );
};
