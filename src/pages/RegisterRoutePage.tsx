import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { RegisterPage } from './RegisterPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';

export const RegisterRoutePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get('returnTo');

  const handleSuccess = () => {
    if (returnTo) {
      navigate(decodeURIComponent(returnTo), { replace: true });
    } else {
      navigate('/', { replace: true });
    }
  };

  return (
    <div className="space-y-4 text-left">
      <PageMeta
        title="Create your SmartDine AI Account"
        description="Join SmartDine AI for personalized dining recommendations, dietary safety filters, and table booking."
      />

      <Breadcrumbs
        items={[
          { label: 'Register', current: true }
        ]}
      />

      <RegisterPage
        onSuccess={handleSuccess}
        onNavigateToLogin={() => navigate(returnTo ? `/login?returnTo=${encodeURIComponent(returnTo)}` : '/login')}
      />
    </div>
  );
};
