import React from 'react';
import { PartnersPage } from './PartnersPage.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';

export const PartnersRoutePage: React.FC = () => {
  return (
    <div className="space-y-4">
      <Breadcrumbs
        items={[
          { label: 'For Restaurants', current: true }
        ]}
      />
      <PartnersPage />
    </div>
  );
};
