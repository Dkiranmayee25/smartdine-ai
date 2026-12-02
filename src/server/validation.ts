import { PriceLevel, DietaryOptions } from './types.js';

export interface ValidationSuccess<T> {
  isValid: true;
  value: T;
}

export interface ValidationFailure {
  isValid: false;
  error: string;
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;

export const VALID_PRICE_LEVELS: PriceLevel[] = ['budget', 'moderate', 'expensive', 'luxury'];
export const VALID_DIETARY_OPTIONS: Array<keyof DietaryOptions> = [
  'pureVeg',
  'vegan',
  'halal',
  'glutenFree',
  'jain',
  'nutFree',
  'nonveg'
];
export const VALID_SORT_OPTIONS = ['recommended', 'distance', 'rating', 'cost_asc', 'cost_desc'] as const;

/**
 * Validates optional or required geographical coordinates.
 */
export function validateCoordinatesInput(
  latRaw: unknown,
  lngRaw: unknown,
  required: boolean = false
): ValidationResult<{ lat?: number; lng?: number }> {
  const isLatEmpty = latRaw === undefined || latRaw === null || (typeof latRaw === 'string' && latRaw.trim() === '');
  const isLngEmpty = lngRaw === undefined || lngRaw === null || (typeof lngRaw === 'string' && lngRaw.trim() === '');

  if (isLatEmpty && isLngEmpty) {
    if (required) {
      return { isValid: false, error: 'Both latitude (lat) and longitude (lng) are required.' };
    }
    return { isValid: true, value: {} };
  }

  if (isLatEmpty !== isLngEmpty) {
    return {
      isValid: false,
      error: 'Both latitude and longitude must be provided together. Received incomplete coordinates.'
    };
  }

  const lat = typeof latRaw === 'number' ? latRaw : parseFloat(String(latRaw));
  const lng = typeof lngRaw === 'number' ? lngRaw : parseFloat(String(lngRaw));

  if (!Number.isFinite(lat) || isNaN(lat)) {
    return { isValid: false, error: 'Latitude must be a valid, finite decimal number.' };
  }
  if (!Number.isFinite(lng) || isNaN(lng)) {
    return { isValid: false, error: 'Longitude must be a valid, finite decimal number.' };
  }
  if (lat < -90 || lat > 90) {
    return { isValid: false, error: `Latitude must be between -90 and 90 degrees. Received: ${lat}` };
  }
  if (lng < -180 || lng > 180) {
    return { isValid: false, error: `Longitude must be between -180 and 180 degrees. Received: ${lng}` };
  }

  return { isValid: true, value: { lat, lng } };
}

/**
 * Validates search radius in kilometers (0.5km to 50km).
 */
export function validateRadiusInput(
  radiusRaw: unknown,
  defaultVal: number = 25,
  minKm: number = 0.5,
  maxKm: number = 50
): ValidationResult<number> {
  if (radiusRaw === undefined || radiusRaw === null || (typeof radiusRaw === 'string' && radiusRaw.trim() === '')) {
    return { isValid: true, value: defaultVal };
  }

  const radius = typeof radiusRaw === 'number' ? radiusRaw : parseFloat(String(radiusRaw));
  if (!Number.isFinite(radius) || isNaN(radius)) {
    return { isValid: false, error: 'Radius must be a valid finite number.' };
  }
  if (radius < minKm || radius > maxKm) {
    return {
      isValid: false,
      error: `Radius must be between ${minKm} km and ${maxKm} km. Received: ${radius}`
    };
  }

  return { isValid: true, value: radius };
}

/**
 * Validates minimum rating (0 to 5).
 */
export function validateMinRatingInput(minRatingRaw: unknown): ValidationResult<number | undefined> {
  if (minRatingRaw === undefined || minRatingRaw === null || (typeof minRatingRaw === 'string' && minRatingRaw.trim() === '')) {
    return { isValid: true, value: undefined };
  }

  const rating = typeof minRatingRaw === 'number' ? minRatingRaw : parseFloat(String(minRatingRaw));
  if (!Number.isFinite(rating) || isNaN(rating)) {
    return { isValid: false, error: 'Minimum rating must be a valid number between 0 and 5.' };
  }
  if (rating < 0 || rating > 5) {
    return { isValid: false, error: `Minimum rating must be between 0.0 and 5.0. Received: ${rating}` };
  }

  return { isValid: true, value: rating };
}

/**
 * Validates price level array or comma-separated string.
 */
export function validatePriceLevelsInput(pricesRaw: unknown): ValidationResult<PriceLevel[] | undefined> {
  if (pricesRaw === undefined || pricesRaw === null || (typeof pricesRaw === 'string' && pricesRaw.trim() === '')) {
    return { isValid: true, value: undefined };
  }

  let candidates: string[] = [];
  if (Array.isArray(pricesRaw)) {
    candidates = pricesRaw.map(String).map((s) => s.trim()).filter(Boolean);
  } else if (typeof pricesRaw === 'string') {
    candidates = pricesRaw.split(',').map((s) => s.trim()).filter(Boolean);
  } else {
    return { isValid: false, error: 'Price levels must be an array or comma-separated string.' };
  }

  if (candidates.length === 0) {
    return { isValid: true, value: undefined };
  }

  const invalid = candidates.filter((c) => !VALID_PRICE_LEVELS.includes(c as PriceLevel));
  if (invalid.length > 0) {
    return {
      isValid: false,
      error: `Invalid price level(s): [${invalid.join(', ')}]. Allowed values: [${VALID_PRICE_LEVELS.join(', ')}].`
    };
  }

  return { isValid: true, value: candidates as PriceLevel[] };
}

/**
 * Validates dietary filters array or comma-separated string.
 */
export function validateDietaryInput(
  dietaryRaw: unknown
): ValidationResult<Array<keyof DietaryOptions> | undefined> {
  if (dietaryRaw === undefined || dietaryRaw === null || (typeof dietaryRaw === 'string' && dietaryRaw.trim() === '')) {
    return { isValid: true, value: undefined };
  }

  let candidates: string[] = [];
  if (Array.isArray(dietaryRaw)) {
    candidates = dietaryRaw.map(String).map((s) => s.trim()).filter(Boolean);
  } else if (typeof dietaryRaw === 'string') {
    candidates = dietaryRaw.split(',').map((s) => s.trim()).filter(Boolean);
  } else {
    return { isValid: false, error: 'Dietary filter must be an array or comma-separated string.' };
  }

  if (candidates.length === 0) {
    return { isValid: true, value: undefined };
  }

  const invalid = candidates.filter((c) => !VALID_DIETARY_OPTIONS.includes(c as keyof DietaryOptions));
  if (invalid.length > 0) {
    return {
      isValid: false,
      error: `Invalid dietary filter(s): [${invalid.join(', ')}]. Allowed values: [${VALID_DIETARY_OPTIONS.join(', ')}].`
    };
  }

  return { isValid: true, value: candidates as Array<keyof DietaryOptions> };
}

/**
 * Validates pagination parameters (page >= 1, 1 <= limit <= 100).
 */
export function validatePaginationInput(
  pageRaw: unknown,
  limitRaw: unknown
): ValidationResult<{ page: number; limit: number }> {
  let page = 1;
  let limit = 20;

  if (pageRaw !== undefined && pageRaw !== null && (typeof pageRaw !== 'string' || pageRaw.trim() !== '')) {
    const parsedPage = typeof pageRaw === 'number' ? pageRaw : Number(pageRaw);
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      return { isValid: false, error: 'Page parameter must be an integer greater than or equal to 1.' };
    }
    page = parsedPage;
  }

  if (limitRaw !== undefined && limitRaw !== null && (typeof limitRaw !== 'string' || limitRaw.trim() !== '')) {
    const parsedLimit = typeof limitRaw === 'number' ? limitRaw : Number(limitRaw);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      return {
        isValid: false,
        error: 'Limit parameter must be an integer between 1 and 100 to prevent resource exhaustion.'
      };
    }
    limit = parsedLimit;
  }

  return { isValid: true, value: { page, limit } };
}

/**
 * Validates RAG topK parameter (integer between 1 and 20).
 */
export function validateTopKInput(topKRaw: unknown, defaultVal: number = 4): ValidationResult<number> {
  if (topKRaw === undefined || topKRaw === null || (typeof topKRaw === 'string' && topKRaw.trim() === '')) {
    return { isValid: true, value: defaultVal };
  }

  const parsed = typeof topKRaw === 'number' ? topKRaw : Number(topKRaw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 20) {
    return { isValid: false, error: 'topK parameter must be an integer between 1 and 20.' };
  }

  return { isValid: true, value: parsed };
}

/**
 * Validates voice confidence score (float 0.0 to 1.0).
 */
export function validateVoiceConfidenceInput(
  confRaw: unknown
): ValidationResult<number | undefined> {
  if (confRaw === undefined || confRaw === null) {
    return { isValid: true, value: undefined };
  }

  const parsed = typeof confRaw === 'number' ? confRaw : parseFloat(String(confRaw));
  if (!Number.isFinite(parsed) || parsed < 0.0 || parsed > 1.0) {
    return { isValid: false, error: 'voiceConfidence must be a number between 0.0 and 1.0.' };
  }

  return { isValid: true, value: parsed };
}

/**
 * Validates search query strings to prevent excessive memory/DoS payload abuse.
 */
export function validateSearchQueryInput(
  queryRaw: unknown,
  maxLength: number = 300
): ValidationResult<string | undefined> {
  if (queryRaw === undefined || queryRaw === null) {
    return { isValid: true, value: undefined };
  }

  if (typeof queryRaw !== 'string') {
    return { isValid: false, error: 'Search query must be a string.' };
  }

  const trimmed = queryRaw.trim();
  if (trimmed.length > maxLength) {
    return { isValid: false, error: `Search query length cannot exceed ${maxLength} characters.` };
  }

  return { isValid: true, value: trimmed };
}

/**
 * Validates sortBy parameters.
 */
export function validateSortByInput(
  sortByRaw: unknown,
  allowed: readonly string[] = VALID_SORT_OPTIONS
): ValidationResult<string> {
  if (!sortByRaw || (typeof sortByRaw === 'string' && sortByRaw.trim() === '')) {
    return { isValid: true, value: allowed[0] };
  }

  if (typeof sortByRaw !== 'string' || !allowed.includes(sortByRaw as any)) {
    return {
      isValid: false,
      error: `Invalid sortBy option "${sortByRaw}". Allowed: [${allowed.join(', ')}].`
    };
  }

  return { isValid: true, value: sortByRaw };
}

/**
 * Lightweight content-safety check for owner-written text:
 * detects hate, harassment, slurs, and credit card / sensitive number leakage.
 */
export function checkContentSafety(text: string): { safe: boolean; reason?: string } {
  if (!text || typeof text !== 'string') return { safe: true };
  const lower = text.toLowerCase();

  // Obvious abusive / harassment terms
  const blockedTerms = ['hate', 'kill', 'terrorist', 'slur', 'harass', 'scam', 'fraud', 'abusive'];
  for (const term of blockedTerms) {
    const regex = new RegExp(`\\b${term}\\b`, 'i');
    if (regex.test(lower)) {
      return { safe: false, reason: 'Content violates community guidelines (prohibited language).' };
    }
  }

  // Credit card pattern
  const ccPattern = /\b(?:\d{4}[-\s]?){3}\d{4}\b/;
  if (ccPattern.test(text)) {
    return { safe: false, reason: 'Content contains potential financial details.' };
  }

  return { safe: true };
}
