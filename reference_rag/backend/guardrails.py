"""
Guardrails and Responsible AI Module for TasteWise AI.
Enforces freshness checks, anti-hallucination verification, unsupported claim filtering, and evidence validation.
"""

from datetime import datetime
from typing import Dict, Any, List, Optional, Tuple

def calculate_freshness(last_updated_str: str, reference_date: Optional[datetime] = None) -> Dict[str, Any]:
    """
    Evaluates source freshness in a neutral, objective manner without fabricating guarantees.
    Categories:
    - Fresh / Recently updated (< 180 days)
    - Needs verification / Older source (180 - 540 days)
    - Outdated / Very old source (> 540 days)
    """
    if not reference_date:
        reference_date = datetime(2026, 9, 17)  # Current system benchmark

    try:
        updated_date = datetime.strptime(last_updated_str, "%Y-%m-%d")
        delta_days = (reference_date - updated_date).days

        if delta_days <= 180:
            status = "Fresh"
            badge = "Recently updated"
            warning = None
        elif delta_days <= 540:
            status = "Needs verification"
            badge = "Older source"
            warning = "⚠️ Information may be outdated."
        else:
            status = "Outdated"
            badge = "Very old source"
            warning = "⚠️ Information may be outdated. Data exceeds verification cycle."

        return {
            "status": status,
            "badge": badge,
            "days_ago": delta_days,
            "last_updated": last_updated_str,
            "warning": warning
        }
    except Exception:
        return {
            "status": "Needs verification",
            "badge": "Unverified date format",
            "days_ago": 999,
            "last_updated": last_updated_str,
            "warning": "⚠️ Information date could not be parsed."
        }

BANNED_UNSUPPORTED_CLAIMS = [
    "guaranteed table",
    "guaranteed price",
    "definitely open",
    "best restaurant",
    "100% accurate",
    "supercharge",
    "cheapest in town"
]

def apply_guardrails_to_text(text: str) -> str:
    """
    Sanitizes LLM explanations to remove unsupported superlatives and claims of real-time certainty.
    """
    cleaned = text
    for claim in BANNED_UNSUPPORTED_CLAIMS:
        if claim in cleaned.lower():
            import re
            cleaned = re.sub(re.escape(claim), "verified candidate in approved dataset", cleaned, flags=re.IGNORECASE)
    return cleaned

def verify_grounded_candidates(
    recommended_ids: List[str],
    approved_dataset: List[Dict[str, Any]]
) -> Tuple[List[Dict[str, Any]], List[str]]:
    """
    Hallucination Guardrail:
    Ensures every recommended restaurant strictly exists in the approved knowledge base.
    Returns (valid_restaurants, discarded_hallucinations).
    """
    approved_map = {r["id"]: r for r in approved_dataset}
    valid = []
    hallucinated = []
    for rid in recommended_ids:
        if rid in approved_map:
            valid.append(approved_map[rid])
        else:
            hallucinated.append(rid)
    return valid, hallucinated
