"""
RAG (Retrieval-Augmented Generation) Service for TasteWise AI.
Retrieves and scores approved restaurant records from the local knowledge base.
"""

import json
import os
from typing import List, Dict, Any, Optional

class RAGService:
    def __init__(self, data_path: Optional[str] = None):
        if not data_path:
            # Default to data/restaurants.json relative to project root or current file
            base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            data_path = os.path.join(base_dir, "data", "restaurants.json")
            if not os.path.exists(data_path):
                # Fallback check
                data_path = "data/restaurants.json"
                
        self.data_path = data_path
        self.restaurants: List[Dict[str, Any]] = self._load_data()

    def _load_data(self) -> List[Dict[str, Any]]:
        try:
            with open(self.data_path, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception as e:
            print(f"Error loading approved restaurants dataset: {e}")
            return []

    def retrieve(self, preferences: Dict[str, Any], limit: int = 5) -> List[Dict[str, Any]]:
        """
        Retrieves candidate restaurants adhering strictly to mandatory constraints,
        scored by match quality across preferences.
        """
        target_location = preferences.get("location", "").lower().strip()
        target_cuisine = preferences.get("cuisine", "Any").strip()
        target_budget = preferences.get("budget")
        target_dietary = preferences.get("dietary", "No preference").strip()
        target_ambience = preferences.get("ambience", "Any").strip()
        target_meal = preferences.get("meal", "Any").strip()
        min_rating = float(preferences.get("min_rating", 0))
        additional_prefs = preferences.get("additional_preferences", "").lower()

        candidates = []

        for r in self.restaurants:
            # 1. Location match (Mandatory constraint)
            if target_location and target_location != "any":
                r_loc = r.get("location", "").lower()
                r_area = r.get("area", "").lower()
                if target_location not in r_loc and target_location not in r_area:
                    continue

            # 2. Rating constraint
            if min_rating > 0 and r.get("rating", 0) < min_rating:
                continue

            # 3. Dietary constraint (Strict constraint if Vegetarian, Vegan, Jain-friendly, Gluten-free)
            dietary_options = [d.lower() for d in r.get("dietary_options", [])]
            dietary_passed = True
            if target_dietary and target_dietary.lower() != "no preference":
                td_lower = target_dietary.lower()
                # Check for strict containment or option match
                matched = any(td_lower in opt for opt in dietary_options)
                if not matched:
                    # Incompatible with mandatory dietary requirement
                    continue

            # Scoring match factors
            score = 0
            matching_factors = []
            evidence_used = {}

            # Location match factor
            score += 20
            matching_factors.append({
                "factor": "Location",
                "status": "Match",
                "details": f"Located in {r.get('location')} ({r.get('area')})"
            })
            evidence_used["Location"] = f"{r.get('location')}, {r.get('area')}"

            # Cuisine match factor
            r_cuisine = r.get("cuisine", "")
            if target_cuisine == "Any" or not target_cuisine:
                score += 10
                matching_factors.append({
                    "factor": "Cuisine",
                    "status": "Match",
                    "details": f"Features {r_cuisine} cuisine"
                })
            elif target_cuisine.lower() in r_cuisine.lower() or r_cuisine.lower() in target_cuisine.lower():
                score += 30
                matching_factors.append({
                    "factor": "Cuisine",
                    "status": "Match",
                    "details": f"Direct match for {r_cuisine}"
                })
            else:
                # Still include candidate if location matches, but with lower score
                score += 5
                matching_factors.append({
                    "factor": "Cuisine",
                    "status": "Alternative",
                    "details": f"Features {r_cuisine} (Alternative to {target_cuisine})"
                })
            evidence_used["Cuisine"] = r_cuisine

            # Budget match factor
            min_p = r.get("min_price", 0)
            max_p = r.get("max_price", 0)
            evidence_used["Price Range"] = r.get("price_range")
            if target_budget is not None and not preferences.get("budget_unspecified"):
                try:
                    b_val = float(target_budget)
                    if min_p <= b_val:
                        score += 25
                        matching_factors.append({
                            "factor": "Budget",
                            "status": "Match",
                            "details": f"{r.get('price_range')} fits within ₹{int(b_val)}/person"
                        })
                    else:
                        score -= 10
                        matching_factors.append({
                            "factor": "Budget",
                            "status": "Higher",
                            "details": f"{r.get('price_range')} exceeds ₹{int(b_val)}/person"
                        })
                except (ValueError, TypeError):
                    matching_factors.append({
                        "factor": "Budget",
                        "status": "Unspecified",
                        "details": f"Estimated at {r.get('price_range')}"
                    })
            else:
                matching_factors.append({
                    "factor": "Budget",
                    "status": "Estimated",
                    "details": f"Estimated at {r.get('price_range')}"
                })

            # Dietary match factor
            if target_dietary and target_dietary != "No preference":
                score += 25
                matching_factors.append({
                    "factor": "Dietary",
                    "status": "Match",
                    "details": f"Approved source confirms: {', '.join(r.get('dietary_options', []))}"
                })
            evidence_used["Dietary Options"] = ", ".join(r.get("dietary_options", []))

            # Ambience match factor
            r_ambiences = r.get("ambience", [])
            evidence_used["Ambience"] = ", ".join(r_ambiences)
            if target_ambience != "Any" and target_ambience:
                if any(target_ambience.lower() in amb.lower() for amb in r_ambiences):
                    score += 20
                    matching_factors.append({
                        "factor": "Ambience",
                        "status": "Match",
                        "details": f"{target_ambience} ambience confirmed"
                    })
                else:
                    matching_factors.append({
                        "factor": "Ambience",
                        "status": "Partial",
                        "details": f"Atmosphere is {', '.join(r_ambiences)}"
                    })
            else:
                score += 10

            # Meal match factor
            r_meals = r.get("meal_types", [])
            evidence_used["Meal Types"] = ", ".join(r_meals)
            if target_meal != "Any" and target_meal:
                if any(target_meal.lower() in m.lower() for m in r_meals):
                    score += 15
                    matching_factors.append({
                        "factor": "Meal",
                        "status": "Match",
                        "details": f"Serves {target_meal}"
                    })
                else:
                    matching_factors.append({
                        "factor": "Meal",
                        "status": "Alternative",
                        "details": f"Serves {', '.join(r_meals)}"
                    })

            # Rating factor
            score += int(r.get("rating", 0) * 5)
            evidence_used["Rating"] = str(r.get("rating"))
            matching_factors.append({
                "factor": "Rating",
                "status": "Match",
                "details": f"★ {r.get('rating')} rated in approved registry"
            })

            # Evidence completeness calculation (Strong vs Partial vs Limited)
            evidence_count = sum(1 for m in matching_factors if m["status"] == "Match")
            if evidence_count >= 4:
                evidence_status = "Strong evidence"
            elif evidence_count >= 2:
                evidence_status = "Partial evidence"
            else:
                evidence_status = "Limited evidence"

            candidates.append({
                "restaurant": r,
                "score": score,
                "matching_factors": matching_factors,
                "evidence_status": evidence_status,
                "evidence_used": evidence_used
            })

        # Sort descending by score
        candidates.sort(key=lambda c: c["score"], reverse=True)
        return candidates[:limit]

    def get_all(self) -> List[Dict[str, Any]]:
        return self.restaurants
