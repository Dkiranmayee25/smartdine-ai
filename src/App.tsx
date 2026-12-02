import React, { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.js';
import { CompareProvider } from './context/CompareContext.js';
import { RealtimeProvider } from './context/RealtimeContext.js';
import { LanguageProvider } from './context/LanguageContext.js';
import { LocationProvider } from './context/LocationContext.js';
import { ThemeProvider } from './context/ThemeContext.js';
import { AppRoutes } from './routes/index.js';
import { api } from './api/client.js';

function EmailVerificationHandler() {
  const { reloadUser } = useAuth();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      const verified = url.searchParams.get('verified');
      const token = url.searchParams.get('token');

      if (verified === 'true') {
        reloadUser();
        url.searchParams.delete('verified');
        window.history.replaceState({}, '', url.toString());
      } else if (token && token.startsWith('vtok_')) {
        api.verifyEmail(token).then(() => {
          reloadUser();
          url.searchParams.delete('token');
          window.history.replaceState({}, '', url.toString());
        }).catch(() => {});
      }
    } catch {}
  }, [reloadUser]);

  return null;
}

export function AppContent() {
  return (
    <>
      <EmailVerificationHandler />
      <AppRoutes />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <ThemeProvider>
            <CompareProvider>
              <LocationProvider>
                <RealtimeProvider>
                  <AppContent />
                </RealtimeProvider>
              </LocationProvider>
            </CompareProvider>
          </ThemeProvider>
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}
