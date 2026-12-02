import { Restaurant } from '../types.js';

/**
 * Guardrails and Responsible AI Module for SmartDine AI.
 * Adapted from reference implementation (backend/guardrails.py).
 * Enforces freshness checks, anti-hallucination verification, unsupported claim filtering, and evidence validation.
 */

export const BANNED_UNSUPPORTED_CLAIMS = [
  'guaranteed table',
  'guaranteed price',
  'guaranteed reservation',
  'definitely open',
  'best restaurant',
  '100% accurate',
  'supercharge',
  'cheapest in town'
];

/**
 * Evaluates source freshness in a neutral, objective manner without fabricating guarantees.
 * Categories:
 * - Fresh / Recently updated (< 180 days)
 * - Needs verification / Older source (180 - 540 days)
 * - Outdated / Very old source (> 540 days)
 */
export function calculateSourceFreshness(
  lastUpdatedStr?: string,
  referenceDate: Date = new Date(2026, 8, 17) // Benchmark reference date (Sep 17, 2026)
): {
  status: 'Fresh' | 'Needs verification' | 'Outdated';
  badge: string;
  daysAgo: number;
  lastUpdated: string;
  warning?: string;
} {
  const dateStr = lastUpdatedStr || new Date().toISOString().split('T')[0];
  try {
    const updatedDate = new Date(dateStr);
    if (isNaN(updatedDate.getTime())) {
      throw new Error('Invalid date');
    }
    const diffMs = referenceDate.getTime() - updatedDate.getTime();
    const deltaDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));

    if (deltaDays <= 180) {
      return {
        status: 'Fresh',
        badge: 'Recently updated',
        daysAgo: deltaDays,
        lastUpdated: dateStr
      };
    } else if (deltaDays <= 540) {
      return {
        status: 'Needs verification',
        badge: 'Older source',
        daysAgo: deltaDays,
        lastUpdated: dateStr,
        warning: '⚠️ Information may be outdated. Data verification recommended.'
      };
    } else {
      return {
        status: 'Outdated',
        badge: 'Very old source',
        daysAgo: deltaDays,
        lastUpdated: dateStr,
        warning: '⚠️ Information may be outdated. Data exceeds normal verification cycle.'
      };
    }
  } catch {
    return {
      status: 'Needs verification',
      badge: 'Unverified date format',
      daysAgo: 999,
      lastUpdated: dateStr,
      warning: '⚠️ Source information date could not be parsed.'
    };
  }
}

/**
 * Sanitizes LLM explanations to remove unsupported superlatives and claims of real-time certainty.
 */
export function applyGuardrailsToText(text: string): string {
  if (!text) return '';
  let cleaned = text;
  for (const claim of BANNED_UNSUPPORTED_CLAIMS) {
    const regex = new RegExp(`\\b${claim}\\b`, 'gi');
    if (regex.test(cleaned)) {
      cleaned = cleaned.replace(regex, 'verified candidate in approved dataset');
    }
  }
  return cleaned;
}

/**
 * Hallucination Guardrail:
 * Ensures every recommended restaurant ID strictly exists in the approved candidate set.
 * Returns valid restaurants and list of discarded hallucinations.
 */
export function verifyGroundedCandidates(
  recommendedIds: string[],
  approvedCandidates: Restaurant[]
): {
  valid: Restaurant[];
  hallucinatedIds: string[];
} {
  const approvedMap = new Map<string, Restaurant>();
  for (const r of approvedCandidates) {
    approvedMap.set(r.id, r);
  }

  const valid: Restaurant[] = [];
  const hallucinatedIds: string[] = [];

  for (const rid of recommendedIds) {
    const match = approvedMap.get(rid);
    if (match) {
      valid.push(match);
    } else {
      hallucinatedIds.push(rid);
    }
  }

  return { valid, hallucinatedIds };
}

/**
 * Computes evidence status score based on verified matching factor attributes.
 */
export function evaluateEvidenceStatus(
  matchingFactorsCount: number
): 'Strong evidence' | 'Partial evidence' | 'Limited evidence' {
  if (matchingFactorsCount >= 4) {
    return 'Strong evidence';
  } else if (matchingFactorsCount >= 2) {
    return 'Partial evidence';
  }
  return 'Limited evidence';
}
