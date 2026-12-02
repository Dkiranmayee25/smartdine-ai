import {
  Restaurant,
  LiveRestaurant,
  LiveTravelMode,
  LiveDiscoveryResponse,
  RAGRecommendationResult,
  User,
  UserPreferences,
  EvaluationMetricResult,
  SearchHistoryItem,
  FavouriteItem,
  RestaurantReview,
  RestaurantReviewSummary,
  DietarySafetyReport,
  ReviewAspectFeedback,
  DietaryOptions,
  RAGStageEvent,
  DiningTrendsData,
  TableReservationRequest,
  TableReservationConfirmation,
  ConversationalChatResponse,
  ConversationSession,
  AuditLogEntry,
  ApplicationSettings,
  ContextNotification,
  NotificationFeedbackItem,
  RestaurantClaim,
  OwnerAnalytics,
  LiveGroupMapSnapshot,
  LiveShareMode,
  TravelMode,
  MemberLiveStatus,
  StartWhenMovingConfig,
  ConsentRecord,
  PlanLivePosition,
  PlanLiveSettings,
  RestaurantOwnerLiveSummary,
  RestaurantTable,
  BookingSettings,
  RestaurantOffer,
  RestaurantWaitlistEntry,
  RestaurantStaff,
  StaffInvite,
  StaffRole,
  StaffPermission,
  StructuredOpeningHours,
  Dish
} from '../types/index.js';

function getApiBase(): string {
  return typeof window !== 'undefined' ? '/api' : (process.env.TEST_API_BASE || 'http://127.0.0.1:3000/api');
}

let activeCsrfToken: string | null = null;

export function setClientCsrfToken(token?: string | null) {
  if (token && typeof token === 'string' && token.trim().length > 0) {
    activeCsrfToken = token.trim();
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('smartdine_csrf', token.trim());
      } catch {}
    }
  } else if (token === null) {
    activeCsrfToken = null;
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.removeItem('smartdine_csrf');
      } catch {}
    }
  }
}

function getCsrfToken(): string | null {
  if (typeof document !== 'undefined') {
    const match = document.cookie.match(/(?:^|;\s*)smartdine_csrf=([^;]+)/);
    if (match && match[1]) return decodeURIComponent(match[1]);
  }
  if (activeCsrfToken) return activeCsrfToken;
  if (typeof window !== 'undefined') {
    try {
      const stored = sessionStorage.getItem('smartdine_csrf');
      if (stored) return stored;
    } catch {}
  }
  return null;
}

function getAuthHeader(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  const token = typeof window === 'undefined' ? (process.env.TEST_AUTH_TOKEN || null) : null;
  if (token && token.trim().length > 0) {
    headers['Authorization'] = `Bearer ${token.trim()}`;
  }
  const csrf = getCsrfToken();
  if (csrf) {
    headers['X-CSRF-Token'] = csrf;
  }
  return headers;
}

async function parseJson<T = any>(res: Response, fallbackError = 'Request failed'): Promise<T> {
  const text = await res.text();
  let data: any = null;
  if (text && text.trim().length > 0) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(text.length < 120 && !text.includes('<html') ? text : `${fallbackError}: received HTML instead of JSON (HTTP ${res.status})`);
    }
  } else {
    if (!res.ok) {
      throw new Error(`${fallbackError} (HTTP ${res.status})`);
    }
    return {} as T;
  }

  if (!res.ok) {
    throw new Error(data?.error || data?.message || `${fallbackError} (HTTP ${res.status})`);
  }
  return data as T;
}

const clientSearchCache = new Map<string, { timestamp: number; data: any }>();
const inFlightSearchRequests = new Map<string, Promise<any>>();

export const api = {
  clearClientSearchCache() {
    clientSearchCache.clear();
    inFlightSearchRequests.clear();
  },

  prefetchRestaurants(params?: { lat?: number; lng?: number; radius?: number; limit?: number }) {
    if (typeof window === 'undefined') return;
    this.searchRestaurants({
      lat: params?.lat ?? 12.9716,
      lng: params?.lng ?? 77.5946,
      radius: params?.radius ?? 15,
      limit: params?.limit ?? 25
    }).catch(() => {});
  },

  async login(email: string, password: string, rememberMe = false): Promise<{ token: string; user: User; csrfToken?: string }> {
    const res = await fetch(`${getApiBase()}/auth/login`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ email, password, rememberMe })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');
    if (data.csrfToken) setClientCsrfToken(data.csrfToken);
    return data;
  },

  async register(name: string, email: string, password: string, rememberMe = false): Promise<{ token: string; user: User; csrfToken?: string; message?: string }> {
    const res = await fetch(`${getApiBase()}/auth/register`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ name, email, password, rememberMe })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Registration failed');
    if (data.csrfToken) setClientCsrfToken(data.csrfToken);
    return data;
  },

  async logout(): Promise<{ success: boolean }> {
    try {
      const res = await fetch(`${getApiBase()}/auth/logout`, {
        method: 'POST',
        headers: getAuthHeader(),
        credentials: 'include'
      });
      setClientCsrfToken(null);
      return res.ok ? await res.json() : { success: true };
    } catch {
      setClientCsrfToken(null);
      return { success: true };
    }
  },

  async getAuthConfig(): Promise<{ allowDemoLogin: boolean; environment: string }> {
    try {
      const res = await fetch(`${getApiBase()}/auth/config`);
      if (!res.ok) return { allowDemoLogin: false, environment: 'production' };
      return await res.json();
    } catch {
      return { allowDemoLogin: false, environment: 'production' };
    }
  },

  async demoLogin(): Promise<{ token: string; user: User; csrfToken?: string }> {
    const res = await fetch(`${getApiBase()}/auth/demo-login`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Demo login failed');
    if (data.csrfToken) setClientCsrfToken(data.csrfToken);
    return data;
  },

  async verifyEmail(token: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${getApiBase()}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ token })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Verification failed');
    return data;
  },

  async resendVerification(): Promise<{ success: boolean; message: string; verificationUrl?: string; token?: string; hasSmtp?: boolean }> {
    const res = await fetch(`${getApiBase()}/auth/resend-verification`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to resend verification link');
    return data;
  },

  async verifyCurrentEmail(): Promise<{ success: boolean; message: string; user?: any }> {
    const res = await fetch(`${getApiBase()}/auth/verify-current`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to verify email');
    return data;
  },

  async forgotPassword(email: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${getApiBase()}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Password reset request failed');
    return data;
  },

  async resetPassword(token: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${getApiBase()}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ token, newPassword })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Password reset failed');
    return data;
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${getApiBase()}/auth/change-password`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ currentPassword, newPassword })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to change password');
    return data;
  },

  async changeEmail(newEmail: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${getApiBase()}/auth/change-email`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ newEmail })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to change email');
    return data;
  },

  async getActiveSessions(): Promise<any[]> {
    const res = await fetch(`${getApiBase()}/auth/sessions`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch sessions');
    return data;
  },

  async revokeSession(id: string): Promise<{ success: boolean }> {
    const res = await fetch(`${getApiBase()}/auth/sessions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to revoke session');
    return data;
  },

  async revokeOtherSessions(): Promise<{ success: boolean; revokedCount: number }> {
    const res = await fetch(`${getApiBase()}/auth/sessions/revoke-others`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to revoke sessions');
    return data;
  },

  async exportUserData(): Promise<any> {
    const res = await fetch(`${getApiBase()}/user/data-export`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error || 'Failed to export data');
    }
    return res.json();
  },

  async deleteAccount(): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${getApiBase()}/user/account`, {
      method: 'DELETE',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to delete account');
    return data;
  },

  async sendOtp(): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${getApiBase()}/auth/otp/send`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to send verification code');
    return data;
  },

  async verifyOtp(code: string, userId?: string, email?: string): Promise<{ token: string; user: User }> {
    const res = await fetch(`${getApiBase()}/auth/otp/verify`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ code, userId, email })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to verify code');
    return data;
  },

  async toggle2FA(enabled: boolean): Promise<{ success: boolean; twoFactorEnabled: boolean }> {
    const res = await fetch(`${getApiBase()}/auth/2fa/toggle`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ enabled })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to toggle two-factor authentication');
    return data;
  },

  async getGoogleOAuthUrl(): Promise<{ enabled: boolean; authUrl?: string; state?: string }> {
    const res = await fetch(`${getApiBase()}/auth/oauth/google`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return res.json();
  },

  async googleOAuthCallback(code?: string, mockEmail?: string, mockName?: string): Promise<{ token: string; user: User }> {
    const res = await fetch(`${getApiBase()}/auth/oauth/google/callback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ code, mockEmail, mockName })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Google sign-in failed');
    return data;
  },

  async getMe(): Promise<User> {
    const res = await fetch(`${getApiBase()}/auth/me`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Unauthenticated');
    if (data.csrfToken) setClientCsrfToken(data.csrfToken);
    return data;
  },

  async getPreferences(): Promise<UserPreferences> {
    const res = await fetch(`${getApiBase()}/preferences`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch preferences');
    return data;
  },

  async updatePreferences(prefs: Partial<UserPreferences>): Promise<UserPreferences> {
    const res = await fetch(`${getApiBase()}/preferences`, {
      method: 'PUT',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(prefs)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to update preferences');
    return data;
  },

  async searchRestaurants(params: {
    query?: string;
    lat?: number;
    lng?: number;
    radius?: number;
    location?: string;
    cuisines?: string[];
    priceLevels?: string[];
    dietary?: string[];
    minRating?: number;
    openNow?: boolean;
    sortBy?: string;
    minPrice?: number;
    maxPrice?: number;
    basis?: import('../types/index.js').BudgetBasis;
    groupSize?: number;
    page?: number;
    limit?: number;
    signal?: AbortSignal;
  }): Promise<{
    restaurants: Restaurant[];
    stretchResults?: Restaurant[];
    total: number;
    userLocation?: { lat: number; lng: number };
    providerProvenance?: {
      isLiveProvider: boolean;
      providerName: string;
      dataFreshness: string;
      note?: string;
    };
  }> {
    const qp = new URLSearchParams();
    if (params.query) qp.set('query', params.query);
    if (params.lat !== undefined) qp.set('lat', params.lat.toString());
    if (params.lng !== undefined) qp.set('lng', params.lng.toString());
    if (params.radius) qp.set('radius', params.radius.toString());
    if (params.location) qp.set('location', params.location);
    if (params.cuisines?.length) qp.set('cuisines', [...params.cuisines].sort().join(','));
    if (params.priceLevels?.length) qp.set('priceLevels', [...params.priceLevels].sort().join(','));
    if (params.dietary?.length) qp.set('dietary', [...params.dietary].sort().join(','));
    if (params.minRating) qp.set('minRating', params.minRating.toString());
    if (params.openNow) qp.set('openNow', 'true');
    if (params.sortBy) qp.set('sortBy', params.sortBy);
    if (params.minPrice !== undefined) qp.set('minPrice', params.minPrice.toString());
    if (params.maxPrice !== undefined) qp.set('maxPrice', params.maxPrice.toString());
    if (params.basis) qp.set('basis', params.basis);
    if (params.groupSize) qp.set('groupSize', params.groupSize.toString());
    if (params.page) qp.set('page', params.page.toString());
    if (params.limit) qp.set('limit', params.limit.toString());

    const cacheKey = qp.toString();
    const cached = clientSearchCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < 180000) { // 3 min client cache
      return cached.data;
    }

    if (inFlightSearchRequests.has(cacheKey)) {
      return inFlightSearchRequests.get(cacheKey)!;
    }

    const fetchPromise = (async () => {
      try {
        const res = await fetch(`${getApiBase()}/restaurants/search?${qp.toString()}`, {
          headers: getAuthHeader(),
          signal: params.signal
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to search restaurants');

        clientSearchCache.set(cacheKey, {
          timestamp: Date.now(),
          data
        });

        return data;
      } finally {
        inFlightSearchRequests.delete(cacheKey);
      }
    })();

    inFlightSearchRequests.set(cacheKey, fetchPromise);
    return fetchPromise;
  },

  async getNearbyRestaurants(params: {
    lat: number;
    lng: number;
    radius?: number;
    query?: string;
    cuisines?: string[];
    priceLevels?: string[];
    dietary?: string[];
    minRating?: number;
    openNow?: boolean;
    sortBy?: string;
  }): Promise<{
    restaurants: Restaurant[];
    total: number;
    userLocation?: { lat: number; lng: number };
    providerProvenance: {
      isLiveProvider: boolean;
      providerName: string;
      dataFreshness: string;
      note?: string;
    };
  }> {
    const qp = new URLSearchParams();
    qp.set('lat', params.lat.toString());
    qp.set('lng', params.lng.toString());
    if (params.radius) qp.set('radius', params.radius.toString());
    if (params.query) qp.set('query', params.query);
    if (params.cuisines?.length) qp.set('cuisines', params.cuisines.join(','));
    if (params.priceLevels?.length) qp.set('priceLevels', params.priceLevels.join(','));
    if (params.dietary?.length) qp.set('dietary', params.dietary.join(','));
    if (params.minRating) qp.set('minRating', params.minRating.toString());
    if (params.openNow) qp.set('openNow', 'true');
    if (params.sortBy) qp.set('sortBy', params.sortBy);

    const res = await fetch(`${getApiBase()}/restaurants/nearby?${qp.toString()}`, {
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to retrieve nearby restaurants');
    return data;
  },

  async getLiveNearbyRestaurants(params: {
    lat: number;
    lng: number;
    radius?: number;
    mode?: LiveTravelMode;
    query?: string;
    cuisines?: string[];
    priceLevels?: string[];
    dietary?: string[];
    minRating?: number;
    openNow?: boolean;
    excludeClosingSoon?: boolean;
    sortBy?: string;
    limit?: number;
    signal?: AbortSignal;
  }): Promise<LiveDiscoveryResponse> {
    const qp = new URLSearchParams();
    qp.set('lat', params.lat.toString());
    qp.set('lng', params.lng.toString());
    if (params.radius) qp.set('radius', params.radius.toString());
    if (params.mode) qp.set('mode', params.mode);
    if (params.query) qp.set('query', params.query);
    if (params.cuisines?.length) qp.set('cuisines', params.cuisines.join(','));
    if (params.priceLevels?.length) qp.set('priceLevels', params.priceLevels.join(','));
    if (params.dietary?.length) qp.set('dietary', params.dietary.join(','));
    if (params.minRating) qp.set('minRating', params.minRating.toString());
    if (params.openNow) qp.set('openNow', 'true');
    if (params.excludeClosingSoon) qp.set('excludeClosingSoon', 'true');
    if (params.sortBy) qp.set('sortBy', params.sortBy);
    if (params.limit) qp.set('limit', params.limit.toString());

    const res = await fetch(`${getApiBase()}/restaurants/live?${qp.toString()}`, {
      headers: getAuthHeader(),
      signal: params.signal
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to retrieve live nearby restaurants');
    return data;
  },

  async subscribeRealtimeCells(cells: string[]): Promise<void> {
    try {
      await fetch(`${getApiBase()}/realtime/subscribe-cells`, {
        method: 'POST',
        headers: getAuthHeader(),
        body: JSON.stringify({ cells })
      });
    } catch {}
  },

  async getLiveAdminMetrics(): Promise<any> {
    const res = await fetch(`${getApiBase()}/admin/live-discovery/metrics`, {
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to retrieve live discovery metrics');
    return data;
  },

  async purgeLiveCache(): Promise<void> {
    const res = await fetch(`${getApiBase()}/admin/live-discovery/purge-cache`, {
      method: 'POST',
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to purge live discovery cache');
  },

  async toggleLiveCatalogueMode(enabled: boolean): Promise<void> {
    const res = await fetch(`${getApiBase()}/admin/live-discovery/toggle-catalogue-mode`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify({ enabled })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to toggle catalogue mode');
  },

  async geocodeLocation(q: string): Promise<{ lat: number; lng: number; label: string }> {
    const res = await fetch(`${getApiBase()}/location/geocode?q=${encodeURIComponent(q)}`, {
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to geocode location');
    return data;
  },

  async reverseGeocode(lat: number, lng: number): Promise<{ lat: number; lng: number; label: string; area?: string; city?: string }> {
    const res = await fetch(`${getApiBase()}/location/geocode?lat=${lat}&lng=${lng}`, {
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to reverse geocode location');
    return data;
  },

  async getApproximateLocation(): Promise<{ lat: number; lng: number; label: string; isApproximate: boolean; accuracy?: number }> {
    const res = await fetch(`${getApiBase()}/location/approximate`, {
      headers: getAuthHeader()
    });
    return parseJson(res, 'Failed to retrieve approximate location');
  },

  async searchDishes(params: {
    q?: string;
    lat?: number;
    lng?: number;
    radiusKm?: number;
    minPrice?: number;
    maxPrice?: number;
    basis?: import('../types/index.js').BudgetBasis;
    groupSize?: number;
    veg?: boolean;
    spicy?: boolean;
    openNow?: boolean;
    sortBy?: string;
    limit?: number;
  }): Promise<{ query: string; total: number; dishes: import('../types/index.js').DishSearchResult[]; stretchDishes?: import('../types/index.js').DishSearchResult[] }> {
    const qp = new URLSearchParams();
    if (params.q) qp.set('q', params.q);
    if (params.lat !== undefined) qp.set('lat', params.lat.toString());
    if (params.lng !== undefined) qp.set('lng', params.lng.toString());
    if (params.radiusKm !== undefined) qp.set('radiusKm', params.radiusKm.toString());
    if (params.minPrice !== undefined) qp.set('minPrice', params.minPrice.toString());
    if (params.maxPrice !== undefined) qp.set('maxPrice', params.maxPrice.toString());
    if (params.basis) qp.set('basis', params.basis);
    if (params.groupSize) qp.set('groupSize', params.groupSize.toString());
    if (params.veg !== undefined) qp.set('veg', params.veg.toString());
    if (params.spicy !== undefined) qp.set('spicy', params.spicy.toString());
    if (params.openNow !== undefined) qp.set('openNow', params.openNow.toString());
    if (params.sortBy) qp.set('sortBy', params.sortBy);
    if (params.limit) qp.set('limit', params.limit.toString());

    const res = await fetch(`${getApiBase()}/dishes/search?${qp.toString()}`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to search dishes');
  },

  async getDishAutocomplete(q: string): Promise<Array<{ text: string; type: 'dish' | 'cuisine' }>> {
    try {
      const res = await fetch(`${getApiBase()}/dishes/autocomplete?q=${encodeURIComponent(q)}`, {
        headers: getAuthHeader()
      });
      const data = await parseJson(res, 'Failed to autocomplete');
      return data?.suggestions || [];
    } catch {
      return [];
    }
  },

  async getDishById(id: string): Promise<{
    dish: import('../types/index.js').Dish;
    restaurant: import('../types/index.js').Restaurant;
    similarDishes: import('../types/index.js').Dish[];
    otherPlacesServing: import('../types/index.js').DishSearchResult[];
  }> {
    const res = await fetch(`${getApiBase()}/dishes/${id}`, {
      headers: getAuthHeader()
    });
    return parseJson(res, 'Failed to load dish details');
  },

  async getRestaurantMenu(restaurantId: string): Promise<import('../types/index.js').Dish[]> {
    try {
      const res = await fetch(`${getApiBase()}/dishes/restaurant/${restaurantId}`, {
        headers: getAuthHeader()
      });
      const data = await parseJson(res, 'Failed to fetch menu');
      return data?.dishes || [];
    } catch {
      return [];
    }
  },

  async uploadDishPhoto(dishId: string, file: Blob | ArrayBuffer, contentType: string): Promise<{ success: boolean; photoUrl: string }> {
    const res = await fetch(`${getApiBase()}/dishes/${dishId}/photo`, {
      method: 'POST',
      headers: {
        ...getAuthHeader(),
        'Content-Type': contentType
      },
      credentials: 'include',
      body: file
    });
    return parseJson(res, 'Failed to upload dish photo');
  },

  async updateDish(dishId: string, updates: Partial<import('../types/index.js').Dish>): Promise<{ success: boolean; dish: import('../types/index.js').Dish }> {
    const res = await fetch(`${getApiBase()}/dishes/${dishId}`, {
      method: 'PUT',
      headers: {
        ...getAuthHeader(),
        'Content-Type': 'application/json'
      },
      credentials: 'include',
      body: JSON.stringify(updates)
    });
    return parseJson(res, 'Failed to update dish');
  },

  // GROUP DINING PLANS
  async createPlan(params: {
    title: string;
    occasion?: string;
    dateTime: string;
    partySizeEstimate?: number;
    initialRestaurantId?: string;
    organizerName?: string;
    budget?: import('../types/index.js').PriceLevel;
    dietary?: string[];
  }): Promise<{ success: boolean; plan: import('../types/index.js').GroupPlan }> {
    const res = await fetch(`${getApiBase()}/plans`, {
      method: 'POST',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(params)
    });
    return parseJson(res, 'Failed to create dining plan');
  },

  async getMyPlans(): Promise<{ plans: import('../types/index.js').GroupPlan[] }> {
    try {
      const res = await fetch(`${getApiBase()}/plans/my-plans`, {
        headers: getAuthHeader(),
        credentials: 'include'
      });
      const data = await parseJson(res, 'Failed to fetch your plans');
      return data?.plans ? data : { plans: [] };
    } catch {
      return { plans: [] };
    }
  },

  async getPlanByCode(shareCode: string): Promise<{ plan: import('../types/index.js').GroupPlan }> {
    const res = await fetch(`${getApiBase()}/plans/code/${shareCode}`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Plan not found');
  },

  async getPlanById(planId: string, guestToken?: string): Promise<{ plan: import('../types/index.js').GroupPlan }> {
    const url = guestToken
      ? `${getApiBase()}/plans/${planId}?guestToken=${encodeURIComponent(guestToken)}`
      : `${getApiBase()}/plans/${planId}`;
    const res = await fetch(url, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Plan not found');
  },

  async joinPlan(shareCode: string, params: { guestName?: string; dietary?: string[]; budget?: import('../types/index.js').PriceLevel }): Promise<{
    success: boolean;
    plan: import('../types/index.js').GroupPlan;
    member: import('../types/index.js').PlanMember;
    guestToken?: string;
  }> {
    const res = await fetch(`${getApiBase()}/plans/${shareCode}/join`, {
      method: 'POST',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(params)
    });
    return parseJson(res, 'Failed to join plan');
  },

  async addPlanOption(planId: string, params: { restaurantId: string; memberId?: string; note?: string }): Promise<{
    success: boolean;
    option: import('../types/index.js').PlanOption;
  }> {
    const res = await fetch(`${getApiBase()}/plans/${planId}/options`, {
      method: 'POST',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(params)
    });
    return parseJson(res, 'Failed to add option');
  },

  async suggestPlanOptions(planId: string): Promise<{
    success: boolean;
    suggestions: import('../types/index.js').PlanOption[];
  }> {
    try {
      const res = await fetch(`${getApiBase()}/plans/${planId}/options/suggest`, {
        method: 'POST',
        headers: getAuthHeader(),
        credentials: 'include'
      });
      const data = await parseJson(res, 'Failed to suggest options');
      return data?.suggestions ? data : { success: true, suggestions: [] };
    } catch {
      return { success: true, suggestions: [] };
    }
  },

  async removePlanOption(planId: string, optionId: string, params?: {
    memberId?: string;
    confirmResetDecided?: boolean;
    confirmLastOption?: boolean;
    removalReason?: string;
  }): Promise<{
    success: boolean;
    plan: import('../types/index.js').GroupPlan;
    removedOption: import('../types/index.js').PlanOption;
    decisionReset: boolean;
  }> {
    const res = await fetch(`${getApiBase()}/plans/${planId}/options/${optionId}`, {
      method: 'DELETE',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(params || {})
    });
    return parseJson(res, 'Failed to remove option');
  },

  async restorePlanOption(planId: string, optionId: string, params?: { memberId?: string }): Promise<{
    success: boolean;
    plan: import('../types/index.js').GroupPlan;
    restoredOption: import('../types/index.js').PlanOption;
  }> {
    const res = await fetch(`${getApiBase()}/plans/${planId}/options/${optionId}/restore`, {
      method: 'POST',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(params || {})
    });
    return parseJson(res, 'Failed to restore option');
  },

  async hidePlanOption(planId: string, optionId: string, memberId: string): Promise<{
    success: boolean;
    hiddenOptionIds: string[];
  }> {
    const res = await fetch(`${getApiBase()}/plans/${planId}/options/${optionId}/hide`, {
      method: 'POST',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ memberId })
    });
    return parseJson(res, 'Failed to hide option');
  },

  async unhidePlanOption(planId: string, optionId: string, memberId: string): Promise<{
    success: boolean;
    hiddenOptionIds: string[];
  }> {
    const res = await fetch(`${getApiBase()}/plans/${planId}/options/${optionId}/unhide`, {
      method: 'POST',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ memberId })
    });
    return parseJson(res, 'Failed to unhide option');
  },

  async castPlanVote(planId: string, params: { optionId: string; memberId?: string; value: import('../types/index.js').VoteValue }): Promise<{
    success: boolean;
    vote: import('../types/index.js').PlanVote;
  }> {
    const res = await fetch(`${getApiBase()}/plans/${planId}/votes`, {
      method: 'POST',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(params)
    });
    return parseJson(res, 'Failed to record vote');
  },

  async sendPlanMessage(planId: string, params: { memberId?: string; text: string }): Promise<{
    success: boolean;
    message: import('../types/index.js').PlanMessage;
  }> {
    const res = await fetch(`${getApiBase()}/plans/${planId}/messages`, {
      method: 'POST',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(params)
    });
    return parseJson(res, 'Failed to send message');
  },

  async finalizePlanDecision(planId: string, optionId: string, organizerId?: string): Promise<{
    success: boolean;
    plan: import('../types/index.js').GroupPlan;
  }> {
    const res = await fetch(`${getApiBase()}/plans/${planId}/finalize`, {
      method: 'POST',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ optionId, organizerId })
    });
    return parseJson(res, 'Failed to lock decision');
  },

  async recordPlanBooking(planId: string, reservationId: string, organizerId?: string): Promise<{
    success: boolean;
    plan: import('../types/index.js').GroupPlan;
  }> {
    const res = await fetch(`${getApiBase()}/plans/${planId}/booked`, {
      method: 'POST',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ reservationId, organizerId })
    });
    return parseJson(res, 'Failed to record booking');
  },

  getPlanCalendarUrl(planId: string): string {
    return `${getApiBase()}/plans/${planId}/calendar.ics`;
  },

  // LIVE GROUP MAP METHODS
  async getPlanLiveSnapshot(planId: string, guestToken?: string): Promise<LiveGroupMapSnapshot> {
    const url = guestToken
      ? `${getApiBase()}/plans/${planId}/live?guestToken=${encodeURIComponent(guestToken)}`
      : `${getApiBase()}/plans/${planId}/live`;
    const headers: Record<string, string> = { ...getAuthHeader() };
    if (guestToken) {
      headers['x-plan-token'] = guestToken;
    }
    const res = await fetch(url, {
      headers,
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch live group map snapshot');
  },

  async setPlanLiveConsent(
    planId: string,
    params: {
      mode: LiveShareMode;
      travelMode?: TravelMode;
      startWhenMoving?: StartWhenMovingConfig;
    },
    guestToken?: string
  ): Promise<{ success: boolean; consent: ConsentRecord }> {
    const headers: Record<string, string> = {
      ...getAuthHeader()
    };
    if (guestToken) {
      headers['x-plan-token'] = guestToken;
    }
    const res = await fetch(`${getApiBase()}/plans/${planId}/live/consent`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(params)
    });
    return parseJson(res, 'Failed to record live sharing consent');
  },

  async stopPlanLiveSharing(planId: string, guestToken?: string): Promise<{ success: boolean; message: string }> {
    const headers: Record<string, string> = {
      ...getAuthHeader()
    };
    if (guestToken) {
      headers['x-plan-token'] = guestToken;
    }
    const res = await fetch(`${getApiBase()}/plans/${planId}/live/consent`, {
      method: 'DELETE',
      headers,
      credentials: 'include'
    });
    return parseJson(res, 'Failed to stop live location sharing');
  },

  async updatePlanLivePosition(
    planId: string,
    params: {
      lat: number;
      lng: number;
      accuracy: number;
      heading?: number;
      speed?: number;
    },
    guestToken?: string
  ): Promise<{ success: boolean; position: PlanLivePosition }> {
    const headers: Record<string, string> = {
      ...getAuthHeader()
    };
    if (guestToken) {
      headers['x-plan-token'] = guestToken;
    }
    const res = await fetch(`${getApiBase()}/plans/${planId}/live/position`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(params)
    });
    return parseJson(res, 'Failed to update live position');
  },

  async updatePlanLiveStatus(
    planId: string,
    params: {
      status: MemberLiveStatus;
      note?: string;
    },
    guestToken?: string
  ): Promise<{ success: boolean; position: PlanLivePosition }> {
    const headers: Record<string, string> = {
      ...getAuthHeader()
    };
    if (guestToken) {
      headers['x-plan-token'] = guestToken;
    }
    const res = await fetch(`${getApiBase()}/plans/${planId}/live/status`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(params)
    });
    return parseJson(res, 'Failed to update live status');
  },

  async sendPlanLivePing(
    planId: string,
    recipientMemberId: string,
    guestToken?: string
  ): Promise<{ success: boolean; message: string }> {
    const headers: Record<string, string> = {
      ...getAuthHeader()
    };
    if (guestToken) {
      headers['x-plan-token'] = guestToken;
    }
    const res = await fetch(`${getApiBase()}/plans/${planId}/live/ping/${recipientMemberId}`, {
      method: 'POST',
      headers,
      credentials: 'include'
    });
    return parseJson(res, 'Failed to send ping');
  },

  async updatePlanLiveSettings(
    planId: string,
    settings: Partial<PlanLiveSettings>
  ): Promise<{ success: boolean; settings: PlanLiveSettings }> {
    const res = await fetch(`${getApiBase()}/plans/${planId}/live/settings`, {
      method: 'PATCH',
      headers: {
        ...getAuthHeader()
      },
      credentials: 'include',
      body: JSON.stringify(settings)
    });
    return parseJson(res, 'Failed to update live map settings');
  },

  async endPlanLiveMap(planId: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${getApiBase()}/plans/${planId}/live/end`, {
      method: 'POST',
      headers: {
        ...getAuthHeader()
      },
      credentials: 'include'
    });
    return parseJson(res, 'Failed to end live map session');
  },

  async getPlanLiveRestaurantSummary(planId: string): Promise<RestaurantOwnerLiveSummary> {
    const res = await fetch(`${getApiBase()}/plans/${planId}/live/restaurant-summary`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch restaurant live summary');
  },

  async getUserActiveLiveSharing(): Promise<{
    sessions: Array<{ planId: string; memberId: string; mode: LiveShareMode; grantedAt: string }>;
  }> {
    const res = await fetch(`${getApiBase()}/user/live-sharing`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch active sharing sessions');
  },

  async stopAllUserLiveSharing(): Promise<{ success: boolean; stoppedCount: number }> {
    const res = await fetch(`${getApiBase()}/user/live-sharing/stop-all`, {
      method: 'POST',
      headers: {
        ...getAuthHeader()
      },
      credentials: 'include'
    });
    return parseJson(res, 'Failed to stop all sharing');
  },

  async getAdminLiveMapStats(): Promise<any> {
    const res = await fetch(`${getApiBase()}/admin/live-map/stats`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch admin live map statistics');
  },

  async getRestaurantById(id: string, coords?: { lat: number; lng: number }): Promise<Restaurant> {
    let url = `${getApiBase()}/restaurants/${id}`;
    if (coords) {
      url += `?lat=${coords.lat}&lng=${coords.lng}`;
    }
    const res = await fetch(url, {
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load restaurant');
    return data;
  },

  async executeRAG(params: {
    query: string;
    querySource?: 'text' | 'voice';
    voiceConfidence?: number;
    latitude?: number;
    longitude?: number;
    topK?: number;
    cuisines?: string[];
    dietary?: string[];
    budget?: string[];
    minRating?: number;
    openNow?: boolean;
    radiusKm?: number;
  }): Promise<RAGRecommendationResult> {
    const res = await fetch(`${getApiBase()}/rag/recommend`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify(params)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to execute RAG recommendations');
    return data;
  },

  async executeRAGStream(
    params: {
      query: string;
      querySource?: 'text' | 'voice';
      voiceConfidence?: number;
      latitude?: number;
      longitude?: number;
      topK?: number;
      cuisines?: string[];
      dietary?: string[];
      budget?: string[];
      minRating?: number;
      openNow?: boolean;
      radiusKm?: number;
    },
    callbacks: {
      onInit?: (info: { requestId: string; totalStages: number }) => void;
      onCandidatesReady?: (candidates: Restaurant[]) => void;
      onStage: (event: RAGStageEvent) => void;
      onComplete: (result: RAGRecommendationResult) => void;
      onError: (error: string) => void;
    }
  ): Promise<() => void> {
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch(`${getApiBase()}/rag/recommend-stream`, {
          method: 'POST',
          headers: getAuthHeader(),
          body: JSON.stringify(params),
          signal: controller.signal
        });
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `HTTP error ${response.status}`);
        }
        if (!response.body) {
          throw new Error('Streaming response body not supported by browser.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let streamFinished = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() || '';

          for (const chunk of parts) {
            const lines = chunk.split('\n');
            let eventType = 'message';
            let dataStr = '';
            for (const line of lines) {
              if (line.startsWith('event: ')) {
                eventType = line.slice(7).trim();
              } else if (line.startsWith('data: ')) {
                dataStr = line.slice(6).trim();
              }
            }
            if (dataStr) {
              try {
                const parsed = JSON.parse(dataStr);
                if (eventType === 'init' && callbacks.onInit) {
                  callbacks.onInit(parsed);
                } else if (eventType === 'candidates_ready' && callbacks.onCandidatesReady) {
                  callbacks.onCandidatesReady(parsed.candidates);
                } else if (eventType === 'stage') {
                  const stageEvent = parsed as RAGStageEvent;
                  callbacks.onStage(stageEvent);
                  if (
                    stageEvent.stage === 'PERSONALIZATION_FEEDBACK' &&
                    stageEvent.metadata?.candidates &&
                    callbacks.onCandidatesReady
                  ) {
                    callbacks.onCandidatesReady(stageEvent.metadata.candidates as Restaurant[]);
                  }
                } else if (eventType === 'complete') {
                  streamFinished = true;
                  callbacks.onComplete(parsed.result as RAGRecommendationResult);
                } else if (eventType === 'error') {
                  streamFinished = true;
                  callbacks.onError(parsed.error || 'Server reported RAG execution error.');
                }
              } catch (e) {
                console.warn('Failed to parse SSE payload:', e);
              }
            }
          }
        }

        if (!streamFinished && !controller.signal.aborted) {
          callbacks.onError('Recommendation stream ended before completing.');
        }
      } catch (err: unknown) {
        if ((err as any)?.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Streaming request failed';
        callbacks.onError(msg);
      }
    })();

    return () => {
      controller.abort();
    };
  },

  async sendChatMessage(params: {
    message: string;
    sessionId?: string;
    userCoords?: { lat: number; lng: number };
    currentLocationLabel?: string;
  }): Promise<ConversationalChatResponse> {
    const res = await fetch(`${getApiBase()}/chat`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify(params)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to process chat message');
    return data;
  },

  async resetChatSession(sessionId: string): Promise<{ success: boolean; sessionId: string }> {
    const res = await fetch(`${getApiBase()}/chat/reset`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify({ sessionId })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to reset chat session');
    return data;
  },

  async getChatSession(sessionId: string): Promise<ConversationSession> {
    const res = await fetch(`${getApiBase()}/chat/session/${encodeURIComponent(sessionId)}`, {
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch chat session');
    return data;
  },

  async compareRestaurants(restaurantIds: string[]): Promise<{
    restaurants: Restaurant[];
    aiComparisonSummary: {
      summary: string;
      bestForBudget: string;
      bestForOccasion: string;
      dietaryOverview: Array<{
        name: string;
        pureVeg: boolean;
        vegan: boolean;
        halal: boolean;
        glutenFree: boolean;
        notes: string;
      }>;
    };
  }> {
    const res = await fetch(`${getApiBase()}/restaurants/compare`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify({ restaurantIds })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to compare restaurants');
    return data;
  },

  async getFavourites(): Promise<FavouriteItem[]> {
    const res = await fetch(`${getApiBase()}/favourites`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    if (res.status === 401) return [];
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load favourites');
    return data;
  },

  async toggleFavourite(restaurantId: string, notes?: string): Promise<{ isFavourite: boolean }> {
    const res = await fetch(`${getApiBase()}/favourites/toggle`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ restaurantId, notes })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to toggle favourite');
    return data;
  },

  async getHistory(): Promise<SearchHistoryItem[]> {
    const res = await fetch(`${getApiBase()}/history`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    if (res.status === 401) return [];
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch search history');
    return data;
  },

  async clearHistory(): Promise<void> {
    const res = await fetch(`${getApiBase()}/history`, {
      method: 'DELETE',
      headers: getAuthHeader()
    });
    if (!res.ok) throw new Error('Failed to clear search history');
  },

  async getEvaluation(): Promise<EvaluationMetricResult> {
    const res = await fetch(`${getApiBase()}/evaluation`, {
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to load evaluation metrics');
    return data;
  },

  async runEvaluation(): Promise<EvaluationMetricResult> {
    const res = await fetch(`${getApiBase()}/evaluation/run`, {
      method: 'POST',
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to execute evaluation benchmarks');
    return data;
  },

  async getHealth(): Promise<{ status: string; geminiConfigured: boolean; restaurantsCount: number }> {
    const res = await fetch(`${getApiBase()}/health`);
    return res.json();
  },

  async getRestaurantReviews(restaurantId: string): Promise<RestaurantReviewSummary> {
    const res = await fetch(`${getApiBase()}/restaurants/${restaurantId}/reviews`, {
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch restaurant reviews');
    return data;
  },

  async addOrUpdateReview(
    restaurantId: string,
    reviewData: {
      rating: number;
      comment: string;
      aspects?: ReviewAspectFeedback;
      dietarySafetyReport?: {
        dietaryRequirement: keyof DietaryOptions;
        experience: 'safe_dedicated_prep' | 'safe_cross_contamination_caution' | 'limited_options' | 'not_recommended';
        notes?: string;
        crossContaminationRisk?: 'low' | 'moderate' | 'high' | 'unknown';
      };
    }
  ): Promise<{ review: RestaurantReview; summary: RestaurantReviewSummary; isNew: boolean }> {
    const res = await fetch(`${getApiBase()}/restaurants/${restaurantId}/reviews`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify(reviewData)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to submit review');
    return data;
  },

  async updateReview(
    restaurantId: string,
    reviewId: string,
    reviewData: {
      rating: number;
      comment: string;
      aspects?: ReviewAspectFeedback;
      dietarySafetyReport?: {
        dietaryRequirement: keyof DietaryOptions;
        experience: 'safe_dedicated_prep' | 'safe_cross_contamination_caution' | 'limited_options' | 'not_recommended';
        notes?: string;
        crossContaminationRisk?: 'low' | 'moderate' | 'high' | 'unknown';
      };
    }
  ): Promise<{ review: RestaurantReview; summary: RestaurantReviewSummary }> {
    const res = await fetch(`${getApiBase()}/restaurants/${restaurantId}/reviews/${reviewId}`, {
      method: 'PUT',
      headers: getAuthHeader(),
      body: JSON.stringify(reviewData)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to update review');
    return data;
  },

  async deleteReview(
    restaurantId: string,
    reviewId: string
  ): Promise<{ success: boolean; summary: RestaurantReviewSummary }> {
    const res = await fetch(`${getApiBase()}/restaurants/${restaurantId}/reviews/${reviewId}`, {
      method: 'DELETE',
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to delete review');
    return data;
  },

  async getDietaryReports(restaurantId: string): Promise<DietarySafetyReport[]> {
    const res = await fetch(`${getApiBase()}/restaurants/${restaurantId}/dietary-reports`, {
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch dietary safety reports');
    return data;
  },

  async addDietaryReport(
    restaurantId: string,
    reportData: {
      dietaryRequirement: keyof DietaryOptions;
      experience: 'safe_dedicated_prep' | 'safe_cross_contamination_caution' | 'limited_options' | 'not_recommended';
      notes?: string;
      crossContaminationRisk?: 'low' | 'moderate' | 'high' | 'unknown';
    }
  ): Promise<DietarySafetyReport> {
    const res = await fetch(`${getApiBase()}/restaurants/${restaurantId}/dietary-reports`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify(reportData)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to submit dietary safety report');
    return data;
  },

  async getDiningTrends(): Promise<DiningTrendsData> {
    const res = await fetch(`${getApiBase()}/analytics/trends`, {
      headers: getAuthHeader()
    });
    return parseJson(res, 'Failed to fetch dining trends');
  },

  async getUserReservations(): Promise<TableReservationConfirmation[]> {
    const res = await fetch(`${getApiBase()}/reservations`, {
      headers: getAuthHeader()
    });
    if (res.status === 401) return [];
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch reservations');
    return data;
  },

  async cancelReservation(reservationId: string): Promise<{ success: boolean; message: string }> {
    if (!reservationId) {
      throw new Error('Reservation ID is required for cancellation.');
    }
    const authHeaders = getAuthHeader();

    // 1. Try standard DELETE /reservations/:id
    try {
      const res = await fetch(`${getApiBase()}/reservations/${encodeURIComponent(reservationId)}`, {
        method: 'DELETE',
        headers: authHeaders
      });
      if (res.ok) {
        return await res.json();
      }
      if (res.status !== 404 && res.status !== 405) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to cancel reservation');
      }
    } catch (e: unknown) {
      if (e instanceof Error && !e.message.includes('404') && !e.message.includes('Failed to fetch')) {
        // If it's a specific auth or validation error, rethrow
        if (e.message.includes('unauthorized') || e.message.includes('Session')) throw e;
      }
    }

    // 2. Fallback to POST /reservations/:id/cancel
    try {
      const res2 = await fetch(`${getApiBase()}/reservations/${encodeURIComponent(reservationId)}/cancel`, {
        method: 'POST',
        headers: authHeaders
      });
      if (res2.ok) {
        return await res2.json();
      }
    } catch {
      // Continue to body payload fallback
    }

    // 3. Fallback to POST /reservations/cancel with JSON body
    const res3 = await fetch(`${getApiBase()}/reservations/cancel`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ reservationId })
    });
    const data3 = await res3.json().catch(() => ({}));
    if (!res3.ok) throw new Error(data3.error || 'Failed to cancel reservation');
    return data3;
  },

  async completeReservation(reservationId: string): Promise<{ success: boolean; message: string; newlyUnlockedBadges?: any[] }> {
    if (!reservationId) {
      throw new Error('Reservation ID is required.');
    }
    const res = await fetch(`${getApiBase()}/reservations/${encodeURIComponent(reservationId)}/complete`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to complete reservation');
    return data;
  },

  async checkInReservation(reservationId: string): Promise<{ success: boolean; message: string; newlyUnlockedBadges?: any[] }> {
    if (!reservationId) {
      throw new Error('Reservation ID is required.');
    }
    const res = await fetch(`${getApiBase()}/reservations/${encodeURIComponent(reservationId)}/check-in`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to check in reservation');
    return data;
  },

  async bookTable(reservation: TableReservationRequest): Promise<TableReservationConfirmation> {
    const pSize = Number(reservation.partySize);
    if (reservation.partySize === undefined || isNaN(pSize) || pSize <= 0) {
      throw new Error('Invalid party size: Party size must be at least 1 guest.');
    }
    if (pSize > 10) {
      throw new Error('Invalid party size: Maximum online reservation size is 10 guests. For larger groups, please contact the venue directly.');
    }
    if (!reservation.date) {
      throw new Error('Reservation date is required.');
    }
    if (!reservation.timeSlot) {
      throw new Error('Reservation time slot is required.');
    }

    // If explicit client-side simulated error is triggered, simulate network latency and throw friendly error
    if (reservation.simulateError) {
      await new Promise((resolve) => setTimeout(resolve, 800));
      throw new Error(
        'Unable to complete reservation: The restaurant table booking service is currently at peak capacity for this selected time slot. Please choose an alternative dining time or call the venue.'
      );
    }

    try {
      const res = await fetch(`${getApiBase()}/restaurants/${encodeURIComponent(reservation.restaurantId)}/reservations`, {
        method: 'POST',
        headers: getAuthHeader(),
        body: JSON.stringify(reservation)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.reservation) {
          return data.reservation;
        }
      } else {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Unable to book table: Server returned HTTP ${res.status}`);
      }
    } catch (e: any) {
      // If error was an explicit server error or already formatted error, re-throw it
      if (e?.message && !e.message.includes('Failed to fetch') && !e.message.includes('NetworkError')) {
        throw e;
      }
      console.warn('Backend reservation endpoint unreachable, proceeding with client simulation:', e);
    }

    // Realistic simulated reservation API call with network latency
    await new Promise((resolve) => setTimeout(resolve, 800));

    const codeNum = Math.floor(100000 + Math.random() * 900000);
    const tableSuffix =
      reservation.seatingPreference === 'outdoor'
        ? 'Open-Air Patio'
        : reservation.seatingPreference === 'window'
        ? 'City View Window'
        : reservation.seatingPreference === 'rooftop'
        ? 'Rooftop Terrace'
        : reservation.seatingPreference === 'quiet'
        ? 'Intimate Corner Booth'
        : 'Main Dining Floor';

    const confirmation: TableReservationConfirmation = {
      reservationId: `res-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      confirmationCode: `SD-${codeNum}`,
      restaurantId: reservation.restaurantId,
      restaurantName: reservation.restaurantName,
      date: reservation.date,
      timeSlot: reservation.timeSlot,
      partySize: reservation.partySize,
      guestName: reservation.guestName,
      guestEmail: reservation.guestEmail,
      guestPhone: reservation.guestPhone,
      seatingPreference: reservation.seatingPreference || 'any',
      specialRequests: reservation.specialRequests,
      dietaryNotes: reservation.dietaryNotes,
      status: 'confirmed',
      bookedAt: new Date().toISOString(),
      tableNumber: `Table #${Math.floor(1 + Math.random() * 28)} · ${tableSuffix}`,
      instructions: 'Please arrive 10 minutes prior to your reserved slot. Tables are held for 15 minutes.'
    };

    return confirmation;
  },

  // =============================================================
  // CONTEXT NOTIFICATIONS API
  // =============================================================
  async evaluateNotifications(params: {
    lat?: number;
    lng?: number;
    clientNowIso?: string;
    forceTrigger?: boolean;
  }): Promise<{ notification: ContextNotification | null; reason?: string }> {
    const res = await fetch(`${getApiBase()}/notifications/evaluate`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(params)
    });
    if (!res.ok) throw new Error(`Notification evaluation failed: HTTP ${res.status}`);
    return res.json();
  },

  async getNotifications(): Promise<ContextNotification[]> {
    const res = await fetch(`${getApiBase()}/notifications`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    if (!res.ok) return [];
    return res.json();
  },

  async markNotificationRead(id: string): Promise<{ success: boolean }> {
    const res = await fetch(`${getApiBase()}/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return res.ok ? res.json() : { success: false };
  },

  async dismissNotification(id: string): Promise<{ success: boolean }> {
    const res = await fetch(`${getApiBase()}/notifications/${encodeURIComponent(id)}/dismiss`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return res.ok ? res.json() : { success: false };
  },

  async sendNotificationFeedback(
    id: string,
    action: 'interested' | 'not_interested_dish' | 'not_interested_restaurant' | 'not_interested_cuisine' | 'dismissed' | 'opened' | 'booked',
    dish?: string,
    restaurantId?: string,
    cuisine?: string
  ): Promise<{ success: boolean }> {
    const res = await fetch(`${getApiBase()}/notifications/${encodeURIComponent(id)}/feedback`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ action, dish, restaurantId, cuisine })
    });
    return res.ok ? res.json() : { success: false };
  },

  async recordLocation(params: { latitude: number; longitude: number; timezone?: string }): Promise<{ success: boolean }> {
    const res = await fetch(`${getApiBase()}/notifications/location`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(params)
    });
    return res.ok ? res.json() : { success: false };
  },

  async updateUserLocation(latitude: number, longitude: number, timezone?: string): Promise<{ success: boolean }> {
    return this.recordLocation({ latitude, longitude, timezone });
  },

  async deleteLocation(): Promise<{ success: boolean; message?: string }> {
    const res = await fetch(`${getApiBase()}/notifications/location`, {
      method: 'DELETE',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return res.ok ? res.json() : { success: false };
  },

  async deleteLocationData(): Promise<{ success: boolean; message?: string }> {
    return this.deleteLocation();
  },

  async saveSavedPlaces(places: { home?: any; work?: any }): Promise<{ success: boolean; savedLocations: any }> {
    const res = await fetch(`${getApiBase()}/notifications/saved-places`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(places)
    });
    return res.ok ? res.json() : { success: false, savedLocations: {} };
  },

  async testPreviewNotification(params: {
    slot?: string;
    weatherCondition?: string;
    temperature?: number;
    isRaining?: boolean;
    sendToMe?: boolean;
    lat?: number;
    lng?: number;
  }): Promise<{ success: boolean; notification: any }> {
    const res = await fetch(`${getApiBase()}/notifications/test-preview`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(params)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to generate test preview notification');
    return data;
  },

  async getNotificationPicks(): Promise<{ mealSlot?: string; weatherSummary?: string; picks: any[] }> {
    const res = await fetch(`${getApiBase()}/notifications/picks`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return res.ok ? res.json() : { picks: [] };
  },

  async adminGetNotificationStats(): Promise<any> {
    const res = await fetch(`${getApiBase()}/admin/notifications/stats`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    if (!res.ok) throw new Error(`Failed to load notification stats: HTTP ${res.status}`);
    return res.json();
  },

  async adminPreviewSimulator(params: any): Promise<any> {
    const res = await fetch(`${getApiBase()}/admin/notifications/preview-simulator`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(params)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Simulation failed');
    return data;
  },

  getRealtimeStreamUrl(): string {
    return `${getApiBase()}/realtime/stream`;
  },

  async getVapidPublicKey(): Promise<{ publicKey: string; enabled: boolean }> {
    const res = await fetch(`${getApiBase()}/push/vapid-public-key`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return res.json();
  },

  async subscribePush(subscription: any): Promise<{ success: boolean; subscriptionId: string }> {
    const res = await fetch(`${getApiBase()}/push/subscribe`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ subscription })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to register push subscription');
    return data;
  },

  async unsubscribePush(endpoint: string): Promise<{ success: boolean }> {
    const res = await fetch(`${getApiBase()}/push/unsubscribe`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ endpoint })
    });
    return res.json();
  },

  async sendTestNotification(): Promise<{ success: boolean; notification: any }> {
    const res = await fetch(`${getApiBase()}/push/test`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to trigger test notification');
    return data;
  },

  async getUnreadNotificationCount(): Promise<{ unreadCount: number }> {
    const res = await fetch(`${getApiBase()}/notifications/unread-count`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    if (!res.ok) return { unreadCount: 0 };
    return res.json();
  },

  async markAllNotificationsRead(): Promise<{ success: boolean; count: number }> {
    const res = await fetch(`${getApiBase()}/notifications/read-all`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return res.json();
  },

  // =============================================================
  // ADMIN PANEL API
  // =============================================================
  async adminGetOverview(): Promise<any> {
    const res = await fetch(`${getApiBase()}/admin/overview`, {
      headers: getAuthHeader()
    });
    if (!res.ok) throw new Error(`Admin overview failed: HTTP ${res.status}`);
    return res.json();
  },

  async adminGetRestaurants(params?: {
    search?: string;
    cuisine?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<{ restaurants: Restaurant[]; total: number; page: number; limit: number }> {
    const query = new URLSearchParams();
    if (params?.search) query.append('search', params.search);
    if (params?.cuisine) query.append('cuisine', params.cuisine);
    if (params?.status) query.append('status', params.status);
    if (params?.page) query.append('page', String(params.page));
    if (params?.limit) query.append('limit', String(params.limit));

    const res = await fetch(`${getApiBase()}/admin/restaurants?${query.toString()}`, {
      headers: getAuthHeader()
    });
    if (!res.ok) throw new Error(`Admin restaurants fetch failed: HTTP ${res.status}`);
    return res.json();
  },

  async adminCreateRestaurant(data: Partial<Restaurant>): Promise<{ success: boolean; restaurant: Restaurant }> {
    const res = await fetch(`${getApiBase()}/admin/restaurants`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify(data)
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to create restaurant');
    return result;
  },

  async adminUpdateRestaurant(id: string, updates: Partial<Restaurant>): Promise<{ success: boolean; restaurant: Restaurant }> {
    const res = await fetch(`${getApiBase()}/admin/restaurants/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: getAuthHeader(),
      body: JSON.stringify(updates)
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to update restaurant');
    return result;
  },

  async adminArchiveRestaurant(id: string): Promise<{ success: boolean; restaurant: Restaurant }> {
    const res = await fetch(`${getApiBase()}/admin/restaurants/${encodeURIComponent(id)}/archive`, {
      method: 'POST',
      headers: getAuthHeader()
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to archive restaurant');
    return result;
  },

  async adminRestoreRestaurant(id: string): Promise<{ success: boolean; restaurant: Restaurant }> {
    const res = await fetch(`${getApiBase()}/admin/restaurants/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
      headers: getAuthHeader()
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to restore restaurant');
    return result;
  },

  async adminPermanentDeleteRestaurant(id: string): Promise<{ success: boolean }> {
    const res = await fetch(`${getApiBase()}/admin/restaurants/${encodeURIComponent(id)}/permanent`, {
      method: 'DELETE',
      headers: getAuthHeader()
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to permanently delete restaurant');
    return result;
  },

  async adminMergeRestaurants(primaryId: string, duplicateId: string): Promise<{ success: boolean; primaryRestaurant: Restaurant }> {
    const res = await fetch(`${getApiBase()}/admin/restaurants/merge`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify({ primaryId, duplicateId })
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to merge restaurants');
    return result;
  },

  async adminImportCsv(csvData: string): Promise<{ success: boolean; importedCount: number; errors: string[] }> {
    const res = await fetch(`${getApiBase()}/admin/restaurants/import-csv`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: JSON.stringify({ csvData })
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to import CSV');
    return result;
  },

  async adminGetUsers(): Promise<any[]> {
    const res = await fetch(`${getApiBase()}/admin/users`, {
      headers: getAuthHeader()
    });
    if (!res.ok) throw new Error(`Failed to fetch users: HTTP ${res.status}`);
    return res.json();
  },

  async adminUpdateUserRole(id: string, role: 'user' | 'admin'): Promise<{ success: boolean; user: any }> {
    const res = await fetch(`${getApiBase()}/admin/users/${encodeURIComponent(id)}/role`, {
      method: 'PUT',
      headers: getAuthHeader(),
      body: JSON.stringify({ role })
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to update user role');
    return result;
  },

  async adminUpdateUserStatus(id: string, status: 'active' | 'suspended'): Promise<{ success: boolean; user: any }> {
    const res = await fetch(`${getApiBase()}/admin/users/${encodeURIComponent(id)}/status`, {
      method: 'PUT',
      headers: getAuthHeader(),
      body: JSON.stringify({ status })
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to update user status');
    return result;
  },

  async adminRevokeUserSessions(id: string): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${getApiBase()}/admin/users/${encodeURIComponent(id)}/revoke-sessions`, {
      method: 'POST',
      headers: getAuthHeader()
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to revoke sessions');
    return result;
  },

  async adminDeleteUser(id: string): Promise<{ success: boolean }> {
    const res = await fetch(`${getApiBase()}/admin/users/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAuthHeader()
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to delete user');
    return result;
  },

  async adminGetReviews(params?: {
    minRating?: number;
    maxRating?: number;
    search?: string;
    flaggedOnly?: boolean;
    page?: number;
    limit?: number;
  }): Promise<{ reviews: any[]; total: number }> {
    const query = new URLSearchParams();
    if (params?.minRating !== undefined) query.append('minRating', String(params.minRating));
    if (params?.maxRating !== undefined) query.append('maxRating', String(params.maxRating));
    if (params?.search) query.append('search', params.search);
    if (params?.flaggedOnly) query.append('flaggedOnly', 'true');
    if (params?.page) query.append('page', String(params.page));
    if (params?.limit) query.append('limit', String(params.limit));

    const res = await fetch(`${getApiBase()}/admin/reviews?${query.toString()}`, {
      headers: getAuthHeader()
    });
    if (!res.ok) throw new Error(`Failed to fetch reviews: HTTP ${res.status}`);
    return res.json();
  },

  async adminDeleteReview(reviewId: string, restaurantId?: string): Promise<{ success: boolean }> {
    const url = restaurantId
      ? `${getApiBase()}/admin/reviews/${encodeURIComponent(restaurantId)}/${encodeURIComponent(reviewId)}`
      : `${getApiBase()}/admin/reviews/${encodeURIComponent(reviewId)}`;
    const res = await fetch(url, {
      method: 'DELETE',
      headers: getAuthHeader()
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to delete review');
    return result;
  },

  async adminGetDietaryReports(params?: { requirement?: string; page?: number; limit?: number }): Promise<{ reports: any[]; total: number }> {
    const query = new URLSearchParams();
    if (params?.requirement) query.append('requirement', params.requirement);
    if (params?.page) query.append('page', String(params.page));
    if (params?.limit) query.append('limit', String(params.limit));

    const res = await fetch(`${getApiBase()}/admin/dietary-reports?${query.toString()}`, {
      headers: getAuthHeader()
    });
    if (!res.ok) throw new Error(`Failed to fetch dietary reports: HTTP ${res.status}`);
    return res.json();
  },

  async adminDeleteDietaryReport(id: string): Promise<{ success: boolean }> {
    const res = await fetch(`${getApiBase()}/admin/dietary-reports/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAuthHeader()
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to delete dietary report');
    return result;
  },

  async adminGetReservations(params?: {
    status?: string;
    restaurantId?: string;
    date?: string;
    page?: number;
    limit?: number;
  }): Promise<{ reservations: any[]; total: number }> {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.restaurantId) query.append('restaurantId', params.restaurantId);
    if (params?.date) query.append('date', params.date);
    if (params?.page) query.append('page', String(params.page));
    if (params?.limit) query.append('limit', String(params.limit));

    const res = await fetch(`${getApiBase()}/admin/reservations?${query.toString()}`, {
      headers: getAuthHeader()
    });
    if (!res.ok) throw new Error(`Failed to fetch reservations: HTTP ${res.status}`);
    return res.json();
  },

  async adminUpdateReservation(id: string, status: string, adminNotes?: string): Promise<{ success: boolean; reservation: any }> {
    const res = await fetch(`${getApiBase()}/admin/reservations/${encodeURIComponent(id)}/status`, {
      method: 'PUT',
      headers: getAuthHeader(),
      body: JSON.stringify({ status, adminNotes })
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to update reservation');
    return result;
  },

  async adminGetSettings(): Promise<ApplicationSettings> {
    const res = await fetch(`${getApiBase()}/admin/settings`, {
      headers: getAuthHeader()
    });
    if (!res.ok) throw new Error(`Failed to fetch settings: HTTP ${res.status}`);
    return res.json();
  },

  async adminUpdateSettings(settings: Partial<ApplicationSettings>): Promise<{ success: boolean; settings: ApplicationSettings }> {
    const res = await fetch(`${getApiBase()}/admin/settings`, {
      method: 'PUT',
      headers: getAuthHeader(),
      body: JSON.stringify(settings)
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to update settings');
    return result;
  },

  async adminGetAuditLogs(params?: {
    actorEmail?: string;
    action?: string;
    entityType?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }): Promise<{ logs: AuditLogEntry[]; total: number }> {
    const query = new URLSearchParams();
    if (params?.actorEmail) query.append('actorEmail', params.actorEmail);
    if (params?.action) query.append('action', params.action);
    if (params?.entityType) query.append('entityType', params.entityType);
    if (params?.startDate) query.append('startDate', params.startDate);
    if (params?.endDate) query.append('endDate', params.endDate);
    if (params?.page) query.append('page', String(params.page));
    if (params?.limit) query.append('limit', String(params.limit));

    const res = await fetch(`${getApiBase()}/admin/audit-logs?${query.toString()}`, {
      headers: getAuthHeader()
    });
    if (!res.ok) throw new Error(`Failed to fetch audit logs: HTTP ${res.status}`);
    return res.json();
  },

  async adminExportAuditLogsCsv(params?: {
    actorEmail?: string;
    action?: string;
    entityType?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<string> {
    const query = new URLSearchParams();
    if (params?.actorEmail) query.append('actorEmail', params.actorEmail);
    if (params?.action) query.append('action', params.action);
    if (params?.entityType) query.append('entityType', params.entityType);
    if (params?.startDate) query.append('startDate', params.startDate);
    if (params?.endDate) query.append('endDate', params.endDate);

    const res = await fetch(`${getApiBase()}/admin/audit-logs/export?${query.toString()}`, {
      headers: getAuthHeader()
    });
    if (!res.ok) throw new Error(`Failed to export audit logs: HTTP ${res.status}`);
    return res.text();
  },

  async adminTriggerBackup(): Promise<{ success: boolean; backupFile: string; timestamp: string }> {
    const res = await fetch(`${getApiBase()}/admin/backup`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to trigger backup');
    return result;
  },

  // -------------------------------------------------------------
  // RESTAURANT CLAIMING METHODS
  // -------------------------------------------------------------
  async submitRestaurantClaim(restaurantId: string, proofDetails?: string): Promise<{ success: boolean; claim: RestaurantClaim }> {
    const res = await fetch(`${getApiBase()}/restaurants/${restaurantId}/claim`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ proofDetails })
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to submit restaurant claim');
    return result;
  },

  async getRestaurantClaimStatus(restaurantId: string): Promise<{
    isClaimed: boolean;
    approvedOwnerName: string | null;
    userClaimStatus: 'unclaimed' | 'pending' | 'approved' | 'rejected';
    userClaim: RestaurantClaim | null;
  }> {
    const res = await fetch(`${getApiBase()}/restaurants/${restaurantId}/claim`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to check claim status');
    return result;
  },

  async getAdminClaims(status?: string): Promise<RestaurantClaim[]> {
    const url = status ? `${getApiBase()}/admin/claims?status=${status}` : `${getApiBase()}/admin/claims`;
    const res = await fetch(url, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to fetch claims');
    return result;
  },

  async approveAdminClaim(claimId: string): Promise<{ success: boolean; claim: RestaurantClaim }> {
    const res = await fetch(`${getApiBase()}/admin/claims/${claimId}/approve`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to approve claim');
    return result;
  },

  async rejectAdminClaim(claimId: string, reviewNotes?: string): Promise<{ success: boolean; claim: RestaurantClaim }> {
    const res = await fetch(`${getApiBase()}/admin/claims/${claimId}/reject`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ reviewNotes })
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to reject claim');
    return result;
  },

  // -------------------------------------------------------------
  // RESTAURANT OWNER DASHBOARD METHODS
  // -------------------------------------------------------------
  async getOwnerRestaurant(): Promise<{ restaurant: Restaurant; claim?: RestaurantClaim }> {
    const res = await fetch(`${getApiBase()}/owner/restaurant`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to fetch owner restaurant');
    return result;
  },

  async updateOwnerRestaurant(updates: Partial<Restaurant>): Promise<{ success: boolean; restaurant: Restaurant }> {
    const res = await fetch(`${getApiBase()}/owner/restaurant`, {
      method: 'PUT',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(updates)
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to update owner restaurant');
    return result;
  },

  async getOwnerReservations(params?: { status?: string; date?: string }): Promise<TableReservationConfirmation[]> {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.date) query.append('date', params.date);
    const res = await fetch(`${getApiBase()}/owner/reservations?${query.toString()}`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to fetch owner reservations');
    return result;
  },

  async updateOwnerReservationStatus(
    reservationId: string,
    status: 'confirmed' | 'cancelled' | 'seated' | 'completed' | 'no_show',
    notes?: string
  ): Promise<{ success: boolean; reservation: TableReservationConfirmation }> {
    const res = await fetch(`${getApiBase()}/owner/reservations/${reservationId}/status`, {
      method: 'PUT',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ status, notes })
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to update reservation status');
    return result;
  },

  async replyToReviewAsOwner(reviewId: string, text: string): Promise<{ review: RestaurantReview; summary: RestaurantReviewSummary }> {
    const res = await fetch(`${getApiBase()}/owner/reviews/${reviewId}/reply`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ text })
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to reply to review');
    return result;
  },

  async getOwnerAnalytics(): Promise<OwnerAnalytics> {
    const res = await fetch(`${getApiBase()}/owner/analytics`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Failed to fetch owner analytics');
    return result;
  },

  // -------------------------------------------------------------
  // MULTI-RESTAURANT OWNER PORTAL METHODS (O1-O4, D1-D3, etc.)
  // -------------------------------------------------------------
  async getOwnerManagedRestaurants(): Promise<Restaurant[]> {
    const res = await fetch(`${getApiBase()}/owner/restaurants`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch managed restaurants');
  },

  async getOwnerRestaurantDetails(restaurantId: string): Promise<{
    restaurant: Restaurant;
    role: StaffRole;
    bookingSettings: BookingSettings;
    tableCount: number;
    capacityTotal: number;
  }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch restaurant details');
  },

  async updateOwnerRestaurantProfile(
    restaurantId: string,
    updates: Partial<Restaurant>
  ): Promise<{ success: boolean; restaurant: Restaurant }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}`, {
      method: 'PUT',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(updates)
    });
    return parseJson(res, 'Failed to update restaurant profile');
  },

  async updateOwnerRestaurantHours(
    restaurantId: string,
    structuredHours: StructuredOpeningHours
  ): Promise<{ success: boolean; restaurant: Restaurant }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/hours`, {
      method: 'PUT',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ structuredHours })
    });
    return parseJson(res, 'Failed to update restaurant hours');
  },

  async updateOwnerRestaurantLiveStatus(
    restaurantId: string,
    liveStatus: 'accepting_bookings' | 'busy' | 'closed_today',
    waitTimeMinutes?: number
  ): Promise<{ success: boolean; restaurant: Restaurant }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/live-status`, {
      method: 'PUT',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ liveStatus, waitTimeMinutes })
    });
    return parseJson(res, 'Failed to update live status');
  },

  // Dishes
  async getOwnerDishes(restaurantId: string): Promise<Dish[]> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/dishes`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch dishes');
  },

  async createOwnerDish(
    restaurantId: string,
    dishData: Partial<Dish>
  ): Promise<{ success: boolean; dish: Dish }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/dishes`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(dishData)
    });
    return parseJson(res, 'Failed to create dish');
  },

  async updateOwnerDish(
    restaurantId: string,
    dishId: string,
    dishData: Partial<Dish>
  ): Promise<{ success: boolean; dish: Dish }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/dishes/${dishId}`, {
      method: 'PUT',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(dishData)
    });
    return parseJson(res, 'Failed to update dish');
  },

  async deleteOwnerDish(restaurantId: string, dishId: string): Promise<{ success: boolean; deletedDishId: string }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/dishes/${dishId}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to delete dish');
  },

  async importOwnerDishesCsv(
    restaurantId: string,
    csvText: string
  ): Promise<{ success: boolean; importedCount: number; dishes: Dish[] }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/dishes/csv-import`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ csvText })
    });
    return parseJson(res, 'Failed to import CSV dishes');
  },

  // Tables
  async getOwnerTables(restaurantId: string): Promise<RestaurantTable[]> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/tables`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch tables');
  },

  async updateOwnerTables(
    restaurantId: string,
    tables: RestaurantTable[]
  ): Promise<{ success: boolean; tables: RestaurantTable[] }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/tables`, {
      method: 'PUT',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ tables })
    });
    return parseJson(res, 'Failed to update tables');
  },

  // Booking settings
  async getOwnerBookingSettings(restaurantId: string): Promise<BookingSettings> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/booking-settings`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch booking settings');
  },

  async updateOwnerBookingSettings(
    restaurantId: string,
    settings: Partial<BookingSettings>
  ): Promise<{ success: boolean; settings: BookingSettings }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/booking-settings`, {
      method: 'PUT',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(settings)
    });
    return parseJson(res, 'Failed to update booking settings');
  },

  // Reservations
  async getOwnerReservationsDetailed(
    restaurantId: string,
    params?: { status?: string; date?: string }
  ): Promise<TableReservationConfirmation[]> {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.date) query.append('date', params.date);
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/reservations?${query.toString()}`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch reservations');
  },

  async createOwnerReservation(
    restaurantId: string,
    data: {
      guestName: string;
      guestPhone: string;
      guestEmail?: string;
      partySize: number;
      date: string;
      timeSlot: string;
      tableId?: string;
      specialRequests?: string;
    }
  ): Promise<{ success: boolean; reservation: TableReservationConfirmation }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/reservations`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(data)
    });
    return parseJson(res, 'Failed to create reservation');
  },

  async updateOwnerReservationStatusDetailed(
    restaurantId: string,
    reservationId: string,
    status: string,
    notes?: string,
    assignedTableId?: string
  ): Promise<{ success: boolean; reservation: TableReservationConfirmation }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/reservations/${reservationId}/status`, {
      method: 'PUT',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ status, notes, assignedTableId })
    });
    return parseJson(res, 'Failed to update reservation status');
  },

  // Waitlist
  async getOwnerWaitlist(restaurantId: string): Promise<RestaurantWaitlistEntry[]> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/waitlist`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch waitlist');
  },

  async addOwnerWaitlistEntry(
    restaurantId: string,
    data: { guestName: string; partySize: number; phone?: string; notes?: string }
  ): Promise<{ success: boolean; entry: RestaurantWaitlistEntry }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/waitlist`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(data)
    });
    return parseJson(res, 'Failed to add waitlist entry');
  },

  async updateOwnerWaitlistStatus(
    restaurantId: string,
    entryId: string,
    status: string,
    assignedTableId?: string
  ): Promise<{ success: boolean; entry: RestaurantWaitlistEntry }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/waitlist/${entryId}/status`, {
      method: 'PUT',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ status, assignedTableId })
    });
    return parseJson(res, 'Failed to update waitlist entry');
  },

  // Reviews
  async getOwnerReviews(restaurantId: string): Promise<RestaurantReview[]> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/reviews`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch reviews');
  },

  async replyToReviewDetailed(
    restaurantId: string,
    reviewId: string,
    text: string
  ): Promise<{ review: RestaurantReview; summary: RestaurantReviewSummary }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/reviews/${reviewId}/reply`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ text })
    });
    return parseJson(res, 'Failed to reply to review');
  },

  async flagReviewDetailed(
    restaurantId: string,
    reviewId: string,
    reason: string,
    notes?: string
  ): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/reviews/${reviewId}/flag`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ reason, notes })
    });
    return parseJson(res, 'Failed to flag review');
  },

  // Offers
  async getOwnerOffers(restaurantId: string): Promise<RestaurantOffer[]> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/offers`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch offers');
  },

  async createOwnerOffer(
    restaurantId: string,
    offerData: Partial<RestaurantOffer>
  ): Promise<{ success: boolean; offer: RestaurantOffer }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/offers`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(offerData)
    });
    return parseJson(res, 'Failed to create offer');
  },

  async updateOwnerOffer(
    restaurantId: string,
    offerId: string,
    offerData: Partial<RestaurantOffer>
  ): Promise<{ success: boolean; offer: RestaurantOffer }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/offers/${offerId}`, {
      method: 'PUT',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(offerData)
    });
    return parseJson(res, 'Failed to update offer');
  },

  async deleteOwnerOffer(restaurantId: string, offerId: string): Promise<{ success: boolean; deletedOfferId: string }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/offers/${offerId}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to delete offer');
  },

  async previewOrBroadcastFlashOffer(
    restaurantId: string,
    params: {
      title?: string;
      discountPercent?: number;
      validHours?: number;
      radiusKm?: number;
      broadcast?: boolean;
    }
  ): Promise<{ preview?: boolean; success?: boolean; offer?: RestaurantOffer; estimatedReach: number }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/offers/flash`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(params)
    });
    return parseJson(res, 'Failed to process flash offer');
  },

  // Analytics
  async getOwnerAnalyticsDetailed(restaurantId: string, days = 30): Promise<any> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/analytics?days=${days}`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch analytics');
  },

  // Staff
  async getOwnerStaff(restaurantId: string): Promise<{ staff: RestaurantStaff[]; invites: StaffInvite[] }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/staff`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to fetch staff');
  },

  async inviteOwnerStaff(
    restaurantId: string,
    data: { email: string; role: StaffRole; permissions?: StaffPermission[] }
  ): Promise<{ success: boolean; invite: StaffInvite }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/staff/invite`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify(data)
    });
    return parseJson(res, 'Failed to invite staff member');
  },

  async removeOwnerStaff(restaurantId: string, staffId: string): Promise<{ success: boolean; removedStaffId: string }> {
    const res = await fetch(`${getApiBase()}/owner/restaurants/${restaurantId}/staff/${staffId}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to remove staff member');
  },

  async acceptStaffInvite(token: string): Promise<{ success: boolean; staff: RestaurantStaff }> {
    const res = await fetch(`${getApiBase()}/owner/staff/accept-invite`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include',
      body: JSON.stringify({ token })
    });
    return parseJson(res, 'Failed to accept staff invitation');
  },

  async calculateSplitBill(config: import('../types/index.js').SplitBillConfig): Promise<import('../types/index.js').SplitBillResult> {
    const res = await fetch(`${getApiBase()}/split-bill/calculate`, {
      method: 'POST',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(config)
    });
    return parseJson(res, 'Failed to calculate split bill');
  },

  async shareSplitBill(config: import('../types/index.js').SplitBillConfig): Promise<import('../types/index.js').SharedSplitBillRecord> {
    const res = await fetch(`${getApiBase()}/split-bill/share`, {
      method: 'POST',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(config)
    });
    return parseJson(res, 'Failed to share split bill');
  },

  async getSharedSplitBill(token: string): Promise<import('../types/index.js').SharedSplitBillRecord> {
    const res = await fetch(`${getApiBase()}/split-bill/${encodeURIComponent(token)}`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to retrieve shared split bill');
  },

  async getFoodPassport(): Promise<import('../types/index.js').FoodPassportData> {
    const res = await fetch(`${getApiBase()}/food-passport`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to retrieve food passport');
  },

  async verifyVisit(params: {
    restaurantId: string;
    method: import('../types/index.js').VisitVerificationMethod;
    visitedAt?: string;
    userCoords?: { lat: number; lng: number };
    reservationId?: string;
    reviewId?: string;
    receiptPhotoUrl?: string;
  }): Promise<{ success: boolean; visit?: import('../types/index.js').DiningVisit; error?: string; newlyUnlockedBadges: import('../types/index.js').UserBadge[] }> {
    const res = await fetch(`${getApiBase()}/visits/verify`, {
      method: 'POST',
      headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(params)
    });
    return parseJson(res, 'Failed to verify dining visit');
  },

  async getWrapped(year?: number): Promise<import('../types/index.js').WrappedCardData> {
    const yrStr = year ? `/${year}` : '';
    const res = await fetch(`${getApiBase()}/wrapped${yrStr}`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to generate SmartDine Wrapped');
  },

  async shareWrapped(year?: number): Promise<{ token: string; shareUrl: string }> {
    const yr = year || new Date().getFullYear();
    const res = await fetch(`${getApiBase()}/wrapped/${yr}/share`, {
      method: 'POST',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to share Wrapped');
  },

  async revokeWrappedShare(year?: number): Promise<{ success: boolean; message: string }> {
    const yr = year || new Date().getFullYear();
    const res = await fetch(`${getApiBase()}/wrapped/${yr}/share`, {
      method: 'DELETE',
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to revoke Wrapped share link');
  },

  async getPublicWrapped(token: string): Promise<import('../types/index.js').PublicWrappedReport> {
    const res = await fetch(`${getApiBase()}/wrapped/share/${encodeURIComponent(token)}`, {
      headers: getAuthHeader(),
      credentials: 'include'
    });
    return parseJson(res, 'Failed to retrieve shared Wrapped story');
  }
};

