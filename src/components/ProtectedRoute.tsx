import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { NotFoundPage } from '../pages/NotFoundPage.js';

export interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: 'user' | 'restaurant_owner' | 'admin';
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requiredRole }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
      </div>
    );
  }

  // Cloak admin routes completely: unauthenticated guests and non-admins see 404
  if (requiredRole === 'admin') {
    if (!user || user.role !== 'admin') {
      return <NotFoundPage />;
    }
    return <>{children}</>;
  }

  // Cloak owner routes: unauthenticated guests and non-owners see 404 with pointer to /partners
  if (requiredRole === 'restaurant_owner') {
    const hasOwnerAccess = Boolean(
      user &&
      (user.role === 'restaurant_owner' ||
        user.role === 'admin' ||
        (user.managedRestaurantIds && user.managedRestaurantIds.length > 0))
    );
    if (!hasOwnerAccess) {
      return <NotFoundPage partnerNotice />;
    }
    return <>{children}</>;
  }

  // Standard customer protected routes
  if (!user) {
    const returnTo = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?returnTo=${returnTo}`} replace />;
  }

  return <>{children}</>;
};
