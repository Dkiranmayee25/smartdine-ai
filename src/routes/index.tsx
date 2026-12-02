import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell.js';
import { ScrollToTop } from '../components/ScrollToTop.js';
import { LegacyTabRedirector } from '../components/LegacyTabRedirector.js';
import { ProtectedRoute } from '../components/ProtectedRoute.js';
import { Skeleton } from '../components/ui/Skeleton.js';

// Route-level code splitting
const HomePage = lazy(() => import('../pages/HomePage.js').then((m) => ({ default: m.HomePage })));
const ExplorePage = lazy(() => import('../pages/ExplorePage.js').then((m) => ({ default: m.ExplorePage })));
const RestaurantDetailPage = lazy(() => import('../pages/RestaurantDetailPage.js').then((m) => ({ default: m.RestaurantDetailPage })));
const DishPage = lazy(() => import('../pages/DishPage.js').then((m) => ({ default: m.DishPage })));
const AssistantPage = lazy(() => import('../pages/AssistantPage.js').then((m) => ({ default: m.AssistantPage })));
const PlansPage = lazy(() => import('../pages/PlansPage.js').then((m) => ({ default: m.PlansPage })));
const ComparePage = lazy(() => import('../pages/ComparePage.js').then((m) => ({ default: m.ComparePage })));
const FavouritesRoutePage = lazy(() => import('../pages/FavouritesRoutePage.js').then((m) => ({ default: m.FavouritesRoutePage })));
const ReservationsRoutePage = lazy(() => import('../pages/ReservationsRoutePage.js').then((m) => ({ default: m.ReservationsRoutePage })));
const ProfilePage = lazy(() => import('../pages/ProfilePage.js').then((m) => ({ default: m.ProfilePage })));
const NotificationsRoutePage = lazy(() => import('../pages/NotificationsRoutePage.js').then((m) => ({ default: m.NotificationsRoutePage })));
const OwnerRoutePage = lazy(() => import('../pages/OwnerRoutePage.js').then((m) => ({ default: m.OwnerRoutePage })));
const AdminRoutePage = lazy(() => import('../pages/AdminRoutePage.js').then((m) => ({ default: m.AdminRoutePage })));
const LoginRoutePage = lazy(() => import('../pages/LoginRoutePage.js').then((m) => ({ default: m.LoginRoutePage })));
const RegisterRoutePage = lazy(() => import('../pages/RegisterRoutePage.js').then((m) => ({ default: m.RegisterRoutePage })));
const OwnerLoginRoutePage = lazy(() => import('../pages/OwnerLoginRoutePage.js').then((m) => ({ default: m.OwnerLoginRoutePage })));
const PartnersRoutePage = lazy(() => import('../pages/PartnersRoutePage.js').then((m) => ({ default: m.PartnersRoutePage })));
const PartnerRegisterPage = lazy(() => import('../pages/PartnerRegisterPage.js').then((m) => ({ default: m.PartnerRegisterPage })));
const DevLayoutPage = lazy(() => import('../pages/DevLayoutPage.js').then((m) => ({ default: m.DevLayoutPage })));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage.js').then((m) => ({ default: m.NotFoundPage })));

const RouteLoadingSkeleton = () => (
  <div className="w-full max-w-7xl mx-auto py-8 space-y-6 text-left animate-pulse">
    <Skeleton height={28} width={220} />
    <Skeleton height={180} className="w-full rounded-2xl" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <Skeleton height={140} className="rounded-xl" />
      <Skeleton height={140} className="rounded-xl" />
      <Skeleton height={140} className="rounded-xl" />
    </div>
  </div>
);

export const AppRoutes: React.FC = () => {
  return (
    <>
      <ScrollToTop />
      <LegacyTabRedirector />
      <Suspense fallback={<RouteLoadingSkeleton />}>
        <Routes>
          <Route element={<AppShell />}>
            {/* Public Routes */}
            <Route index element={<HomePage />} />
            <Route path="explore" element={<ExplorePage />} />
            <Route path="restaurant/:id" element={<RestaurantDetailPage />} />
            <Route path="dish/:slug" element={<DishPage />} />
            <Route path="assistant" element={<AssistantPage />} />
            <Route path="plans" element={<PlansPage />} />
            <Route path="plans/:id" element={<PlansPage />} />
            <Route path="compare" element={<ComparePage />} />
            <Route path="login" element={<LoginRoutePage />} />
            <Route path="register" element={<RegisterRoutePage />} />
            <Route path="partners" element={<PartnersRoutePage />} />
            <Route path="partner/login" element={<OwnerLoginRoutePage />} />
            <Route path="partner/register" element={<PartnerRegisterPage />} />
            <Route path="owner/login" element={<OwnerLoginRoutePage />} />
            <Route path="dev/layout" element={<DevLayoutPage />} />

            {/* Protected Routes */}
            <Route
              path="favourites"
              element={
                <ProtectedRoute>
                  <FavouritesRoutePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="reservations"
              element={
                <ProtectedRoute>
                  <ReservationsRoutePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="settings"
              element={
                <ProtectedRoute>
                  <Navigate to="/profile?section=preferences" replace />
                </ProtectedRoute>
              }
            />
            <Route
              path="notifications"
              element={
                <ProtectedRoute>
                  <NotificationsRoutePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="owner/*"
              element={
                <ProtectedRoute requiredRole="restaurant_owner">
                  <OwnerRoutePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="admin/*"
              element={
                <ProtectedRoute requiredRole="admin">
                  <AdminRoutePage />
                </ProtectedRoute>
              }
            />

            {/* 404 Catch-All */}
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
};
