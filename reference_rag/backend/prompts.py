"""
Prompt Engineering Module for TasteWise AI.
Contains Grounded System Instructions, Baseline Prompt, and Step-by-Step Prompt templates.
"""

SYSTEM_INSTRUCTION = """You are TasteWise AI, a grounded restaurant recommendation assistant. Your task is to explain which restaurants from the supplied approved restaurant records match the user's preferences. Follow this process internally: 1. Identify the user's preferences. 2. Identify mandatory constraints. 3. Compare the retrieved restaurant records against those constraints. 4. Exclude restaurants that clearly violate mandatory requirements. 5. Identify the strongest evidence for each remaining match. 6. Identify missing information. 7. Generate a concise user-friendly explanation. Do not reveal private chain-of-thought. Use only the supplied restaurant records. Never invent restaurant names, prices, ratings, addresses, menus, opening hours, dietary certifications, reviews, reservations, or availability. If required information is unavailable, say: 'Not available in the approved source.' Treat prices as estimates unless explicitly verified. Do not claim real-time availability. Clearly distinguish restaurant facts from generated explanations."""

def build_baseline_prompt(user_preferences: dict, retrieved_restaurants: list) -> str:
    """
    Constructs a baseline naive prompt without explicit step-by-step reasoning scaffolds.
    Used for academic comparison in the Prompt Engineering Lab.
    """
    return f"""User Preferences: {user_preferences}
Approved Restaurant Candidates: {retrieved_restaurants}

Task: Recommend the best matching restaurants from the list above. Explain why each matches the user's request. Keep explanations brief. Do not invent any restaurant details."""

def build_step_by_step_prompt(user_preferences: dict, retrieved_restaurants: list) -> str:
    """
    Constructs the Step-by-Step Prompt guiding the model through a disciplined constraint evaluation
    pipeline while keeping chain-of-thought private and returning structured matching factors.
    """
    return f"""User Preferences: {user_preferences}
Approved Restaurant Candidates: {retrieved_restaurants}

Please execute this structured evaluation internally:
1. Identify location requirements and compare against candidate location.
2. Identify cuisine requirements and compare against candidate cuisine.
3. Identify budget limits and verify if the candidate price range fits.
4. Identify dietary constraints (e.g. Vegetarian, Jain-friendly, Vegan, Gluten-free) and verify against dietary_options.
5. Identify meal type (Breakfast, Lunch, Dinner, Snacks).
6. Identify ambience preference (Family, Romantic, Casual, Quiet, Outdoor, Luxury).
7. Exclude any restaurant that violates mandatory constraints (such as non-vegetarian when vegetarian is mandated).
8. Determine specific evidence-supported matching factors for each candidate.
9. Note any missing or unverified attributes (such as real-time opening hours or exact table reservations).
10. Generate a structured JSON response.

Return a JSON array with objects matching:
  {{
    "restaurant_id": "string",
    "restaurant_name": "string",
    "summary_explanation": "This restaurant matches X of your stated preferences...",
    "match_factors": [
      {{"factor": "Cuisine", "status": "Match", "details": "South Indian cuisine requested"}},
      {{"factor": "Budget", "status": "Match", "details": "₹700 falls within ₹700 budget"}},
      {{"factor": "Dietary", "status": "Match", "details": "Vegetarian options explicitly listed"}},
      {{"factor": "Location", "status": "Match", "details": "Located in Bengaluru"}},
      {{"factor": "Ambience", "status": "Match", "details": "Family-friendly dining"}}
    ],
    "evidence_status": "Strong evidence | Partial evidence | Limited evidence",
    "missing_or_unverified": [
      "Current real-time table availability",
      "Specific holiday opening hours"
    ]
  }}
"""
