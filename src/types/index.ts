export interface UserSession {
  id: string; // Cryptographically secure token, e.g. s_sess_<random hex>
  userId: string;
  createdAt: string;
  expiresAt: string;
  isRevoked: boolean;
}

export type PriceLevel = 'budget' | 'moderate' | 'expensive' | 'luxury';

export interface DietaryOptions {
  pureVeg: boolean;
  vegan: boolean;
  halal: boolean;
  glutenFree: boolean;
  jain: boolean;
  nutFree: boolean;
  nonveg?: boolean;
  unsupportedNotes?: string;
}

export interface MenuItem {
  id: string;
  name: string;
  category: 'starter' | 'main' | 'dessert' | 'beverage' | 'special';
  price: number;
  currency: string;
  description: string;
  dietary: Array<'veg' | 'non-veg' | 'vegan' | 'gluten-free' | 'jain' | 'halal'>;
  isPopular?: boolean;
}

export interface Dish {
  id: string;
  restaurantId: string;
  name: string;
  aliases: string[];
  description: string;
  price: number;
  currency: string;
  category: string;
  isVeg: boolean;
  dietaryTags: string[];
  spiceLevel?: 'mild' | 'medium' | 'spicy' | 'extra_spicy';
  photoUrl?: string;
  isSignature?: boolean;
  mentionsCount: number;
  popularityScore: number;
  guestsLoveThis?: boolean;
}

export interface DishSearchResult {
  dish: Dish;
  restaurant: {
    id: string;
    name: string;
    rating: number;
    reviewCount: number;
    priceLevel: PriceLevel;
    approxCostForTwo: number;
    distanceKm?: number;
    isOpenNow: boolean;
    address: string;
    neighborhood: string;
    photos: string[];
    dietary: DietaryOptions;
  };
  relevanceScore: number;
  highlights?: string[];
}

export interface ReviewAspectFeedback {
  foodQuality?: number; // 1 to 5
  service?: number;     // 1 to 5
  ambience?: number;    // 1 to 5
  valueForMoney?: number; // 1 to 5
  dietarySuitability?: 'excellent' | 'adequate' | 'poor' | 'unsuitable';
}

export interface DietarySafetyReport {
  id: string;
  userId: string;
  userName: string;
  restaurantId: string;
  dietaryRequirement: keyof DietaryOptions;
  experience: 'safe_dedicated_prep' | 'safe_cross_contamination_caution' | 'limited_options' | 'not_recommended';
  notes?: string;
  crossContaminationRisk?: 'low' | 'moderate' | 'high' | 'unknown';
  reportedAt: string;
  verifiedStatus: 'unverified_user_report'; // ALWAYS unverified user report
}

export interface OwnerReply {
  id: string;
  ownerId: string;
  ownerName: string;
  text: string;
  createdAt: string;
}

export interface RestaurantReview {
  id: string;
  userId?: string;
  author: string;
  rating: number; // 1 to 5
  comment: string;
  date: string;
  updatedAt?: string;
  aspects?: ReviewAspectFeedback;
  dietarySafetyReport?: DietarySafetyReport;
  ownerReply?: OwnerReply;
}

export interface RestaurantReviewSummary {
  restaurantId: string;
  averageRating: number;
  totalReviews: number;
  distribution: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
  aspectAverages?: {
    foodQuality: number;
    service: number;
    ambience: number;
    valueForMoney: number;
  };
  reviews: RestaurantReview[];
  dietarySafetyReports: DietarySafetyReport[];
}

export interface OpeningHours {
  monday: string;
  tuesday: string;
  wednesday: string;
  thursday: string;
  friday: string;
  saturday: string;
  sunday: string;
  isOpenNow: boolean;
}

export interface Restaurant {
  id: string;
  name: string;
  tagline: string;
  description?: string;
  cuisines: string[];
  priceLevel: PriceLevel;
  priceRange: string;
  approxCostForTwo: number;
  currency: string;
  rating: number;
  reviewCount: number;
  dietary: DietaryOptions;
  ambience: string[];
  occasions: string[];
  address: string;
  neighborhood: string;
  city: string;
  state: string;
  country: string;
  latitude: number;
  longitude: number;
  distanceKm?: number;
  openingHours: OpeningHours;
  phone: string;
  website?: string;
  photos: string[];
  popularDishes: MenuItem[];
  reviews: RestaurantReview[];
  features: string[];
  source: 'live' | 'sample' | 'cached' | 'google_places_live' | 'demo' | 'dataset' | 'catalog';
  retrievedAt: string;
  lastCheckedAt?: string;
  confidenceScore: number;
  providerId?: string;
  googleMapsUri?: string;
  isFeatured?: boolean;
  isVerified?: boolean;
  isArchived?: boolean;
  archivedAt?: string;
  costPerPerson?: number;
  isEstimatedPrice?: boolean;
  estimatedPriceRange?: [number, number];
  typicalMealCostPerPerson?: number;
  costSource?: 'dish_composite' | 'approx_cost_for_two' | 'price_level_inferred';
  managedByStaff?: RestaurantStaff[];
  tables?: RestaurantTable[];
  bookingSettings?: BookingSettings;
  offers?: RestaurantOffer[];
  liveStatus?: 'accepting_bookings' | 'busy' | 'no_walk_ins' | 'closed_today';
  busyWaitMinutes?: number;
  waitTimeMinutes?: number;
  facilities?: string[];
  paymentMethods?: string[];
  languagesSpoken?: string[];
  planTier?: 'starter' | 'pro' | 'enterprise';
  onboardingCompletedSteps?: string[];
  timezone?: string;
  structuredHours?: StructuredOpeningHours;
}

// -------------------------------------------------------------
// RESTAURANT OWNER DASHBOARD & TENANT MANAGEMENT
// -------------------------------------------------------------
export type StaffRole = 'owner' | 'manager' | 'host' | 'viewer';

export type StaffPermission =
  | 'manage_profile'
  | 'manage_menu'
  | 'manage_hours'
  | 'manage_photos'
  | 'manage_reservations'
  | 'manage_tables'
  | 'manage_reviews'
  | 'manage_offers'
  | 'manage_live_status'
  | 'view_analytics'
  | 'manage_staff'
  | 'manage_settings';

export interface RestaurantStaff {
  id: string;
  restaurantId: string;
  userId: string;
  name: string;
  email: string;
  role: StaffRole;
  permissions: StaffPermission[];
  invitedAt: string;
  acceptedAt?: string;
  invitedBy?: string;
}

export interface StaffInvite {
  id: string;
  restaurantId: string;
  restaurantName: string;
  email: string;
  role: StaffRole;
  permissions: StaffPermission[];
  token: string;
  invitedBy: string;
  expiresAt: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
}

export interface RestaurantTable {
  id: string;
  restaurantId: string;
  number: string;
  capacity: number;
  minPartySize: number;
  area: 'indoor' | 'outdoor' | 'rooftop' | 'window';
  canCombine: boolean;
  isActive: boolean;
  status: 'available' | 'occupied' | 'reserved';
}

export interface BookingSettings {
  slotLengthMinutes: number;
  turnTimeMinutes: number;
  maxPartySize: number;
  minPartySize: number;
  leadTimeMinutes: number;
  advanceWindowDays: number;
  sameDayCutoffTime?: string;
  autoConfirm: boolean;
  depositAmount?: number;
  blackoutDates: string[];
  isPaused: boolean;
  policyNotes?: string;
}

export interface RestaurantWaitlistEntry {
  id: string;
  restaurantId: string;
  guestName: string;
  guestPhone: string;
  partySize: number;
  seatingPreference?: string;
  estimatedWaitMinutes: number;
  status: 'waiting' | 'notified' | 'seated' | 'cancelled';
  joinedAt: string;
  notifiedAt?: string;
  seatedAt?: string;
  notes?: string;
}

export interface RestaurantOffer {
  id: string;
  restaurantId: string;
  title: string;
  description: string;
  discountType: 'percentage' | 'fixed' | 'combo' | 'free_item';
  discountValue: number;
  minOrderValue?: number;
  minimumSpend?: number;
  applicableCategory?: string;
  daysOfWeek?: number[];
  timeWindowStart?: string;
  timeWindowEnd?: string;
  startDate?: string;
  endDate?: string;
  validFrom?: string;
  validTo?: string;
  promoCode?: string;
  isFlashOffer?: boolean;
  status: 'draft' | 'scheduled' | 'active' | 'expired';
  usageLimitTotal?: number;
  maxRedemptions?: number;
  usageLimitPerUser?: number;
  currentUsageCount?: number;
  terms?: string;
}

export interface RestaurantAnalyticsEvent {
  id: string;
  restaurantId: string;
  eventType: 'view' | 'save' | 'directions' | 'call' | 'booking_start' | 'booking_complete' | 'offer_view' | 'offer_use' | 'menu_view' | string;
  timestamp: string;
  source?: string;
  userId?: string;
  dishId?: string;
  metadata?: Record<string, unknown>;
}

export interface ShiftInterval {
  start: string;
  end: string;
}

export interface MultiShiftDay {
  shifts: ShiftInterval[];
  isClosed: boolean;
}

export interface StructuredOpeningHours {
  monday: MultiShiftDay;
  tuesday: MultiShiftDay;
  wednesday: MultiShiftDay;
  thursday: MultiShiftDay;
  friday: MultiShiftDay;
  saturday: MultiShiftDay;
  sunday: MultiShiftDay;
  timezone: string;
  specialHolidays?: Array<{ date: string; reason: string; isClosed: boolean; shifts?: ShiftInterval[] }>;
  temporaryClosure?: { isClosed: boolean; reason?: string; opensAt?: string };
}

export type BudgetBasis = 'perPerson' | 'forTwo' | 'forGroup';

export interface BudgetFilterParams {
  minPrice?: number;
  maxPrice?: number;
  basis?: BudgetBasis;
  groupSize?: number;
}

export interface ScoredRestaurant extends Restaurant {
  scoreBreakdown: {
    totalScore: number;
    cuisineScore: number;
    budgetScore: number;
    ratingScore: number;
    distanceScore: number;
    dietaryScore: number;
    ambienceScore: number;
    occasionScore: number;
    communityReviewScore?: number;
    tfidfSimilarityScore?: number;
    feedbackBoostScore?: number;
  };
  aiExplanation?: string;
  dietaryVerificationNote?: string;
  sourceFreshnessNote?: string;
  communityFeedbackNote?: string;
}

export interface SavedLocation {
  label: string;
  address?: string;
  latitude: number;
  longitude: number;
}

export interface UserPreferences {
  cuisines: string[];
  budget: PriceLevel[];
  dietaryRestrictions: Array<keyof DietaryOptions>;
  strictDietaryOnly: boolean;
  minRating: number;
  maxDistanceKm: number;
  preferredAmbience: string[];
  occasions: string[];
  storeLocationHistory?: boolean;
  smartSuggestionsEnabled?: boolean;
  notificationQuietHoursStart?: string;
  notificationQuietHoursEnd?: string;
  maxNotificationsPerDay?: number;
  excludedNotificationDishes?: string[];
  preferredNotificationCuisines?: string[];
  notificationSnoozedUntil?: string;
  browserNotificationsGranted?: boolean;
  timezone?: string;
  lastKnownLocation?: {
    latitude: number;
    longitude: number;
    updatedAt: string;
  };
  savedLocations?: {
    home?: SavedLocation;
    work?: SavedLocation;
  };
  mealSlotPreferences?: Partial<Record<MealSlot, { enabled: boolean; shiftHours?: number }>>;
  weatherAlertsEnabled?: boolean;
  notificationRadiusKm?: number;
  slotPausedUntil?: Record<string, string>;
  smartSuggestions?: {
    enabled: boolean;
    quietHoursStart: string;
    quietHoursEnd: string;
    maxPerDay: number;
    allowBrowserNotifications: boolean;
    snoozedUntil?: string;
  };
  notificationChannels?: {
    inApp: boolean;
    push: boolean;
    email: boolean;
  };
  notificationCategories?: {
    foodSuggestions: boolean;
    reservations: boolean;
    security: boolean;
  };
  theme?: VisualTheme;
  themeMode?: ThemeMode;
  reduceEffects?: boolean;
  moodSuggestionsEnabled?: boolean;
}

export type VisualTheme = 'daylight' | 'night' | 'cozy' | 'romantic';
export type ThemeMode = 'manual' | 'auto';

export interface UserSessionInfo {
  id: string;
  createdAt: string;
  expiresAt: string;
  lastActiveAt?: string;
  ip?: string;
  userAgent?: string;
  deviceType?: string;
  location?: string;
  isCurrent?: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role?: 'guest' | 'user' | 'restaurant_owner' | 'admin';
  status?: 'active' | 'suspended';
  lastLoginAt?: string;
  isEmailVerified?: boolean;
  claimedRestaurantId?: string;
  managedRestaurantIds?: string[];
  twoFactorEnabled?: boolean;
  preferences: UserPreferences;
}

export type RAGStageId =
  | 'QUERY_RECEIVED'
  | 'VOICE_TRANSCRIPT_CONFIRMED'
  | 'CONSTRAINT_EXTRACTION'
  | 'LOCATION_RESOLUTION'
  | 'RESTAURANT_RETRIEVAL'
  | 'HARD_FILTERING'
  | 'TF_IDF_RANKING'
  | 'PERSONALIZATION_FEEDBACK'
  | 'EVIDENCE_PREPARATION'
  | 'GEMINI_SYNTHESIS'
  | 'VALIDATION_AUDIT'
  | 'RECOMMENDATIONS_READY';

export type RAGStageStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped' | 'fallback';

export interface RAGStageEvent {
  requestId?: string;
  stage: RAGStageId;
  stageNumber: number; // 1 to 12
  title: string;
  status: RAGStageStatus;
  description: string;
  elapsedMs?: number;
  metrics?: Record<string, number | string | boolean>;
  metadata?: Record<string, unknown>;
  timestamp: string;
  error?: string;
}

export interface RecommendationFeedback {
  id: string;
  userId: string;
  restaurantId: string;
  query?: string;
  feedbackType: 'relevant' | 'not_relevant' | 'more_like_this';
  createdAt: string;
}

export interface RAGRecommendationResult {
  requestId?: string;
  query: string;
  querySource?: 'text' | 'voice';
  voiceConfidence?: number;
  extractedConstraints: {
    dietary: string[];
    budget?: string;
    cuisine?: string[];
    maxDistanceKm?: number;
    ambience?: string[];
    occasion?: string;
    locationText?: string;
  };
  retrievedCandidateCount: number;
  filteredCandidateCount: number;
  recommendations: ScoredRestaurant[];
  stagesTrace?: RAGStageEvent[];
  aiSynthesis: {
    headline: string;
    overallSummary: string;
    keyTradeoffs: string;
    dietaryAssurance: string;
    groundingProof: Array<{
      restaurantId: string;
      restaurantName: string;
      evidencePoints: string[];
      unverifiedFacts: string[];
    }>;
  };
  pipelineMetadata: {
    executionTimeMs: number;
    geminiModelUsed: string;
    dataFreshnessTimestamp: string;
    groundedValidationPassed: boolean;
    tfidfApplied?: boolean;
    providerUsed?: string;
  };
}

export interface EvaluationMetricResult {
  timestamp: string;
  totalQueriesTested: number;
  precisionAt3: number;
  precisionAt5: number;
  recallAt5: number;
  ndcgAt5: number;
  mandatoryConstraintSatisfactionRate: number;
  unsupportedClaimRate: number;
  averageRetrievalLatencyMs: number;
  averageAiSynthesisLatencyMs: number;
  totalEndToEndLatencyMs: number;
  testCases: Array<{
    query: string;
    scenario: string;
    mandatoryConstraint: string;
    status: 'PASSED' | 'FAILED';
    metrics: {
      precision: number;
      constraintMet: boolean;
      groundingValid: boolean;
      latencyMs: number;
    };
  }>;
}

export interface SearchHistoryItem {
  id: string;
  userId?: string;
  query: string;
  locationLabel: string;
  timestamp: string;
  resultsCount: number;
  filters: Record<string, unknown>;
}

export interface FavouriteItem {
  restaurant: Restaurant;
  savedAt: string;
  notes?: string;
}

export const CITY_COORDINATES: Record<string, { lat: number; lng: number; city: string; state: string; country: string }> = {
  bengaluru: { lat: 12.9716, lng: 77.5946, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  bangalore: { lat: 12.9716, lng: 77.5946, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
  mumbai: { lat: 19.0760, lng: 72.8777, city: 'Mumbai', state: 'Maharashtra', country: 'India' },
  delhi: { lat: 28.6139, lng: 77.2090, city: 'New Delhi', state: 'Delhi', country: 'India' },
  'new delhi': { lat: 28.6139, lng: 77.2090, city: 'New Delhi', state: 'Delhi', country: 'India' },
  hyderabad: { lat: 17.3850, lng: 78.4867, city: 'Hyderabad', state: 'Telangana', country: 'India' },
  chennai: { lat: 13.0827, lng: 80.2707, city: 'Chennai', state: 'Tamil Nadu', country: 'India' },
  pune: { lat: 18.5204, lng: 73.8567, city: 'Pune', state: 'Maharashtra', country: 'India' },
  kolkata: { lat: 22.5726, lng: 88.3639, city: 'Kolkata', state: 'West Bengal', country: 'India' },
  'san francisco': { lat: 37.7749, lng: -122.4194, city: 'San Francisco', state: 'CA', country: 'USA' },
  'new york': { lat: 40.7128, lng: -74.0060, city: 'New York', state: 'NY', country: 'USA' },
  london: { lat: 51.5074, lng: -0.1278, city: 'London', state: 'Greater London', country: 'UK' }
};

export interface PopularArea {
  name: string;
  query: string;
  lat: number;
  lng: number;
}

export const CITY_POPULAR_AREAS: Record<string, PopularArea[]> = {
  bengaluru: [
    { name: 'Koramangala', query: 'Koramangala', lat: 12.9352, lng: 77.6245 },
    { name: 'Indiranagar', query: 'Indiranagar', lat: 12.9784, lng: 77.6408 },
    { name: 'HSR Layout', query: 'HSR Layout', lat: 12.9121, lng: 77.6446 },
    { name: 'Jayanagar', query: 'Jayanagar', lat: 12.9308, lng: 77.5838 },
    { name: 'Whitefield', query: 'Whitefield', lat: 12.9698, lng: 77.7500 },
    { name: 'Church Street & MG Road', query: 'Church Street', lat: 12.9749, lng: 77.6033 },
    { name: 'JP Nagar', query: 'JP Nagar', lat: 12.9063, lng: 77.5857 },
    { name: 'Malleshwaram', query: 'Malleshwaram', lat: 13.0031, lng: 77.5643 }
  ],
  bangalore: [
    { name: 'Koramangala', query: 'Koramangala', lat: 12.9352, lng: 77.6245 },
    { name: 'Indiranagar', query: 'Indiranagar', lat: 12.9784, lng: 77.6408 },
    { name: 'HSR Layout', query: 'HSR Layout', lat: 12.9121, lng: 77.6446 },
    { name: 'Jayanagar', query: 'Jayanagar', lat: 12.9308, lng: 77.5838 },
    { name: 'Whitefield', query: 'Whitefield', lat: 12.9698, lng: 77.7500 },
    { name: 'Church Street & MG Road', query: 'Church Street', lat: 12.9749, lng: 77.6033 },
    { name: 'JP Nagar', query: 'JP Nagar', lat: 12.9063, lng: 77.5857 },
    { name: 'Malleshwaram', query: 'Malleshwaram', lat: 13.0031, lng: 77.5643 }
  ],
  mumbai: [
    { name: 'Bandra West', query: 'Bandra', lat: 19.0596, lng: 72.8295 },
    { name: 'Lower Parel', query: 'Lower Parel', lat: 18.9986, lng: 72.8311 },
    { name: 'Juhu', query: 'Juhu', lat: 19.1075, lng: 72.8263 },
    { name: 'Andheri West', query: 'Andheri', lat: 19.1136, lng: 72.8697 },
    { name: 'Colaba & Fort', query: 'Colaba', lat: 18.9067, lng: 72.8147 },
    { name: 'Powai', query: 'Powai', lat: 19.1176, lng: 72.9060 },
    { name: 'BKC', query: 'BKC', lat: 19.0688, lng: 72.8704 },
    { name: 'Dadar', query: 'Dadar', lat: 19.0178, lng: 72.8478 }
  ],
  delhi: [
    { name: 'Connaught Place (CP)', query: 'Connaught Place', lat: 28.6315, lng: 77.2167 },
    { name: 'Hauz Khas Village', query: 'Hauz Khas', lat: 28.5535, lng: 77.1945 },
    { name: 'Greater Kailash (GK)', query: 'Greater Kailash', lat: 28.5482, lng: 77.2426 },
    { name: 'Saket', query: 'Saket', lat: 28.5244, lng: 77.2066 },
    { name: 'Cyber Hub / Gurgaon', query: 'Cyber Hub', lat: 28.4952, lng: 77.0895 },
    { name: 'Khan Market', query: 'Khan Market', lat: 28.6000, lng: 77.2272 },
    { name: 'Chandni Chowk', query: 'Chandni Chowk', lat: 28.6506, lng: 77.2303 },
    { name: 'Noida Sector 18', query: 'Noida Sector 18', lat: 28.5708, lng: 77.3261 }
  ],
  'new delhi': [
    { name: 'Connaught Place (CP)', query: 'Connaught Place', lat: 28.6315, lng: 77.2167 },
    { name: 'Hauz Khas Village', query: 'Hauz Khas', lat: 28.5535, lng: 77.1945 },
    { name: 'Greater Kailash (GK)', query: 'Greater Kailash', lat: 28.5482, lng: 77.2426 },
    { name: 'Saket', query: 'Saket', lat: 28.5244, lng: 77.2066 },
    { name: 'Cyber Hub / Gurgaon', query: 'Cyber Hub', lat: 28.4952, lng: 77.0895 },
    { name: 'Khan Market', query: 'Khan Market', lat: 28.6000, lng: 77.2272 },
    { name: 'Chandni Chowk', query: 'Chandni Chowk', lat: 28.6506, lng: 77.2303 },
    { name: 'Noida Sector 18', query: 'Noida Sector 18', lat: 28.5708, lng: 77.3261 }
  ],
  hyderabad: [
    { name: 'Jubilee Hills', query: 'Jubilee Hills', lat: 17.4319, lng: 78.4073 },
    { name: 'Gachibowli', query: 'Gachibowli', lat: 17.4401, lng: 78.3489 },
    { name: 'Banjara Hills', query: 'Banjara Hills', lat: 17.4156, lng: 78.4357 },
    { name: 'Hitec City / Madhapur', query: 'Hitec City', lat: 17.4483, lng: 78.3915 },
    { name: 'Kondapur', query: 'Kondapur', lat: 17.4699, lng: 78.3578 },
    { name: 'Charminar (Old City)', query: 'Charminar', lat: 17.3616, lng: 78.4747 },
    { name: 'Begumpet', query: 'Begumpet', lat: 17.4447, lng: 78.4664 }
  ],
  chennai: [
    { name: 'T. Nagar', query: 'T. Nagar', lat: 13.0418, lng: 80.2341 },
    { name: 'Anna Nagar', query: 'Anna Nagar', lat: 13.0850, lng: 80.2101 },
    { name: 'Nungambakkam', query: 'Nungambakkam', lat: 13.0569, lng: 80.2425 },
    { name: 'Adyar', query: 'Adyar', lat: 13.0012, lng: 80.2565 },
    { name: 'Alwarpet & Mylapore', query: 'Alwarpet', lat: 13.0337, lng: 80.2520 },
    { name: 'Besant Nagar', query: 'Besant Nagar', lat: 13.0003, lng: 80.2667 },
    { name: 'Velachery', query: 'Velachery', lat: 12.9815, lng: 80.2180 }
  ],
  pune: [
    { name: 'Koregaon Park', query: 'Koregaon Park', lat: 18.5362, lng: 73.8940 },
    { name: 'FC Road & Shivajinagar', query: 'FC Road', lat: 18.5284, lng: 73.8415 },
    { name: 'Baner & Balewadi', query: 'Baner', lat: 18.5590, lng: 73.7868 },
    { name: 'Viman Nagar', query: 'Viman Nagar', lat: 18.5679, lng: 73.9143 },
    { name: 'Kalyani Nagar', query: 'Kalyani Nagar', lat: 18.5463, lng: 73.9034 },
    { name: 'Kothrud', query: 'Kothrud', lat: 18.5074, lng: 73.8077 },
    { name: 'Hinjawadi', query: 'Hinjawadi', lat: 18.5913, lng: 73.7389 }
  ],
  kolkata: [
    { name: 'Park Street', query: 'Park Street', lat: 22.5516, lng: 88.3524 },
    { name: 'Salt Lake / Sector V', query: 'Salt Lake', lat: 22.5804, lng: 88.4206 },
    { name: 'New Town', query: 'New Town', lat: 22.5867, lng: 88.4777 },
    { name: 'Ballygunge', query: 'Ballygunge', lat: 22.5280, lng: 88.3656 },
    { name: 'South City', query: 'South City', lat: 22.5025, lng: 88.3612 }
  ],
  'san francisco': [
    { name: 'Mission District', query: 'Mission District', lat: 37.7599, lng: -122.4148 },
    { name: 'North Beach', query: 'North Beach', lat: 37.8005, lng: -122.4091 },
    { name: 'Hayes Valley', query: 'Hayes Valley', lat: 37.7758, lng: -122.4244 },
    { name: 'Chinatown', query: 'Chinatown', lat: 37.7941, lng: -122.4078 },
    { name: 'Marina District', query: 'Marina', lat: 37.8037, lng: -122.4368 }
  ],
  'new york': [
    { name: 'SoHo & West Village', query: 'SoHo', lat: 40.7233, lng: -74.0030 },
    { name: 'Williamsburg (Brooklyn)', query: 'Williamsburg', lat: 40.7081, lng: -73.9571 },
    { name: 'East Village', query: 'East Village', lat: 40.7265, lng: -73.9815 },
    { name: 'Hell\'s Kitchen', query: 'Hell\'s Kitchen', lat: 40.7638, lng: -73.9918 },
    { name: 'Upper East Side', query: 'Upper East Side', lat: 40.7736, lng: -73.9566 }
  ],
  london: [
    { name: 'Soho & Covent Garden', query: 'Soho', lat: 51.5136, lng: -0.1365 },
    { name: 'Shoreditch', query: 'Shoreditch', lat: 51.5255, lng: -0.0776 },
    { name: 'Mayfair', query: 'Mayfair', lat: 51.5097, lng: -0.1472 },
    { name: 'Kensington & Chelsea', query: 'Kensington', lat: 51.4988, lng: -0.1983 },
    { name: 'Camden Town', query: 'Camden Town', lat: 51.5390, lng: -0.1426 }
  ]
};

export function getPopularAreasForCity(cityOrLabel: string): { cityName: string; cityKey: string; areas: PopularArea[] } {
  const norm = (cityOrLabel || '').toLowerCase();
  for (const [key, areas] of Object.entries(CITY_POPULAR_AREAS)) {
    if (norm.includes(key) || (key === 'bengaluru' && norm.includes('bangalore')) || (key === 'delhi' && norm.includes('new delhi'))) {
      const cityKey = key === 'bangalore' ? 'bengaluru' : key === 'new delhi' ? 'delhi' : key;
      const cityName = key === 'delhi' || key === 'new delhi'
        ? 'Delhi NCR'
        : key.charAt(0).toUpperCase() + key.slice(1);
      return { cityName, cityKey, areas };
    }
  }
  return { cityName: 'Bengaluru', cityKey: 'bengaluru', areas: CITY_POPULAR_AREAS.bengaluru };
}

export interface DataProvenanceMeta {
  sourceType: 'observed' | 'simulated' | 'insufficient_data';
  label: string;
  period: string;
  sampleSize: number;
  description: string;
  note?: string;
}

export interface CuisineTrend {
  cuisine: string;
  count: number;
  percentage: number;
  avgRating: number;
}

export interface PriceShiftTrend {
  tier: 'Budget' | 'Moderate' | 'Upscale' | 'Fine Dining';
  percentage: number;
  averageCostForTwo: number;
  historicalShiftPct: number;
  isSimulated?: boolean;
  notes?: string;
}

export interface PeakHourTrend {
  timeSlot: string;
  label: string;
  searches: number;
  activityLevel: number;
  isSimulated?: boolean;
}

export interface DietaryDemandTrend {
  dietary: string;
  demandPercentage: number;
  verifiedSpotCount: number;
}

export interface DiningTrendsData {
  summary: {
    totalSearches: number;
    activeDinersSampled: number;
    peakCuisine: string;
    avgSpendForTwo: number;
    topArea: string;
    lastUpdated: string;
    dataSourceType: 'observed' | 'simulated' | 'insufficient_data';
    dataSourceLabel?: string;
    aggregationPeriod: string;
    hasSufficientData: boolean;
  };
  cuisines: CuisineTrend[];
  priceShifts: PriceShiftTrend[];
  peakHours: PeakHourTrend[];
  dietaryDemands: DietaryDemandTrend[];
  provenance: {
    cuisines: DataProvenanceMeta;
    pricing: DataProvenanceMeta;
    peakHours: DataProvenanceMeta;
    dietary: DataProvenanceMeta;
  };
}

export interface TableReservationRequest {
  restaurantId: string;
  restaurantName: string;
  date: string;
  timeSlot: string;
  partySize: number;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  seatingPreference?: 'indoor' | 'outdoor' | 'window' | 'rooftop' | 'quiet' | 'any';
  specialRequests?: string;
  dietaryNotes?: string;
  simulateError?: boolean;
}

export interface TableReservationConfirmation {
  reservationId: string;
  confirmationCode: string;
  userId?: string;
  restaurantId: string;
  restaurantName: string;
  date: string;
  timeSlot: string;
  partySize: number;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  seatingPreference: string;
  specialRequests?: string;
  dietaryNotes?: string;
  status: 'confirmed' | 'seated' | 'waitlist' | 'cancelled' | 'completed' | 'no_show';
  bookedAt: string;
  tableNumber: string;
  instructions: string;
  planId?: string;
  assignedTableId?: string;
  groupPlanId?: string;
  notes?: string;
  ownerNotes?: string;
  seatedAt?: string;
  completedAt?: string;
}

// ----------------------------------------------------
// Conversational RAG & Multi-Turn Intelligence Types
// ----------------------------------------------------

export type ChatIntent =
  | 'greeting'
  | 'farewell'
  | 'thanks'
  | 'vague_food_request'
  | 'restaurant_search'
  | 'refine_search'
  | 'show_more'
  | 'compare_restaurants'
  | 'restaurant_details'
  | 'clarification_response'
  | 'feedback'
  | 'unsupported_request';

export interface ConversationalConstraints {
  dietary?: Array<keyof DietaryOptions>;
  budget?: PriceLevel[];
  maxBudget?: number;
  cuisines?: string[];
  locationText?: string;
  userCoords?: { lat: number; lng: number };
  maxDistanceKm?: number;
  minRating?: number;
  ambience?: string[];
  occasion?: string;
  openNow?: boolean;
  dishes?: string[];
  sortBy?: 'rating' | 'distance' | 'price_low_to_high' | 'relevance';
}

export interface ConversationTurn {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  intent?: ChatIntent;
  recommendations?: ScoredRestaurant[];
  extractedConstraints?: ConversationalConstraints;
  suggestedFollowUps?: string[];
  comparison?: {
    summary: string;
    items: Array<{
      restaurantId: string;
      restaurantName: string;
      rating: number;
      priceRange: string;
      cuisines: string[];
      dietaryBadges: string[];
      keyPros: string[];
      bestFor: string;
    }>;
  };
}

export interface ConversationSession {
  sessionId: string;
  userId?: string;
  createdAt: string;
  lastActiveAt: string;
  turns: ConversationTurn[];
  accumulatedConstraints: ConversationalConstraints;
  lastRetrievedCandidates: ScoredRestaurant[];
  offset: number;
  lastIntent?: ChatIntent;
}

export interface ConversationalChatResponse {
  sessionId: string;
  replyText: string;
  intent: ChatIntent;
  confidence: number;
  needsClarification: boolean;
  clarificationQuestion?: string;
  recommendations: ScoredRestaurant[];
  accumulatedConstraints: ConversationalConstraints;
  suggestedFollowUps: string[];
  comparison?: ConversationTurn['comparison'];
  metadata: {
    retrievedCount: number;
    filteredCount: number;
    executionTimeMs: number;
    usedLLM: boolean;
    geminiModelUsed?: string;
    isFallback: boolean;
  };
}

// -------------------------------------------------------------
// AUDIT LOGGING & SECURITY INTERFACES
// -------------------------------------------------------------
export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  result: 'success' | 'failure';
  errorMessage?: string;
}

export interface RestaurantClaim {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  restaurantId: string;
  restaurantName: string;
  proofDetails?: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewNotes?: string;
}

export interface OwnerAnalytics {
  restaurantId: string;
  restaurantName: string;
  totalReservations: number;
  reservationsToday: number;
  reservationsUpcoming: number;
  reservationsStatusCounts: {
    confirmed: number;
    seated: number;
    completed: number;
    cancelled: number;
    no_show: number;
  };
  totalReviews: number;
  averageRating: number;
  ratingDistribution: Record<number, number>;
  dietaryReportsCount: number;
  popularDishes: string[];
}

// -------------------------------------------------------------
// APPLICATION SETTINGS INTERFACE
// -------------------------------------------------------------
export interface ApplicationSettings {
  maintenanceMode: boolean;
  defaultSearchRadius: number; // in km
  featureFlags: {
    liveNotifications: boolean;
    aiAssistant: boolean;
    reservations: boolean;
    voiceSearch: boolean;
  };
  notificationLimits: {
    maxPerUserPerDay: number;
    quietHoursStart: string; // "22:00"
    quietHoursEnd: string;   // "08:00"
    minGapHours: number;     // 2
    confidenceThreshold: number; // 0.6
  };
  mealSlotsConfig?: {
    enabled: boolean;
    weatherAlertsEnabled: boolean;
    slots: Record<MealSlot, {
      label: string;
      startHour: number;
      endHour: number;
      enabled: boolean;
      weekendsOnly?: boolean;
      optInOnly?: boolean;
    }>;
    templates?: Record<string, string[]>;
  };
  announcementBanner: {
    enabled: boolean;
    message: string;
    type: 'info' | 'warning' | 'alert';
  };
  updatedAt: string;
  updatedBy?: string;
}

// -------------------------------------------------------------
// CONTEXT-AWARE SMART NOTIFICATIONS INTERFACES
// -------------------------------------------------------------
export type MealSlot = 'breakfast' | 'brunch' | 'lunch' | 'snacks_tea' | 'dinner' | 'late_night';

export interface ContextNotification {
  id: string;
  userId: string;
  timestamp: string;
  mealSlot: MealSlot;
  predictedCraving: {
    dish: string;
    cuisine: string;
    confidence: number;
    reasoning: string;
  };
  restaurant: {
    id: string;
    name: string;
    rating: number;
    reviewCount: number;
    priceLevel: PriceLevel;
    approxCostForTwo: number;
    distanceKm: number;
    neighborhood: string;
    address: string;
    popularDishMatch: string;
    openingStatus: string;
    primaryPhoto?: string;
    googleMapsUri?: string;
  };
  message: string;
  read: boolean;
  dismissed: boolean;
  weatherSummary?: string;
  weather?: any;
  topPicks?: Array<{
    id: string;
    name: string;
    rating: number;
    priceLevel: PriceLevel;
    distanceKm: number;
    popularDishMatch: string;
    neighborhood?: string;
    primaryPhoto?: string;
    googleMapsUri?: string;
  }>;
  actions?: Array<{ action: string; title: string; url?: string }>;
  userFeedback?: 'interested' | 'not_interested_dish' | 'not_interested_restaurant' | 'not_interested_cuisine' | 'dismissed' | 'opened' | 'booked';
}

export interface NotificationFeedbackItem {
  id: string;
  userId: string;
  timestamp: string;
  notificationId: string;
  feedbackType: 'interested' | 'not_interested_dish' | 'not_interested_restaurant' | 'not_interested_cuisine' | 'dismissed' | 'opened' | 'booked';
  dish?: string;
  restaurantId?: string;
  cuisine?: string;
  slot?: MealSlot;
  weatherCondition?: string;
}

// -------------------------------------------------------------
// REAL-TIME NOTIFICATIONS & WEB PUSH INTERFACES
// -------------------------------------------------------------
export type NotificationType =
  | 'food_suggestion'
  | 'reservation_update'
  | 'owner_reply'
  | 'security_alert'
  | 'system'
  | 'live_group_map';

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, any>;
  createdAt: string;
  readAt?: string | null;
  dismissedAt?: string | null;
  deliveredVia?: ('sse' | 'push' | 'email')[];
}

export type RealtimeEventType =
  | 'notification.new'
  | 'notification.read'
  | 'notification.dismissed'
  | 'notification.read_all'
  | 'reservation.updated'
  | 'session.revoked'
  | 'ping'
  | 'plan.member_joined'
  | 'plan.option_added'
  | 'plan.vote_changed'
  | 'plan.decided'
  | 'plan.booked'
  | 'plan.message'
  | 'plan.option_removed'
  | 'plan.option_restored'
  | 'plan.live_started'
  | 'plan.live_position'
  | 'plan.live_status'
  | 'plan.member_arrived'
  | 'plan.member_stopped'
  | 'plan.live_ended'
  | 'plan.ping';

export interface RealtimeEventPayload<T = any> {
  type: RealtimeEventType;
  userId: string;
  timestamp: string;
  eventId?: string;
  data: T;
}

export interface PushSubscriptionKeys {
  p256dh: string;
  auth: string;
}

export interface PushSubscriptionData {
  endpoint: string;
  expirationTime?: number | null;
  keys: PushSubscriptionKeys;
}

export interface PushSubscriptionRecord {
  id: string;
  userId: string;
  sessionId: string;
  subscription: PushSubscriptionData;
  userAgent?: string;
  createdAt: string;
}

// -------------------------------------------------------------
// FEATURE 3: GROUP PLANS & REAL-TIME DECISION INTERFACES
// -------------------------------------------------------------
export type PlanStatus = 'voting' | 'decided' | 'booked' | 'cancelled';
export type VoteValue = 'yes' | 'maybe' | 'no';

export type PlanRsvpStatus = 'going' | 'cant_make_it' | 'maybe';

export interface PlanMember {
  memberId: string;
  userId?: string;
  guestName: string;
  dietary: string[];
  budget?: PriceLevel;
  joinedAt: string;
  rsvpStatus?: PlanRsvpStatus;
}

export interface PlanOption {
  optionId: string;
  planId: string;
  restaurantId: string;
  restaurant?: Restaurant;
  addedBy: string;
  addedByName?: string;
  note?: string;
  suggestedReason?: string;
  removedAt?: string | null;
  removedBy?: string | null;
  removedByName?: string | null;
  removalReason?: string | null;
}

export interface PlanOptionHidden {
  planId: string;
  optionId: string;
  memberId: string;
  hiddenAt: string;
}

export interface PlanVote {
  planId: string;
  optionId: string;
  memberId: string;
  value: VoteValue;
  updatedAt: string;
}

export interface PlanMessage {
  id: string;
  planId: string;
  memberId: string;
  senderName: string;
  text: string;
  createdAt: string;
}

export interface PlanConstraints {
  budget?: PriceLevel;
  dietaryNeeds: string[];
  cuisines: string[];
  maxDistanceKm?: number;
  meetingPoint?: { lat: number; lng: number; label: string };
}

export interface GroupPlan {
  id: string;
  ownerId: string;
  ownerName: string;
  title: string;
  occasion: string;
  dateTime: string;
  partySizeEstimate: number;
  status: PlanStatus;
  shareCode: string;
  constraints: PlanConstraints;
  members: PlanMember[];
  options: PlanOption[];
  removedOptions?: PlanOption[];
  hiddenOptions?: PlanOptionHidden[];
  votes: PlanVote[];
  messages: PlanMessage[];
  decidedOptionId?: string;
  reservationId?: string;
  createdAt: string;
  expiresAt: string;
  liveSettings?: PlanLiveSettings;
}

// -------------------------------------------------------------
// LIVE GROUP MAP INTERFACES (Privacy-First)
// -------------------------------------------------------------
export type LiveShareMode = 'live' | 'approximate' | 'eta_only' | 'off';
export type TravelMode = 'driving' | 'walking' | 'bicycling' | 'transit';
export type MemberLiveStatus = 'not_started' | 'on_the_way' | 'running_late' | 'arrived' | 'cant_make_it';

export interface StartWhenMovingConfig {
  enabled: boolean;
  trigger: 'movement' | 'distance_from_venue';
  thresholdMeters?: number; // default 300m
  thresholdDistanceKm?: number; // default 2km
  originLat?: number;
  originLng?: number;
  hasStarted?: boolean;
}

export interface ConsentRecord {
  userId?: string;
  memberId: string;
  planId: string;
  mode: LiveShareMode;
  travelMode?: TravelMode;
  startWhenMoving?: StartWhenMovingConfig;
  grantedAt: string;
  revokedAt?: string;
}

export interface PlanLivePosition {
  planId: string;
  memberId: string;
  memberName: string;
  userId?: string;
  lat?: number;
  lng?: number;
  accuracy?: number;
  heading?: number;
  speed?: number;
  updatedAt: string;
  mode: LiveShareMode;
  travelMode: TravelMode;
  status: MemberLiveStatus;
  statusNote?: string;
  etaMinutes?: number;
  etaCalculatedAt?: string;
  isApproximateEta?: boolean;
  distanceKm?: number;
  isStale?: boolean;
  isInactive?: boolean;
  lastSeenMinutesAgo?: number;
  approximateRadiusMeters?: number;
  arrivedAt?: string;
}

export interface PlanLiveSettings {
  windowMinutes: number; // 30 - 180, default 120
  liveMapEnabled: boolean;
  autoStopOnArrival: boolean; // default true
  gracePeriodMinutes: number; // default 15
  endedAt?: string;
  endedBy?: string;
  restaurantLateAlertPrompted?: boolean;
}

export interface GroupReadiness {
  totalGoingCount: number;
  arrivedCount: number;
  onTheWayCount: number;
  notStartedCount: number;
  runningLateCount: number;
  latestEtaMinutes?: number;
  groupEtaTime?: string;
  isGroupRunningLate: boolean;
  restaurantLateAlertPrompted?: boolean;
}

export interface DestinationVenue {
  restaurantId: string;
  name: string;
  lat: number;
  lng: number;
  address: string;
  cuisine?: string;
}

export interface LiveGroupMapSnapshot {
  planId: string;
  planTitle: string;
  status: 'before_window' | 'active' | 'closed';
  message?: string;
  opensAt?: string;
  windowMinutes?: number;
  reservationTime?: string;
  windowEndsAt?: string;
  destination?: DestinationVenue;
  settings?: PlanLiveSettings;
  groupReadiness?: GroupReadiness;
  members: PlanLivePosition[];
  myPosition?: PlanLivePosition;
  myConsent?: ConsentRecord;
}

export interface RestaurantOwnerLiveSummary {
  restaurantId: string;
  planId: string;
  planTitle: string;
  reservationTime: string;
  partySize: number;
  arrivedCount: number;
  onTheWayCount: number;
  latestEtaMinutes?: number;
  expectedArrivalTime?: string;
  isLate: boolean;
}

export type SplitMode = 'equal' | 'by_items' | 'custom' | 'treat' | 'host_pays_remainder';

export interface SplitPerson {
  id: string;
  name: string;
  multiplier?: number;
  skipsAlcohol?: boolean;
  customAmount?: number;
  customPercent?: number;
  isHost?: boolean;
  isTreating?: boolean;
  upiId?: string;
  paidAmount?: number;
}

export interface SplitItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  isAlcohol?: boolean;
  assignedTo: string[];
}

export interface SplitBillConfig {
  restaurantId?: string;
  restaurantName?: string;
  people: SplitPerson[];
  mode: SplitMode;
  items?: SplitItem[];
  subtotal?: number;
  taxRate?: number;
  serviceChargeRate?: number;
  tipAmount?: number;
  tipPercent?: number;
  discountAmount?: number;
  discountPercent?: number;
  paidBy?: Array<{ personId: string; amount: number }>;
}

export interface PersonShare {
  personId: string;
  personName: string;
  itemSubtotal: number;
  discount: number;
  taxableSubtotal: number;
  tax: number;
  serviceCharge: number;
  tip: number;
  totalShare: number;
  totalSharePaise: number;
  upiLink?: string;
}

export interface SettleTransfer {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
  amountPaise: number;
  upiLink?: string;
}

export interface SplitBillResult {
  subtotal: number;
  subtotalPaise: number;
  discount: number;
  discountPaise: number;
  taxableSubtotal: number;
  taxableSubtotalPaise: number;
  tax: number;
  taxPaise: number;
  serviceCharge: number;
  serviceChargePaise: number;
  tip: number;
  tipPaise: number;
  grandTotal: number;
  grandTotalPaise: number;
  shares: PersonShare[];
  transfers: SettleTransfer[];
  roundingAdjustmentPaise: number;
}

export interface SharedSplitBillRecord {
  token: string;
  config: SplitBillConfig;
  result: SplitBillResult;
  createdAt: string;
  expiresAt: string;
}

export type VisitVerificationMethod = 'attended_reservation' | 'review' | 'geofence' | 'receipt';

export interface DiningVisit {
  id: string;
  userId: string;
  restaurantId: string;
  restaurantName: string;
  cuisine?: string;
  neighborhood?: string;
  visitedAt: string;
  method: VisitVerificationMethod;
  reservationId?: string;
  reviewId?: string;
  receiptPhotoUrl?: string;
  verified: boolean;
  createdAt: string;
}

export type BadgeCategory = 'explorer' | 'social' | 'loyalty' | 'milestone';

export interface BadgeDefinition {
  id: string;
  category: BadgeCategory;
  name: string;
  description: string;
  icon: string;
  targetCount: number;
  maxTier?: number;
}

export interface UserBadge {
  badgeId: string;
  name: string;
  description: string;
  category: BadgeCategory;
  icon: string;
  currentProgress: number;
  targetCount: number;
  isUnlocked: boolean;
  unlockedAt?: string;
  tier?: number;
}

export interface UserStreakData {
  userId: string;
  weeklyStreak: number;
  lastWeeklyStreakWeek: string;
  longestWeeklyStreak: number;
  explorerStreak: number;
  lastExplorerDate?: string;
  longestExplorerStreak: number;
  monthlyFreezesAvailable: number;
  monthlyFreezesUsedThisMonth: number;
  lastFreezeMonth: string;
  lastFreezeWeek?: string;
  daysLeftThisWeek?: number;
  hasDinedThisWeek?: boolean;
  statusMessage?: string;
}

export interface FoodPassportData {
  streak: UserStreakData;
  badges: UserBadge[];
  recentVisits: DiningVisit[];
  totalVerifiedVisits: number;
  distinctCuisinesCount: number;
  distinctNeighborhoodsCount: number;
}

export type DiningPersonalityArchetype =
  | 'The Adventurous Omnivore'
  | 'The Comfort Seeker'
  | 'The Night Owl'
  | 'The Weekend Bruncher'
  | 'The Pure-Veg Connoisseur'
  | 'The Squad Leader'
  | 'The Biryani Devotee'
  | 'The Neighborhood Regular';

export interface WrappedCardData {
  year: number;
  eligible: boolean;
  currentVisits: number;
  requiredVisits: number;
  totalMealsOut: number;
  estimatedTotalSpend: number;
  mostActiveMonth: string;
  mostActiveDayOfWeek: string;
  longestStreakWeeks: number;
  topCuisines: Array<{ cuisine: string; count: number; percentage: number }>;
  topDishes: string[];
  favoriteSpot?: {
    restaurantId: string;
    name: string;
    visitCount: number;
    superlative: string;
    photo?: string;
  };
  personality: {
    title: DiningPersonalityArchetype;
    description: string;
    icon: string;
  };
  badgesUnlockedCount: number;
  badgesUnlocked: Array<{ badgeId: string; name: string; icon: string }>;
  cityPercentileHeadline: string;
  shareToken?: string;
  isPublic: boolean;
  generatedAt: string;
}

export interface PublicWrappedReport extends Omit<WrappedCardData, 'estimatedTotalSpend'> {
  isPublicView: boolean;
}

export type LiveTravelMode = 'walk' | 'bike' | 'drive' | 'custom';

export interface LiveRestaurant {
  id: string;
  name: string;
  coordinates: { lat: number; lng: number };
  distanceMeters: number;
  distanceKm: number;
  walkingEtaMinutes: number;
  cyclingEtaMinutes: number;
  drivingEtaMinutes: number;
  openNow: boolean;
  closesAt?: string | null;
  opensAt?: string | null;
  closingSoon: boolean;
  closesInMinutes?: number | null;
  opensInMinutes?: number | null;
  rating: number;
  reviewCount: number;
  priceLevel: PriceLevel;
  priceRange: string;
  approxCostForTwo: number;
  cuisines: string[];
  dietary: DietaryOptions;
  dietaryTags: string[];
  popularDishes: MenuItem[];
  photoReference?: string;
  photos: string[];
  address: string;
  neighborhood: string;
  city: string;
  cellId: string;
  updatedAt: string;
  source: 'live' | 'catalog';
  isLiveGoogleProvider?: boolean;
  isNewNearby?: boolean;
}

export interface LiveDiscoveryConfig {
  enabled: boolean;
  listTtlSeconds: number;
  detailTtlSeconds: number;
  cellGridSizeMeters: number;
  forceCatalogueOnly: boolean;
  dailyBudgetCalls: number;
  callsToday: number;
  lastCallResetDate: string;
  alertAtBudgetPercent: number;
  costPer1kCallsUsd: number;
}

export interface LiveDiscoveryResponse {
  restaurants: LiveRestaurant[];
  cellId: string;
  travelMode: LiveTravelMode;
  effectiveRadiusKm: number;
  densityAdjustment: 'widened' | 'narrowed' | 'none';
  total: number;
  dataFreshness: string;
  isLiveProvider: boolean;
  providerName: string;
  cacheStatus: 'hit' | 'miss' | 'stale_revalidated';
  ageSeconds: number;
}







