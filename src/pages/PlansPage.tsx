import React from 'react';
import { useNavigate, useSearchParams, useParams } from 'react-router-dom';
import { GroupPlansPage } from './GroupPlansPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';
import { Restaurant } from '../types/index.js';

export const PlansPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { id } = useParams<{ id: string }>();
  const planCode = searchParams.get('code') || searchParams.get('planCode') || id;

  return (
    <div className="space-y-4 text-left">
      <PageMeta
        title="Group Dining Plans & Live Group Map"
        description="Coordinate group dinners, vote on restaurant options, split bills, and share live location with privacy-first group maps."
      />

      <Breadcrumbs
        items={[
          { label: 'Group Plans', current: !planCode },
          ...(planCode ? [{ label: `Plan #${planCode.slice(0, 8)}`, current: true }] : [])
        ]}
      />

      <GroupPlansPage
        initialCode={planCode || undefined}
        onNavigateToLogin={() => navigate('/login?returnTo=/plans')}
        onBookRestaurant={(r: Restaurant) => navigate(`/restaurant/${r.id}`)}
      />
    </div>
  );
};
