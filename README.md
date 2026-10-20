# SmartDine AI: Real-Time, Location-Aware Restaurant Recommendation Platform

> **Final-Year B.Tech Computer Science Project**  
> **Topic**: A Real-Time, Location-Aware and Personalized Restaurant Recommendation Platform Using Generative AI and Retrieval-Augmented Generation (RAG).

## 1. Architecture Overview

SmartDine AI integrates real-time geospatial discovery, Bayesian review smoothing, and a 12-stage Retrieval-Augmented Generation (RAG) pipeline powered by Gemini AI and Google Places API (New).

```
                      React 19 Frontend
   - Voice Search with Web Speech API
   - Planar Radar Map View (Interactive SVG)
   - 12-Stage Real-Time RAG Visualizer
   - Bayesian Review & Aspect Safety Reports
                       │
                       ▼ (Strictly relative /api/* calls)
             Express Full-Stack Server
   - Location-bias & Haversine geo-engine
   - 12-Stage RAG Pipeline Orchestrator
   - Server-Side Google Places API (New)
   - Secure Image Proxy (/api/places/photo)
   - Safe Configuration Status Endpoint
          │                                  │
          ▼                                  ▼
 Google Maps Platform                   Gemini AI
 - Places API (New)                 - Query Intent Parser
 - Single Server Key:               - 12-Stage RAG Synthesis
   GOOGLE_MAPS_API_KEY              - Anti-Hallucination Audit
```

## 2. Google Maps Platform: Single-Key Architecture

SmartDine AI utilizes a streamlined, secure single-key architecture:

### Canonical Variable: `GOOGLE_MAPS_API_KEY`
- **Location**: Strictly server-side (`.env` or Cloud Run environment secrets).
- **APIs Used**:
  1. **Google Places API (New)**: Text Search (`/v1/places:searchText`) and Nearby Search (`/v1/places:searchNearby`).
  2. **Photo Media Proxy**: Server-side proxy (`/api/places/photo`) that fetches photo streams and serves them without exposing the key in image URLs.

### Why `VITE_GOOGLE_MAPS_API_KEY` Was Removed
- Variables prefixed with `VITE_` are statically embedded by Vite into the client-side JavaScript bundle during build time.
- SmartDine AI's frontend **does not load the Google Maps JavaScript SDK**. Map views are rendered natively via an interactive SVG radar map that projects latitude/longitude onto planar coordinates using the Haversine formula, and navigation links open Google Maps via standard search URLs (`googleMapsUri`).
- Exposing a server-side Places API credential through a `VITE_` variable presents an unnecessary security risk. By removing `VITE_GOOGLE_MAPS_API_KEY`, credentials remain strictly on the backend.

### Backward Compatibility
For legacy environments, if `GOOGLE_MAPS_API_KEY` is not set, the server seamlessly falls back to `GOOGLE_PLACES_API_KEY`. For all new deployments, set only `GOOGLE_MAPS_API_KEY`.

## 3. Google Cloud Console Credential Restrictions

To follow Google Cloud Platform best practices, configure your key restrictions in the [Google Cloud Console](https://console.cloud.google.com/apis/credentials):
1. **API Restrictions**:
   - Select **Restrict key**.
   - Check only:
     - **Places API (New)**
     - **Geocoding API** (if external geocoding is routed through Google)
2. **Application Restrictions**:
   - Select **IP addresses** (for VM/VPS deployments) or deploy via serverless environment secrets (Cloud Run / App Engine).
   - **Never select HTTP referrers (websites)** for this key, as this key is accessed strictly from your Node.js backend.

## 4. Secret Management & Credential Rotation
- **Zero Secret Exposure**: The codebase enforces safe configuration validation via `/api/system/config-status`. This endpoint checks whether `GOOGLE_MAPS_API_KEY` and `GEMINI_API_KEY` are present and validly formatted without printing or logging secret values.
- **Git Exclusions**: `.env`, `.env.*`, `*.pem`, `*.key`, and credentials are excluded in `.gitignore`.

## 5. Testing & Quality Assurance
SmartDine AI includes comprehensive automated test suites:
```bash
npm test
```
1. **`test/reviewsAndRanking.test.ts`**:
   - User authentication and session integrity.
   - Review creation, aspect rating validation, and duplicate handling.
   - Bayesian review score smoothing and neutral zero-review priors.
   - Mandatory catalog hard-filter integrity.
   - 12-Stage RAG backend trace execution and anti-hallucination candidate validation.
   - Local dining trends aggregation and analytics.
2. **`test/googlePlacesMock.test.ts`**:
   - Safe configuration validation (zero keys disclosed).
   - Google Places API (New) response parsing, price tiers, and dietary tags.
   - Photo proxy URL sanitization.
   - Graceful resilience against missing keys, HTTP 400, 403, 429, timeouts, and empty results.
3. **`test/authAndAuthorization.test.ts`**:
   - Valid logins and session token lifecycle.
   - Cross-user authorization and review ownership checks.
   - Logout invalidation and session revocation.
