import { Restaurant, PriceLevel, PriceRangesConfig, BudgetBasis } from '../types.js';
import { DEFAULT_PRICE_RANGES, db } from '../db.js';
import { dishService } from './dishService.js';

export interface DerivedCost {
  costPerPerson: number;
  isEstimatedPrice: boolean;
  estimatedPriceRange?: [number, number];
  typicalMealCostPerPerson?: number;
  costSource: 'dish_composite' | 'approx_cost_for_two' | 'price_level_inferred';
}

export class CostService {
  /**
   * Derive accurate cost-per-person for a restaurant using the 3-tier hierarchy:
   * 1. Dish-level typical meal composite (1 main + 1 side/drink) if available
   * 2. approxCostForTwo / 2 (rounded to nearest 10)
   * 3. Price-level inferred range (marked as approx., never showing made-up exact price)
   */
  public deriveCost(restaurant: Restaurant, customRanges?: PriceRangesConfig): DerivedCost {
    // 1. Try dish composite typical meal cost
    let dishCost: number | null = null;
    try {
      dishCost = dishService.getTypicalMealCostPerPerson(restaurant.id);
    } catch {}

    if (dishCost && dishCost > 0) {
      return {
        costPerPerson: dishCost,
        isEstimatedPrice: false,
        typicalMealCostPerPerson: dishCost,
        costSource: 'dish_composite'
      };
    }

    // 2. approxCostForTwo / 2
    if (restaurant.approxCostForTwo && restaurant.approxCostForTwo > 0) {
      const costPerPerson = Math.round((restaurant.approxCostForTwo / 2) / 10) * 10;
      return {
        costPerPerson,
        isEstimatedPrice: false,
        costSource: 'approx_cost_for_two'
      };
    }

    // 3. Inferred range from priceLevel
    const settings = db.getSettings();
    const ranges = customRanges || settings?.priceRangesConfig || DEFAULT_PRICE_RANGES;
    const level: PriceLevel = restaurant.priceLevel || 'moderate';
    const rangeConf = ranges[level] || ranges.moderate || { min: 350, max: 700, typicalCostPerPerson: 500 };

    return {
      costPerPerson: rangeConf.typicalCostPerPerson,
      isEstimatedPrice: true,
      estimatedPriceRange: [rangeConf.min, rangeConf.max],
      costSource: 'price_level_inferred'
    };
  }

  /**
   * Convert filter boundary prices from user-selected basis (perPerson | forTwo | forGroup)
   * into per-person equivalents with strict validation and clamping.
   */
  public normalizeBudgetFilter(params: {
    minPrice?: number;
    maxPrice?: number;
    basis?: BudgetBasis;
    groupSize?: number;
  }): {
    effectiveMinPerPerson?: number;
    effectiveMaxPerPerson?: number;
    groupSize: number;
    basis: BudgetBasis;
  } {
    const basis: BudgetBasis = params.basis === 'forTwo' || params.basis === 'forGroup' ? params.basis : 'perPerson';
    const groupSize = Math.max(1, Math.min(50, Number(params.groupSize) || 4));

    let min = params.minPrice !== undefined && !isNaN(params.minPrice) ? Math.max(0, Number(params.minPrice)) : undefined;
    let max = params.maxPrice !== undefined && !isNaN(params.maxPrice) ? Math.max(0, Number(params.maxPrice)) : undefined;

    if (min !== undefined && max !== undefined && max < min) {
      // Clamp max to min if reversed
      const temp = min;
      min = max;
      max = temp;
    }

    let effectiveMinPerPerson = min;
    let effectiveMaxPerPerson = max;

    if (basis === 'forTwo') {
      effectiveMinPerPerson = min !== undefined ? Math.round(min / 2) : undefined;
      effectiveMaxPerPerson = max !== undefined ? Math.round(max / 2) : undefined;
    } else if (basis === 'forGroup') {
      effectiveMinPerPerson = min !== undefined ? Math.round(min / groupSize) : undefined;
      effectiveMaxPerPerson = max !== undefined ? Math.round(max / groupSize) : undefined;
    }

    return {
      effectiveMinPerPerson,
      effectiveMaxPerPerson,
      groupSize,
      basis
    };
  }

  /**
   * Calculate Best Value score: rating weighted by cost.
   * Rewards high quality while taking affordability into account.
   */
  public computeBestValueScore(rating: number, costPerPerson: number): number {
    const safeCost = Math.max(50, costPerPerson || 300);
    const safeRating = Math.max(1, Math.min(5, rating || 3));
    return (Math.pow(safeRating, 2) * 100) / Math.sqrt(safeCost);
  }
}

export const costService = new CostService();
export const deriveCost = (restaurant: Restaurant, customRanges?: PriceRangesConfig) => costService.deriveCost(restaurant, customRanges);
export const normalizeBudgetFilter = (params: { minPrice?: number; maxPrice?: number; basis?: BudgetBasis; groupSize?: number }) => costService.normalizeBudgetFilter(params);
export const computeBestValueScore = (rating: number, costPerPerson: number) => costService.computeBestValueScore(rating, costPerPerson);
