import React from 'react';
import { OwnerLoginPage } from './OwnerLoginPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';

export const OwnerLoginRoutePage: React.FC = () => {
  return (
    <div className="space-y-4">
      <PageMeta
        title="Restaurant & Hotel Partner Sign In - SmartDine AI"
        description="Sign in to the SmartDine Partner Portal to manage live table reservations, menu dishes, operating hours, and customer reviews."
      />

      <Breadcrumbs
        items={[
          { label: 'Partner Portal', href: '/owner/login' },
          { label: 'Sign In', current: true }
        ]}
      />

      <OwnerLoginPage />
    </div>
  );
};
