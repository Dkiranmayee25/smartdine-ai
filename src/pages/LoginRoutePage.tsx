import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LoginPage } from './LoginPage.js';
import { PageMeta } from '../components/PageMeta.js';
import { Breadcrumbs } from '../components/ui/Breadcrumbs.js';
import { useAuth } from '../context/AuthContext.js';
import { User } from '../types/index.js';

export const LoginRoutePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get('returnTo');
  const { user } = useAuth();

  const handleSuccess = (loggedInUser?: User) => {
    const targetUser = loggedInUser || user;
    if (returnTo) {
      navigate(decodeURIComponent(returnTo), { replace: true });
    } else if (targetUser?.role === 'admin') {
      navigate('/admin', { replace: true });
    } else if (targetUser?.role === 'restaurant_owner' || (targetUser?.managedRestaurantIds && targetUser.managedRestaurantIds.length > 0)) {
      navigate('/owner', { replace: true });
    } else {
      navigate('/', { replace: true });
    }
  };

  return (
    <div className="space-y-4 text-left">
      <PageMeta
        title="Sign In to SmartDine AI"
        description="Access your table bookings, saved restaurants, dining passport, and group plans."
      />

      <Breadcrumbs
        items={[
          { label: 'Sign In', current: true }
        ]}
      />

      <LoginPage
        onSuccess={handleSuccess}
        onNavigateToRegister={() => navigate(returnTo ? `/register?returnTo=${encodeURIComponent(returnTo)}` : '/register')}
      />
    </div>
  );
};
