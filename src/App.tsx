import React, { useState, useEffect } from 'react';
import { AuthProvider } from './context/AuthContext.js';
import { CompareProvider } from './context/CompareContext.js';
import { Navbar } from './components/Navbar.js';
import { Footer } from './components/Footer.js';
import { LocationModal } from './components/LocationModal.js';
import { LandingPage } from './pages/LandingPage.js';
import { DiscoveryPage } from './pages/DiscoveryPage.js';
import { DetailPage } from './pages/DetailPage.js';
import { AIAssistantPage } from './pages/AIAssistantPage.js';
import { ComparisonPage } from './pages/ComparisonPage.js';
import { FavouritesPage } from './pages/FavouritesPage.js';
import { HistoryPage } from './pages/HistoryPage.js';
import { PreferencesPage } from './pages/PreferencesPage.js';
import { EvaluationPage } from './pages/EvaluationPage.js';
import { LoginPage } from './pages/LoginPage.js';
import { RegisterPage } from './pages/RegisterPage.js';
import { Restaurant } from './types/index.js';
import { api } from './api/client.js';

export function AppContent() {
  const [activeTab, setActiveTab] = useState<string>('landing');
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null);
  const [initialSearchQuery, setInitialSearchQuery] = useState<string>('');
  const [initialSearchSource, setInitialSearchSource] = useState<'text' | 'voice'>('text');
  const [initialVoiceConfidence, setInitialVoiceConfidence] = useState<number | undefined>(undefined);
  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lng: number }>({
    lat: 12.9716,
    lng: 77.5946
  });
  const [currentLocationLabel, setCurrentLocationLabel] = useState<string>('Bengaluru, India');
  const [currentRadius, setCurrentRadius] = useState<number>(15);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState<boolean>(false);
  const [favourites, setFavourites] = useState<string[]>([]);

  useEffect(() => {
    async function loadFavs() {
      try {
        const list = await api.getFavourites();
        setFavourites(list.map((f) => f.restaurant.id));
      } catch (e) {
        console.warn('Could not load favourites:', e);
      }
    }
    loadFavs();

    async function checkDeepLink() {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      const restaurantId = params.get('restaurantId') || params.get('restaurant');
      if (restaurantId) {
        try {
          const fetched = await api.getRestaurantById(restaurantId);
          if (fetched) {
            setSelectedRestaurant(fetched);
            setActiveTab('detail');
          }
        } catch (e) {
          console.warn('Could not load deep-linked restaurant:', e);
        }
      }
    }
    checkDeepLink();

    const handlePopState = () => {
      checkDeepLink();
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleToggleFavourite = async (restaurantId: string) => {
    try {
      const res = await api.toggleFavourite(restaurantId);
      if (res.isFavourite) {
        setFavourites((prev) => [...prev, restaurantId]);
      } else {
        setFavourites((prev) => prev.filter((id) => id !== restaurantId));
      }
    } catch (e) {
      console.error('Failed to toggle favourite', e);
    }
  };

  const handleSearchFromLanding = (
    query: string,
    source: 'text' | 'voice' = 'text',
    confidence?: number
  ) => {
    setInitialSearchQuery(query);
    setInitialSearchSource(source);
    setInitialVoiceConfidence(confidence);
    setActiveTab('ai-assistant');
  };

  const handleRerunQuery = (
    query: string,
    targetTab: 'discovery' | 'ai-assistant' = 'discovery',
    source: 'text' | 'voice' = 'text'
  ) => {
    setInitialSearchQuery(query);
    setInitialSearchSource(source);
    setActiveTab(targetTab);
  };

  const handleSelectRestaurant = (restaurant: Restaurant) => {
    setSelectedRestaurant(restaurant);
    setActiveTab('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLocationSelected = (
    coords: { lat: number; lng: number },
    label: string,
    radius: number
  ) => {
    setCurrentCoords(coords);
    setCurrentLocationLabel(label);
    setCurrentRadius(radius);
  };

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col font-sans selection:bg-amber-500 selection:text-stone-950">
      <Navbar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        currentLocationLabel={currentLocationLabel}
        onOpenLocationModal={() => setIsLocationModalOpen(true)}
      />

      <main className="flex-1">
        {activeTab === 'landing' && (
          <LandingPage
            onSearch={handleSearchFromLanding}
            onSelectRestaurant={handleSelectRestaurant}
            onNavigate={(tab) => {
              setActiveTab(tab);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            currentLocationLabel={currentLocationLabel}
            onOpenLocationModal={() => setIsLocationModalOpen(true)}
            favourites={favourites}
            onToggleFavourite={handleToggleFavourite}
          />
        )}

        {activeTab === 'discovery' && (
          <DiscoveryPage
            onSelectRestaurant={handleSelectRestaurant}
            currentLocationLabel={currentLocationLabel}
            currentCoords={currentCoords}
            currentRadius={currentRadius}
            onOpenLocationModal={() => setIsLocationModalOpen(true)}
            favourites={favourites}
            onToggleFavourite={handleToggleFavourite}
            initialQuery={initialSearchQuery}
            initialQuerySource={initialSearchSource}
          />
        )}

        {activeTab === 'detail' && selectedRestaurant && (
          <DetailPage
            restaurant={selectedRestaurant}
            onBack={() => setActiveTab('discovery')}
            onSelectRestaurant={handleSelectRestaurant}
            isFavourite={favourites.includes(selectedRestaurant.id)}
            onToggleFavourite={handleToggleFavourite}
            favourites={favourites}
            onNavigateToLogin={() => setActiveTab('login')}
          />
        )}

        {activeTab === 'ai-assistant' && (
          <AIAssistantPage
            onSelectRestaurant={handleSelectRestaurant}
            currentLocationLabel={currentLocationLabel}
            currentCoords={currentCoords}
            favourites={favourites}
            onToggleFavourite={handleToggleFavourite}
            initialQuery={initialSearchQuery}
            initialQuerySource={initialSearchSource}
            initialVoiceConfidence={initialVoiceConfidence}
            onClearInitialQuery={() => {
              setInitialSearchQuery('');
              setInitialSearchSource('text');
              setInitialVoiceConfidence(undefined);
            }}
          />
        )}

        {activeTab === 'compare' && (
          <ComparisonPage
            onSelectRestaurant={handleSelectRestaurant}
            onNavigateToDiscovery={() => setActiveTab('discovery')}
          />
        )}

        {activeTab === 'favourites' && (
          <FavouritesPage
            onSelectRestaurant={handleSelectRestaurant}
            onNavigateToDiscovery={() => setActiveTab('discovery')}
            onNavigateToLogin={() => setActiveTab('login')}
            favourites={favourites}
            onToggleFavourite={handleToggleFavourite}
          />
        )}

        {activeTab === 'history' && (
          <HistoryPage
            onRerunQuery={(q) => handleRerunQuery(q, 'discovery')}
            onRerunInAssistant={(q) => handleRerunQuery(q, 'ai-assistant')}
            onNavigateToDiscovery={() => setActiveTab('discovery')}
            onNavigateToLogin={() => setActiveTab('login')}
          />
        )}

        {activeTab === 'preferences' && (
          <PreferencesPage onNavigateToLogin={() => setActiveTab('login')} />
        )}

        {activeTab === 'evaluation' && <EvaluationPage />}

        {activeTab === 'login' && (
          <LoginPage
            onSuccess={() => setActiveTab('discovery')}
            onNavigateToRegister={() => setActiveTab('register')}
          />
        )}

        {activeTab === 'register' && (
          <RegisterPage
            onSuccess={() => setActiveTab('discovery')}
            onNavigateToLogin={() => setActiveTab('login')}
          />
        )}
      </main>

      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        currentLabel={currentLocationLabel}
        currentCoords={currentCoords}
        currentRadius={currentRadius}
        onSelectLocation={handleLocationSelected}
      />

      <Footer onSelectTab={(tab) => {
        setActiveTab(tab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CompareProvider>
        <AppContent />
      </CompareProvider>
    </AuthProvider>
  );
}
