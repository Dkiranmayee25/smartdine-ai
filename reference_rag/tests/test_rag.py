"""
Unit tests for TasteWise AI RAG retrieval service.
"""

from backend.rag_service import RAGService

def test_rag_service_loading():
    rag = RAGService()
    restaurants = rag.get_all()
    assert len(restaurants) >= 20
    assert any(r["restaurant_name"] == "Saffron Leaf" for r in restaurants)

def test_rag_mandatory_dietary_filter():
    rag = RAGService()
    prefs = {
        "location": "Bengaluru",
        "cuisine": "Any",
        "dietary": "Vegetarian",
        "budget": 1000
    }
    retrieved = rag.retrieve(prefs, limit=10)
    for cand in retrieved:
        dietary_opts = [d.lower() for d in cand["restaurant"]["dietary_options"]]
        assert any("veg" in opt for opt in dietary_opts)

def test_rag_location_filtering():
    rag = RAGService()
    prefs = {
        "location": "Delhi",
        "cuisine": "Any",
        "dietary": "No preference"
    }
    retrieved = rag.retrieve(prefs, limit=5)
    for cand in retrieved:
        assert cand["restaurant"]["location"] == "Delhi"

def test_rag_no_match():
    rag = RAGService()
    prefs = {
        "location": "NonExistentCity12345",
        "cuisine": "Any"
    }
    retrieved = rag.retrieve(prefs, limit=5)
    assert len(retrieved) == 0
