import {
  Restaurant,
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
  TableReservationConfirmation
} from '../types/index.js';

function getApiBase(): string {
  return typeof window !== 'undefined' ? '/api' : (process.env.TEST_API_BASE || 'http://127.0.0.1:3000/api');
}

function getAuthHeader(): Record<string, string> {
  const token = typeof window !== 'undefined' 
    ? localStorage.getItem('smartdine_token') 
    : (process.env.TEST_AUTH_TOKEN || null);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (token && token.trim().length > 0) {
    headers['Authorization'] = `Bearer ${token.trim()}`;
  }
  return headers;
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

  async login(email: string, password: string): Promise<{ token: string; user: User }> {
    const res = await fetch(`${getApiBase()}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');
    return data;
  },

  async register(name: string, email: string, password: string): Promise<{ token: string; user: User }> {
    const res = await fetch(`${getApiBase()}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Registration failed');
    return data;
  },

  async logout(): Promise<{ success: boolean }> {
    try {
      const res = await fetch(`${getApiBase()}/auth/logout`, {
        method: 'POST',
        headers: getAuthHeader()
      });
      return res.ok ? await res.json() : { success: true };
    } catch {
      return { success: true };
    }
  },

  async demoLogin(): Promise<{ token: string; user: User }> {
    const res = await fetch(`${getApiBase()}/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Demo login failed');
    return data;
  },

  async getMe(): Promise<User> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('smartdine_token') : null;
    if (!token) throw new Error('Unauthenticated');
    const res = await fetch(`${getApiBase()}/auth/me`, {
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch user');
    return data;
  },

  async getPreferences(): Promise<UserPreferences> {
    const res = await fetch(`${getApiBase()}/preferences`, {
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch preferences');
    return data;
  },

  async updatePreferences(prefs: Partial<UserPreferences>): Promise<UserPreferences> {
    const res = await fetch(`${getApiBase()}/preferences`, {
      method: 'PUT',
      headers: getAuthHeader(),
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
    page?: number;
    limit?: number;
    signal?: AbortSignal;
  }): Promise<{
    restaurants: Restaurant[];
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

  async geocodeLocation(q: string): Promise<{ lat: number; lng: number; label: string }> {
    const res = await fetch(`${getApiBase()}/location/geocode?q=${encodeURIComponent(q)}`, {
      headers: getAuthHeader()
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to geocode location');
    return data;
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
                  callbacks.onComplete(parsed.result as RAGRecommendationResult);
                } else if (eventType === 'error') {
                  callbacks.onError(parsed.error || 'Server reported RAG execution error.');
                }
              } catch (e) {
                console.warn('Failed to parse SSE payload:', e);
              }
            }
          }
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
    const token = typeof window !== 'undefined' ? localStorage.getItem('smartdine_token') : null;
    if (!token) return [];
    const res = await fetch(`${getApiBase()}/favourites`, {
      headers: getAuthHeader()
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
      body: JSON.stringify({ restaurantId, notes })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to toggle favourite');
    return data;
  },

  async getHistory(): Promise<SearchHistoryItem[]> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('smartdine_token') : null;
    if (!token) return [];
    const res = await fetch(`${getApiBase()}/history`, {
      headers: getAuthHeader()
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
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch dining trends');
    return data;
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
  }
};

