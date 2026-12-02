# Tastewise RAG extraction bundle

This bundle extracts the core Tastewise AI RAG implementation from the supplied archive and includes key Smart Dine files for comparison.

## Tastewise core
- `backend/rag_service.py`: loads approved restaurant records, applies location/rating/dietary constraints, scores matches, and returns ranked candidates with evidence.
- `backend/gemini_service.py`: preference extraction and Gemini-powered recommendation explanations, with fallback behavior.
- `backend/validation.py`: validates and normalizes preferences.
- `backend/guardrails.py`: freshness checks, text guardrails, and grounded-candidate verification.
- `backend/prompts.py`: grounded generation prompt templates.
- `backend/main.py`: FastAPI API integration reference.
- `data/restaurants.json`: approved restaurant knowledge base used by the RAG service.
- `tests/`: relevant retrieval and recommendation tests.

## Smart Dine reference
`smartdine_reference/` contains the existing Smart Dine RAG, TF-IDF, ranking, Places, types, visualizer, API client, and server files. These are included for side-by-side comparison, not copied into Tastewise's Python backend.

## Run Tastewise Python tests
From the root of a complete Tastewise project (with package layout preserved):

```bash
pip install -r requirements.txt
python -m pytest tests/test_rag.py tests/test_recommendations.py
```

The extracted subset is a reference bundle rather than a standalone deployment: `backend/main.py` imports additional application modules such as `backend/database.py` and `backend/auth.py`, which are not included because they are not part of the RAG core. Use the original project for running the full API.

## Important integration note
Smart Dine is TypeScript/Express and Tastewise's backend RAG modules are Python/FastAPI. The Smart Dine reference files are provided so the logic can be ported/adapted; Python files cannot be imported directly into the TypeScript server. Also review dataset field names and constraint semantics before deployment.
