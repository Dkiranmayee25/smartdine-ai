import { DietaryOptions, PriceLevel } from '../types.js';

export interface ValidatedRAGPreferences {
  location?: string;
  locationMissing?: boolean;
  promptQuestion?: string;
  cuisine?: string[];
  budget?: PriceLevel[];
  budgetAmount?: number;
  budgetUnspecified?: boolean;
  minRating?: number;
  dietary?: Array<keyof DietaryOptions>;
  ambience?: string[];
  maxDistanceKm?: number;
}

export interface RAGValidationResult {
  isValid: boolean;
  error?: string;
  field?: string;
  preferences?: ValidatedRAGPreferences;
}

/**
 * Validates RAG preferences and queries prior to retrieval and generation.
 * Adapted from reference implementation (backend/validation.py).
 */
export function validateRAGQuery(
  rawQuery: unknown
): { isValid: boolean; error?: string; cleanedQuery: string } {
  if (rawQuery === undefined || rawQuery === null) {
    return { isValid: false, error: 'Query cannot be empty.', cleanedQuery: '' };
  }
  const q = String(rawQuery).trim();
  if (q.length === 0) {
    return { isValid: false, error: 'Query cannot be empty.', cleanedQuery: '' };
  }
  if (q.length > 500) {
    return {
      isValid: false,
      error: 'Query exceeds maximum allowed length of 500 characters.',
      cleanedQuery: q.slice(0, 500)
    };
  }
  return { isValid: true, cleanedQuery: q };
}

/**
 * Validates explicit RAG preference payload before pipeline execution.
 */
export function validateRAGPreferencesPayload(
  payload: Record<string, unknown>
): RAGValidationResult {
  // Budget validation
  let budgetAmount: number | undefined = undefined;
  let budgetUnspecified = false;

  if (payload.budgetAmount !== undefined && payload.budgetAmount !== null) {
    const num = Number(payload.budgetAmount);
    if (isNaN(num) || num <= 0) {
      return {
        isValid: false,
        error: 'Budget must be a positive amount per person.',
        field: 'budget'
      };
    }
    if (num > 50000) {
      return {
        isValid: false,
        error: 'Please enter a realistic dining budget per person (up to ₹50,000).',
        field: 'budget'
      };
    }
    budgetAmount = num;
  } else if (payload.budget === undefined && payload.priceLevels === undefined) {
    budgetUnspecified = true;
  }

  // Rating validation
  let minRating: number | undefined = undefined;
  if (payload.minRating !== undefined && payload.minRating !== null) {
    const r = Number(payload.minRating);
    if (isNaN(r) || r < 0 || r > 5.0) {
      return {
        isValid: false,
        error: 'Minimum rating must be between 0.0 and 5.0.',
        field: 'minRating'
      };
    }
    minRating = r;
  }

  // Location validation: check if explicitly marked as requiring location
  const location = typeof payload.location === 'string' ? payload.location.trim() : undefined;

  return {
    isValid: true,
    preferences: {
      location,
      locationMissing: !location,
      promptQuestion: !location ? "Where would you like to dine?" : undefined,
      budgetAmount,
      budgetUnspecified,
      minRating
    }
  };
}
