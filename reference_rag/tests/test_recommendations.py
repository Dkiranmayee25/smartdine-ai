"""
Integration tests for the complete recommendation workflow.
"""

from backend.validation import validate_preferences
from backend.rag_service import RAGService
from backend.gemini_service import GeminiService

def test_full_demo_scenario():
    # Example scenario:
    # "I want a cozy vegetarian restaurant in Bengaluru for dinner, under ₹700 per person, suitable for families."
    raw_payload = {
        "location": "Bengaluru",
        "cuisine": "Indian",
        "budget": 700,
        "people": 2,
        "meal": "Dinner",
        "dietary": "Vegetarian",
        "ambience": "Family"
    }

    is_valid, err, cleaned = validate_preferences(raw_payload)
    assert is_valid

    rag = RAGService()
    candidates = rag.retrieve(cleaned, limit=3)
    assert len(candidates) > 0

    # Ensure top candidate respects vegetarian & budget & Bengaluru
    top_r = candidates[0]["restaurant"]
    assert top_r["location"] == "Bengaluru"
    assert any("veg" in opt.lower() for opt in top_r["dietary_options"])
    assert top_r["min_price"] <= 700

    gemini = GeminiService()
    explanations = gemini.generate_grounded_explanations(cleaned, candidates, mode="step_by_step")
    assert len(explanations) > 0
    assert "restaurant_id" in explanations[0] or "restaurant_name" in explanations[0]
