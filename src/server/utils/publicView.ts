import { Request } from 'express';
import {
  Restaurant,
  ScoredRestaurant,
  RAGRecommendationResult,
  ConversationalChatResponse
} from '../types.js';

/**
 * Checks whether the caller is authenticated as an admin and explicitly requested debug view (?debug=1).
 */
export function isCallerAdminDebug(req: Request): boolean {
  const user = (req as any).user;
  const isDebug = req.query.debug === '1' || req.headers['x-smartdine-debug'] === '1';
  return Boolean(user && user.role === 'admin' && isDebug);
}

/**
 * Sanitizes a single restaurant record for public consumers, stripping internals:
 * source, confidenceScore, providerId, retrievedAt, lastCheckedAt, scoreBreakdown,
 * dietaryVerificationNote, sourceFreshnessNote, communityFeedbackNote.
 */
export function sanitizeRestaurant(
  restaurant: Restaurant | ScoredRestaurant,
  isAdminDebug = false
): Partial<Restaurant | ScoredRestaurant> {
  if (isAdminDebug) {
    return restaurant;
  }

  const clone = { ...restaurant } as any;

  delete clone.confidenceScore;
  delete clone.providerId;
  delete clone.retrievedAt;
  delete clone.lastCheckedAt;
  delete clone.scoreBreakdown;
  delete clone.dietaryVerificationNote;
  delete clone.sourceFreshnessNote;
  delete clone.communityFeedbackNote;

  return clone;
}

/**
 * Sanitizes an array of restaurant records for public consumers.
 */
export function sanitizeRestaurants(
  restaurants: Array<Restaurant | ScoredRestaurant>,
  isAdminDebug = false
): Array<Partial<Restaurant | ScoredRestaurant>> {
  if (isAdminDebug) return restaurants;
  return restaurants.map((r) => sanitizeRestaurant(r, false));
}

/**
 * Sanitizes RAG recommendation results for public consumers, stripping:
 * stagesTrace, pipelineMetadata, retrievedCandidateCount, filteredCandidateCount,
 * raw model names, and unverified internal proof structures.
 */
export function sanitizeRAGResult(
  result: RAGRecommendationResult,
  isAdminDebug = false
): Partial<RAGRecommendationResult> {
  if (isAdminDebug) return result;

  const clone = { ...result } as any;
  delete clone.stagesTrace;
  delete clone.pipelineMetadata;
  delete clone.retrievedCandidateCount;
  delete clone.filteredCandidateCount;

  if (clone.recommendations && Array.isArray(clone.recommendations)) {
    clone.recommendations = sanitizeRestaurants(clone.recommendations, false);
  }

  if (clone.aiSynthesis) {
    clone.aiSynthesis = {
      headline: clone.aiSynthesis.headline,
      overallSummary: clone.aiSynthesis.overallSummary,
      keyTradeoffs: clone.aiSynthesis.keyTradeoffs,
      dietaryAssurance: clone.aiSynthesis.dietaryAssurance,
      groundingProof: (clone.aiSynthesis.groundingProof || []).map((proof: any) => ({
        restaurantId: proof.restaurantId,
        restaurantName: proof.restaurantName,
        evidencePoints: proof.evidencePoints || []
      }))
    };
  }

  return clone;
}

/**
 * Sanitizes conversational chat responses for public consumers, stripping
 * internal timing, candidate count diagnostics, and internal model names.
 */
export function sanitizeChatResponse(
  chatRes: ConversationalChatResponse,
  isAdminDebug = false
): Partial<ConversationalChatResponse> {
  if (isAdminDebug) return chatRes;

  const clone = { ...chatRes } as any;

  if (clone.recommendations && Array.isArray(clone.recommendations)) {
    clone.recommendations = sanitizeRestaurants(clone.recommendations, false);
  }

  if (clone.metadata) {
    clone.metadata = {
      retrievedCount: clone.metadata.retrievedCount,
      filteredCount: clone.metadata.filteredCount,
      executionTimeMs: undefined,
      usedLLM: undefined,
      geminiModelUsed: undefined,
      isFallback: undefined
    };
  }

  return clone;
}

/**
 * Maps technical 12-stage internal events into friendly consumer progress descriptions.
 */
export function mapStageEventToUserProgress(event: any): { stageNumber: number; message: string; status: string } {
  const friendlyMap: Record<string, string> = {
    QUERY_RECEIVED: "Understanding what you're craving...",
    VOICE_TRANSCRIPT_CONFIRMED: 'Confirming your search...',
    CONSTRAINT_EXTRACTION: 'Checking your dietary and budget preferences...',
    LOCATION_RESOLUTION: 'Finding places near your location...',
    RESTAURANT_RETRIEVAL: 'Scanning the best nearby dining spots...',
    HARD_FILTERING: 'Filtering for verified dietary and price options...',
    TF_IDF_RANKING: 'Ranking the top matches for you...',
    PERSONALIZATION_FEEDBACK: 'Tailoring recommendations to your taste...',
    EVIDENCE_PREPARATION: 'Reviewing popular dishes and menus...',
    GEMINI_SYNTHESIS: 'Crafting personalized dining suggestions...',
    VALIDATION_AUDIT: 'Double-checking restaurant details...',
    RECOMMENDATIONS_READY: 'Ready! Here are your recommendations.'
  };

  return {
    stageNumber: event.stageNumber || 1,
    message: friendlyMap[event.stage] || 'Looking for great places to eat...',
    status: event.status === 'completed' || event.status === 'ready' ? 'completed' : 'running'
  };
}

/**
 * Logs technical error server-side and returns a safe, friendly user-facing error message.
 */
export function toFriendlyErrorMessage(
  err: unknown,
  userFacingFallback = "We couldn't load recommendations right now. Please try again."
): string {
  console.error('[SmartDine Server Error]', err);
  return userFacingFallback;
}
