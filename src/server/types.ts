export type { Dish, DishSearchResult } from '../types/index.js';

export interface UserSession {
  id: string; // Cryptographically secure token, e.g. s_sess_<random hex>
  userId: string;
  createdAt: string;
  expiresAt: string;
  isRevoked: boolean;
  lastActiveAt?: string;
  ip?: string;
  userAgent?: string;
  deviceType?: string;
  location?: string;
  rememberMe?: boolean;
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
  priceRange: string; // e.g., "₹ 400 - ₹ 800 for two"
  approxCostForTwo: number;
  currency: string;
  rating: number;
  reviewCount: number;
  dietary: DietaryOptions;
  ambience: string[]; // e.g., ["Rooftop", "Romantic", "Cozy", "Lively", "Family-friendly"]
  occasions: string[]; // e.g., ["Date Night", "Casual Dining", "Family Gathering", "Business Lunch"]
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
  features: string[]; // e.g. ["Outdoor Seating", "Free Wi-Fi", "Valet Parking", "Live Music", "Wheelchair Accessible"]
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
  daysOfWeek?: number[]; // 0 = Sun, 1 = Mon ...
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
  start: string; // "12:00"
  end: string;   // "15:30"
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
}

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  role?: 'guest' | 'user' | 'restaurant_owner' | 'admin';
  status?: 'active' | 'suspended';
  lastLoginAt?: string;
  preferences: UserPreferences;
  isEmailVerified?: boolean;
  emailVerificationToken?: string;
  emailVerificationExpiresAt?: string;
  passwordResetToken?: string;
  passwordResetExpiresAt?: string;
  failedLoginAttempts?: number;
  lockedUntil?: string;
  googleId?: string;
  claimedRestaurantId?: string;
  managedRestaurantIds?: string[];
  twoFactorEnabled?: boolean;
  twoFactorSecret?: string;
  knownDevices?: string[];
}

export interface SearchQueryFilters {
  query?: string;
  latitude?: number;
  longitude?: number;
  radiusKm?: number;
  cuisines?: string[];
  priceLevels?: PriceLevel[];
  dietary?: Array<keyof DietaryOptions>;
  minRating?: number;
  openNow?: boolean;
  ambience?: string[];
  occasions?: string[];
  sortBy?: 'recommended' | 'distance' | 'rating' | 'cost_asc' | 'cost_desc' | 'best_value';
  minPrice?: number;
  maxPrice?: number;
  basis?: BudgetBasis;
  groupSize?: number;
  page?: number;
  limit?: number;
}

export interface ScoredRestaurant extends Restaurant {
  scoreBreakdown: {
    totalScore: number; // 0 to 100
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
  mandatoryConstraintSatisfactionRate: number; // e.g. 1.0 (100%)
  unsupportedClaimRate: number; // 0.0 (0% hallucination)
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
export interface PriceRangeConfig {
  min: number;
  max: number;
  typicalCostPerPerson: number;
}

export type PriceRangesConfig = Record<PriceLevel, PriceRangeConfig>;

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

export interface ApplicationSettings {
  maintenanceMode: boolean;
  defaultSearchRadius: number; // in km
  priceRangesConfig?: PriceRangesConfig;
  liveDiscoveryConfig?: LiveDiscoveryConfig;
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
  | 'live_group_map'
  | 'closing_soon';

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

export type {
  LiveShareMode,
  TravelMode,
  MemberLiveStatus,
  StartWhenMovingConfig,
  ConsentRecord,
  PlanLivePosition,
  PlanLiveSettings,
  GroupReadiness,
  DestinationVenue,
  LiveGroupMapSnapshot,
  RestaurantOwnerLiveSummary
} from '../types/index.js';




