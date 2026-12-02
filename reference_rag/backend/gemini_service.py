"""
Gemini Service for TasteWise AI.
Interfaces with the Gemini API for natural language preference extraction,
grounded recommendation explanation, and prompt engineering experiments.
"""

import os
import json
from typing import Dict, Any, List, Optional
from backend.prompts import (
    SYSTEM_INSTRUCTION,
    build_baseline_prompt,
    build_step_by_step_prompt
)
from backend.guardrails import apply_guardrails_to_text

class GeminiService:
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        self.client = None
        if self.api_key:
            try:
                from google import genai
                self.client = genai.Client(api_key=self.api_key)
            except Exception as e:
                print(f"Warning: Failed to initialize google-genai Client: {e}")

    def extract_preferences(self, query: str) -> Dict[str, Any]:
        """
        Uses Gemini to extract structured dining preferences from natural language.
        Enforces rule: If location is missing, flags it explicitly.
        If budget is unclear, marks as unspecified.
        """
        if not query or not query.strip():
            return {
                "success": False,
                "error": "Query cannot be empty."
            }

        extraction_prompt = f"""You are a precise preference extractor for a restaurant recommendation system.
Analyze the user's natural language request: "{query}"

Extract the following fields in strict JSON:
{{
  "location": "string or null if not mentioned",
  "cuisine": "string or 'Any'",
  "budget": number or null if not mentioned or unclear,
  "budget_unspecified": boolean (true if budget was missing or unclear),
  "people": integer (default to 2 if not mentioned),
  "meal": "Breakfast" | "Lunch" | "Dinner" | "Snacks" | "Any",
  "dietary": "Vegetarian" | "Vegan" | "Jain-friendly" | "Gluten-free" | "No preference",
  "ambience": "Family" | "Casual" | "Romantic" | "Luxury" | "Quiet" | "Outdoor" | "Any",
  "min_rating": number between 0 and 5,
  "additional_preferences": "string containing extra details (e.g. valet, rooftop, pet-friendly)"
}}

CRITICAL:
- Never silently guess the location. If the user did not state a city or neighborhood, set "location" to null.
- If budget is vague or not given, set "budget" to null and "budget_unspecified" to true.
- Return ONLY valid raw JSON."""

        if self.client:
            try:
                response = self.client.models.generate_content(
                    model="gemini-3.8-flash",
                    contents=extraction_prompt,
                    config={
                        "response_mime_type": "application/json",
                        "temperature": 0.1
                    }
                )
                text = response.text.strip()
                extracted = json.loads(text)
                
                # Check for missing location
                if not extracted.get("location"):
                    extracted["location_missing"] = True
                    extracted["prompt_question"] = "Where would you like to dine?"
                else:
                    extracted["location_missing"] = False

                return {
                    "success": True,
                    "preferences": extracted,
                    "raw_query": query
                }
            except Exception as e:
                print(f"Gemini extraction error: {e}")

        # Deterministic fallback parser if Gemini API key not present or offline
        return self._heuristic_extract(query)

    def _heuristic_extract(self, query: str) -> Dict[str, Any]:
        """Rule-based fallback for offline test suites and resilient demo execution."""
        q = query.lower()
        
        # Location detection
        location = None
        cities = ["bengaluru", "bangalore", "mumbai", "delhi", "hyderabad", "chennai", "pune"]
        for c in cities:
            if c in q:
                location = "Bengaluru" if c in ["bengaluru", "bangalore"] else c.capitalize()
                break

        # Cuisine detection
        cuisine = "Any"
        cuisines = ["south indian", "north indian", "indian", "chinese", "italian", "mexican", "japanese", "cafe", "desserts"]
        for c in cuisines:
            if c in q:
                cuisine = c.title()
                break

        # Budget detection
        import re
        budget_match = re.search(r'(?:₹|rs\.?|under|around|below)\s*(\d{3,5})', q)
        budget = None
        budget_unspecified = True
        if budget_match:
            budget = float(budget_match.group(1))
            budget_unspecified = False

        # People count
        people = 2
        people_match = re.search(r'(\d+)\s*(?:people|person|pax|guests)', q)
        if people_match:
            people = int(people_match.group(1))
        elif "for two" in q or "couple" in q:
            people = 2
        elif "family" in q and "people" not in q:
            people = 4

        # Dietary
        dietary = "No preference"
        if "jain" in q:
            dietary = "Jain-friendly"
        elif "vegan" in q:
            dietary = "Vegan"
        elif "vegetarian" in q or "veg" in q:
            dietary = "Vegetarian"
        elif "gluten-free" in q or "gluten free" in q:
            dietary = "Gluten-free"

        # Ambience
        ambience = "Any"
        for amb in ["romantic", "family", "casual", "luxury", "quiet", "outdoor"]:
            if amb in q:
                ambience = amb.capitalize()
                break

        # Meal
        meal = "Any"
        for m in ["breakfast", "lunch", "dinner", "snacks"]:
            if m in q:
                meal = m.capitalize()
                break

        extracted = {
            "location": location,
            "location_missing": (location is None),
            "prompt_question": "Where would you like to dine?" if location is None else None,
            "cuisine": cuisine,
            "budget": budget,
            "budget_unspecified": budget_unspecified,
            "people": people,
            "meal": meal,
            "dietary": dietary,
            "ambience": ambience,
            "min_rating": 4.0 if "high rating" in q or "good rating" in q else 0.0,
            "additional_preferences": query
        }

        return {
            "success": True,
            "preferences": extracted,
            "raw_query": query,
            "fallback_used": True
        }

    def generate_grounded_explanations(
        self,
        preferences: Dict[str, Any],
        retrieved_candidates: List[Dict[str, Any]],
        mode: str = "step_by_step"
    ) -> List[Dict[str, Any]]:
        """
        Calls Gemini with the grounded prompt to produce user-friendly, verifiable match explanations.
        """
        if not retrieved_candidates:
            return []

        clean_candidates = [
            {
                "id": c["restaurant"]["id"],
                "restaurant_name": c["restaurant"]["restaurant_name"],
                "cuisine": c["restaurant"]["cuisine"],
                "location": f"{c['restaurant']['location']} ({c['restaurant']['area']})",
                "price_range": c["restaurant"]["price_range"],
                "rating": c["restaurant"]["rating"],
                "dietary_options": c["restaurant"]["dietary_options"],
                "ambience": c["restaurant"]["ambience"],
                "meal_types": c["restaurant"]["meal_types"],
                "facilities": c["restaurant"]["facilities"],
                "description": c["restaurant"]["description"],
                "source": c["restaurant"]["source"],
                "last_updated": c["restaurant"]["last_updated"]
            }
            for c in retrieved_candidates
        ]

        if mode == "baseline":
            prompt = build_baseline_prompt(preferences, clean_candidates)
        else:
            prompt = build_step_by_step_prompt(preferences, clean_candidates)

        if self.client:
            try:
                response = self.client.models.generate_content(
                    model="gemini-3.8-flash",
                    contents=prompt,
                    config={
                        "system_instruction": SYSTEM_INSTRUCTION,
                        "temperature": 0.2,
                        "response_mime_type": "application/json" if mode == "step_by_step" else "text/plain"
                    }
                )
                if mode == "step_by_step":
                    text = response.text.strip()
                    parsed = json.loads(text)
                    return parsed
                else:
                    return [{
                        "raw_baseline_output": apply_guardrails_to_text(response.text)
                    }]
            except Exception as e:
                print(f"Gemini generation error: {e}")

        # Fallback structured generation
        return self._generate_fallback_explanations(preferences, retrieved_candidates)

    def _generate_fallback_explanations(
        self,
        preferences: Dict[str, Any],
        retrieved_candidates: List[Dict[str, Any]]
    ) -> List[Dict[str, Any]]:
        results = []
        for cand in retrieved_candidates:
            r = cand["restaurant"]
            matching_factors = cand["matching_factors"]
            match_count = sum(1 for m in matching_factors if m["status"] == "Match")
            explanation = (
                f"This restaurant matches {match_count} of your stated preferences: "
                f"{', '.join(m['factor'].lower() for m in matching_factors if m['status'] == 'Match')}. "
                f"Features {r['cuisine']} cuisine and is recorded in the approved source."
            )
            results.append({
                "restaurant_id": r["id"],
                "restaurant_name": r["restaurant_name"],
                "summary_explanation": explanation,
                "match_factors": matching_factors,
                "evidence_status": cand.get("evidence_status", "Strong evidence"),
                "missing_or_unverified": [
                    "Current real-time table availability",
                    "Specific holiday opening hours"
                ]
            })
        return results
