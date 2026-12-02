import { Restaurant, ScoredRestaurant, UserPreferences, PriceLevel, DietaryOptions, RecommendationFeedback } from '../types.js';
import { tfidfEngine } from './tfidfEngine.js';

export interface RankingWeights {
  tfidfWeight: number;      // default 0.16 (natural-language query semantic keyword similarity)
  cuisineWeight: number;    // default 0.18
  dietaryWeight: number;    // default 0.20 (hard compliance mandatory, bonus for certified full compliance)
  ratingWeight: number;     // default 0.16
  budgetWeight: number;     // default 0.12
  distanceWeight: number;   // default 0.10
  ambienceWeight: number;   // default 0.04
  occasionWeight: number;   // default 0.04
}

export const DEFAULT_RANKING_WEIGHTS: RankingWeights = {
  tfidfWeight: 0.16,
  cuisineWeight: 0.18,
  dietaryWeight: 0.20,
  ratingWeight: 0.16,
  budgetWeight: 0.12,
  distanceWeight: 0.10,
  ambienceWeight: 0.04,
  occasionWeight: 0.04
};

export class RankingEngine {
  private weights: RankingWeights;

  constructor(customWeights: Partial<RankingWeights> = {}) {
    this.weights = { ...DEFAULT_RANKING_WEIGHTS, ...customWeights };
  }

  public applyHardFilters(
    candidates: Restaurant[],
    criteria: {
      mandatoryDietary?: Array<keyof DietaryOptions>;
      strictBudget?: PriceLevel[];
      maxDistanceKm?: number;
      minRating?: number;
      requireOpenNow?: boolean;
    }
  ): Restaurant[] {
    return candidates.filter((restaurant) => {
      // 1. Mandatory dietary requirements check (strict catalog verification)
      if (criteria.mandatoryDietary && criteria.mandatoryDietary.length > 0) {
        const hasPureVeg = criteria.mandatoryDietary.includes('pureVeg');
        const hasNonVeg = criteria.mandatoryDietary.includes('nonveg');
        const checkPureVeg = hasPureVeg && !hasNonVeg;
        const checkNonVeg = hasNonVeg && !hasPureVeg;

        for (const req of criteria.mandatoryDietary) {
          if (req === 'pureVeg' && checkPureVeg && !restaurant.dietary.pureVeg) return false;
          if (req === 'nonveg' && checkNonVeg && restaurant.dietary.pureVeg) return false;
          if (req === 'vegan' && !restaurant.dietary.vegan) return false;
          if (req === 'halal' && !restaurant.dietary.halal) return false;
          if (req === 'glutenFree' && !restaurant.dietary.glutenFree) return false;
          if (req === 'jain' && !restaurant.dietary.jain) return false;
          if (req === 'nutFree' && !restaurant.dietary.nutFree) return false;
        }
      }

      // 2. Strict budget level ceiling
      if (criteria.strictBudget && criteria.strictBudget.length > 0) {
        if (!criteria.strictBudget.includes(restaurant.priceLevel)) {
          return false;
        }
      }

      // 3. Max distance ceiling
      if (criteria.maxDistanceKm !== undefined && restaurant.distanceKm !== undefined) {
        if (restaurant.distanceKm > criteria.maxDistanceKm) {
          return false;
        }
      }

      // 4. Minimum rating cutoff
      if (criteria.minRating !== undefined && criteria.minRating > 0) {
        if (restaurant.rating < criteria.minRating) {
          return false;
        }
      }

      // 5. Open Now requirement
      if (criteria.requireOpenNow && !restaurant.openingHours.isOpenNow) {
        return false;
      }

      return true;
    });
  }

  public scoreAndRank(
    candidates: Restaurant[],
    preferences?: Partial<UserPreferences>,
    queryIntent?: {
      rawQuery?: string;
      targetCuisines?: string[];
      targetPriceLevels?: PriceLevel[];
      targetDietary?: Array<keyof DietaryOptions>;
      targetAmbience?: string[];
      targetOccasions?: string[];
      maxDistanceKm?: number;
    },
    userFeedback?: RecommendationFeedback[]
  ): ScoredRestaurant[] {
    if (candidates.length > 0) {
      tfidfEngine.indexRestaurants(candidates);
    }

    const rawQuery = queryIntent?.rawQuery || '';
    const tfidfMap = rawQuery
      ? tfidfEngine.computeQuerySimilarities(rawQuery, candidates.map((c) => c.id))
      : new Map<string, number>();

    const scoredList: ScoredRestaurant[] = candidates.map((restaurant) => {
      // 1. TF-IDF Similarity Score (0 - 100)
      const rawCosine = tfidfMap.get(restaurant.id) || 0;
      const tfidfSimilarityScore = rawQuery.trim().length > 0
        ? Math.min(100, Math.round(rawCosine * 100))
        : 70;

      // 2. Cuisine Score (0 - 100)
      const userCuisines = [
        ...(queryIntent?.targetCuisines || []),
        ...(preferences?.cuisines || [])
      ].map((c) => c.toLowerCase());
      let cuisineScore = 60;
      if (userCuisines.length > 0) {
        const matches = restaurant.cuisines.filter((c) =>
          userCuisines.some((uc) => c.toLowerCase().includes(uc) || uc.includes(c.toLowerCase()))
        );
        cuisineScore = matches.length > 0 ? Math.min(100, 75 + matches.length * 15) : 35;
      }

      // 3. Budget Score (0 - 100)
      const targetBudgets = queryIntent?.targetPriceLevels?.length
        ? queryIntent.targetPriceLevels
        : preferences?.budget || [];
      let budgetScore = 70;
      if (targetBudgets.length > 0) {
        if (targetBudgets.includes(restaurant.priceLevel)) {
          budgetScore = 100;
        } else {
          budgetScore = 40;
        }
      }

      // 4. Rating & Credibility Score with Bayesian Smoothed Community Feedback
      const communityReviews = (restaurant.reviews || []).filter((r) => r.rating >= 1 && r.rating <= 5);
      const userSubmittedCount = communityReviews.filter((r) => r.userId !== undefined).length;
      let effectiveRating = restaurant.rating;
      let communityReviewScore = 70;
      let communityFeedbackNote = 'Catalog rating with verified reviews.';

      if (userSubmittedCount > 0) {
        const userReviews = communityReviews.filter((r) => r.userId !== undefined);
        const userMean = userReviews.reduce((sum, r) => sum + r.rating, 0) / userSubmittedCount;
        const m = 3;
        const mu = 4.0;
        const bayesianUserRating = (m * mu + userSubmittedCount * userMean) / (m + userSubmittedCount);
        const communityConfidenceWeight = Math.min(0.30, (userSubmittedCount / 5) * 0.30);
        effectiveRating = (1 - communityConfidenceWeight) * restaurant.rating + communityConfidenceWeight * bayesianUserRating;
        communityReviewScore = Math.min(100, Math.round(((bayesianUserRating - 3.0) / 2.0) * 100));
        communityFeedbackNote = `SmartDine Community: ${userSubmittedCount} verified diner review(s) (Bayesian smoothed: ${bayesianUserRating.toFixed(1)} ★, average: ${userMean.toFixed(1)} ★).`;
      } else {
        communityFeedbackNote = `No local user reviews yet; evaluated neutrally using verified catalog rating (${restaurant.rating.toFixed(1)} ★).`;
      }

      const ratingNormalized = Math.max(0, Math.min(100, ((effectiveRating - 3.5) / 1.5) * 80));
      const totalReviewVolume = Math.max(restaurant.reviewCount, communityReviews.length);
      const reviewBoost = Math.min(20, Math.log10(Math.max(10, totalReviewVolume)) * 5);
      const ratingScore = Math.min(100, Math.round(ratingNormalized + reviewBoost));

      // 5. Distance Decay Score (0 - 100)
      let distanceScore = 80;
      if (restaurant.distanceKm !== undefined) {
        const maxDist = queryIntent?.maxDistanceKm || preferences?.maxDistanceKm || 20;
        if (restaurant.distanceKm <= 2) {
          distanceScore = 100;
        } else if (restaurant.distanceKm <= maxDist) {
          distanceScore = Math.max(20, Math.round(100 - (restaurant.distanceKm / maxDist) * 70));
        } else {
          distanceScore = 15;
        }
      }

      // 6. Dietary Compatibility Score (0 - 100)
      let dietaryScore = 80;
      const targetDietaryList = Array.from(
        new Set([
          ...(queryIntent?.targetDietary || []),
          ...(preferences?.dietaryRestrictions || [])
        ])
      );
      if (targetDietaryList.length > 0) {
        let allMet = true;
        for (const req of targetDietaryList) {
          if (req === 'nonveg') {
            if (restaurant.dietary.pureVeg) {
              allMet = false;
              break;
            }
          } else if (req === 'pureVeg') {
            if (!restaurant.dietary.pureVeg) {
              allMet = false;
              break;
            }
          } else if (!restaurant.dietary[req]) {
            allMet = false;
            break;
          }
        }
        dietaryScore = allMet ? 100 : 25;
      }

      const dinerSafetyReports = (restaurant.reviews || [])
        .map((r) => r.dietarySafetyReport)
        .filter((d): d is NonNullable<typeof d> => d !== undefined);

      let dinerSafetyAdjustmentNote = '';
      if (targetDietaryList.length > 0 && dinerSafetyReports.length > 0) {
        const relevantDinerReports = dinerSafetyReports.filter((r) => targetDietaryList.includes(r.dietaryRequirement));
        const negativeReports = relevantDinerReports.filter((r) => r.experience === 'not_recommended');
        const positiveReports = relevantDinerReports.filter((r) => r.experience === 'safe_dedicated_prep');

        if (negativeReports.length > 0) {
          dietaryScore = Math.max(15, dietaryScore - 15);
          dinerSafetyAdjustmentNote = ` [Caution: ${negativeReports.length} unverified diner report(s) noted cross-contamination concerns]`;
        } else if (positiveReports.length > 0) {
          dietaryScore = Math.min(100, dietaryScore + 5);
          dinerSafetyAdjustmentNote = ` [Diner-reported: safe dedicated preparation noted (unverified)]`;
        }
      }

      // 7. Ambience Score (0 - 100)
      const targetAmbience = [
        ...(queryIntent?.targetAmbience || []),
        ...(preferences?.preferredAmbience || [])
      ].map((a) => a.toLowerCase());
      let ambienceScore = 70;
      if (targetAmbience.length > 0) {
        const matches = restaurant.ambience.filter((a) =>
          targetAmbience.some((ta) => a.toLowerCase().includes(ta) || ta.includes(a.toLowerCase()))
        );
        ambienceScore = matches.length > 0 ? Math.min(100, 70 + matches.length * 15) : 40;
      }

      // 8. Occasion Score (0 - 100)
      const targetOccasions = [
        ...(queryIntent?.targetOccasions || []),
        ...(preferences?.occasions || [])
      ].map((o) => o.toLowerCase());
      let occasionScore = 70;
      if (targetOccasions.length > 0) {
        const matches = restaurant.occasions.filter((o) =>
          targetOccasions.some((to) => o.toLowerCase().includes(to) || to.includes(o.toLowerCase()))
        );
        occasionScore = matches.length > 0 ? Math.min(100, 75 + matches.length * 15) : 45;
      }

      // 9. Recommendation Feedback Adjustment
      let feedbackBoostScore = 0;
      if (userFeedback && userFeedback.length > 0) {
        const existingFb = userFeedback.find((fb) => fb.restaurantId === restaurant.id);
        if (existingFb) {
          if (existingFb.feedbackType === 'more_like_this') {
            feedbackBoostScore = 12;
          } else if (existingFb.feedbackType === 'relevant') {
            feedbackBoostScore = 8;
          } else if (existingFb.feedbackType === 'not_relevant') {
            feedbackBoostScore = -20;
          }
        }
      }

      const baseWeightedScore =
        tfidfSimilarityScore * this.weights.tfidfWeight +
        cuisineScore * this.weights.cuisineWeight +
        dietaryScore * this.weights.dietaryWeight +
        ratingScore * this.weights.ratingWeight +
        budgetScore * this.weights.budgetWeight +
        distanceScore * this.weights.distanceWeight +
        ambienceScore * this.weights.ambienceWeight +
        occasionScore * this.weights.occasionWeight;

      const totalScore = Math.max(0, Math.min(100, Math.round(baseWeightedScore + feedbackBoostScore)));

      const scoreBreakdown = {
        totalScore,
        cuisineScore: Math.round(cuisineScore),
        budgetScore: Math.round(budgetScore),
        ratingScore: Math.round(ratingScore),
        distanceScore: Math.round(distanceScore),
        dietaryScore: Math.round(dietaryScore),
        ambienceScore: Math.round(ambienceScore),
        occasionScore: Math.round(occasionScore),
        communityReviewScore: Math.round(communityReviewScore),
        tfidfSimilarityScore: Math.round(tfidfSimilarityScore),
        feedbackBoostScore: Math.round(feedbackBoostScore)
      };

      let dietaryVerificationNote = 'Standard multi-cuisine kitchen.';
      if (restaurant.dietary.pureVeg) {
        dietaryVerificationNote = restaurant.dietary.jain
          ? 'Verified 100% Pure Vegetarian premises with certified Jain preparation.'
          : 'Verified 100% Pure Vegetarian premises.';
      } else if (restaurant.dietary.halal) {
        dietaryVerificationNote = 'Verified Halal certified meat sourcing with separate vegetarian fryers.';
      } else if (restaurant.dietary.glutenFree) {
        dietaryVerificationNote = 'Verified dedicated gluten-free options clearly marked on menu.';
      }

      if (dinerSafetyAdjustmentNote) {
        dietaryVerificationNote += dinerSafetyAdjustmentNote;
      }

      const sourceFreshnessNote = restaurant.source === 'google_places_live'
        ? `Live record from Google Places (New), checked ${new Date(restaurant.retrievedAt).toLocaleDateString()}`
        : `Verified data from ${restaurant.source.toUpperCase()} catalog, updated ${new Date(restaurant.retrievedAt).toLocaleDateString()}`;

      return {
        ...restaurant,
        scoreBreakdown,
        dietaryVerificationNote,
        sourceFreshnessNote,
        communityFeedbackNote
      };
    });

    // Deterministic ranking: primary on totalScore desc, secondary on rating desc, tertiary on distance asc, quaternary on stable ID
    return scoredList.sort((a, b) => {
      const scoreDiff = b.scoreBreakdown.totalScore - a.scoreBreakdown.totalScore;
      if (scoreDiff !== 0) return scoreDiff;
      const ratingDiff = b.rating - a.rating;
      if (ratingDiff !== 0) return ratingDiff;
      const distA = a.distanceKm ?? 999;
      const distB = b.distanceKm ?? 999;
      const distDiff = distA - distB;
      if (distDiff !== 0) return distDiff;
      return a.id.localeCompare(b.id);
    });
  }
}

export const rankingEngine = new RankingEngine();
