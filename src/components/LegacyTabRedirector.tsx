import React, { useEffect } from 'react';
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom';

export function resolveLegacyRedirect(searchParams: URLSearchParams): string | null {
  const tab = searchParams.get('tab');
  const planCode = searchParams.get('planCode');
  const restaurantId = searchParams.get('restaurantId') || searchParams.get('restaurant');
  const query = searchParams.get('q');

  if (!tab && !planCode && !restaurantId) return null;

  if (planCode) {
    return `/plans?code=${encodeURIComponent(planCode)}`;
  }

  if (restaurantId && (tab === 'detail' || !tab)) {
    return `/restaurant/${encodeURIComponent(restaurantId)}`;
  }

  if (tab) {
    switch (tab) {
      case 'landing':
        return '/';
      case 'discovery':
        return query ? `/explore?q=${encodeURIComponent(query)}` : '/explore';
      case 'ai-assistant':
        return query ? `/assistant?q=${encodeURIComponent(query)}` : '/assistant';
      case 'plans':
        return '/plans';
      case 'favourites':
        return '/favourites';
      case 'reservations':
        return '/reservations';
      case 'compare':
        return '/compare';
      case 'history':
        return '/profile?section=history';
      case 'preferences':
        return '/profile?section=preferences';
      case 'notifications':
        return '/notifications';
      case 'owner':
        return '/owner';
      case 'admin':
        return '/admin';
      case 'login':
        return '/login';
      case 'register':
        return '/register';
      case 'theme-preview':
        return '/dev/layout';
      default:
        return null;
    }
  }

  return null;
}

export const LegacyTabRedirector: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const target = resolveLegacyRedirect(searchParams);
    if (target) {
      navigate(target, { replace: true });
    }
  }, [searchParams, navigate, location]);

  return null;
};
