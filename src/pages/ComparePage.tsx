import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ComparisonPage } from './ComparisonPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';
import { Restaurant } from '../types/index.js';

export const ComparePage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-4 text-left">
      <PageMeta
        title="Compare Restaurants Side-by-Side"
        description="Evaluate restaurants side by side across rating, typical cost, dietary safety, and distance."
      />

      <Breadcrumbs
        items={[
          { label: 'Explore', href: '/explore' },
          { label: 'Compare Venues', current: true }
        ]}
      />

      <ComparisonPage
        onSelectRestaurant={(r: Restaurant) => navigate(`/restaurant/${r.id}`)}
        onNavigateToDiscovery={() => navigate('/explore')}
      />
    </div>
  );
};
