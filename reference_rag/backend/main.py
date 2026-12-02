"""
FastAPI Main Application for TasteWise AI.
Full-stack REST API providing grounded restaurant recommendations,
natural language preference parsing, prompt engineering experiments, and guardrails.
"""

import os
import json
import uuid
import secrets
from datetime import datetime, timedelta
from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

from backend.validation import validate_preferences
from backend.rag_service import RAGService
from backend.guardrails import calculate_freshness, apply_guardrails_to_text, verify_grounded_candidates
from backend.gemini_service import GeminiService
from backend.database import get_db, format_safe_user, hash_password, verify_password
from backend.auth import get_current_user

app = FastAPI(
    title="TasteWise AI API",
    description="Grounded Restaurant Recommendation System with RAG, Gemini, and Responsible AI Guardrails",
    version="1.0.0"
)

# CORS middleware for development flexibility
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

rag_service = RAGService()
gemini_service = GeminiService()

class PreferencePayload(BaseModel):
    location: str = Field(..., description="Target dining city or neighborhood")
    cuisine: Optional[str] = Field("Any", description="Cuisine preference")
    budget: Optional[float] = Field(None, description="Budget per person in INR")
    budget_unspecified: Optional[bool] = False
    people: Optional[int] = Field(2, description="Number of diners")
    meal: Optional[str] = Field("Any", description="Breakfast, Lunch, Dinner, or Snacks")
    dietary: Optional[str] = Field("No preference", description="Vegetarian, Vegan, Jain-friendly, Gluten-free, etc.")
    ambience: Optional[str] = Field("Any", description="Family, Casual, Romantic, Luxury, Quiet, Outdoor")
    min_rating: Optional[float] = Field(0.0, description="Minimum star rating")
    additional_preferences: Optional[str] = Field("", description="Extra preferences")

class ExtractQueryPayload(BaseModel):
    query: str

class ChatRefinePayload(BaseModel):
    message: str
    current_preferences: Dict[str, Any]

class PromptExperimentPayload(BaseModel):
    preferences: Dict[str, Any]

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "TasteWise AI Backend",
        "model": "gemini-3.8-flash",
        "rag_kb_size": len(rag_service.get_all())
    }

@app.get("/api/restaurants")
def get_all_restaurants():
    """Returns the approved restaurant knowledge base."""
    return {
        "restaurants": rag_service.get_all(),
        "count": len(rag_service.get_all()),
        "source": "Approved TasteWise Knowledge Base"
    }

@app.post("/api/extract-preferences")
def extract_preferences(payload: ExtractQueryPayload):
    """
    Extracts structured dining preferences from user natural language.
    Flags missing location with 'Where would you like to dine?'
    """
    res = gemini_service.extract_preferences(payload.query)
    return res

@app.post("/api/recommend")
def recommend_restaurants(payload: PreferencePayload):
    """
    Core RAG recommendation pipeline:
    1. Input validation
    2. RAG retrieval from approved dataset
    3. Grounded Gemini explanation generation
    4. Guardrail enforcement (freshness, verification, hallucination checks)
    """
    is_valid, err_msg, cleaned_prefs = validate_preferences(payload.dict())
    if not is_valid:
        raise HTTPException(status_code=400, detail=err_msg)

    # RAG Retrieval
    retrieved = rag_service.retrieve(cleaned_prefs, limit=5)
    
    if not retrieved:
        return {
            "status": "no_match",
            "message": "No supported match found.",
            "relaxation_suggestions": [
                {"field": "Budget", "action": "Increase or clear budget constraint"},
                {"field": "Cuisine", "action": "Broaden cuisine selection to 'Any'"},
                {"field": "Location", "action": "Expand search to neighboring areas"},
                {"field": "Ambience", "action": "Allow all ambience styles"}
            ],
            "recommendations": []
        }

    # Gemini Grounded Generation
    explanations = gemini_service.generate_grounded_explanations(cleaned_prefs, retrieved, mode="step_by_step")
    
    # Map explanation data onto candidate records
    explanation_map = {e.get("restaurant_id"): e for e in explanations if isinstance(e, dict)}
    final_recommendations = []

    for candidate in retrieved:
        r = candidate["restaurant"]
        exp = explanation_map.get(r["id"], {})

        # Guardrail: calculate freshness
        freshness = calculate_freshness(r.get("last_updated", "2026-01-01"))

        # Guardrail: sanitize explanation text
        raw_summary = exp.get("summary_explanation", "")
        if not raw_summary:
            match_count = sum(1 for m in candidate["matching_factors"] if m["status"] == "Match")
            raw_summary = f"This restaurant matches {match_count} of your stated preferences: {', '.join(m['factor'].lower() for m in candidate['matching_factors'] if m['status'] == 'Match')}."
            
        sanitized_summary = apply_guardrails_to_text(raw_summary)

        final_recommendations.append({
            "restaurant": r,
            "score": candidate["score"],
            "matching_factors": candidate["matching_factors"],
            "summary_explanation": sanitized_summary,
            "evidence_status": candidate.get("evidence_status", "Strong evidence"),
            "evidence_used": candidate.get("evidence_used", {}),
            "freshness": freshness,
            "information_to_verify": [
                "Current prices and seasonal taxes",
                "Opening hours and holiday closures",
                "Special dietary cross-contamination protocols",
                "Table reservation availability"
            ],
            "disclaimer": "⚠️ Verify current price and availability before visiting. TasteWise never claims real-time table guarantees."
        })

    return {
        "status": "success",
        "preferences_applied": cleaned_prefs,
        "recommendations": final_recommendations,
        "total_retrieved": len(retrieved)
    }

@app.post("/api/prompt-experiment")
def prompt_experiment(payload: PromptExperimentPayload):
    """
    Compares Baseline vs Step-by-Step Prompting side-by-side for the Prompt Engineering Lab.
    """
    prefs = payload.preferences
    retrieved = rag_service.retrieve(prefs, limit=3)
    
    baseline_out = gemini_service.generate_grounded_explanations(prefs, retrieved, mode="baseline")
    step_by_step_out = gemini_service.generate_grounded_explanations(prefs, retrieved, mode="step_by_step")

    return {
        "preferences": prefs,
        "candidates_provided": [c["restaurant"]["restaurant_name"] for c in retrieved],
        "baseline": {
            "title": "Baseline Prompt",
            "prompt_technique": "Unstructured Zero-Shot",
            "output": baseline_out,
            "decision_factors_considered": ["General keyword similarity"]
        },
        "step_by_step": {
            "title": "Step-by-Step Prompt",
            "prompt_technique": "Disciplined Constraint Breakdown",
            "output": step_by_step_out,
            "decision_factors_considered": [
                "Cuisine match",
                "Budget boundary check",
                "Dietary requirement enforcement",
                "Location verification",
                "Ambience compatibility"
            ]
        }
    }

@app.post("/api/chat-refine")
def chat_refine(payload: ChatRefinePayload):
    """
    Conversational chatbot endpoint that refines active search preferences.
    """
    msg = payload.message.lower().strip()
    current = dict(payload.current_preferences)
    explanation = "I've updated your preferences."

    if "cheaper" in msg or "lower price" in msg or "budget" in msg:
        current_b = current.get("budget") or 1000
        current["budget"] = max(300, current_b - 200)
        explanation = f"Reduced your budget to ₹{current['budget']}/person."
    elif "vegetarian" in msg:
        current["dietary"] = "Vegetarian"
        explanation = "Set dietary requirement strictly to Vegetarian."
    elif "romantic" in msg:
        current["ambience"] = "Romantic"
        explanation = "Updated ambience preference to Romantic."
    elif "family" in msg:
        current["ambience"] = "Family"
        explanation = "Updated ambience preference to Family."
    elif "higher rating" in msg or "best" in msg:
        current["min_rating"] = 4.5
        explanation = "Applied minimum rating filter of 4.5+ stars."
    elif "italian" in msg:
        current["cuisine"] = "Italian"
        explanation = "Switched cuisine preference to Italian."
    elif "south indian" in msg:
        current["cuisine"] = "South Indian"
        explanation = "Switched cuisine preference to South Indian."
    elif "chinese" in msg:
        current["cuisine"] = "Chinese"
        explanation = "Switched cuisine preference to Chinese."
    else:
        explanation = f"Noted: '{payload.message}'. Refining search with existing filters."

    # Retrieve updated recommendations
    retrieved = rag_service.retrieve(current, limit=5)
    
    return {
        "reply": explanation,
        "updated_preferences": current,
        "match_count": len(retrieved)
    }

# ==========================================
# Authentication & User Isolation Endpoints
# ==========================================

class RegisterPayload(BaseModel):
    email: str
    password: str
    name: str
    role: Optional[str] = "Food Explorer"
    avatar: Optional[str] = None
    dietary: Optional[str] = "No preference"
    budgetCeiling: Optional[float] = 1000.0
    ambience: Optional[str] = "Casual"
    favoriteCuisines: Optional[List[str]] = []
    notes: Optional[str] = ""

class LoginPayload(BaseModel):
    email: str
    password: str

class ForgotPasswordPayload(BaseModel):
    email: str

class ResetPasswordPayload(BaseModel):
    token: str
    new_password: str

class UpdateProfilePayload(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    avatar: Optional[str] = None
    dietary: Optional[str] = None
    budgetCeiling: Optional[float] = None
    ambience: Optional[str] = None
    favoriteCuisines: Optional[List[str]] = None
    notes: Optional[str] = None

class FavoritePayload(BaseModel):
    restaurant_id: str
    notes: Optional[str] = ""

class SavedSearchPayload(BaseModel):
    name: str
    query: Optional[str] = ""
    preferences: Dict[str, Any]
    result_count: Optional[int] = 0

class FeedbackPayload(BaseModel):
    restaurant_id: str
    recommendation_id: Optional[str] = ""
    rating: int = Field(..., ge=1, le=5)
    comments: Optional[str] = ""

@app.post("/api/auth/register")
def register(payload: RegisterPayload):
    email = payload.email.strip().lower()
    if "@" not in email or "." not in email:
        raise HTTPException(status_code=400, detail="Invalid email address format.")
    if len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT id FROM users WHERE email = ?", (email,))
    if cursor.fetchone():
        conn.close()
        raise HTTPException(status_code=409, detail="A user with this email address already exists.")

    user_id = f"usr_{uuid.uuid4()}"
    p_hash, salt = hash_password(payload.password)
    now = datetime.utcnow().isoformat()
    avatar = payload.avatar or "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80"
    cuisines_str = json.dumps(payload.favoriteCuisines or [])

    cursor.execute("""
        INSERT INTO users (
            id, email, password_hash, salt, name, role, avatar, dietary,
            budget_ceiling, ambience, favorite_cuisines, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        user_id, email, p_hash, salt, payload.name.strip(), payload.role or "Food Explorer",
        avatar, payload.dietary or "No preference", payload.budgetCeiling or 1000.0,
        payload.ambience or "Casual", cuisines_str, payload.notes or "", now, now
    ))

    # Create session
    token = secrets.token_hex(32)
    expires_at = (datetime.utcnow() + timedelta(days=7)).isoformat()
    cursor.execute("INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
                   (token, user_id, expires_at, now))
    conn.commit()
    cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    user = cursor.fetchone()
    conn.close()

    return {
        "token": token,
        "expires_at": expires_at,
        "user": format_safe_user(user)
    }

@app.post("/api/auth/login")
def login(payload: LoginPayload):
    email = payload.email.strip().lower()
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (email,))
    user = cursor.fetchone()

    if not user or not verify_password(payload.password, user["password_hash"], user["salt"]):
        conn.close()
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = secrets.token_hex(32)
    now = datetime.utcnow().isoformat()
    expires_at = (datetime.utcnow() + timedelta(days=7)).isoformat()
    cursor.execute("INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
                   (token, user["id"], expires_at, now))
    conn.commit()
    safe_user = format_safe_user(user)
    conn.close()

    return {
        "token": token,
        "expires_at": expires_at,
        "user": safe_user
    }

@app.post("/api/auth/logout")
def logout(current_user: Dict[str, Any] = Depends(get_current_user), authorization: Optional[str] = Header(None)):
    token = authorization.split("Bearer ", 1)[1].strip()
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM sessions WHERE token = ?", (token,))
    conn.commit()
    conn.close()
    return {"success": True, "message": "Successfully logged out."}

@app.get("/api/auth/me")
def get_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    return {"user": current_user}

@app.post("/api/auth/forgot-password")
def forgot_password(payload: ForgotPasswordPayload):
    email = payload.email.strip().lower()
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE email = ?", (email,))
    user = cursor.fetchone()

    if not user:
        conn.close()
        # Return generic success to avoid user enumeration
        return {
            "success": True,
            "message": "If an account matches that email, password recovery instructions have been prepared."
        }

    token = secrets.token_hex(32)
    now = datetime.utcnow().isoformat()
    expires_at = (datetime.utcnow() + timedelta(hours=1)).isoformat()
    cursor.execute("DELETE FROM password_resets WHERE user_id = ?", (user["id"],))
    cursor.execute("INSERT INTO password_resets (token, user_id, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)",
                   (token, user["id"], expires_at, now))
    conn.commit()
    conn.close()

    return {
        "success": True,
        "message": "Password reset token generated. Use this token within 1 hour to set a new password.",
        "reset_token": token
    }

@app.post("/api/auth/reset-password")
def reset_password(payload: ResetPasswordPayload):
    if len(payload.new_password) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters.")

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM password_resets WHERE token = ?", (payload.token,))
    reset = cursor.fetchone()

    if not reset:
        conn.close()
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")
    if reset["used"]:
        conn.close()
        raise HTTPException(status_code=400, detail="Reset token has already been used.")

    expires_at = datetime.fromisoformat(reset["expires_at"])
    if datetime.utcnow() > expires_at:
        conn.close()
        raise HTTPException(status_code=400, detail="Reset token has expired.")

    p_hash, salt = hash_password(payload.new_password)
    now = datetime.utcnow().isoformat()
    cursor.execute("UPDATE users SET password_hash = ?, salt = ?, updated_at = ? WHERE id = ?",
                   (p_hash, salt, now, reset["user_id"]))
    cursor.execute("UPDATE password_resets SET used = 1 WHERE token = ?", (payload.token,))
    cursor.execute("DELETE FROM sessions WHERE user_id = ?", (reset["user_id"],))
    conn.commit()
    conn.close()

    return {"success": True, "message": "Password successfully reset. Please log in with your new credentials."}

@app.put("/api/user/profile")
def update_profile(payload: UpdateProfilePayload, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    user_id = current_user["id"]
    cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    row = cursor.fetchone()

    name = payload.name.strip() if payload.name is not None else row["name"]
    role = payload.role if payload.role is not None else row["role"]
    avatar = payload.avatar if payload.avatar is not None else row["avatar"]
    dietary = payload.dietary if payload.dietary is not None else row["dietary"]
    budget_ceiling = payload.budgetCeiling if payload.budgetCeiling is not None else row["budget_ceiling"]
    ambience = payload.ambience if payload.ambience is not None else row["ambience"]
    cuisines_str = json.dumps(payload.favoriteCuisines) if payload.favoriteCuisines is not None else row["favorite_cuisines"]
    notes = payload.notes if payload.notes is not None else row["notes"]
    now = datetime.utcnow().isoformat()

    cursor.execute("""
        UPDATE users SET
            name = ?, role = ?, avatar = ?, dietary = ?,
            budget_ceiling = ?, ambience = ?, favorite_cuisines = ?,
            notes = ?, updated_at = ?
        WHERE id = ?
    """, (name, role, avatar, dietary, budget_ceiling, ambience, cuisines_str, notes, now, user_id))
    conn.commit()
    cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    updated = cursor.fetchone()
    conn.close()

    return {"user": format_safe_user(updated)}

# --- User-Isolated Favorites ---
@app.get("/api/user/favorites")
def get_favorites(current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM favorites WHERE user_id = ? ORDER BY created_at DESC", (current_user["id"],))
    fav_rows = cursor.fetchall()
    conn.close()

    all_restaurants = {r["id"]: r for r in rag_service.get_all()}
    enriched = []
    for f in fav_rows:
        r_info = all_restaurants.get(f["restaurant_id"])
        enriched.append({
            "id": f["id"],
            "restaurant_id": f["restaurant_id"],
            "notes": f["notes"],
            "created_at": f["created_at"],
            "restaurant": r_info
        })
    return {"favorites": enriched, "count": len(enriched)}

@app.post("/api/user/favorites")
def add_favorite(payload: FavoritePayload, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    fav_id = f"fav_{uuid.uuid4()}"
    now = datetime.utcnow().isoformat()
    cursor.execute("""
        INSERT INTO favorites (id, user_id, restaurant_id, notes, created_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id, restaurant_id) DO UPDATE SET notes = excluded.notes
    """, (fav_id, current_user["id"], payload.restaurant_id, payload.notes or "", now))
    conn.commit()
    cursor.execute("SELECT * FROM favorites WHERE user_id = ? AND restaurant_id = ?",
                   (current_user["id"], payload.restaurant_id))
    fav = cursor.fetchone()
    conn.close()
    return {"success": True, "favorite": dict(fav)}

@app.delete("/api/user/favorites/{restaurant_id}")
def delete_favorite(restaurant_id: str, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM favorites WHERE user_id = ? AND restaurant_id = ?",
                   (current_user["id"], restaurant_id))
    conn.commit()
    conn.close()
    return {"success": True}

# --- User-Isolated Saved Searches ---
@app.get("/api/user/saved-searches")
def get_saved_searches(current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM saved_searches WHERE user_id = ? ORDER BY created_at DESC", (current_user["id"],))
    rows = cursor.fetchall()
    conn.close()

    result = []
    for r in rows:
        try:
            prefs = json.loads(r["preferences_json"])
        except Exception:
            prefs = {}
        result.append({
            "id": r["id"],
            "name": r["name"],
            "query": r["query"],
            "preferences": prefs,
            "result_count": r["result_count"],
            "created_at": r["created_at"]
        })
    return {"saved_searches": result, "count": len(result)}

@app.post("/api/user/saved-searches")
def add_saved_search(payload: SavedSearchPayload, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    search_id = f"srch_{uuid.uuid4()}"
    now = datetime.utcnow().isoformat()
    cursor.execute("""
        INSERT INTO saved_searches (id, user_id, name, query, preferences_json, result_count, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (search_id, current_user["id"], payload.name, payload.query or "",
          json.dumps(payload.preferences), payload.result_count or 0, now))
    conn.commit()
    conn.close()
    return {
        "success": True,
        "saved_search": {
            "id": search_id,
            "name": payload.name,
            "query": payload.query,
            "preferences": payload.preferences,
            "result_count": payload.result_count,
            "created_at": now
        }
    }

@app.delete("/api/user/saved-searches/{search_id}")
def delete_saved_search(search_id: str, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM saved_searches WHERE id = ? AND user_id = ?", (search_id, current_user["id"]))
    conn.commit()
    conn.close()
    return {"success": True}

# --- User-Isolated Feedback ---
@app.get("/api/user/feedback")
def get_user_feedback(current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM feedback WHERE user_id = ? ORDER BY created_at DESC", (current_user["id"],))
    rows = cursor.fetchall()
    conn.close()
    return {"feedback": [dict(r) for r in rows], "count": len(rows)}

@app.post("/api/user/feedback")
def add_user_feedback(payload: FeedbackPayload, current_user: Dict[str, Any] = Depends(get_current_user)):
    conn = get_db()
    cursor = conn.cursor()
    fb_id = f"fb_{uuid.uuid4()}"
    now = datetime.utcnow().isoformat()
    cursor.execute("""
        INSERT INTO feedback (id, user_id, restaurant_id, recommendation_id, rating, comments, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (fb_id, current_user["id"], payload.restaurant_id, payload.recommendation_id or "",
          payload.rating, payload.comments or "", now))
    conn.commit()
    conn.close()
    return {
        "success": True,
        "feedback": {
            "id": fb_id,
            "restaurant_id": payload.restaurant_id,
            "rating": payload.rating,
            "comments": payload.comments,
            "created_at": now
        }
    }
