import React, { useState, useEffect, useCallback } from 'react';
import {
  Sliders,
  Save,
  CheckCircle,
  ShieldCheck,
  Bell,
  Moon,
  Sun,
  Clock,
  Laptop,
  Smartphone,
  KeyRound,
  Mail,
  Download,
  Trash2,
  LogOut,
  Shield,
  AlertTriangle,
  RefreshCw,
  MapPin,
  Home,
  Briefcase,
  CloudRain,
  Thermometer,
  Navigation,
  Eye,
  Globe,
  Compass,
  Palette,
  Coffee,
  Heart,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Search,
  Check,
  Info,
  Award
} from 'lucide-react';
import { PriceLevel, DietaryOptions } from '../types/index.js';
import { useAuth } from '../context/AuthContext.js';
import { useRealtime } from '../context/RealtimeContext.js';
import { useLanguage, SUPPORTED_LANGUAGES } from '../context/LanguageContext.js';
import { useTheme } from '../context/ThemeContext.js';
import { api } from '../api/client.js';
import { FoodPassport } from '../components/FoodPassport.js';

interface PreferencesPageProps {
  onNavigateToLogin?: () => void;
}

type PrefCategory = 'taste' | 'budget' | 'places' | 'alerts' | 'appearance' | 'security' | 'simulator';

export const PreferencesPage: React.FC<PreferencesPageProps> = ({ onNavigateToLogin }) => {
  const { user, updatePreferences } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const themeCtx = useTheme();
  const {
    isPushSubscribed,
    pushPermission,
    pushLoading,
    pushError,
    requestPushPermission,
    unsubscribePush
  } = useRealtime();

  // Navigation State
  const [mainTab, setMainTab] = useState<'passport' | 'preferences'>('preferences');
  const [activeCategory, setActiveCategory] = useState<PrefCategory>('taste');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Taste & Dietary Profile State
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [budget, setBudget] = useState<PriceLevel[]>(['budget', 'moderate']);
  const [dietary, setDietary] = useState<Array<keyof DietaryOptions>>([]);
  const [strictDietaryOnly, setStrictDietaryOnly] = useState<boolean>(false);
  const [minRating, setMinRating] = useState<number>(4.0);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(15);
  const [preferredAmbience, setPreferredAmbience] = useState<string[]>([]);
  const [occasions, setOccasions] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Context Smart Suggestions state
  const [suggestionsEnabled, setSuggestionsEnabled] = useState<boolean>(true);
  const [quietHoursStart, setQuietHoursStart] = useState<string>('22:00');
  const [quietHoursEnd, setQuietHoursEnd] = useState<string>('08:00');
  const [maxSuggestionsPerDay, setMaxSuggestionsPerDay] = useState<number>(3);
  const [allowBrowserNotifications, setAllowBrowserNotifications] = useState<boolean>(true);
  const [snoozedUntil, setSnoozedUntil] = useState<string | undefined>(undefined);

  // Notification channels & categories
  const [channelInApp, setChannelInApp] = useState<boolean>(true);
  const [channelPush, setChannelPush] = useState<boolean>(true);
  const [channelEmail, setChannelEmail] = useState<boolean>(true);
  const [catFood, setCatFood] = useState<boolean>(true);
  const [catReservations, setCatReservations] = useState<boolean>(true);
  const [catSecurity, setCatSecurity] = useState<boolean>(true);

  // Two-Factor Authentication state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState<boolean>(false);
  const [toggling2FA, setToggling2FA] = useState<boolean>(false);
  const [twoFactorMsg, setTwoFactorMsg] = useState<string | null>(null);

  // Time-of-Day & Weather-Aware Notification State
  const [notificationRadiusKm, setNotificationRadiusKm] = useState<number>(2);
  const [weatherAlertsEnabled, setWeatherAlertsEnabled] = useState<boolean>(true);
  const [storeLocationHistory, setStoreLocationHistory] = useState<boolean>(true);
  const [mealSlotPrefs, setMealSlotPrefs] = useState<Record<string, { enabled: boolean; shiftHours: number }>>({
    breakfast: { enabled: true, shiftHours: 0 },
    brunch: { enabled: true, shiftHours: 0 },
    lunch: { enabled: true, shiftHours: 0 },
    snacks_tea: { enabled: true, shiftHours: 0 },
    dinner: { enabled: true, shiftHours: 0 },
    late_night: { enabled: false, shiftHours: 0 }
  });

  // Saved Home & Work Places
  const [homeAddress, setHomeAddress] = useState<string>('');
  const [homeCoords, setHomeCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [workAddress, setWorkAddress] = useState<string>('');
  const [workCoords, setWorkCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationActionMsg, setLocationActionMsg] = useState<string | null>(null);
  const [detectingLocation, setDetectingLocation] = useState<'home' | 'work' | null>(null);

  // Test Notification & Simulator state
  const [testNotifLoading, setTestNotifLoading] = useState<boolean>(false);
  const [testNotifMsg, setTestNotifMsg] = useState<string | null>(null);
  const [testSlot, setTestSlot] = useState<string>('lunch');
  const [testWeatherCondition, setTestWeatherCondition] = useState<string>('clear');
  const [testTemp, setTestTemp] = useState<number>(26);
  const [testIsRaining, setTestIsRaining] = useState<boolean>(false);
  const [testPreviewResult, setTestPreviewResult] = useState<any | null>(null);

  // Active Sessions
  const [sessions, setSessions] = useState<any[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [sessionActionMsg, setSessionActionMsg] = useState<string | null>(null);

  // Live Location Sharing Sessions
  const [liveSharingSessions, setLiveSharingSessions] = useState<any[]>([]);
  const [liveSharingMsg, setLiveSharingMsg] = useState<string | null>(null);

  // Password Change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPwd, setChangingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdError, setPwdError] = useState<string | null>(null);

  // Email Change
  const [newEmail, setNewEmail] = useState('');
  const [changingEmail, setChangingEmail] = useState(false);
  const [emailMsg, setEmailMsg] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  // Privacy Actions
  const [isExporting, setIsExporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    if (user?.preferences) {
      setCuisines(user.preferences.cuisines || []);
      setBudget(user.preferences.budget || ['budget', 'moderate']);
      setDietary(user.preferences.dietaryRestrictions || []);
      setStrictDietaryOnly(user.preferences.strictDietaryOnly || false);
      setMinRating(user.preferences.minRating || 4.0);
      setMaxDistanceKm(user.preferences.maxDistanceKm || 15);
      setPreferredAmbience(user.preferences.preferredAmbience || []);
      setOccasions(user.preferences.occasions || []);

      if (user.preferences.notificationRadiusKm) {
        setNotificationRadiusKm(user.preferences.notificationRadiusKm);
      }
      if (user.preferences.weatherAlertsEnabled !== undefined) {
        setWeatherAlertsEnabled(user.preferences.weatherAlertsEnabled);
      }
      if (user.preferences.storeLocationHistory !== undefined) {
        setStoreLocationHistory(user.preferences.storeLocationHistory);
      }

      if (user.preferences.mealSlotPreferences) {
        setMealSlotPrefs((prev) => {
          const updated = { ...prev };
          for (const [k, v] of Object.entries(user.preferences.mealSlotPreferences || {})) {
            if (v) {
              updated[k] = { enabled: v.enabled !== false, shiftHours: v.shiftHours || 0 };
            }
          }
          return updated;
        });
      }

      if (user.preferences.savedLocations?.home) {
        setHomeAddress(user.preferences.savedLocations.home.address || '');
        setHomeCoords({
          lat: user.preferences.savedLocations.home.latitude,
          lng: user.preferences.savedLocations.home.longitude
        });
      }
      if (user.preferences.savedLocations?.work) {
        setWorkAddress(user.preferences.savedLocations.work.address || '');
        setWorkCoords({
          lat: user.preferences.savedLocations.work.latitude,
          lng: user.preferences.savedLocations.work.longitude
        });
      }

      if (user.preferences.smartSuggestions) {
        setSuggestionsEnabled(user.preferences.smartSuggestions.enabled !== false);
        setQuietHoursStart(user.preferences.smartSuggestions.quietHoursStart || '22:00');
        setQuietHoursEnd(user.preferences.smartSuggestions.quietHoursEnd || '08:00');
        setMaxSuggestionsPerDay(user.preferences.smartSuggestions.maxPerDay || 3);
        setAllowBrowserNotifications(user.preferences.smartSuggestions.allowBrowserNotifications !== false);
        setSnoozedUntil(user.preferences.smartSuggestions.snoozedUntil);
      }

      if (user.preferences.notificationChannels) {
        setChannelInApp(user.preferences.notificationChannels.inApp !== false);
        setChannelPush(user.preferences.notificationChannels.push !== false);
        setChannelEmail(user.preferences.notificationChannels.email !== false);
      }
      if (user.preferences.notificationCategories) {
        setCatFood(user.preferences.notificationCategories.foodSuggestions !== false);
        setCatReservations(user.preferences.notificationCategories.reservations !== false);
        setCatSecurity(user.preferences.notificationCategories.security !== false);
      }
      setTwoFactorEnabled(Boolean(user.twoFactorEnabled));
    }
  }, [user]);

  const loadSessions = useCallback(async () => {
    try {
      setLoadingSessions(true);
      const list = await api.getActiveSessions();
      setSessions(list);
    } catch (err) {
      console.warn('Could not load sessions:', err);
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadSessions();
    }
  }, [user, loadSessions]);

  const handleRevokeSession = async (id: string) => {
    try {
      await api.revokeSession(id);
      setSessionActionMsg('Session successfully logged out.');
      loadSessions();
    } catch {
      setSessionActionMsg('Failed to log out session.');
    }
  };

  const handleRevokeOtherSessions = async () => {
    try {
      const res = await api.revokeOtherSessions();
      setSessionActionMsg(`Logged out of ${res.revokedCount} other session(s).`);
      loadSessions();
    } catch {
      setSessionActionMsg('Failed to revoke other sessions.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdMsg(null);
    setChangingPwd(true);

    try {
      const res = await api.changePassword(currentPassword, newPassword);
      setPwdMsg(res.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to change password.';
      setPwdError(msg);
    } finally {
      setChangingPwd(false);
    }
  };

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setEmailMsg(null);
    setChangingEmail(true);

    try {
      const res = await api.changeEmail(newEmail);
      setEmailMsg(res.message);
      setNewEmail('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to request email update.';
      setEmailError(msg);
    } finally {
      setChangingEmail(false);
    }
  };

  const handleExportData = async () => {
    try {
      setIsExporting(true);
      const data = await api.exportUserData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `smartdine-data-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      console.error('Data export failed:', err);
      alert('Failed to generate GDPR data export. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    try {
      setDeletingAccount(true);
      await api.deleteAccount();
      window.location.href = '/';
    } catch (err: unknown) {
      console.error('Account deletion failed:', err);
      alert('Failed to delete account. Please try again.');
      setDeletingAccount(false);
    }
  };

  const loadLiveSharing = async () => {
    try {
      const res = await api.getUserActiveLiveSharing();
      setLiveSharingSessions(res.sessions || []);
    } catch {
      setLiveSharingSessions([]);
    }
  };

  const handleStopAllLiveSharing = async () => {
    try {
      const res = await api.stopAllUserLiveSharing();
      setLiveSharingMsg(`Stopped sharing across ${res.stoppedCount} plan(s).`);
      setLiveSharingSessions([]);
    } catch {
      setLiveSharingMsg('Failed to stop all sharing.');
    }
  };

  useEffect(() => {
    if (activeCategory === 'security') {
      loadLiveSharing();
    }
  }, [activeCategory]);

  const availableCuisines = [
    'South Indian',
    'North Indian',
    'Continental',
    'Italian',
    'Pan-Asian',
    'Biryani',
    'Healthy Food',
    'European',
    'American',
    'Japanese',
    'Mediterranean',
    'Desserts'
  ];

  const availableDietary: Array<{ key: keyof DietaryOptions; label: string; desc: string }> = [
    { key: 'pureVeg', label: 'Pure Vegetarian', desc: '100% vegetarian premises only' },
    { key: 'jain', label: 'Jain Compliant', desc: 'Strictly zero root vegetables (no onion, no garlic)' },
    { key: 'halal', label: 'Halal Certified', desc: 'Verified Halal certified meat sourcing' },
    { key: 'vegan', label: 'Vegan / Plant-Based', desc: 'Zero dairy, eggs, or animal by-products' },
    { key: 'glutenFree', label: 'Gluten-Free', desc: 'Celiac safe, dedicated gluten-free options' },
    { key: 'nutFree', label: 'Nut-Free Safety', desc: 'Allergen caution for peanut / tree nut allergies' }
  ];

  const availableAmbience = ['Cozy', 'Romantic', 'Lively', 'Quiet', 'Outdoor Seating', 'Fine Dining', 'Historic', 'Casual'];
  const availableOccasions = ['Casual Dining', 'Date Night', 'Family Gathering', 'Business Lunch', 'Celebration', 'Breakfast'];

  const toggleArrayItem = <T,>(item: T, list: T[], setList: (val: T[]) => void) => {
    if (list.includes(item)) {
      setList(list.filter((x) => x !== item));
    } else {
      setList([...list, item]);
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    setSaveSuccess(false);

    try {
      await updatePreferences({
        cuisines,
        budget,
        dietaryRestrictions: dietary,
        strictDietaryOnly,
        minRating,
        maxDistanceKm,
        preferredAmbience,
        occasions,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        smartSuggestionsEnabled: suggestionsEnabled,
        notificationRadiusKm,
        weatherAlertsEnabled,
        storeLocationHistory,
        mealSlotPreferences: mealSlotPrefs,
        savedLocations: {
          home: homeCoords ? { label: 'Home', address: homeAddress, latitude: homeCoords.lat, longitude: homeCoords.lng } : undefined,
          work: workCoords ? { label: 'Work', address: workAddress, latitude: workCoords.lat, longitude: workCoords.lng } : undefined
        },
        smartSuggestions: {
          enabled: suggestionsEnabled,
          quietHoursStart,
          quietHoursEnd,
          maxPerDay: maxSuggestionsPerDay,
          allowBrowserNotifications,
          snoozedUntil
        },
        notificationChannels: {
          inApp: channelInApp,
          push: channelPush,
          email: channelEmail
        },
        notificationCategories: {
          foodSuggestions: catFood,
          reservations: catReservations,
          security: catSecurity
        }
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      console.error('Failed to save preferences:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDetectLocation = (placeType: 'home' | 'work') => {
    if (!navigator.geolocation) {
      setLocationActionMsg('Geolocation is not supported by your browser.');
      return;
    }
    setDetectingLocation(placeType);
    setLocationActionMsg(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

        if (placeType === 'home') {
          setHomeCoords({ lat, lng });
          setHomeAddress(`Current Location (${lat}, ${lng})`);
        } else {
          setWorkCoords({ lat, lng });
          setWorkAddress(`Current Location (${lat}, ${lng})`);
        }
        setDetectingLocation(null);

        try {
          await api.recordLocation({ latitude: lat, longitude: lng, timezone: tz });
          setLocationActionMsg(`Saved ${placeType === 'home' ? 'Home' : 'Work'} location (${lat}, ${lng})`);
        } catch {
          setLocationActionMsg(`Detected ${placeType === 'home' ? 'Home' : 'Work'} GPS coordinates. Click Save Preferences to apply.`);
        }
      },
      (err) => {
        setDetectingLocation(null);
        setLocationActionMsg(`Could not detect location: ${err.message}`);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleClearLocation = async () => {
    try {
      await api.deleteLocation();
      setHomeCoords(null);
      setHomeAddress('');
      setWorkCoords(null);
      setWorkAddress('');
      setLocationActionMsg('Cleared saved locations and history from server.');
    } catch {
      setLocationActionMsg('Failed to clear location history.');
    }
  };

  const handleTestPreview = async () => {
    try {
      setTestNotifLoading(true);
      setTestNotifMsg(null);
      setTestPreviewResult(null);

      const res = await api.testPreviewNotification({
        slot: testSlot,
        weatherCondition: testWeatherCondition === 'clear' ? undefined : testWeatherCondition,
        temperature: testTemp,
        isRaining: testIsRaining,
        sendToMe: false,
        lat: user?.preferences?.lastKnownLocation?.latitude || 12.9716,
        lng: user?.preferences?.lastKnownLocation?.longitude || 77.5946
      });

      if (res.notification) {
        setTestPreviewResult(res.notification);
        const venueName = res.notification.restaurant?.name || res.notification.restaurantName || res.notification.title;
        setTestNotifMsg(`Simulated ${res.notification.mealSlot || testSlot} alert generated from candidate venue "${venueName}".`);
      } else {
        setTestNotifMsg('Simulation evaluated, but notification was suppressed by frequency or quiet hours.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Preview simulation failed.';
      setTestNotifMsg(`Error: ${msg}`);
    } finally {
      setTestNotifLoading(false);
    }
  };

  const handleSendTestNotification = async () => {
    try {
      setTestNotifLoading(true);
      setTestNotifMsg(null);

      const res = await api.testPreviewNotification({
        slot: testSlot,
        weatherCondition: testWeatherCondition === 'clear' ? undefined : testWeatherCondition,
        temperature: testTemp,
        isRaining: testIsRaining,
        sendToMe: true,
        lat: user?.preferences?.lastKnownLocation?.latitude || 12.9716,
        lng: user?.preferences?.lastKnownLocation?.longitude || 77.5946
      });

      if (res.notification) {
        setTestPreviewResult(res.notification);
        setTestNotifMsg(`Success! Sent test notification "${res.notification.title}" to your active sessions and device.`);
      } else {
        setTestNotifMsg('Simulation evaluated, but notification was suppressed by frequency or quiet hours.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send test notification.';
      setTestNotifMsg(`Error: ${msg}`);
    } finally {
      setTestNotifLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-accent/15 text-accent mx-auto flex items-center justify-center">
          <Sliders className="w-8 h-8" />
        </div>
        <h2 className="font-serif text-2xl font-bold text-fg">Personalized Dining Preferences</h2>
        <p className="text-xs text-fg-muted max-w-md mx-auto leading-relaxed">
          Sign in to customize your dietary restrictions, preferred cuisines, default budget, search radius, and time-aware meal suggestions.
        </p>
        {onNavigateToLogin && (
          <button
            onClick={onNavigateToLogin}
            className="px-5 py-2.5 rounded-xl bg-accent hover:bg-accent-hover active:scale-95 text-accent-fg font-bold text-xs transition-all shadow-md cursor-pointer"
          >
            Sign In or Register
          </button>
        )}
      </div>
    );
  }

  // Categories Definition with Live Dynamic Badges
  const categories: Array<{
    id: PrefCategory;
    title: string;
    shortTitle: string;
    icon: any;
    desc: string;
    badge: string;
  }> = [
    {
      id: 'taste',
      title: 'Taste & Dietary Profile',
      shortTitle: 'Taste & Diet',
      icon: Sparkles,
      desc: 'Dietary safety, allergens, cuisines, dining vibes and occasions',
      badge: dietary.length
        ? `${dietary.length} Dietary • ${cuisines.length} Cuisines`
        : `${cuisines.length} Cuisines`
    },
    {
      id: 'budget',
      title: 'Budget & Discovery Range',
      shortTitle: 'Budget & Radius',
      icon: Compass,
      desc: 'Default spending tiers, search radius in km, and minimum star rating',
      badge: `${budget.map((b) => (b === 'budget' ? '₹' : b === 'moderate' ? '₹₹' : b === 'expensive' ? '₹₹₹' : '₹₹₹₹')).join(', ')} • ${maxDistanceKm}km • ${minRating}★+`
    },
    {
      id: 'places',
      title: 'Saved Dining Places',
      shortTitle: 'Saved Places',
      icon: MapPin,
      desc: 'Home & Work GPS addresses for commute and proximity alerts',
      badge: homeAddress || workAddress ? `${homeAddress ? 'Home' : ''}${homeAddress && workAddress ? ' • ' : ''}${workAddress ? 'Work' : ''}` : 'Not Set'
    },
    {
      id: 'alerts',
      title: 'Smart Alerts & Meal Slots',
      shortTitle: 'Alerts & Slots',
      icon: Bell,
      desc: 'Proactive meal suggestions, quiet hours, weather alerts and Web Push',
      badge: suggestionsEnabled ? `Active • ${Object.values(mealSlotPrefs).filter((s) => s.enabled).length} Slots` : 'Muted'
    },
    {
      id: 'appearance',
      title: 'Visual Theme & Language',
      shortTitle: 'Theme & Lang',
      icon: Palette,
      desc: 'Daylight, Night, Cozy, Romantic themes & 5 regional languages',
      badge: `${themeCtx.theme.toUpperCase()} • ${SUPPORTED_LANGUAGES.find((l) => l.code === language)?.name || 'English'}`
    },
    {
      id: 'security',
      title: 'Account Security & Governance',
      shortTitle: 'Security',
      icon: ShieldCheck,
      desc: '2FA protection, active devices, password, GDPR export & deletion',
      badge: `${twoFactorEnabled ? '2FA On' : '2FA Off'} • ${sessions.length} Session${sessions.length === 1 ? '' : 's'}`
    },
    {
      id: 'simulator',
      title: 'Notification Simulator',
      shortTitle: 'Simulator',
      icon: Clock,
      desc: 'Preview and simulate context-aware dining recommendations',
      badge: 'Test Tool'
    }
  ];

  const currentCategoryIdx = categories.findIndex((c) => c.id === activeCategory);
  const prevCategory = currentCategoryIdx > 0 ? categories[currentCategoryIdx - 1] : null;
  const nextCategory = currentCategoryIdx < categories.length - 1 ? categories[currentCategoryIdx + 1] : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Header & Tab Pill Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
        <div>
          <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-accent mb-1">
            <Sliders className="w-4 h-4" />
            <span>Profile Governance & Dining Intel</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-fg">
            Diner Settings & Food Passport
          </h1>
          <p className="text-xs text-fg-muted mt-1">
            Fine-tune your personal recommendation parameters or review your verified dining milestones.
          </p>
        </div>

        {/* Global Save Indicator / Header CTA */}
        <div className="flex items-center space-x-3 self-start sm:self-auto">
          {saveSuccess && (
            <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-300 text-xs font-bold animate-fade-in">
              <Check className="w-4 h-4" />
              <span>Saved!</span>
            </div>
          )}
          <button
            onClick={() => handleSave()}
            disabled={isSaving}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-accent to-accent-hover active:scale-95 text-accent-fg font-bold text-xs shadow-md transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className={`w-3.5 h-3.5 ${isSaving ? 'animate-spin' : ''}`} />
            <span>{isSaving ? 'Saving Changes...' : 'Save Preferences'}</span>
          </button>
        </div>
      </div>

      {/* Main Mode Toggle: Food Passport vs Preferences */}
      <div className="flex items-center space-x-2 bg-surface/80 p-1.5 rounded-2xl border border-border w-fit shadow-sm">
        <button
          onClick={() => setMainTab('preferences')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
            mainTab === 'preferences'
              ? 'bg-accent text-accent-fg shadow-sm'
              : 'text-fg-muted hover:text-fg'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Dining Preferences & Settings</span>
        </button>
        <button
          onClick={() => setMainTab('passport')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 cursor-pointer ${
            mainTab === 'passport'
              ? 'bg-accent text-accent-fg shadow-sm'
              : 'text-fg-muted hover:text-fg'
          }`}
        >
          <span className="text-sm">🔥</span>
          <span>Food Passport & Streaks</span>
        </button>
      </div>

      {/* Mode 1: Food Passport View */}
      {mainTab === 'passport' && (
        <div className="animate-fade-in">
          <FoodPassport />
        </div>
      )}

      {/* Mode 2: Interactive Focused Preferences View */}
      {mainTab === 'preferences' && (
        <div className="space-y-6 animate-fade-in">
          {/* Interactive Category Hub Grid */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-fg-muted">
                Select a Settings Section:
              </h2>
              <span className="text-[11px] text-accent font-semibold">
                Click any section to focus
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
              {categories.map((cat) => {
                const IconComponent = cat.icon;
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between min-h-[105px] ${
                      isActive
                        ? 'bg-surface border-accent shadow-md ring-2 ring-accent/20 scale-[1.02]'
                        : 'bg-surface/75 border-border hover:bg-surface hover:border-accent/40'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                          isActive ? 'bg-accent text-accent-fg' : 'bg-surface-hover text-fg'
                        }`}
                      >
                        <IconComponent className="w-4 h-4" />
                      </div>
                      {isActive && (
                        <span className="w-2.5 h-2.5 rounded-full bg-accent animate-pulse" />
                      )}
                    </div>
                    <div>
                      <div className={`text-xs sm:text-sm font-bold mt-2 ${isActive ? 'text-fg' : 'text-fg/80'}`}>
                        {cat.shortTitle}
                      </div>
                      <div className="text-xs text-fg-muted font-medium truncate mt-0.5" title={cat.badge}>
                        {cat.badge}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section Detail Card Container: Shows ONLY the details of the active section */}
          <div className="rounded-3xl bg-surface border border-border p-6 sm:p-8 shadow-sm space-y-6">
            {/* Section Header Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-6 border-b border-border">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-accent/15 text-accent flex items-center justify-center shrink-0 mt-0.5">
                  {React.createElement(categories[currentCategoryIdx].icon, { className: 'w-5 h-5' })}
                </div>
                <div>
                  <h3 className="text-xl font-serif font-bold text-fg">
                    {categories[currentCategoryIdx].title}
                  </h3>
                  <p className="text-xs text-fg-muted mt-0.5">
                    {categories[currentCategoryIdx].desc}
                  </p>
                </div>
              </div>
              <div className="px-3 py-1 rounded-full bg-surface-hover border border-border text-[11px] font-mono text-fg-muted self-start sm:self-auto">
                Section {currentCategoryIdx + 1} of {categories.length}
              </div>
            </div>

            {/* SECTION 1: TASTE & DIETARY */}
            {activeCategory === 'taste' && (
              <div className="space-y-8 animate-fade-in">
                {/* Dietary Restrictions & Allergies */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-fg flex items-center space-x-1.5">
                        <span>Dietary Restrictions & Allergies</span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-bold border border-emerald-500/30">
                          Verified Safe
                        </span>
                      </h4>
                      <p className="text-xs sm:text-sm text-fg-muted mt-0.5 leading-relaxed">
                        Selected restrictions are strictly enforced across catalog candidate filters and AI generation.
                      </p>
                    </div>

                    {/* Strict Switch */}
                    <label className="flex items-center space-x-2 cursor-pointer bg-surface-hover px-3 py-1.5 rounded-xl border border-border">
                      <input
                        type="checkbox"
                        checked={strictDietaryOnly}
                        onChange={(e) => setStrictDietaryOnly(e.target.checked)}
                        className="rounded border-border text-accent focus:ring-accent"
                      />
                      <span className="text-xs font-bold text-fg">Strict Filter Only</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {availableDietary.map((d) => {
                      const isSelected = dietary.includes(d.key);
                      return (
                        <button
                          key={d.key}
                          type="button"
                          onClick={() => toggleArrayItem(d.key, dietary, setDietary)}
                          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-500/15 border-emerald-500 text-fg shadow-sm'
                              : 'bg-surface-hover border-border text-fg-muted hover:text-fg hover:border-accent/40'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`text-xs sm:text-sm font-bold ${isSelected ? 'text-emerald-600 dark:text-emerald-300' : 'text-fg'}`}>
                              {d.label}
                            </span>
                            <div
                              className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                                isSelected ? 'bg-emerald-500 border-emerald-500 text-stone-950' : 'border-border'
                              }`}
                            >
                              {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </div>
                          </div>
                          <p className="text-xs text-fg-muted mt-1 leading-relaxed font-normal">
                            {d.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Preferred Cuisines */}
                <div className="space-y-3 pt-4 border-t border-border">
                  <div>
                    <h4 className="text-sm font-bold text-fg">Preferred Cuisines</h4>
                    <p className="text-xs text-fg-muted mt-0.5">
                      Select your favorite styles of food to personalize initial discovery cards and craving predictions.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {availableCuisines.map((c) => {
                      const isSelected = cuisines.includes(c);
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => toggleArrayItem(c, cuisines, setCuisines)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-accent text-accent-fg border-accent font-bold shadow-sm scale-[1.02]'
                              : 'bg-surface-hover border-border text-fg-muted hover:text-fg hover:border-border'
                          }`}
                        >
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ambience & Dining Vibe */}
                <div className="space-y-3 pt-4 border-t border-border">
                  <div>
                    <h4 className="text-sm font-bold text-fg">Ambience & Dining Vibe</h4>
                    <p className="text-xs text-fg-muted mt-0.5">
                      Atmosphere preferences used when sorting recommendations for group dining and dates.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {availableAmbience.map((a) => {
                      const isSelected = preferredAmbience.includes(a);
                      return (
                        <button
                          key={a}
                          type="button"
                          onClick={() => toggleArrayItem(a, preferredAmbience, setPreferredAmbience)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-accent text-accent-fg border-accent font-bold shadow-sm scale-[1.02]'
                              : 'bg-surface-hover border-border text-fg-muted hover:text-fg hover:border-border'
                          }`}
                        >
                          {a}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dining Occasions */}
                <div className="space-y-3 pt-4 border-t border-border">
                  <div>
                    <h4 className="text-sm font-bold text-fg">Dining Occasions</h4>
                    <p className="text-xs text-fg-muted mt-0.5">
                      Common outings you frequent most often.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {availableOccasions.map((o) => {
                      const isSelected = occasions.includes(o);
                      return (
                        <button
                          key={o}
                          type="button"
                          onClick={() => toggleArrayItem(o, occasions, setOccasions)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-accent text-accent-fg border-accent font-bold shadow-sm scale-[1.02]'
                              : 'bg-surface-hover border-border text-fg-muted hover:text-fg hover:border-border'
                          }`}
                        >
                          {o}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 2: BUDGET & DISCOVERY RANGE */}
            {activeCategory === 'budget' && (
              <div className="space-y-8 animate-fade-in">
                {/* Price Level Range */}
                <div className="space-y-4">
                  <div>
                    <h4 className="text-sm font-bold text-fg">Default Budget Tiers</h4>
                    <p className="text-xs text-fg-muted mt-0.5">
                      Select which price points should be included by default in search and RAG candidate retrieval.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { key: 'budget' as PriceLevel, symbol: '₹', label: 'Budget-Friendly', range: 'Under ₹400 for two' },
                      { key: 'moderate' as PriceLevel, symbol: '₹₹', label: 'Moderate', range: '₹400 – ₹1,000 for two' },
                      { key: 'expensive' as PriceLevel, symbol: '₹₹₹', label: 'Upscale', range: '₹1,000 – ₹2,500 for two' },
                      { key: 'luxury' as PriceLevel, symbol: '₹₹₹₹', label: 'Fine Dining', range: '₹2,500+ for two' }
                    ].map((lvl) => {
                      const isSelected = budget.includes(lvl.key);
                      return (
                        <button
                          key={lvl.key}
                          type="button"
                          onClick={() => toggleArrayItem(lvl.key, budget, setBudget)}
                          className={`p-4 rounded-2xl border text-center transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-accent text-accent-fg border-accent font-bold shadow-sm scale-[1.02]'
                              : 'bg-surface-hover border-border text-fg-muted hover:text-fg hover:border-accent/40'
                          }`}
                        >
                          <div className="text-2xl font-bold font-mono">{lvl.symbol}</div>
                          <div className="text-xs font-bold mt-1">{lvl.label}</div>
                          <div className={`text-xs mt-1 font-medium ${isSelected ? 'text-accent-fg/90' : 'text-fg-muted'}`}>
                            {lvl.range}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Distance Radius & Rating Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-border">
                  <div className="space-y-3 p-4 rounded-2xl bg-surface-hover border border-border">
                    <div className="flex items-center justify-between">
                      <label className="text-xs sm:text-sm font-bold text-fg">Maximum Search Radius</label>
                      <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-accent text-accent-fg">
                        {maxDistanceKm} km
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={50}
                      step={1}
                      value={maxDistanceKm}
                      onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
                      className="w-full accent-accent cursor-pointer"
                    />
                    <div className="flex justify-between text-xs text-fg-muted font-mono font-medium">
                      <span>1 km (Hyperlocal)</span>
                      <span>25 km</span>
                      <span>50 km (Citywide)</span>
                    </div>
                  </div>

                  <div className="space-y-3 p-4 rounded-2xl bg-surface-hover border border-border">
                    <div className="flex items-center justify-between">
                      <label className="text-xs sm:text-sm font-bold text-fg">Minimum Star Rating</label>
                      <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-accent text-accent-fg">
                        {minRating.toFixed(1)} ★+
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1.0}
                      max={4.5}
                      step={0.1}
                      value={minRating}
                      onChange={(e) => setMinRating(Number(e.target.value))}
                      className="w-full accent-accent cursor-pointer"
                    />
                    <div className="flex justify-between text-xs text-fg-muted font-mono font-medium">
                      <span>1.0 ★ (All)</span>
                      <span>3.5 ★ (Good)</span>
                      <span>4.5 ★ (Top Tier)</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 3: SAVED PLACES */}
            {activeCategory === 'places' && (
              <div className="space-y-6 animate-fade-in">
                <div>
                  <h4 className="text-sm font-bold text-fg">Home & Work Coordinates</h4>
                  <p className="text-xs text-fg-muted mt-0.5">
                    Save your common locations to receive proactive meal ideas when you are offline or commuting.
                  </p>
                </div>

                {locationActionMsg && (
                  <div className="p-3.5 rounded-xl bg-accent/15 border border-accent/30 text-accent text-xs flex items-center space-x-2">
                    <Info className="w-4 h-4 shrink-0" />
                    <span>{locationActionMsg}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Home Place Card */}
                  <div className="p-5 rounded-2xl bg-surface-hover border border-border space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Home className="w-4 h-4 text-accent" />
                        <span className="text-xs font-bold text-fg">Home Location</span>
                      </div>
                      {homeCoords && (
                        <span className="text-xs font-mono px-2.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-bold border border-emerald-500/30">
                          Set: {homeCoords.lat}, {homeCoords.lng}
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. Indiranagar, 100ft Road, Bangalore"
                      value={homeAddress}
                      onChange={(e) => setHomeAddress(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-border text-xs sm:text-sm text-fg placeholder:text-fg-muted/60 focus:outline-none focus:border-accent font-medium"
                    />
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => handleDetectLocation('home')}
                        disabled={detectingLocation === 'home'}
                        className="px-3 py-1.5 rounded-lg bg-surface border border-border text-xs font-semibold text-fg hover:border-accent flex items-center space-x-1 cursor-pointer disabled:opacity-50"
                      >
                        <Navigation className="w-3.5 h-3.5 text-accent" />
                        <span>{detectingLocation === 'home' ? 'Detecting...' : 'Use Current GPS'}</span>
                      </button>
                      {homeCoords && (
                        <button
                          type="button"
                          onClick={() => {
                            setHomeCoords(null);
                            setHomeAddress('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Work Place Card */}
                  <div className="p-5 rounded-2xl bg-surface-hover border border-border space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Briefcase className="w-4 h-4 text-accent" />
                        <span className="text-xs sm:text-sm font-bold text-fg">Work / Office Location</span>
                      </div>
                      {workCoords && (
                        <span className="text-xs font-mono px-2.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-bold border border-emerald-500/30">
                          Set: {workCoords.lat}, {workCoords.lng}
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. Manyata Tech Park, Nagavara, Bangalore"
                      value={workAddress}
                      onChange={(e) => setWorkAddress(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-border text-xs sm:text-sm text-fg placeholder:text-fg-muted/60 focus:outline-none focus:border-accent font-medium"
                    />
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => handleDetectLocation('work')}
                        disabled={detectingLocation === 'work'}
                        className="px-3 py-1.5 rounded-lg bg-surface border border-border text-xs font-semibold text-fg hover:border-accent flex items-center space-x-1 cursor-pointer disabled:opacity-50"
                      >
                        <Navigation className="w-3.5 h-3.5 text-accent" />
                        <span>{detectingLocation === 'work' ? 'Detecting...' : 'Use Current GPS'}</span>
                      </button>
                      {workCoords && (
                        <button
                          type="button"
                          onClick={() => {
                            setWorkCoords(null);
                            setWorkAddress('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Location Privacy Actions */}
                <div className="flex items-center justify-between p-4 rounded-2xl bg-surface-hover border border-border flex-wrap gap-3">
                  <div>
                    <span className="text-xs sm:text-sm font-bold text-fg block">Location History & Privacy</span>
                    <span className="text-xs text-fg-muted font-medium">
                      Your location data is strictly used for proximity dining recommendations and is never sold.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearLocation}
                    className="px-3.5 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-600 dark:text-rose-300 text-xs font-bold hover:bg-rose-500/25 cursor-pointer"
                  >
                    Clear All Location Data
                  </button>
                </div>
              </div>
            )}

            {/* SECTION 4: SMART ALERTS & MEAL SLOTS */}
            {activeCategory === 'alerts' && (
              <div className="space-y-6 animate-fade-in">
                {/* Master Switch */}
                <div className="flex items-center justify-between p-4 rounded-2xl bg-surface-hover border border-border">
                  <div>
                    <span className="text-xs sm:text-sm font-bold text-fg block">Proactive Smart Suggestions</span>
                    <span className="text-xs text-fg-muted font-medium">
                      Receive AI-curated breakfast, lunch, and dinner recommendations based on weather and time of day.
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={suggestionsEnabled}
                      onChange={(e) => setSuggestionsEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-surface peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent border border-border" />
                  </label>
                </div>

                {/* Quiet Hours & Frequency */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-surface-hover border border-border space-y-2">
                    <span className="text-xs font-bold text-fg flex items-center space-x-1.5">
                      <Moon className="w-3.5 h-3.5 text-accent" />
                      <span>Quiet Hours Window (No Alerts)</span>
                    </span>
                    <div className="flex items-center space-x-2">
                      <input
                        type="time"
                        value={quietHoursStart}
                        onChange={(e) => setQuietHoursStart(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-surface border border-border text-xs text-fg"
                      />
                      <span className="text-xs text-fg-muted">to</span>
                      <input
                        type="time"
                        value={quietHoursEnd}
                        onChange={(e) => setQuietHoursEnd(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-surface border border-border text-xs text-fg"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-surface-hover border border-border space-y-2">
                    <span className="text-xs font-bold text-fg flex items-center space-x-1.5">
                      <Clock className="w-3.5 h-3.5 text-accent" />
                      <span>Daily Alert Frequency Cap</span>
                    </span>
                    <select
                      value={maxSuggestionsPerDay}
                      onChange={(e) => setMaxSuggestionsPerDay(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-xs text-fg"
                    >
                      <option value={1}>1 notification per day (Relaxed)</option>
                      <option value={2}>2 notifications per day</option>
                      <option value={3}>3 notifications per day (Standard)</option>
                      <option value={5}>5 notifications per day (Foodie)</option>
                    </select>
                  </div>
                </div>

                {/* Meal Slots Picker */}
                <div className="space-y-3 pt-4 border-t border-border">
                  <div>
                    <h4 className="text-sm font-bold text-fg">Active Meal Slot Windows</h4>
                    <p className="text-xs text-fg-muted mt-0.5">
                      Choose which dining intervals you wish to receive personalized culinary ideas for.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {[
                      { key: 'breakfast', label: 'Breakfast', time: '8:00 AM – 10:30 AM' },
                      { key: 'brunch', label: 'Weekend Brunch', time: '10:30 AM – 12:00 PM' },
                      { key: 'lunch', label: 'Lunch Rush', time: '12:30 PM – 2:30 PM' },
                      { key: 'snacks_tea', label: 'Snacks & Filter Coffee', time: '4:30 PM – 6:30 PM' },
                      { key: 'dinner', label: 'Prime Dinner', time: '7:30 PM – 10:00 PM' },
                      { key: 'late_night', label: 'Late Night Cravings', time: '10:30 PM – 1:00 AM' }
                    ].map((slot) => {
                      const isEnabled = mealSlotPrefs[slot.key]?.enabled !== false;
                      return (
                        <button
                          key={slot.key}
                          type="button"
                          onClick={() => {
                            setMealSlotPrefs((prev) => ({
                              ...prev,
                              [slot.key]: {
                                ...prev[slot.key],
                                enabled: !isEnabled,
                                shiftHours: prev[slot.key]?.shiftHours || 0
                              }
                            }));
                          }}
                          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                            isEnabled
                              ? 'bg-accent/15 border-accent text-fg shadow-sm'
                              : 'bg-surface-hover border-border text-fg-muted'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-fg">{slot.label}</span>
                            <div
                              className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                                isEnabled ? 'bg-accent border-accent text-accent-fg' : 'border-border'
                              }`}
                            >
                              {isEnabled && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </div>
                          </div>
                          <div className="text-xs text-fg-muted mt-1 font-mono font-medium">{slot.time}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Web Push Subscription */}
                <div className="p-4 rounded-2xl bg-surface-hover border border-border flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <span className="text-xs sm:text-sm font-bold text-fg block">Browser Web Push Notifications</span>
                    <span className="text-xs text-fg-muted font-medium">
                      {isPushSubscribed ? 'Device push subscription active.' : 'Enable system notifications on this browser.'}
                    </span>
                  </div>
                  {isPushSubscribed ? (
                    <button
                      type="button"
                      onClick={unsubscribePush}
                      disabled={pushLoading}
                      className="px-3.5 py-1.5 rounded-xl bg-surface border border-border text-xs font-bold text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      Unsubscribe
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={requestPushPermission}
                      disabled={pushLoading}
                      className="px-3.5 py-1.5 rounded-xl bg-accent text-accent-fg text-xs font-bold shadow-sm hover:bg-accent-hover cursor-pointer"
                    >
                      {pushLoading ? 'Activating...' : 'Enable Web Push'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* SECTION 5: VISUAL THEME & LANGUAGE */}
            {activeCategory === 'appearance' && (
              <div className="space-y-8 animate-fade-in">
                {/* Visual Theme Picker */}
                <div className="space-y-4">
                  <div>
                    <h4 className="text-sm font-bold text-fg">Visual Theme</h4>
                    <p className="text-xs sm:text-sm text-fg-muted mt-0.5">
                      Switch between 4 high-contrast WCAG AA accessible visual palettes.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                      { id: 'daylight', name: 'Daylight', desc: 'Crisp light stone', bg: '#ffffff', accent: '#c2410c' },
                      { id: 'night', name: 'Night', desc: 'Deep warm obsidian', bg: '#0b0a09', accent: '#f59e0b' },
                      { id: 'cozy', name: 'Cozy', desc: 'Warm cream & terracotta', bg: '#f5ede2', accent: '#b44315' },
                      { id: 'romantic', name: 'Romantic', desc: 'Velvet plum & rose', bg: '#150d18', accent: '#e27b9b' }
                    ].map((th) => {
                      const isSelected = themeCtx.theme === th.id;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => themeCtx.setTheme(th.id as any)}
                          className={`p-4 rounded-2xl border text-center transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-accent/15 border-accent shadow-md ring-2 ring-accent/20 scale-[1.02]'
                              : 'bg-surface-hover border-border hover:border-accent/40'
                          }`}
                        >
                          <div className="flex items-center justify-center space-x-2 mb-2">
                            <span className="w-5 h-5 rounded-full border border-border shadow-inner" style={{ backgroundColor: th.bg }} />
                            <span className="w-5 h-5 rounded-full shadow-inner" style={{ backgroundColor: th.accent }} />
                          </div>
                          <div className="text-xs sm:text-sm font-bold text-fg">{th.name}</div>
                          <div className="text-xs text-fg-muted mt-0.5 font-medium">{th.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Language Switcher */}
                <div className="space-y-3 pt-6 border-t border-border">
                  <div>
                    <h4 className="text-sm font-bold text-fg">Interface Language</h4>
                    <p className="text-xs sm:text-sm text-fg-muted mt-0.5">
                      Choose your preferred regional language. All recommendations and alerts sync instantly.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {SUPPORTED_LANGUAGES.map((lang) => {
                      const isSelected = language === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => setLanguage(lang.code)}
                          className={`p-3.5 rounded-2xl border text-center transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-accent text-accent-fg border-accent font-bold shadow-sm scale-[1.02]'
                              : 'bg-surface-hover border-border text-fg-muted hover:text-fg hover:border-accent/40'
                          }`}
                        >
                          <div className="text-sm font-bold">{lang.nativeName}</div>
                          <div className={`text-xs mt-0.5 font-medium ${isSelected ? 'text-accent-fg/90' : 'text-fg-muted'}`}>
                            {lang.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SECTION 6: ACCOUNT SECURITY & PRIVACY */}
            {activeCategory === 'security' && (
              <div className="space-y-8 animate-fade-in">
                {/* 2FA Card */}
                <div className="p-5 rounded-2xl bg-surface-hover border border-border space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center space-x-2">
                        <KeyRound className="w-4 h-4 text-accent" />
                        <span className="text-xs sm:text-sm font-bold text-fg">Two-Factor Authentication (2FA)</span>
                      </div>
                      <p className="text-xs text-fg-muted mt-0.5 font-medium">
                        Require an email verification OTP whenever signing in from a new browser.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={toggling2FA}
                      onClick={async () => {
                        try {
                          setToggling2FA(true);
                          setTwoFactorMsg(null);
                          const res = await api.toggle2FA(!twoFactorEnabled);
                          setTwoFactorEnabled(res.twoFactorEnabled);
                          setTwoFactorMsg(`2FA is now ${res.twoFactorEnabled ? 'enabled' : 'disabled'}.`);
                        } catch {
                          setTwoFactorMsg('Failed to update 2FA status.');
                        } finally {
                          setToggling2FA(false);
                        }
                      }}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        twoFactorEnabled
                          ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-300'
                          : 'bg-surface border border-border text-fg hover:border-accent'
                      }`}
                    >
                      {toggling2FA ? 'Updating...' : twoFactorEnabled ? 'Enabled' : 'Enable 2FA'}
                    </button>
                  </div>
                  {twoFactorMsg && (
                    <div className="text-xs text-accent font-medium">{twoFactorMsg}</div>
                  )}
                </div>

                {/* Active Sessions */}
                <div className="space-y-3 pt-4 border-t border-border">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-fg">Active Device Sessions</h4>
                      <p className="text-xs sm:text-sm text-fg-muted mt-0.5">
                        Manage active logins across your desktop and mobile devices.
                      </p>
                    </div>
                    {sessions.length > 1 && (
                      <button
                        type="button"
                        onClick={handleRevokeOtherSessions}
                        className="text-xs font-bold text-rose-500 hover:underline cursor-pointer"
                      >
                        Sign out other devices
                      </button>
                    )}
                  </div>

                  {sessionActionMsg && (
                    <div className="text-xs text-accent font-medium">{sessionActionMsg}</div>
                  )}

                  <div className="space-y-2">
                    {sessions.map((s) => (
                      <div
                        key={s.id}
                        className="p-3.5 rounded-2xl bg-surface-hover border border-border flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center space-x-3">
                          {s.deviceType === 'mobile' ? (
                            <Smartphone className="w-4 h-4 text-accent" />
                          ) : (
                            <Laptop className="w-4 h-4 text-accent" />
                          )}
                          <div>
                            <div className="font-bold text-fg flex items-center space-x-2">
                              <span>{s.deviceName || 'Web Browser'}</span>
                              {s.isCurrent && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-bold text-xs">
                                  This Device
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-fg-muted font-mono font-medium mt-0.5">
                              Last active: {new Date(s.lastActiveAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                            </div>
                          </div>
                        </div>
                        {!s.isCurrent && (
                          <button
                            type="button"
                            onClick={() => handleRevokeSession(s.id)}
                            className="px-2.5 py-1 rounded-lg text-rose-500 hover:bg-rose-500/10 text-xs font-medium cursor-pointer"
                          >
                            Log Out
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Change Password Form */}
                <form onSubmit={handleChangePassword} className="space-y-3 pt-6 border-t border-border">
                  <h4 className="text-sm font-bold text-fg">Change Password</h4>
                  {pwdMsg && <div className="text-xs text-emerald-500">{pwdMsg}</div>}
                  {pwdError && <div className="text-xs text-rose-500">{pwdError}</div>}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="password"
                      placeholder="Current Password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="px-3.5 py-2 rounded-xl bg-surface-hover border border-border text-xs text-fg focus:outline-none focus:border-accent"
                    />
                    <input
                      type="password"
                      placeholder="New Strong Password (min 8 chars)"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="px-3.5 py-2 rounded-xl bg-surface-hover border border-border text-xs text-fg focus:outline-none focus:border-accent"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={changingPwd || !currentPassword || !newPassword}
                    className="px-4 py-2 rounded-xl bg-surface-hover border border-border hover:border-accent text-xs font-bold text-fg disabled:opacity-50 cursor-pointer"
                  >
                    {changingPwd ? 'Updating Password...' : 'Update Password'}
                  </button>
                </form>

                {/* GDPR Data Export & Account Deletion */}
                <div className="space-y-4 pt-6 border-t border-border">
                  <h4 className="text-sm font-bold text-fg">Privacy & Data Governance (GDPR)</h4>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={handleExportData}
                      disabled={isExporting}
                      className="px-4 py-2 rounded-xl bg-surface-hover border border-border hover:border-accent text-xs font-bold text-fg flex items-center space-x-2 cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5 text-accent" />
                      <span>{isExporting ? 'Packaging...' : 'Export My Data (JSON)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteAccount}
                      disabled={deletingAccount}
                      className="px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 hover:bg-rose-500/25 text-xs font-bold text-rose-600 dark:text-rose-300 flex items-center space-x-2 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{confirmDelete ? 'Confirm Permanent Account Deletion' : 'Delete Account'}</span>
                    </button>
                  </div>
                </div>

                {/* Live Group Map Active Sharing Sessions */}
                <div className="space-y-4 pt-6 border-t border-border">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-fg flex items-center space-x-2">
                        <Navigation className="w-4 h-4 text-amber-500" />
                        <span>Active Live Location Sharing Sessions</span>
                      </h4>
                      <p className="text-xs text-fg-muted mt-0.5">
                        Group dining plans where you are currently sharing your live position.
                      </p>
                    </div>
                    {liveSharingSessions.length > 0 && (
                      <button
                        type="button"
                        onClick={handleStopAllLiveSharing}
                        className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 border border-rose-500/30 text-xs font-bold transition flex items-center space-x-1 self-start sm:self-auto"
                      >
                        <span>Stop All Sharing</span>
                      </button>
                    )}
                  </div>

                  {liveSharingMsg && (
                    <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded-xl">
                      {liveSharingMsg}
                    </div>
                  )}

                  {liveSharingSessions.length === 0 ? (
                    <p className="text-xs text-fg-muted italic">You are not actively sharing your live location in any plans.</p>
                  ) : (
                    <div className="space-y-2">
                      {liveSharingSessions.map((s, idx) => (
                        <div key={idx} className="p-3 rounded-xl bg-surface border border-border flex items-center justify-between text-xs">
                          <div>
                            <span className="font-semibold text-fg">Plan ID: {s.planId}</span>
                            <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-mono capitalize text-[10px]">
                              {s.mode}
                            </span>
                          </div>
                          <span className="text-fg-muted text-[11px]">
                            Started {new Date(s.grantedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SECTION 7: NOTIFICATION SIMULATOR */}
            {activeCategory === 'simulator' && (
              <div className="space-y-6 animate-fade-in">
                <div>
                  <h4 className="text-sm font-bold text-fg">Context Notification Simulator</h4>
                  <p className="text-xs text-fg-muted mt-0.5">
                    Test how our 12-stage RAG engine generates real-time context-aware dining alerts based on meal slots and weather conditions.
                  </p>
                </div>

                {testNotifMsg && (
                  <div className="p-3.5 rounded-xl bg-accent/15 border border-accent/30 text-accent text-xs flex items-center space-x-2">
                    <Info className="w-4 h-4 shrink-0" />
                    <span>{testNotifMsg}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-fg-muted block mb-1">Target Meal Slot</label>
                    <select
                      value={testSlot}
                      onChange={(e) => setTestSlot(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-surface-hover border border-border text-xs text-fg"
                    >
                      <option value="breakfast">Breakfast</option>
                      <option value="lunch">Lunch</option>
                      <option value="snacks_tea">Snacks & Tea</option>
                      <option value="dinner">Prime Dinner</option>
                      <option value="late_night">Late Night</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-fg-muted block mb-1">Simulated Weather</label>
                    <select
                      value={testWeatherCondition}
                      onChange={(e) => setTestWeatherCondition(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-surface-hover border border-border text-xs text-fg"
                    >
                      <option value="clear">Clear Skies</option>
                      <option value="rain">Heavy Monsoons (Rain)</option>
                      <option value="cloudy">Pleasant Overcast</option>
                      <option value="cold">Chilly Evening (16°C)</option>
                      <option value="hot">Warm Afternoon (34°C)</option>
                    </select>
                  </div>

                  <div className="flex items-end space-x-2">
                    <button
                      type="button"
                      onClick={handleTestPreview}
                      disabled={testNotifLoading}
                      className="flex-1 px-4 py-2 rounded-xl bg-surface-hover border border-border hover:border-accent text-xs font-bold text-fg cursor-pointer disabled:opacity-50"
                    >
                      {testNotifLoading ? 'Generating...' : 'Preview Alert'}
                    </button>
                    <button
                      type="button"
                      onClick={handleSendTestNotification}
                      disabled={testNotifLoading}
                      className="flex-1 px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      Send to Device
                    </button>
                  </div>
                </div>

                {/* Preview Output */}
                {testPreviewResult && (
                  <div className="p-5 rounded-2xl bg-surface-hover border border-border space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs sm:text-sm font-bold text-accent">Live Generated Notification Preview</span>
                      <span className="text-xs font-mono font-semibold text-fg-muted">Score: {testPreviewResult.confidenceScore || 0.95}</span>
                    </div>
                    <div className="text-sm sm:text-base font-bold text-fg">{testPreviewResult.title}</div>
                    <p className="text-xs sm:text-sm text-fg-muted leading-relaxed font-normal">{testPreviewResult.body}</p>
                    {testPreviewResult.topPicks && testPreviewResult.topPicks.length > 0 && (
                      <div className="text-xs sm:text-sm text-fg font-medium">
                        Featured Spot: <strong>{testPreviewResult.topPicks[0].name}</strong> ({testPreviewResult.topPicks[0].rating} ★)
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Stepper Navigation Footer: Previous & Next Category */}
            <div className="flex items-center justify-between pt-6 border-t border-border flex-wrap gap-3">
              {prevCategory ? (
                <button
                  type="button"
                  onClick={() => setActiveCategory(prevCategory.id)}
                  className="px-4 py-2 rounded-xl bg-surface-hover border border-border hover:border-accent text-xs font-bold text-fg flex items-center space-x-1.5 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous: {prevCategory.shortTitle}</span>
                </button>
              ) : <div />}

              <div className="flex items-center space-x-3">
                <button
                  type="button"
                  onClick={() => handleSave()}
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-accent hover:bg-accent-hover active:scale-95 text-accent-fg font-bold text-xs shadow-md transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className={`w-3.5 h-3.5 ${isSaving ? 'animate-spin' : ''}`} />
                  <span>{isSaving ? 'Saving...' : 'Save Preferences'}</span>
                </button>

                {nextCategory && (
                  <button
                    type="button"
                    onClick={() => setActiveCategory(nextCategory.id)}
                    className="px-4 py-2 rounded-xl bg-surface-hover border border-border hover:border-accent text-xs font-bold text-fg flex items-center space-x-1.5 cursor-pointer"
                  >
                    <span>Next: {nextCategory.shortTitle}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
