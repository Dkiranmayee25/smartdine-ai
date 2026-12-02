import React, { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Header } from './Header.js';
import { MegaFooter } from './MegaFooter.js';
import { MobileBottomNav } from './MobileBottomNav.js';
import { LocationModal } from './LocationModal.js';
import { LocationPromptBanner } from './LocationPromptBanner.js';
import { NotificationCenter } from './NotificationCenter.js';
import { ToastContainer } from './ToastContainer.js';
import { AIFloatingButton } from './AIFloatingButton.js';
import { AIMiniChatBox } from './AIMiniChatBox.js';
import { GuestAuthModal } from './GuestAuthModal.js';
import { RomanticAmbience } from './romantic/index.js';
import { useAuth } from '../context/AuthContext.js';
import { useTheme } from '../context/ThemeContext.js';
import { useLocation as useAppLocation } from '../context/LocationContext.js';
import { useSmartSuggestions } from '../hooks/useSmartSuggestions.js';
import { api } from '../api/client.js';

export const AppShell: React.FC = () => {
  const { user, reloadUser } = useAuth();
  const { resolvedTheme } = useTheme();
  const locationCtx = useAppLocation();
  const navigate = useNavigate();
  const location = useLocation();

  const currentCoords = locationCtx.coords || { lat: 12.9716, lng: 77.5946 };
  const currentLocationLabel = locationCtx.label || 'Bengaluru, India';
  const currentRadius = locationCtx.radiusKm;
  const isLocationModalOpen = locationCtx.isLocationModalOpen;

  const [isMiniChatOpen, setIsMiniChatOpen] = useState(false);
  const [guestAuthModal, setGuestAuthModal] = useState<{ isOpen: boolean; actionName?: string } | null>(null);
  const [resendLoading, setResendLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);

  const smartSuggestions = useSmartSuggestions({ user, currentCoords });

  const handleVerifyNow = async () => {
    setVerifyLoading(true);
    setResendMsg(null);
    try {
      await api.verifyCurrentEmail();
      await reloadUser();
    } catch {
      setResendMsg('Failed to verify. Please try again.');
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setResendLoading(true);
    setResendMsg(null);
    try {
      const res = await api.resendVerification();
      if (!res.hasSmtp) {
        setResendMsg('Link generated! Click "Verify Now" to activate.');
      } else {
        setResendMsg('Verification email sent to your inbox!');
      }
    } catch {
      setResendMsg('Failed to resend. Please try again.');
    } finally {
      setResendLoading(false);
    }
  };

  const isAssistantRoute = location.pathname.startsWith('/assistant');

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex flex-col font-sans selection:bg-[var(--accent)] selection:text-[var(--accent-fg)] relative">
      {/* Skip to Content Accessible Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 z-50 bg-[var(--accent)] text-[var(--accent-fg)] px-4 py-2.5 rounded-xl font-bold shadow-lg transition-transform"
      >
        Skip to main content
      </a>

      {/* Romantic Ambience overlay if romantic theme is active */}
      {resolvedTheme === 'romantic' && <RomanticAmbience intensity="subtle" />}

      {/* Unverified Email Global Notification Banner */}
      {user && user.isEmailVerified === false && (
        <div className="bg-amber-950/95 border-b border-amber-600/40 px-4 py-2 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2 shadow-inner z-50">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span>
              Please verify your email address (<strong>{user.email}</strong>) to unlock table reservations and reviews.
            </span>
            {resendMsg && (
              <span className="ml-2 text-amber-300 bg-amber-900/60 px-2 py-0.5 rounded text-[11px] font-medium border border-amber-700/50">
                {resendMsg}
              </span>
            )}
          </div>
          <div className="flex items-center space-x-3 text-xs">
            <button
              type="button"
              onClick={handleVerifyNow}
              disabled={verifyLoading}
              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold shadow transition-all cursor-pointer disabled:opacity-50"
            >
              {verifyLoading ? 'Verifying...' : '✓ Verify Now (1-Click)'}
            </button>
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={resendLoading}
              className="underline text-stone-300 hover:text-white font-medium disabled:opacity-50 cursor-pointer text-[11px]"
            >
              {resendLoading ? 'Sending...' : 'Resend Link'}
            </button>
          </div>
        </div>
      )}

      {/* Sticky App Header */}
      <Header
        onOpenLocationModal={() => locationCtx.openLocationModal()}
        unreadNotificationCount={smartSuggestions.unreadCount}
        onOpenNotifications={smartSuggestions.openNotificationCenter}
      />

      {/* Main Content Area: 1280px max-width, 12-column desktop, 4-column mobile grid */}
      <main id="main-content" className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Outlet />
      </main>

      {/* Location Modal */}
      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => locationCtx.closeLocationModal()}
        currentLabel={currentLocationLabel}
        currentCoords={currentCoords}
        currentRadius={currentRadius}
        onSelectLocation={(coords, label, radius) => locationCtx.setManualLocation(coords, label, radius)}
      />

      {/* Notification Center */}
      <NotificationCenter
        isOpen={smartSuggestions.isNotificationCenterOpen}
        onClose={smartSuggestions.closeNotificationCenter}
        notifications={smartSuggestions.notifications}
        onMarkRead={smartSuggestions.markRead}
        onDismiss={smartSuggestions.dismiss}
        onSendFeedback={smartSuggestions.sendFeedback}
        onSelectRestaurantId={(id) => navigate(`/restaurant/${id}`)}
        onOpenPreferences={() => navigate('/profile?section=preferences')}
        onManualCheck={smartSuggestions.triggerManualCheck}
        permissionStatus={smartSuggestions.permissionStatus}
        onRequestPermission={smartSuggestions.requestNotificationPermission}
      />

      {/* AI Assistant Floating Button & Mini Chat (hidden on /assistant route) */}
      {!isAssistantRoute && (
        <>
          <AIMiniChatBox
            isOpen={isMiniChatOpen}
            onClose={() => setIsMiniChatOpen(false)}
            onExpandToFull={() => {
              setIsMiniChatOpen(false);
              navigate('/assistant');
            }}
            onSelectRestaurant={(restaurant) => {
              setIsMiniChatOpen(false);
              navigate(`/restaurant/${restaurant.id}`);
            }}
            currentLocationLabel={currentLocationLabel}
            currentCoords={currentCoords}
          />
          <AIFloatingButton
            isOpen={isMiniChatOpen}
            onClick={() => setIsMiniChatOpen((prev) => !prev)}
            currentLocationLabel={currentLocationLabel}
          />
        </>
      )}

      {/* Guest Authentication Modal */}
      <GuestAuthModal
        isOpen={guestAuthModal?.isOpen ?? false}
        actionName={guestAuthModal?.actionName}
        onClose={() => setGuestAuthModal(null)}
        onSignIn={() => {
          setGuestAuthModal(null);
          navigate(`/login?returnTo=${encodeURIComponent(location.pathname)}`);
        }}
        onRegister={() => {
          setGuestAuthModal(null);
          navigate(`/register?returnTo=${encodeURIComponent(location.pathname)}`);
        }}
      />

      {/* Global Toast Container */}
      <ToastContainer onNavigateToTab={(tab, params) => {
        if (tab === 'detail' && params?.restaurantId) navigate(`/restaurant/${params.restaurantId}`);
        else if (tab === 'plans') navigate('/plans');
        else if (tab === 'reservations') navigate('/reservations');
        else if (tab === 'discovery') navigate('/explore');
      }} />

      {/* GPS Location Prompt Banner */}
      <LocationPromptBanner />

      {/* Mobile Bottom Navigation Bar (5 Items) */}
      <MobileBottomNav />

      {/* Comprehensive Mega Footer */}
      <MegaFooter />
    </div>
  );
};
