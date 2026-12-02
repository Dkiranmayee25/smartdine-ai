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
  source: 'live' | 'sample' | 'cached' | 'google_places_live' | 'demo';
  retrievedAt: string;
  lastCheckedAt?: string;
  confidenceScore: number;
  providerId?: string;
  googleMapsUri?: string;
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
}

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
  preferences: UserPreferences;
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
  sortBy?: 'recommended' | 'distance' | 'rating' | 'cost_asc' | 'cost_desc';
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
  status: 'confirmed' | 'waitlist';
  bookedAt: string;
  tableNumber: string;
  instructions: string;
}

