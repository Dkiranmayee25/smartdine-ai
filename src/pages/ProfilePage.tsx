import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PreferencesPage } from './PreferencesPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';
import { useAuth } from '../context/AuthContext.js';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div className="space-y-4 text-left">
      <PageMeta
        title="Profile, Preferences & Dining Passport"
        description="Manage your dietary requirements, dining passport, badges, smart notifications, and privacy settings."
      />

      <Breadcrumbs
        items={[
          { label: 'Profile & Account', current: true }
        ]}
      />

      <PreferencesPage
        onNavigateToLogin={() => navigate('/login?returnTo=/profile')}
      />
    </div>
  );
};
