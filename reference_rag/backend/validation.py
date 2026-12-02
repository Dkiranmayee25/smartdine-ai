"""
Validation module for TasteWise AI.
Enforces strict input validation before retrieval and generation.
"""

from typing import Dict, Any, List, Optional, Tuple

class ValidationError(Exception):
    def __init__(self, message: str, field: Optional[str] = None):
        super().__init__(message)
        self.message = message
        self.field = field

def validate_preferences(payload: Dict[str, Any]) -> Tuple[bool, Optional[str], Dict[str, Any]]:
    """
    Validates user preferences.
    Returns (is_valid, error_message, cleaned_preferences).
    """
    location = payload.get("location", "").strip()
    if not location:
        return False, "Almost there! Tell us where you'd like to eat.", {}

    # Budget validation
    budget = payload.get("budget")
    if budget is not None:
        try:
            budget_val = float(budget)
            if budget_val <= 0:
                return False, "Budget must be a positive amount per person.", {}
            if budget_val > 50000:
                return False, "Please enter a realistic dining budget per person.", {}
        except (ValueError, TypeError):
            # If budget string is ambiguous, mark as unspecified
            payload["budget"] = None
            payload["budget_unspecified"] = True

    # People validation
    people = payload.get("people", 2)
    try:
        people_val = int(people)
        if people_val < 1 or people_val > 100:
            return False, "Number of people must be between 1 and 100.", {}
    except (ValueError, TypeError):
        payload["people"] = 2

    # Rating validation
    min_rating = payload.get("min_rating", 0)
    try:
        rating_val = float(min_rating)
        if rating_val < 0 or rating_val > 5.0:
            return False, "Minimum rating must be between 0.0 and 5.0.", {}
    except (ValueError, TypeError):
        payload["min_rating"] = 0

    cleaned = {
        "location": location,
        "cuisine": payload.get("cuisine", "Any").strip() if payload.get("cuisine") else "Any",
        "budget": payload.get("budget"),
        "budget_unspecified": payload.get("budget_unspecified", False),
        "people": int(payload.get("people", 2)),
        "meal": payload.get("meal", "Any"),
        "dietary": payload.get("dietary", "No preference"),
        "ambience": payload.get("ambience", "Any"),
        "min_rating": float(payload.get("min_rating", 0)),
        "additional_preferences": payload.get("additional_preferences", "").strip(),
    }
    return True, None, cleaned
