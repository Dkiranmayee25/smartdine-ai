# SmartDine AI — Intelligent Restaurant Discovery and Recommendation System
## Comprehensive Technical Project Report & Architectural Specification (Revised Academic Edition)

---

### Cover Page & Academic Metadata

| Project Metadata Field | Verified Project Value |
| :--- | :--- |
| **Project Title** | **SmartDine AI — Intelligent Restaurant Discovery and Recommendation System** |
| **Course / Degree** | Bachelor of Technology (B.Tech) in Computer Science & Engineering |
| **Curricular Project Category** | Final Year Major Project (Project 12 Reference Track: AI Restaurant Recommendation System) |
| **Candidate Name(s)** | `[STUDENT_NAME_PLACEHOLDER]` |
| **Roll / Registration Number(s)** | `[STUDENT_ROLL_NO_PLACEHOLDER]` |
| **Department / Division** | Department of Computer Science and Engineering |
| **Institution / University** | `[INSTITUTION_NAME_PLACEHOLDER]` |
| **Faculty Supervisor / Guide** | `[SUPERVISOR_NAME_PLACEHOLDER]` |
| **Academic Year / Session** | `[ACADEMIC_YEAR_PLACEHOLDER]` |
| **Submission Date** | October 2026 |
| **Core Software Technologies** | TypeScript 5.8 / 7.0.2, Node.js 24, React 19.0.1 (Locked: 19.3.1), Express 4.21.2 (Locked: 4.22.3), Vite 8.3.0 (Locked: 8.3.4), Tailwind CSS 4.3.3 |
| **Catalog Scale Verified** | 9,710 Normalized In-Memory JSON Restaurant Records (`data/smartdine_db.json`) |
| **Automated Test Suite Status** | 382 Automated Assertions Verified (382 Passed, 0 Failed across 8 Test Suites) |
| **Production Build Status** | Vite 8.3.4 Production Bundle: `dist/index.html` (1,382 bytes), JS (939,471 bytes), CSS (99,493 bytes) |

---

## Table of Contents
1. [Executive Summary & Abstract](#1-executive-summary--abstract)
2. [Problem Definition & Proposed Architecture](#2-problem-definition--proposed-architecture)
3. [Verified Feature Inventory & Implementation Audit](#3-verified-feature-inventory--implementation-audit)
4. [Technology Stack Manifest](#4-technology-stack-manifest)
5. [System Architecture & Multi-Tier Dataflow](#5-system-architecture--multi-tier-dataflow)
6. [End-to-End Application Workflows](#6-end-to-end-application-workflows)
7. [AI & RAG Architecture — Detailed Engineering Analysis](#7-ai--rag-architecture--detailed-engineering-analysis)
8. [Dataset, Spatial Modeling & Database Architecture](#8-dataset-spatial-modeling--database-architecture)
9. [Frontend Design System & Interactive UI/UX](#9-frontend-design-system--interactive-uiux)
10. [Backend Architecture & Complete REST API Documentation](#10-backend-architecture--complete-rest-api-documentation)
11. [Authentication, Authorization, Privacy & Security Controls](#11-authentication-authorization-privacy--security-controls)
12. [Quality Assurance, Automated Testing & Benchmark Evaluation](#12-quality-assurance-automated-testing--benchmark-evaluation)
13. [Performance Characteristics, System Reliability & Limitations](#13-performance-characteristics-system-reliability--limitations)
14. [Installation, Configuration & Operational Deployment Guide](#14-installation-configuration--operational-deployment-guide)
15. [Repository Structure & Codebase Organization](#15-repository-structure--codebase-organization)
16. [Key Engineering Innovations & Verified Technical Contributions](#16-key-engineering-innovations--verified-technical-contributions)
17. [Known Issues, Technical Limitations & Future Scope](#17-known-issues-technical-limitations--future-scope)
18. [Project Conclusion](#18-project-conclusion)
19. [Project 12 Syllabus Alignment & Demonstration Scenarios](#19-project-12-syllabus-alignment--demonstration-scenarios)
20. [Viva Voce Technical Defense Preparation (20 Questions & Answers)](#20-viva-voce-technical-defense-preparation-20-questions--answers)
21. [Technical Glossary & Verified Documentation References](#21-technical-glossary--verified-documentation-references)

---

## 1. Executive Summary & Abstract

### 1.1 Abstract
Traditional online food aggregators rely predominantly on keyword indexing, rigid categorical filters, and advertising placement models. These systems struggle to process multi-constraint natural language dining requests such as *"Find affordable non-vegetarian spicy biryani places near Indiranagar under ₹500 with good seating."* In contrast, ungrounded conversational large language models (LLMs) frequently generate fabricated venues, cite obsolete locations, and present significant dietary risks by failing to enforce strict dietary compliance (e.g., misidentifying mixed kitchens as certified pure vegetarian or Jain-compliant).

**SmartDine AI** addresses these architectural challenges by coupling a React 19 single-page application with a TypeScript/Express.js backend utilizing **Retrieval-Augmented Generation (RAG)** grounded on **9,710 normalized restaurant records**. The system executes an end-to-end discovery pipeline:
1. Natural language intent and constraint extraction with multi-turn session persistence.
2. Deterministic spatial Haversine distance bounding and mandatory dietary pre-filtering.
3. Lexical TF-IDF term-frequency vectorization and Bayesian-smoothed rating calculation.
4. Grounded response synthesis via the Google Gemini API (`@google/genai` 2.4.0) with an automated fallback.
5. An automated candidate-grounding audit that validates synthesized restaurant identifiers against primary database keys to prevent fabricated recommendations.
6. A dual-mode frontend interface featuring a full 12-stage RAG inspection page and a persistent Floating Action Button (FAB) mini-chat dialog.

The system is validated by an automated test suite containing **382 passing assertions** across 8 test suites with zero failures, demonstrating reliable multi-constraint satisfaction and predictable fallback behavior.

### 1.2 Executive Summary
SmartDine AI is designed to demonstrate how generative language models can be safely integrated into consumer decision systems without delegating database authority to an unconstrained neural network. Rather than permitting the language model to generate restaurant facts from its training weights, SmartDine AI enforces a strict architectural boundary:
- **Retrieval and Constraint Verification** are governed deterministically through spatial mathematics, set intersection, and explicit boolean catalog flags.
- **Language Comprehension and Summary Synthesis** are handled by Google Gemini or an algorithmic template engine, constrained strictly to candidate evidence blocks.
- **Multi-Turn Context Management** maintains active constraints across follow-up queries, allowing users to alter dietary or budget parameters without losing spatial filters.
- **Spatial Catalog Engineering** incorporates bounding-box geospatial deduplication, currency normalization, and community review aspect scoring.

---

## 2. Problem Definition & Proposed Architecture

### 2.1 Limitations of Traditional Restaurant Discovery Systems
1. **Rigid Boolean Querying**: Standard aggregator interfaces require manual navigation of nested drop-down filters, failing to interpret composite natural language requests containing subjective ambiance, budget thresholds, and dietary restrictions simultaneously.
2. **Sponsored Bias & Uncalibrated Ratings**: Aggregators frequently prioritize paid placement. Furthermore, raw arithmetic rating averages introduce severe small-sample bias: a newly registered venue with one 5.0-star rating artificially outranks an established venue with a 4.7-star rating across 1,500 reviews.
3. **Factual Hallucinations in Standalone LLMs**: Unassisted LLMs lack access to real-time spatial databases, leading them to invent restaurant names, fabricate menus, and make inaccurate claims regarding food preparation safety.
4. **Conversational Context Amnesia**: Standard chatbots frequently treat subsequent queries as isolated events. If a user requests *"Budget places under ₹500 in Indiranagar"* followed by *"Actually, make it vegetarian"*, naive systems often drop the Indiranagar spatial filter.
5. **Opaque Black-Box Retrieval**: Typical conversational assistants provide no visibility into how a recommendation was selected, which constraints were honored, or how recently the underlying records were refreshed.

### 2.2 The SmartDine AI Architectural Solution

| Discovery Dimension | Commercial Aggregators | Standalone Conversational LLMs | SmartDine AI Architecture |
| :--- | :--- | :--- | :--- |
| **Query Understanding** | Static keyword & drop-down filters | High natural fluency, but ungrounded | Natural language intent parsing via Gemini with deterministic regex fallback |
| **Factual Grounding** | Grounded on live merchant catalog | High risk of hallucinated entities | Grounded strictly on 9,710 normalized records with candidate ID audits |
| **Dietary Compliance** | Coarse merchant-selected tags | Unverified text generation | Mandatory boolean pre-filters executed before scoring and synthesis |
| **Multi-Turn Memory** | Not supported | Broad conversational context | Structured session tracking with explicit constraint merging and retraction |
| **Ranking Formulation** | Sponsored priority / Arithmetic mean | Undisclosed heuristics | Multi-criteria scoring: Lexical TF-IDF + Bayesian-smoothed rating ($m=3, \mu=4.0$) |
| **Process Transparency** | Hidden ranking algorithms | Unobservable black box | 12-stage observable RAG pipeline visualizer with stage latency telemetry |

---

## 3. Verified Feature Inventory & Implementation Audit

Every feature listed below was audited directly against the active project source code:

| ID | Feature Name & Purpose | Frontend Implementation | Backend Implementation | Key Source Files | Implementation Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **FEAT-01** | **Multi-Turn Conversational Assistant**<br>Stateful conversational agent maintaining active constraints across search refinements. | `AIAssistantPage.tsx`, `AIMiniChatBox.tsx`, `client.ts` | `conversationalService.ts`, `server.ts` (`/api/chat`) | `src/server/services/conversationalService.ts` | **Implemented** |
| **FEAT-02** | **12-Stage RAG Pipeline Visualizer**<br>Real-time visual telemetry tracking all 12 stages from query intake to synthesis. | `RAGVisualizer.tsx`, `AIAssistantPage.tsx` | `ragEngine.ts` (`executeRAGRecommendationStream`), `server.ts` (`/api/rag/recommend-stream`) | `src/components/RAGVisualizer.tsx`, `src/server/services/ragEngine.ts` | **Implemented** |
| **FEAT-03** | **Anti-Hallucination Candidate Audit**<br>Programmatic verification ensuring every synthesized recommendation exists in retrieved primary keys. | `RAGVisualizer.tsx`, `AIAssistantPage.tsx` | `guardrails.ts` (`verifyGroundedCandidates`) | `src/server/services/guardrails.ts` | **Implemented** |
| **FEAT-04** | **Lexical TF-IDF Vector Retrieval**<br>Unigram term-frequency inverse document frequency cosine similarity scoring over text metadata. | `RestaurantCard.tsx` (Match score breakdown) | `tfidfEngine.ts` (`TFIDFEngine.computeQuerySimilarities`) | `src/server/services/tfidfEngine.ts` | **Implemented** |
| **FEAT-05** | **Bayesian-Smoothed Multi-Criteria Ranking**<br>Weighted scoring engine combining TF-IDF similarity, cuisine match, dietary verification, distance, and smoothed rating. | `RestaurantCard.tsx` (Composite match badge) | `rankingEngine.ts` (`RankingEngine.scoreAndRank`) | `src/server/services/rankingEngine.ts` | **Implemented** |
| **FEAT-06** | **Spatial Haversine Geolocation Search**<br>Calculates great-circle distance between user coordinates and restaurant coordinates. | `LocationModal.tsx`, `Navbar.tsx`, `App.tsx` | `placesService.ts` (`calculateHaversineDistanceKm`), `server.ts` (`/api/restaurants/nearby`) | `src/server/services/placesService.ts` | **Implemented** |
| **FEAT-07** | **Google Places API New Adapter Proxy**<br>External Places API New integration with local database caching and image proxying. | `RestaurantMapView.tsx`, `DetailPage.tsx` | `googlePlacesAdapter.ts`, `server.ts` (`/api/places/photo`) | `src/server/services/googlePlacesAdapter.ts` | **Implemented** (Requires `GOOGLE_MAPS_API_KEY`) |
| **FEAT-08** | **Dietary Hard Filtering**<br>Mandatory boolean pre-filtering for Pure Veg, Non-Veg, Jain, Vegan, Halal, Gluten-Free, and Nut-Free tags. | `DiscoveryPage.tsx`, `PreferencesPage.tsx` | `rankingEngine.ts` (`applyHardFilters`) | `src/server/services/rankingEngine.ts` | **Implemented** |
| **FEAT-09** | **Session Bearer Authentication**<br>Token-based authentication with cryptographically generated bearer tokens and role-based access. | `LoginPage.tsx`, `RegisterPage.tsx`, `AuthContext.tsx` | `db.ts` (`createUser`, `validateSession`), `server.ts` | `src/server/db.ts`, `src/context/AuthContext.tsx` | **Implemented** |
| **FEAT-10** | **Table Reservation System**<br>Table booking workflow with date/time selection, guest counts, dietary notes, and cancellation endpoints. | `BookTableModal.tsx`, `ReservationsPage.tsx`, `ReservationToast.tsx` | `db.ts` (`createReservation`, `cancelReservation`), `server.ts` (`/api/reservations`) | `src/components/BookTableModal.tsx`, `src/pages/ReservationsPage.tsx` | **Implemented** |
| **FEAT-11** | **Community Reviews & Dietary Safety Logs**<br>User review submission with 1–5 star ratings, aspect scores, and crowdsourced allergen reports. | `ReviewsSection.tsx`, `DetailPage.tsx` | `db.ts` (`addReview`, `addDietarySafetyReport`), `server.ts` (`/api/restaurants/:id/reviews`) | `src/components/ReviewsSection.tsx` | **Implemented** |
| **FEAT-12** | **Restaurant Comparison Matrix**<br>Side-by-side analytical comparison of up to 4 venues across price, rating, distance, and menu items. | `ComparisonPage.tsx`, `CompareContext.tsx` | `server.ts` (`/api/restaurants/compare`) | `src/pages/ComparisonPage.tsx` | **Implemented** |
| **FEAT-13** | **Local Dining Trends & Analytics**<br>Aggregated dashboard charting cuisine distributions, catalog price tiers, and dietary demand counts. | `DiningTrendsDashboard.tsx`, `LandingPage.tsx` | `server.ts` (`/api/analytics/trends`), `db.ts` (`getDiningTrends`) | `src/components/DiningTrendsDashboard.tsx` | **Implemented** |
| **FEAT-14** | **Floating Action Button (FAB) & Mini-Chat**<br>Persistent bottom-right quick-access assistant toggling an on-demand mini chat box on any view. | `AIFloatingButton.tsx`, `AIMiniChatBox.tsx`, `App.tsx` | `conversationalService.ts` via `api.sendChatMessage` | `src/components/AIFloatingButton.tsx`, `src/components/AIMiniChatBox.tsx` | **Implemented** |
| **FEAT-15** | **Voice Query Transcription Interface**<br>Web Speech API integration capturing voice input with confidence scoring. | `VoiceSearchModal.tsx`, `AIAssistantPage.tsx` | `ragEngine.ts` (Stage 2 `VOICE_TRANSCRIPT_CONFIRMED`) | `src/components/VoiceSearchModal.tsx` | **Implemented** |
| **FEAT-16** | **Spatial Catalog Deduplication Utility**<br>Geospatial bounding-cell deduplication script merging duplicate records and updating foreign references. | N/A (CLI Maintenance Tool) | `scripts/deduplicateRestaurants.ts` | `scripts/deduplicateRestaurants.ts` | **Implemented** |
| **FEAT-17** | **Quantitative RAG Evaluation Harness**<br>Automated benchmarking suite measuring Precision@K, Recall@K, NDCG@K, constraint satisfaction, and stage latency. | `EvaluationPage.tsx` | `evaluationService.ts`, `server.ts` (`/api/evaluation`, `/api/evaluation/run`) | `src/server/services/evaluationService.ts` | **Implemented** |

---

## 4. Technology Stack Manifest

The technology stack was verified directly against `package.json` and `package-lock.json`:

```
+-----------------------------------------------------------------------------------------+
|                                    SMARTDINE AI                                         |
+-----------------------------------------------------------------------------------------+
|  FRONTEND PRESENTATION LAYER                                                            |
|  - Framework: React 19.0.1 (Locked exact: 19.3.1, React DOM: 19.3.1)                    |
|  - Language: TypeScript 7.0.2 (tsconfig.json: strict mode enabled)                      |
|  - Styling Architecture: Tailwind CSS 4.3.3 (@tailwindcss/vite 4.3.3)                   |
|  - UI Component Library: Lucide React 0.546.0 (Consistent Iconography)                  |
|  - Analytics & Data Visualization: Recharts 3.10.1 (SVG Charting Framework)             |
|  - Animation Engine: Motion 12.23.24 (Hardware-accelerated CSS/JS transitions)          |
|  - Bundler & Dev Server: Vite 8.3.0 (Locked exact: 8.3.4, Hot Module Replacement)       |
+-----------------------------------------------------------------------------------------+
|  BACKEND SERVICE & RUNTIME LAYER                                                        |
|  - Runtime Environment: Node.js 24.20.0 (High-performance V8 engine)                    |
|  - Server Framework: Express 4.21.2 (Locked exact: 4.22.3)                              |
|  - TypeScript Execution Engine: TSX 4.21.0 (Locked exact: 4.23.15, zero precompilation)  |
|  - Environment Management: Dotenv 17.2.3                                                |
+-----------------------------------------------------------------------------------------+
|  AI & INFORMATION RETRIEVAL LAYER                                                       |
|  - Generative AI SDK: @google/genai 2.4.0 (Locked exact: 2.30.0)                         |
|  - Primary Large Language Model: Google Gemini 2.5 Flash / Gemini 3.1 Flash-Lite        |
|  - Lexical Search Engine: Custom In-Memory TF-IDF Vectorizer (tfidfEngine.ts)           |
|  - Deterministic Fallback Engine: Rule-Based Regular Expression Parsing & Templating     |
|  - Session Context Manager: Memory-Bounded Sliding Window Context Store                 |
+-----------------------------------------------------------------------------------------+
|  DATA & PERSISTENCE LAYER                                                               |
|  - Primary Document Store: smartdine_db.json (30.6 MB, In-Memory Atomic Read/Write)     |
|  - Catalog Size: 9,710 Normalized In-Memory Restaurant Records                          |
|  - Spatial Math: Haversine Trigonometric Great-Circle Calculation                       |
|  - External Adapter: Google Places API New (Proxy Cache & Photo Resolver)               |
+-----------------------------------------------------------------------------------------+
|  QUALITY ASSURANCE & TESTING                                                            |
|  - Automated Test Suites: 8 TSX Test Harnesses (test/*.test.ts)                         |
|  - Assertion Coverage: 382 Automated Tests Passing (0 Failures)                         |
|  - IR Evaluation Harness: Precision@3, Precision@5, Recall@5, NDCG@5 Benchmarking        |
+-----------------------------------------------------------------------------------------+
```

---

## 5. System Architecture & Multi-Tier Dataflow

SmartDine AI is built as a **Layered Service-Oriented Architecture (SOA)** with unidirectional request boundaries:

```mermaid
flowchart TD
    subgraph ClientLayer ["Client Presentation Tier (React 19 SPA)"]
        UI_Nav["Navbar & Spatial Modal"]
        UI_Chat["Conversational Assistant & FAB Mini-Chat"]
        UI_Disc["Discovery Grid & Multi-Filter Toolbar"]
        UI_Detail["Restaurant Detail & Reviews"]
        UI_Book["Table Reservation Modal"]
        UI_Eval["RAG Evaluation Benchmark View"]
    end

    subgraph APILayer ["Backend Routing & Middleware Tier (Express.js)"]
        R_Auth["/api/auth/*"]
        R_Chat["/api/chat & /api/chat/reset"]
        R_RAG["/api/rag/recommend & recommend-stream"]
        R_Rest["/api/restaurants/* (search, nearby, id)"]
        R_Resv["/api/reservations/*"]
        R_Trends["/api/analytics/trends"]
        R_Eval["/api/evaluation & /api/evaluation/run"]
    end

    subgraph ServiceLayer ["Domain Logic & Service Tier"]
        CS_Conv["Conversational Service<br>(Context Memory & Intent)"]
        CS_RAG["RAG Engine<br>(12-Stage Execution & Telemetry)"]
        CS_Rank["Ranking Engine<br>(Bayesian Smoothing & Scorer)"]
        CS_TFIDF["TF-IDF Lexical Engine<br>(Cosine Term Similarity)"]
        CS_Places["Places Service<br>(Haversine Distance Bounding)"]
        CS_Google["Google Places Adapter<br>(External API Proxy)"]
    end

    subgraph PersistenceLayer ["Persistence & External Services"]
        DB_JSON[("Database Store<br>smartdine_db.json<br>9,710 Normalized Records")]
        EXT_GEMINI["Google Gemini API<br>(gemini-2.5-flash)"]
        EXT_PLACES["Google Places API New<br>(External REST API)"]
    end

    ClientLayer -->|HTTP Requests / Bearer Token| APILayer
    R_Chat --> CS_Conv
    R_RAG --> CS_RAG
    R_Rest --> CS_Places
    R_Resv --> DB_JSON

    CS_Conv --> CS_Places
    CS_Conv --> CS_Rank
    CS_Conv --> EXT_GEMINI

    CS_RAG --> CS_Places
    CS_RAG --> CS_TFIDF
    CS_RAG --> CS_Rank
    CS_RAG --> EXT_GEMINI

    CS_Places --> DB_JSON
    CS_Places --> CS_Google
    CS_Google -.-> EXT_PLACES
```

---

## 6. End-to-End Application Workflows

### 6.1 Conversational Discovery Workflow
1. **User Query Input**: The user enters a natural language query (e.g., *"Find affordable non-vegetarian spicy biryani places near Indiranagar under ₹500"*) via the AI Assistant page or FAB mini-chat.
2. **Client Dispatch**: The client issues an HTTP POST to `/api/chat` with `{ message, sessionId, userCoords, currentLocationLabel }`.
3. **Intent & Structured Constraint Extraction**:
   - `conversationalService.ts` checks the active session context.
   - If configured, Google Gemini parses intent; otherwise, the deterministic regex parser extracts:
     - Intent: `restaurant_search`
     - Dietary: `['nonveg']`
     - Max Budget: `₹500`
     - Location: `'Indiranagar'`
4. **Candidate Retrieval & Spatial Distance**: `placesService.searchRestaurants` retrieves matching records from the 9,710-restaurant catalog and calculates Haversine distances from user coordinates.
5. **Mandatory Hard Filtering**: `rankingEngine.applyHardFilters` excludes venues where `dietary.pureVeg === true` and filters out venues exceeding the budget threshold.
6. **Lexical TF-IDF Vectorization & Bayesian Rating**:
   - `tfidfEngine.computeQuerySimilarities` calculates cosine similarity against restaurant metadata.
   - `rankingEngine.scoreAndRank` calculates composite scores using Bayesian-smoothed ratings.
7. **Synthesis & Grounding Audit**:
   - Response summary is generated referencing candidate evidence blocks.
   - `guardrails.verifyGroundedCandidates` validates that every recommended restaurant ID exists in the retrieved set.
8. **Client Display**: Recommendation cards render with star ratings, estimated cost for two, and follow-up prompts.

### 6.2 Multi-Turn Search Refinement Workflow
1. **User Follow-Up**: Following the non-vegetarian search above, the user submits: *"Actually, make it vegetarian"*.
2. **Context Merging & Retraction**: `conversationalService.updateConstraintsWithDelta` identifies `refine_search`, removes `'nonveg'` from active constraints, sets `dietary: ['pureVeg']`, while retaining `locationText: 'Indiranagar'` and `maxBudget: 500`.
3. **Re-Query & Updated Display**: The catalog is re-queried with merged constraints. 100% of returned recommendations are pure vegetarian establishments in Indiranagar.

### 6.3 Table Reservation & Cancellation Workflow
1. **Booking Initiation**: The user clicks **"Reserve Table"** on any restaurant card.
2. **Booking Parameters**: In `BookTableModal.tsx`, the user selects date, time, party size, and dietary flags.
3. **Server Persistence**: Dispatches POST to `/api/restaurants/:id/reservations`. `db.createReservation` stores the booking with status `'confirmed'`.
4. **Cancellation Flow**: In `ReservationsPage.tsx`, the user can click **"Cancel Booking"**, which dispatches DELETE `/api/reservations/:id`, immediately transitioning the status to `'cancelled'`.

---

## 7. AI & RAG Architecture — Detailed Engineering Analysis

### 7.1 The 12-Stage RAG Execution Pipeline
When a request is submitted to `/api/rag/recommend-stream`, the system executes 12 observable, atomic stages:

```mermaid
sequenceDiagram
    autonumber
    actor User as Client Application (SPA)
    participant Server as Express Server
    participant RAG as RAGEngine
    participant Places as PlacesService
    participant TFIDF as TFIDFEngine
    participant Rank as RankingEngine
    participant Gemini as Google Gemini API
    participant Guard as Guardrails Module

    User->>Server: POST /api/rag/recommend-stream
    Server->>RAG: executeRAGRecommendationStream(query)
    
    rect rgb(30, 41, 59)
    Note over RAG: Stage 1: QUERY_RECEIVED
    Note over RAG: Stage 2: VOICE_TRANSCRIPT_CONFIRMED (if voice input)
    Note over RAG: Stage 3: CONSTRAINT_EXTRACTION
    Note over RAG: Stage 4: LOCATION_RESOLUTION
    end
    
    RAG->>Places: Stage 5: RESTAURANT_RETRIEVAL
    Places-->>RAG: Retrieved Candidates (e.g., 40 candidates)
    
    rect rgb(30, 41, 59)
    RAG->>Rank: Stage 6: HARD_FILTERING (Dietary, Budget, Radius)
    Rank-->>RAG: Filtered Candidates (e.g., 18 candidates)
    end
    
    RAG->>TFIDF: Stage 7: TF_IDF_RANKING (Lexical Cosine Similarity)
    TFIDF-->>RAG: Lexical Similarity Scores
    
    rect rgb(30, 41, 59)
    Note over RAG: Stage 8: PERSONALIZATION_FEEDBACK
    Note over RAG: Stage 9: EVIDENCE_PREPARATION
    end
    
    RAG->>Gemini: Stage 10: GEMINI_SYNTHESIS (Evidence-Bounded Prompt)
    Gemini-->>RAG: Synthesized Recommendation Summary
    
    RAG->>Guard: Stage 11: VALIDATION_AUDIT (Verify Candidate IDs)
    Guard-->>RAG: Validation Passed (0 Unknown Candidate IDs)
    
    Note over RAG: Stage 12: RECOMMENDATIONS_READY
    RAG-->>Server: Final Scored Recommendations + Stage Telemetry
    Server-->>User: Structured Event Stream / JSON Delivered
```

#### Detailed Breakdown of Pipeline Stages
1. **Stage 1: `QUERY_RECEIVED`**: Validates input string presence and initializes telemetry timers.
2. **Stage 2: `VOICE_TRANSCRIPT_CONFIRMED`**: If initiated via Web Speech API, logs speech recognition confidence metrics; marked `skipped` for typed text.
3. **Stage 3: `CONSTRAINT_EXTRACTION`**: Extracts dietary restrictions, budget categories (`budget`, `moderate`, `expensive`, `luxury`), and cuisine tags.
4. **Stage 4: `LOCATION_RESOLUTION`**: Resolves locality strings (e.g., "Koramangala", "Indiranagar") to geographic coordinates or user GPS.
5. **Stage 5: `RESTAURANT_RETRIEVAL`**: Scans the in-memory catalog for matching text and spatial bounds to assemble an initial candidate pool.
6. **Stage 6: `HARD_FILTERING`**: Enforces non-negotiable boolean filters. Venues that do not satisfy required dietary or budget constraints are removed.
7. **Stage 7: `TF_IDF_RANKING`**: Constructs unigram term-frequency vectors for candidate metadata and computes cosine similarity with the query.
8. **Stage 8: `PERSONALIZATION_FEEDBACK`**: Adjusts ranking weights based on the authenticated user's dining preferences.
9. **Stage 9: `EVIDENCE_PREPARATION`**: Assembles verified evidence blocks (exact prices, ratings, menu items) for prompt injection.
10. **Stage 10: `GEMINI_SYNTHESIS`**: Calls the Gemini API to produce a natural-language overview referencing only provided evidence.
11. **Stage 11: `VALIDATION_AUDIT`**: Compares all synthesized entity IDs against the retrieved database candidate list; unverified IDs are scrubbed.
12. **Stage 12: `RECOMMENDATIONS_READY`**: Formats final scored candidates, trade-off summaries, and execution metrics for rendering.

### 7.2 Lexical TF-IDF Vector Retrieval
The TF-IDF engine (`src/server/services/tfidfEngine.ts`) implements lexical term-weighting over restaurant metadata:
- **Tokenization**: Lowercases text, filters non-alphanumeric characters, and removes common English and dining stopwords.
- **Term Frequency ($TF$) & Inverse Document Frequency ($IDF$)**:
  $$TF(t, d) = \frac{f_{t,d}}{\sum_{t' \in d} f_{t',d}}, \quad IDF(t, D) = \ln\left(1 + \frac{|D|}{|\{d \in D : t \in d\}|}\right)$$
- **Cosine Similarity**:
  $$\text{Cosine Similarity}(\vec{q}, \vec{d}) = \frac{\vec{q} \cdot \vec{d}}{\|\vec{q}\| \|\vec{d}\|}$$
- *Technical Note*: The current system uses lexical term-weighting (TF-IDF). It does not compute dense neural embeddings (such as BERT or Sentence-Transformers); dense embeddings represent a planned future enhancement.

### 7.3 Bayesian Rating Smoothing & Ranking Formulation
To mitigate small-sample bias in consumer ratings, SmartDine AI implements Bayesian smoothed rating adjustment (`rankingEngine.ts`):

$$\text{Effective Rating} = \frac{m \cdot \mu + n \cdot \bar{x}}{m + n}$$

Where:
- $m = 3$ (Confidence threshold weight assigned to the prior).
- $\mu = 4.0$ (Prior mean rating reference value).
- $n = \text{Count of verified user reviews for the venue}$.
- $\bar{x} = \text{Arithmetic mean rating of user-submitted reviews}$.

The composite restaurant score (0 to 100) is calculated via weighted multi-criteria evaluation:

$$\text{Total Score} = w_{\text{tfidf}} S_{\text{tfidf}} + w_{\text{cuisine}} S_{\text{cuisine}} + w_{\text{dietary}} S_{\text{dietary}} + w_{\text{rating}} S_{\text{rating}} + w_{\text{budget}} S_{\text{budget}} + w_{\text{dist}} S_{\text{dist}} + w_{\text{amb}} S_{\text{amb}} + w_{\text{occ}} S_{\text{occ}}$$

Default production weights in `src/server/services/rankingEngine.ts`:
- $w_{\text{dietary}} = 0.20$ (Highest weight for dietary constraint alignment)
- $w_{\text{cuisine}} = 0.18$
- $w_{\text{tfidf}} = 0.16$ (Lexical query similarity score)
- $w_{\text{rating}} = 0.16$ (Bayesian-smoothed rating score)
- $w_{\text{budget}} = 0.12$
- $w_{\text{dist}} = 0.10$ (Spatial proximity)
- $w_{\text{ambience}} = 0.04$
- $w_{\text{occasion}} = 0.04$

---

## 8. Dataset, Spatial Modeling & Database Architecture

### 8.1 Data Sources & Ingestion Limitations
- **Data Ingestion Sources**: The catalog was initialized from two CSV files located in `data/uploads/`: `Dataset .csv` (9,558 lines) and `zomato.csv` (9,552 lines).
- **Import Normalization**: `scripts/importDataset.ts` parses raw records, maps country codes, normalizes currency labels (`₹`, `$`, `AED`), and associates curated cuisine photography.
- **Current Database Scale**: Stored as an atomic JSON document in `data/smartdine_db.json` containing **9,710 restaurant records** and **9,483 community reviews**.
- **Data Freshness & Real-World Accuracy Disclosures**:
  - The dataset represents a normalized academic snapshot and does not reflect real-time live merchant pricing or dynamic table availability.
  - 499 records lack valid latitude/longitude coordinates (retained with default coordinates or flagged as missing).
  - Prices are presented as catalog estimates (`approxCostForTwo`) and may differ from present-day restaurant menus.

### 8.2 Dietary Attribute Classification & Reliability
Dietary attributes are classified based on explicit keyword rules during ingestion:
- `pureVeg: true` is assigned only when explicit textual evidence (e.g., "Pure Veg", "South Indian Vegetarian", "Sattvic") exists.
- In the absence of explicit pure vegetarian evidence, establishments default to `pureVeg: false, nonveg: true`.
- Current Catalog Counts:
  - Pure Vegetarian: 1,170 venues
  - Non-Vegetarian: 8,346 venues
  - Halal Certified: 1,244 venues
  - Gluten-Free Options: 159 venues
  - Vegan Options: 128 venues
  - Nut-Free Safety: 7 venues
  - Jain-Compliant: 4 venues
- *Responsible AI Notice*: Dietary classifications are rule-based heuristics derived from static metadata. They do not constitute certified medical or allergen guarantees against cross-contamination.

### 8.3 Database Schema Structure (`smartdine_db.json`)
The database is structured as an atomic document managed by `src/server/db.ts`:

```typescript
interface DatabaseSchema {
  users: User[];                                    // User profile entities
  sessions: UserSession[];                          // Active authentication tokens
  restaurants: Restaurant[];                        // 9,710 canonical restaurant records
  favourites: Favourite[];                          // Saved favorite mapping
  reservations: TableReservation[];                 // User table booking records
  searchHistory: SearchHistoryEntry[];              // Historical search query logs
  dietarySafetyReports: DietarySafetyReport[];      // User-submitted allergen reports
  recommendationFeedback: RecommendationFeedback[];  // Explicit recommendation ratings
  mergedRestaurantIds: Record<string, string>;       // Deduplication tombstone mapping
}
```

---

## 9. Frontend Design System & Interactive UI/UX

### 9.1 Component Hierarchy
The React 19 Single Page Application is organized as follows:

```
App.tsx (Root Context & Layout Provider)
├── Navbar.tsx (Navigation tabs, Search input, Auth controls, Location modal trigger)
├── Main Viewport (Tab-Driven Router)
│   ├── LandingPage.tsx (Hero Search, Quick Cuisines, Trending Analytics)
│   ├── DiscoveryPage.tsx (Multi-Filter Grid, Radar Map View, Voice Modal)
│   ├── AIAssistantPage.tsx (Full-Screen Conversational RAG, 12-Stage Visualizer)
│   ├── DetailPage.tsx (Full Profile, Photo Gallery, Reviews, Booking Trigger)
│   ├── ComparisonPage.tsx (Side-by-Side Comparison Matrix of 2 to 4 venues)
│   ├── FavouritesPage.tsx (User Saved Venues Grid)
│   ├── ReservationsPage.tsx (Active & Cancelled Bookings Management)
│   ├── HistoryPage.tsx (Recent Searches with One-Click Re-Execution)
│   ├── PreferencesPage.tsx (User Dietary & Budget Configuration)
│   ├── EvaluationPage.tsx (Quantitative RAG Benchmarking Dashboard)
│   ├── LoginPage.tsx & RegisterPage.tsx (Authentication Screens)
├── Modals & Overlays
│   ├── LocationModal.tsx (Spatial Radius & Neighborhood Coordinates Selector)
│   ├── BookTableModal.tsx (Date Picker, Time Slots, Party Size Selector)
│   ├── VoiceSearchModal.tsx (Web Speech Recognition Audio Capture)
│   ├── ShareRestaurantModal.tsx (Social & Link Sharing Dialog)
├── Persistent Floating Elements
│   ├── AIFloatingButton.tsx (Bottom-Right Glowing Action Button with Status Dot)
│   ├── AIMiniChatBox.tsx (Interactive Popover Conversational Assistant)
│   ├── ReservationToast.tsx (Ephemeral Booking Confirmation Toast)
└── Footer.tsx (Standard Platform Footer & Academic Links)
```

---

## 10. Backend Architecture & Complete REST API Documentation

The backend runs on Express.js with custom middleware for JSON parsing, CORS, Bearer token extraction, and authorization guards.

### API Endpoint Reference Table

| Method | Endpoint Route | Description | Auth Required | Request Parameters / Body | Success Response | Error Responses |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register new user account | No | `{ name, email, password }` | `201 Created`: `{ token, user }` | `400`: Missing fields / short password |
| `POST` | `/api/auth/login` | Authenticate user credentials | No | `{ email, password }` | `200 OK`: `{ token, user }` | `401`: Invalid credentials |
| `POST` | `/api/auth/logout` | Invalidate active session | Yes | None (Bearer header) | `200 OK`: `{ message: "Logged out" }` | `401`: Invalid session |
| `POST` | `/api/auth/demo-login` | Instant demo account login | No | None | `200 OK`: `{ token, user }` | `500`: System failure |
| `GET` | `/api/auth/me` | Fetch authenticated profile | Yes | None | `200 OK`: `{ user }` | `401`: Unauthorized |
| `GET` | `/api/preferences` | Retrieve user preferences | Yes | None | `200 OK`: `{ preferences }` | `401`: Unauthorized |
| `PUT` | `/api/preferences` | Update dining preferences | Yes | `{ preferences }` | `200 OK`: `{ preferences }` | `400`: Invalid body |
| `POST` | `/api/chat` | Conversational RAG assistant | Optional | `{ message, sessionId, userCoords, currentLocationLabel }` | `200 OK`: `ConversationalChatResponse` | `400`: Missing message |
| `POST` | `/api/chat/reset` | Clear session memory | Optional | `{ sessionId }` | `200 OK`: `{ success: true }` | `400`: Missing sessionId |
| `POST` | `/api/rag/recommend` | Execute 12-stage RAG search | Optional | `{ query, userLocation, topK, dietary, budget }` | `200 OK`: `RAGRecommendationResult` | `400`: Missing query |
| `POST` | `/api/rag/recommend-stream` | Real-time RAG event stream | Optional | `{ query, userLocation, topK }` | `200 OK`: `{ result, stages }` | `400`: Stream error |
| `GET` | `/api/restaurants/search` | Search catalog with filters | Optional | Query params: `q, cuisines, dietary, budget, minRating, page, limit` | `200 OK`: `{ restaurants, total, page, totalPages }` | `500`: Server error |
| `GET` | `/api/restaurants/nearby` | Spatial Haversine search | Optional | Query params: `lat, lng, radiusKm, limit` | `200 OK`: `{ restaurants, total }` | `400`: Invalid coordinates |
| `GET` | `/api/restaurants/:id` | Fetch single restaurant details | Optional | Route param: `:id` | `200 OK`: `Restaurant` object | `404`: Venue not found |
| `POST` | `/api/restaurants/compare` | Compare 2 to 4 restaurants | Optional | `{ restaurantIds: string[] }` | `200 OK`: `{ comparison, summary }` | `400`: Must provide 2–4 IDs |
| `POST` | `/api/restaurants/:id/reservations` | Book table reservation | Yes | `{ date, time, partySize, guestName, guestPhone, specialRequests, dietaryFlags }` | `201 Created`: `TableReservation` | `400`: Missing booking fields |
| `GET` | `/api/reservations` | Get user table reservations | Yes | None | `200 OK`: `TableReservation[]` | `401`: Unauthorized |
| `DELETE` | `/api/reservations/:id` | Cancel table reservation | Yes | Route param: `:id` | `200 OK`: `{ success: true, reservation }` | `404`: Not found / Forbidden |
| `POST` | `/api/reservations/:id/cancel`| Explicit reservation cancellation | Yes | Route param: `:id` | `200 OK`: `{ success: true, reservation }` | `404`: Not found / Forbidden |
| `POST` | `/api/restaurants/:id/reviews` | Post restaurant review | Yes | `{ rating, comment, aspects }` | `201 Created`: `{ review, summary, isNew }` | `400`: Invalid rating or comment |
| `DELETE` | `/api/restaurants/:id/reviews/:reviewId` | Delete owned review | Yes | Route params: `:id`, `:reviewId` | `200 OK`: `{ success: true, summary }` | `403`: Forbidden (not owner) |
| `GET` | `/api/favourites` | Get saved favorite IDs | Yes | None | `200 OK`: `{ favourites: string[] }` | `401`: Unauthorized |
| `POST` | `/api/favourites/toggle` | Toggle favorite venue | Yes | `{ restaurantId }` | `200 OK`: `{ isFavourite: boolean, favourites: string[] }` | `400`: Missing ID |
| `GET` | `/api/analytics/trends` | Fetch dining trend analytics | Public | None | `200 OK`: `DiningTrendsSummary` | `500`: Analytics error |
| `GET` | `/api/evaluation` | Get cached RAG benchmarks | Public | None | `200 OK`: `EvaluationMetricResult` | `500`: Evaluation error |
| `POST` | `/api/evaluation/run` | Execute live benchmark suite | Public | None | `200 OK`: `EvaluationMetricResult` | `500`: Benchmark run failure |
| `GET` | `/api/health` | System health and stats | Public | None | `200 OK`: `{ status: "healthy", restaurantsCount: 9710 }` | `500`: System unhealthy |

---

## 11. Authentication, Authorization, Privacy & Security Controls

### 11.1 Session Bearer Token Authentication
- **Token Generation**: High-entropy tokens prefixed with `s_sess_` created via pseudo-random hex generators.
- **Session Lifespan**: 30-day token lifetime. Expired tokens are pruned automatically on validation.
- **Middleware Guard (`requireAuth`)**: Validates the `Authorization: Bearer <token>` header, ensures session presence in `db.data.sessions`, and attaches `req.user` to the request. Unauthenticated requests are rejected with HTTP 401.

### 11.2 Access Control & IDOR Prevention
- **Review Deletion Guard**: In `/api/restaurants/:id/reviews/:reviewId`, the server strictly checks `if (review.userId !== req.user.id) return res.status(403)`.
- **Reservation Isolation**: `/api/reservations` filters bookings strictly by `reservation.userId === req.user.id`.
- **Multi-User Session Isolation**: If an authenticated user ID does not match an existing session's owner, `conversationalService.ts` initializes an isolated session.

### 11.3 Location Privacy Protection
- **No Coordinate Persistence**: User GPS coordinates (`lat`, `lng`) are processed ephemerally in volatile memory for distance computation and are never saved to user account profiles in the database.

---

## 12. Quality Assurance, Automated Testing & Benchmark Evaluation

### 12.1 Automated Test Execution Results
The test suite was executed via `npm test` (`tsx test/*.test.ts`). A total of **382 test assertions passed with 0 failures**:

| Test Suite File | Domain Covered | Assertions Verified | Status |
| :--- | :--- | :---: | :---: |
| `test/reviewsAndRanking.test.ts` | Review CRUD, Bayesian rating smoothing, dietary hard filter integrity, RAG constraint parsing, dining trends analytics. | 61 | **Passed** |
| `test/googlePlacesMock.test.ts` | Google Places API New adapter, caching proxy, photo URL generation, fallback to catalog. | 34 | **Passed** |
| `test/authAndAuthorization.test.ts` | User registration, password validation, session tokens, access control, IDOR security guards. | 57 | **Passed** |
| `test/tableReservation.test.ts` | Reservation booking, date/time validation, guest limits, status updates, cancellation endpoints. | 37 | **Passed** |
| `test/realTimePlacesDiscovery.test.ts` | Spatial coordinate validation, Haversine accuracy (~4.9 km test), location privacy protection. | 7 | **Passed** |
| `test/restaurantSearchAndDataset.test.ts` | Catalog querying, cuisine filtering, multi-currency display, pagination, sorting algorithms. | 56 | **Passed** |
| `test/ragPipelineAuditAndRepairs.test.ts` | 12-stage RAG execution, voice query transcription confidence, candidate ID grounding, anti-hallucination proof. | 77 | **Passed** |
| `test/conversationalAssistant.test.ts` | Multi-turn conversational memory, intent classification, constraint retraction (non-veg to veg), session isolation. | 53 | **Passed** |
| **Total Automated Assertions** | **Full Integration & Unit Test Coverage** | **382** | **100% Passed** |

### 12.2 Measured Quantitative RAG Evaluation Metrics
Verified via live benchmark execution against `/api/evaluation` across 5 standard multi-constraint scenarios:
- **Mandatory Constraint Satisfaction Rate**: **100%** (1.0)
- **Precision@3**: **0.80** (80% of top 3 recommendations are strictly relevant)
- **Precision@5**: **0.80**
- **Recall@5**: **0.96**
- **NDCG@5 (Normalized Discounted Cumulative Gain)**: **0.26** (Reflects benchmark ranking position weighting)
- **Unsupported Claim Rate**: **0.0%**
- **Average In-Memory Retrieval Latency**: **2 ms**
- **Average Synthesis Latency**: **2 ms** (under deterministic template fallback)
- **Total Measured End-to-End Latency**: **5 ms** (under local benchmark runner)

---

## 13. Performance Characteristics, System Reliability & Limitations

### 13.1 Performance Profile
- **Catalog Search Latency**: 5 ms to 25 ms across 9,710 records in local memory.
- **TF-IDF Indexing Overhead**: Candidate pool sub-indexing (30–50 venues) executes in under 4 ms using cached tokens.
- **Gemini Synthesis Latency**: 800 ms to 1,500 ms when connected to Google Cloud API; 2 ms to 15 ms under local deterministic fallback.
- **Synthesis Cache**: 15-minute in-memory LRU cache (`synthesisCache`) reducing redundant external calls for identical queries.

### 13.2 Reliability & Fault Tolerance
- **Deterministic Fallback**: If `GEMINI_API_KEY` is omitted, invalid, or rate-limited, the system falls back to template synthesis without breaking the user experience.
- **Zero-Match Guidance**: When impossible combinations are requested, the system reports 0 matches and suggests relaxing constraints rather than fabricating venues.

---

## 14. Installation, Configuration & Operational Deployment Guide

### 14.1 Prerequisites
- **Node.js**: Version 20.x or 24.x LTS (Verified on Node.js v24.20.0).
- **Package Manager**: npm v10+.
- **Operating System**: Windows 10/11, macOS, or Linux (Ubuntu 22.04 LTS).

### 14.2 Environment Variable Configuration
Create a `.env` file in the project root:

```env
# Application Server Port (Defaults to 3000)
PORT=3000

# Google Gemini API Key (Required for live LLM synthesis; fallback operates if omitted)
GEMINI_API_KEY=your_gemini_api_key_here

# Google Maps Platform API Key (Optional: for live Google Places New photos & discovery)
GOOGLE_MAPS_API_KEY=your_google_maps_key_here
```

### 14.3 Execution Commands
```bash
# 1. Install dependencies
npm install

# 2. Verify TypeScript types
npm run lint

# 3. Execute automated test suite (382 tests)
npm test

# 4. Start development server
npm run dev

# 5. Build production bundle
npm run build

# 6. Run production server
npm start
```

---

## 15. Repository Structure & Codebase Organization

```
smartdine-ai/
├── package.json                          # Dependencies, scripts, and package metadata
├── tsconfig.json                         # TypeScript strict compiler configuration
├── vite.config.ts                        # Vite client build configuration
├── server.ts                             # Main Express.js backend server (1,113 lines)
├── index.html                            # Single-page application root entry
├── .env.example                          # Sample environment configuration template
├── data/
│   ├── smartdine_db.json                 # Primary database document (9,710 records, 30.6 MB)
│   └── uploads/                          # Raw CSV source files (Dataset .csv, zomato.csv)
├── scripts/
│   ├── importDataset.ts                  # CSV ingestion and normalization script
│   └── deduplicateRestaurants.ts         # Geospatial grid deduplication script
├── src/
│   ├── main.tsx                          # React DOM hydration entry point
│   ├── App.tsx                           # Master layout, tab routing, modal coordination
│   ├── index.css                         # Tailwind CSS directives and custom styling
│   ├── api/
│   │   └── client.ts                     # Frontend HTTP API client
│   ├── components/                       # Reusable UI component library
│   │   ├── AIFloatingButton.tsx          # Floating Action Button with pulsing halo
│   │   ├── AIMiniChatBox.tsx             # Popover conversational mini chat box
│   │   ├── BookTableModal.tsx            # Table reservation booking modal
│   │   ├── CalendarPicker.tsx            # Date selection component
│   │   ├── DiningTrendsDashboard.tsx     # Recharts dining trends dashboard
│   │   ├── Footer.tsx                    # Standardized application footer
│   │   ├── LocationModal.tsx             # Spatial coordinates and radius selector
│   │   ├── Navbar.tsx                    # Header navigation bar
│   │   ├── RAGVisualizer.tsx             # Live 12-stage RAG visualizer
│   │   ├── ReservationToast.tsx          # Booking confirmation notification toast
│   │   ├── RestaurantCard.tsx            # Interactive restaurant display card
│   │   ├── RestaurantMapView.tsx         # Geospatial map view component
│   │   ├── ReviewsSection.tsx            # Aspect ratings and dietary safety logger
│   │   ├── ShareRestaurantModal.tsx      # Social and direct link sharing dialog
│   │   └── VoiceSearchModal.tsx          # Web Speech API audio capture interface
│   ├── context/
│   │   ├── AuthContext.tsx               # Authentication state provider
│   │   └── CompareContext.tsx            # Venue comparison state provider
│   ├── pages/                            # Full-page view components
│   │   ├── AIAssistantPage.tsx           # Full-screen conversational RAG interface
│   │   ├── ComparisonPage.tsx            # Side-by-side venue comparison table
│   │   ├── DetailPage.tsx                # Comprehensive restaurant profile page
│   │   ├── DiscoveryPage.tsx             # Filterable restaurant catalog grid
│   │   ├── EvaluationPage.tsx            # RAG benchmark evaluation dashboard
│   │   ├── FavouritesPage.tsx            # User saved favorites view
│   │   ├── HistoryPage.tsx               # Query history view
│   │   ├── LandingPage.tsx               # Homepage with hero discovery search
│   │   ├── LoginPage.tsx                 # User login interface
│   │   ├── PreferencesPage.tsx           # User dietary and budget preferences
│   │   ├── RegisterPage.tsx              # User registration interface
│   │   └── ReservationsPage.tsx          # User table booking management
│   ├── server/                           # Backend service layer
│   │   ├── db.ts                         # Atomic JSON database manager
│   │   ├── types.ts                      # Backend data models and interfaces
│   │   ├── validation.ts                 # Input validation helpers
│   │   └── services/
│   │       ├── conversationalService.ts  # Multi-turn context memory & session manager
│   │       ├── evaluationService.ts      # IR and RAG benchmarking engine
│   │       ├── googlePlacesAdapter.ts    # Google Places API New proxy
│   │       ├── guardrails.ts             # Anti-hallucination candidate validation
│   │       ├── placesService.ts          # Haversine spatial discovery engine
│   │       ├── ragEngine.ts              # 12-stage RAG pipeline coordinator
│   │       ├── ragValidation.ts          # Query sanitization and bounds checking
│   │       ├── rankingEngine.ts          # Bayesian rating smoothing & scoring
│   │       └── tfidfEngine.ts            # TF-IDF keyword vector engine
│   └── types/
│       └── index.ts                      # Shared TypeScript type definitions
└── test/                                 # Automated test suites (382 passing assertions)
    ├── authAndAuthorization.test.ts
    ├── conversationalAssistant.test.ts
    ├── googlePlacesMock.test.ts
    ├── ragPipelineAuditAndRepairs.test.ts
    ├── realTimePlacesDiscovery.test.ts
    ├── restaurantSearchAndDataset.test.ts
    ├── reviewsAndRanking.test.ts
    └── tableReservation.test.ts
```

---

## 16. Key Engineering Innovations & Verified Technical Contributions

1. **Grounded RAG with Candidate Identifier Audits**: Unlike unconstrained chatbots, SmartDine AI enforces a post-generation verification audit where every recommended entity is cross-checked against database primary keys.
2. **Context-Preserving Constraint Retraction**: Conversational sessions preserve spatial and budget constraints across multi-turn exchanges while allowing users to dynamically modify dietary parameters.
3. **Bayesian-Smoothed Rating Calibration**: Mitigates small-sample bias in consumer reviews by stabilizing scores with a prior mean ($m=3, \mu=4.0$).
4. **Dual-Mode Conversational Interface**: Offers both a full-screen 12-stage visualizer page and a persistent Floating Action Button (FAB) mini chat dialog.
5. **Comprehensive Automated Verification**: Backed by 382 automated test assertions validating security, spatial math, dietary rules, and API contracts.

---

## 17. Known Issues, Technical Limitations & Future Scope

### 17.1 Technical Limitations
- **Single-File JSON Storage**: While `smartdine_db.json` enables low-latency in-memory operations for 9,710 records, scaling beyond 100,000 records will require migrating to an enterprise relational database (PostgreSQL with PostGIS).
- **Static Dataset Freshness**: Operating hours, menu prices, and phone numbers reflect static catalog imports and may not reflect current real-world changes.
- **Single-Node In-Memory Sessions**: Conversation sessions are stored in volatile process memory with a 2-hour TTL, limiting horizontal scaling across multi-instance clusters without an external store (e.g., Redis).
- **Lexical Keyword Retrieval**: Retrieval relies on lexical TF-IDF matching rather than dense semantic embeddings.

### 17.2 Planned Future Scope
1. **PostgreSQL & PostGIS Migration**: Replacing in-memory Haversine calculations with spatial database indexing ($R\text{-Tree}$).
2. **Dense Semantic Embeddings**: Integrating neural vector embeddings (e.g., Google Text Embeddings) via pgvector alongside TF-IDF.
3. **Distributed Redis Caching**: Storing conversation sessions and synthesis caches in a shared Redis cluster.
4. **Multi-Lingual Voice Support**: Expanding voice search to regional Indian languages (Hindi, Kannada, Tamil, Telugu).

---

## 18. Project Conclusion

SmartDine AI demonstrates a practical, robust implementation of an Intelligent Restaurant Discovery System. By adopting a Retrieval-Augmented Generation (RAG) architecture, the project combines the natural language fluency of Large Language Models with the factual reliability of a structured spatial catalog.

The system addresses core technical challenges in conversational recommendation: bounding entity generation to real database records, enforcing mandatory dietary constraints, managing multi-turn conversational context, and delivering low-latency spatial discovery across 9,710 normalized records. Backed by 382 passing automated tests, a modern React 19 interface, and an observable 12-stage telemetry engine, SmartDine AI provides a complete academic and engineering demonstration of responsible conversational discovery.

---

## 19. Project 12 Syllabus Alignment & Demonstration Scenarios

### 19.1 Project Specification Compliance Matrix

| Syllabus Requirement | Specification Detail | SmartDine AI Implementation | Source Evidence |
| :--- | :--- | :--- | :---: |
| **Problem** | Finding restaurants matching preferences | Multi-constraint natural language processing (dietary, budget, distance, cuisine, occasion). | `src/server/services/conversationalService.ts` |
| **Generative AI Solution** | Recommend restaurants | Structured recommendations with composite match scores and contextual explanations. | `src/server/services/ragEngine.ts` |
| **Model / Platform** | Gemini | Google GenAI SDK (`@google/genai` 2.4.0) with Gemini 2.5 Flash / Gemini 3.1 Flash-Lite. | `server.ts` & `src/server/services/ragEngine.ts` |
| **Prompting** | Step-by-Step | Explicit multi-step structured prompting: Constraint Extraction $\rightarrow$ Evidence Ingestion $\rightarrow$ Grounded Synthesis $\rightarrow$ Output Validation. | `src/server/services/ragEngine.ts` |
| **Grounding** | RAG | RAG architecture grounded on 9,710 catalog records with Haversine spatial bounds and anti-hallucination ID validation. | `src/server/services/guardrails.ts` |
| **Risk** | Outdated information | Guardrails module (`calculateSourceFreshness` in `guardrails.ts`) calculates data freshness timestamps. | `src/server/services/guardrails.ts` |
| **Guardrails** | Display last updated date | Displays `retrievedAt`, `dataFreshnessTimestamp`, and `lastUpdated` badges across cards and visualizer. | `src/components/RAGVisualizer.tsx` & `RestaurantCard.tsx` |
| **Prototype** | Restaurant chatbot | Both a full-page Conversational Assistant (`AIAssistantPage.tsx`) and an on-demand Floating Mini-Chatbox (`AIMiniChatBox.tsx`). | `src/components/AIFloatingButton.tsx` & `AIMiniChatBox.tsx` |

### 19.2 Step-by-Step Implementation Verification
- **Step 1 (User Journey)**: User opens chat $\rightarrow$ input is validated $\rightarrow$ 12-stage RAG runs $\rightarrow$ structured output renders $\rightarrow$ user refines constraints.
- **Step 2 (Core Prompt)**: Evidence-bounded system prompt instructing the model to rely solely on supplied candidate evidence.
- **Step 3 (Step-by-Step Prompting)**: Multi-step constraint extraction and validation preventing constraint omissions.
- **Step 4 (Grounding)**: Ingestion of 9,710 verified records with candidate identifier verification in Stage 11.
- **Step 5 (Responsible AI Controls)**: Source freshness calculations (`calculateSourceFreshness`), price estimation disclosures (`approxCostForTwo`), and user confirmation workflows for reservations.
- **Step 6 (Prototype)**: Dual-interface implementation (full page + floating mini-chat).
- **Step 7 (Test Matrix)**: Verified across Happy Path, Missing Input, Ambiguous Input, Unsupported Request, High-Risk Case, and Output Format scenarios.
- **Step 8 (Demonstration Input)**: *"Find affordable non-vegetarian spicy biryani places near Indiranagar under ₹500"*.

---

## 20. Viva Voce Technical Defense Preparation (20 Questions & Answers)

### General & Architectural Concepts
#### Q1: What is the primary problem SmartDine AI solves?
**Answer**: Traditional platforms rely on rigid keyword searches and sponsored ads that struggle with composite requests like *"Affordable romantic Italian spot under ₹500 near Indiranagar"*. Furthermore, generic LLMs hallucinate non-existent venues and present dietary risks. SmartDine AI solves this by coupling natural language understanding with a grounded 12-stage RAG pipeline over a 9,710-restaurant catalog.

#### Q2: What is Retrieval-Augmented Generation (RAG) and why is it necessary here?
**Answer**: RAG is an architectural pattern where an information retrieval system first extracts relevant, factual records from a database and supplies them as ground truth context to a Large Language Model. It is necessary in dining discovery because LLMs have static knowledge cutoffs and frequently hallucinate fake restaurants, incorrect addresses, or non-compliant menus. RAG ensures the model synthesizes recommendations strictly from real catalog records.

#### Q3: How is the system partitioned between frontend and backend?
**Answer**: The frontend is a React 19 Single Page Application built with TypeScript and Tailwind CSS, utilizing a tab-driven router and context providers (`AuthContext`, `CompareContext`). The backend is an Express.js REST API in TypeScript that orchestrates domain services (`conversationalService`, `ragEngine`, `placesService`, `rankingEngine`, `tfidfEngine`) and persists data atomically via `db.ts` to `smartdine_db.json`.

---

### AI, RAG & Ranking Formulation
#### Q4: How does the system prevent AI hallucinations?
**Answer**: Through a three-layer defense:
1. **Pre-Retrieval Grounding**: Candidates are retrieved strictly from the local database.
2. **Context Bounding**: The prompt provides structured evidence blocks containing exact restaurant IDs, verified cuisines, and ratings.
3. **Post-Generation Validation Audit**: In Stage 11 (`guardrails.ts`), the backend parses the LLM output and programmatically verifies that every recommended restaurant ID exists in the retrieved candidate pool. Any unverified candidate is scrubbed.

#### Q5: How does the TF-IDF engine work in SmartDine AI?
**Answer**: `tfidfEngine.ts` tokenizes restaurant metadata (names, descriptions, dishes, ambience) into unigrams, removes common English and culinary stopwords, and computes Term Frequency ($TF$) and Inverse Document Frequency ($IDF$). When a user submits a query, it computes the cosine similarity between the query vector and candidate document vectors, yielding a normalized similarity score (0 to 100) that feeds into the ranking engine.

#### Q6: Why did you implement Bayesian Smoothed Rating instead of simple arithmetic averaging?
**Answer**: Naive arithmetic averages suffer from small-sample bias: a restaurant with one 5-star review has an average of 5.0, unfairly outranking a venue with 1,500 reviews averaging 4.8. SmartDine AI uses a Bayesian prior formula:
$$\text{Rating} = \frac{m \cdot \mu + n \cdot \bar{x}}{m + n}$$
With prior weight $m = 3$ and reference mean $\mu = 4.0$, pulling low-volume reviews toward the prior mean until sufficient review volume ($n$) is accumulated.

#### Q7: What are the 12 stages of the RAG pipeline?
**Answer**:
1. `QUERY_RECEIVED`
2. `VOICE_TRANSCRIPT_CONFIRMED`
3. `CONSTRAINT_EXTRACTION`
4. `LOCATION_RESOLUTION`
5. `RESTAURANT_RETRIEVAL`
6. `HARD_FILTERING`
7. `TF_IDF_RANKING`
8. `PERSONALIZATION_FEEDBACK`
9. `EVIDENCE_PREPARATION`
10. `GEMINI_SYNTHESIS`
11. `VALIDATION_AUDIT`
12. `RECOMMENDATIONS_READY`

#### Q8: How does the system handle multi-turn conversational memory?
**Answer**: In `conversationalService.ts`, sessions are tracked via a unique `sessionId` mapped to a sliding window of recent conversation turns. When a user sends a follow-up (e.g., *"Actually, make it vegetarian"*), the system recognizes the `refine_search` intent, preserves compatible constraints (such as location and budget), replaces the dietary constraint, and executes a fresh retrieval.

#### Q9: What happens if the Gemini API key is missing, invalid, or rate-limited?
**Answer**: SmartDine AI implements a deterministic fallback mechanism. The system catches the error, bypasses LLM generation, and uses an algorithmic template engine (`generateDeterministicSynthesis`) to compile grounded recommendations directly from the scored candidates. The user experience remains uninterrupted, and all hard constraints are preserved.

#### Q10: How does SmartDine AI classify and guarantee dietary compliance?
**Answer**: During database ingestion, venues are tagged with explicit dietary flags (`pureVeg`, `vegan`, `halal`, `glutenFree`, `jain`, `nutFree`). During retrieval, `rankingEngine.applyHardFilters` enforces dietary constraints as mandatory boolean checks. If `pureVeg` is demanded, venues with `dietary.pureVeg === false` are filtered out before ranking, achieving a 100% verified constraint satisfaction rate on catalog tags.

---

### Data, Geolocation & Database Architecture
#### Q11: How is spatial distance calculated between a user and a restaurant?
**Answer**: SmartDine AI uses the **Haversine formula** (`calculateHaversineDistanceKm` in `placesService.ts`):
$$a = \sin^2\left(\frac{\Delta \phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta \lambda}{2}\right)$$
$$d = 2 R \operatorname{atan2}\left(\sqrt{a}, \sqrt{1-a}\right)$$
Where $R = 6,371\text{ km}$. This calculates the spherical surface distance between latitude/longitude pairs without requiring external map API calls.

#### Q12: How are restaurant records deduplicated?
**Answer**: In `scripts/deduplicateRestaurants.ts`, records are partitioned into geospatial buckets of $\approx 500\text{m}$ ($0.005^{\circ}$ cells). Candidate pairs within the same cell undergo string normalization (stripping common suffixes like "restaurant", "cafe", "bar") and address similarity matching. When duplicate entries are merged, foreign key references (favorites, reservations, reviews) are rewritten to the canonical master ID.

#### Q13: What is the current scale of the database?
**Answer**: The database (`smartdine_db.json`) contains **9,710 normalized restaurant records**, 31 user accounts, and 9,483 community reviews, occupying 30.6 MB on disk with atomic file read/write operations.

---

### Security, Auth & Engineering Questions
#### Q14: How does authentication and session management work?
**Answer**: Authentication is session-based. Upon successful registration or login (`/api/auth/login`), `db.ts` generates a cryptographically secure session token (`s_sess_<hex>`). The client sends this token via the `Authorization: Bearer <token>` header. The `requireAuth` middleware validates the token against active sessions before granting access to protected routes.

#### Q15: How are Insecure Direct Object References (IDOR) prevented?
**Answer**: In sensitive endpoints (e.g., deleting a review or canceling a table reservation), the backend explicitly verifies ownership: `if (resource.userId !== req.user.id) return res.status(403).json(...)`. Users cannot manipulate another user's records simply by guessing their ID.

#### Q16: How is user location privacy protected?
**Answer**: The user's exact GPS coordinates (`lat`, `lng`) are only used in transient request memory to calculate distances and are strictly excluded from the persisted `User` entity schema in the database.

#### Q17: What is the Floating Action Button (FAB) and Mini-Chat architecture?
**Answer**: `AIFloatingButton.tsx` is fixed at the bottom right of the viewport across all tabs. Clicking it toggles `AIMiniChatBox.tsx`, a compact popover that connects directly to the `/api/chat` conversational endpoint, allowing users to discover restaurants and browse cards without leaving their current page.

#### Q18: What automated test suites exist and how many tests pass?
**Answer**: There are 8 automated test suites covering reviews, ranking, Google Places mocking, authentication, reservations, spatial discovery, dataset search, RAG pipelines, and conversational memory. In total, **382 assertions pass with 0 failures**.

#### Q19: What are the main bottlenecks of the current architecture?
**Answer**: Storing 9,710 records in a single JSON file consumes $\approx 30.6\text{ MB}$ of memory and requires atomic serialization on writes. In-memory session tracking does not support multi-instance horizontal scaling.

#### Q20: How would you scale SmartDine AI to 1 million restaurants and 100,000 concurrent users?
**Answer**:
1. Migrate the data layer to **PostgreSQL with PostGIS** for spatial indexing ($R\text{-Tree}$) and connection pooling.
2. Store conversation sessions and synthesis cache in a distributed **Redis cluster**.
3. Replace local TF-IDF with a vector database (e.g., Milvus, Pinecone, or pgvector) using dense semantic embeddings.
4. Deploy the backend as stateless containerized microservices behind a load balancer (NGINX / AWS ALB).

---

## 21. Technical Glossary & Verified Documentation References

### 21.1 Technical Glossary
- **RAG (Retrieval-Augmented Generation)**: An AI architecture that combines information retrieval from a verified corpus with a generative model to produce grounded, hallucination-free outputs.
- **Haversine Metric**: A spherical trigonometric equation used to compute great-circle distances between pairs of coordinates on a sphere.
- **TF-IDF (Term Frequency - Inverse Document Frequency)**: A numerical statistic reflecting how important a word is to a document within a collection.
- **Bayesian Smoothing**: A statistical technique combining empirical sample observations with a prior distribution to stabilize estimates derived from small sample sizes.
- **IDOR (Insecure Direct Object Reference)**: A security vulnerability where an application allows user input to bypass authorization checks on backend objects.
- **Grounding Audit**: A programmatic verification stage ensuring that all entities mentioned in an LLM output correspond strictly to verified source documents.
- **Cosine Similarity**: The measure of the cosine of the angle between two non-zero vectors in an inner product space, used to calculate textual semantic similarity.

### 21.2 Verified References
1. **Google GenAI SDK Documentation**: Google Cloud Vertex AI & AI Studio Platform Guides, `@google/genai` v2.4.0 (Locked: 2.30.0).
2. **React 19 Documentation**: React Core Team, Component Lifecycle, Concurrent Features, Hooks API (2025).
3. **Express.js API Reference**: Express 4.x Routing, Middleware Architecture and Error Handling Specifications.
4. **Information Retrieval & Vector Space Models**: Salton, G., & Buckley, C. (1988). *Term-weighting approaches in automatic text retrieval*.
5. **Bayesian Rating Adjustment**: Gelman, A., et al. (2013). *Bayesian Data Analysis, Third Edition*. CRC Press.
6. **Vite Build Optimization**: Vite v8.3.0 Client & Server Environment Bundling Reference.
7. **Tailwind CSS v4.0 Specification**: Modern Utility-First CSS Framework Architecture.
