# CHAPTER 6: SYSTEM DESIGN AND IMPLEMENTATION

## 6.1 System Architecture and Design Principles

SmartDine AI is architected as a decoupled, multi-tier software system engineered for high availability, factual grounding, and strict data isolation. Rather than deploying an opaque black-box architecture, the system enforces a clear separation of concerns across four collaborating architectural tiers: Presentation, Application Gateway, Domain Services, and Data/AI Persistence.

```
+--------------------------------------------------------------------------------------------------+
| [FIGURE 6.1: High-level architectural overview of SmartDine AI - from mermaid-diagram.svg]       |
+--------------------------------------------------------------------------------------------------+
```
*Figure 6.1 illustrates the structural interaction between the React 19 presentation layer, Express API gateway, domain computational services, and the persistence/AI layer.*

### Core Engineering Design Principles
1. **Separation of Deterministic Logic and Neural Generation:** Non-negotiable dietary safety rules and spatial bounding calculations are executed through deterministic algorithms. The generative AI model (Google Gemini) is restricted to linguistic synthesis conditioned strictly on verified candidate evidence.
2. **Post-Generation Candidate Verification Audit:** The system implements an automated Stage 11 programmatic audit that intercepts the LLM output, extracting entity identifiers and verifying their presence in the candidate database pool before transmitting the response to the user.
3. **Insecure Direct Object Reference (IDOR) Prevention:** All mutation endpoints enforce strict ownership validation. Users can only edit or cancel reservations and reviews where `record.userId === req.user.id`. Conversational sessions enforce boundary isolation: accessing a session ID belonging to another user results in transparent initialization of a new, isolated dialogue state.
4. **Restricted Area Cloaking (Anti-Enumeration):** Unauthorized access attempts to `/admin/*` or `/owner/*` routes by standard diners render a standard HTTP 404 "Page Not Found" screen rather than an HTTP 403 Forbidden error, preventing malicious actors from enumerating administrative routes.

---

## 6.2 Module-Wise Implementation

```
====================================================================================================
TABLE 6.1
CORE BACKEND COMPUTATIONAL SERVICES AND IMPLEMENTATION SOURCE MAPPINGS
====================================================================================================
Service Module Name           Source File Path                    Primary Functional Responsibility
----------------------------------------------------------------------------------------------------
Database Manager              src/server/db.ts                    Atomic JSON document persistence, CRUD operations,
                                                                  password strength validation, and audit logging.
RAG Pipeline Coordinator      src/server/services/ragEngine.ts    Orchestration of 12-stage RAG pipeline, evidence
                                                                  block formatting, and deterministic fallback.
TF-IDF Vector Engine          src/server/services/tfidfEngine.ts  Unigram lexical tokenization, inverse document
                                                                  frequency computation, and cosine similarity.
Ranking & Scoring Engine      src/server/services/rankingEngine.ts Bayesian rating smoothing (m=3, μ=4.0), hard
                                                                  filtering, and composite multi-criteria scoring.
Spatial Places Service        src/server/services/placesService.ts Spherical Haversine distance calculations and
                                                                  geographic coordinate bounding box searches.
Live Discovery Service        src/server/services/liveDiscoveryService.ts Spatial grid-cell caching, adaptive radius
                                                                  expansion (1 to 15 km), and live provider proxies.
Guardrails Audit Service      src/server/services/guardrails.ts   Stage 11 candidate ID regex extraction and
                                                                  anti-hallucination database verification.
Conversational State Service  src/server/services/conversationalService.ts Multi-turn session memory tracking, intent
                                                                  parsing, constraint merging, and retraction.
Group Dining Service          src/server/services/groupPlanService.ts Social dining rooms, 32-char share codes, member
                                                                  voting, and live arrival headcount coordination.
Split-Bill Service            src/server/services/splitBillService.ts Itemized bill splitting, tip/tax pro-rata
                                                                  distribution, and UPI deep-link generation.
Evaluation Benchmark Service  src/server/services/evaluationService.ts Execution of standardized 5-scenario benchmark
                                                                  suite measuring P@3, P@5, R@5, NDCG@5, and latency.
====================================================================================================
```

Table 6.1 catalogs the primary server-side computational services and their concrete source file mappings.

### 6.2.1 Frontend Single-Page Application (React 19)
The client interface is constructed using React 19 functional components, TypeScript, and Tailwind CSS v4, coordinated by `App.tsx` and `AppShell.tsx`:
* **Dual Conversational UI:**
  * *Full-Screen Assistant (`AIAssistantPage.tsx`):* An immersive view integrating `RAGVisualizer.tsx` to provide real-time visual progress across the 12 execution stages, displaying candidate counts and latency telemetry alongside verified recommendation cards (`RestaurantCard.tsx`).
  * *Persistent Mini-Chatbot (`AIMiniChatBox.tsx`):* A floating action button (FAB) popover accessible across all application screens, enabling conversational search without navigating away from the current view.
* **Context Providers:** Global application state is modularized into dedicated React context providers:
  * `AuthContext.tsx`: Tracks user authentication, cryptographic bearer tokens, and RBAC roles.
  * `LocationContext.tsx`: Interfaces with `navigator.geolocation`, stores active coordinates, computes Haversine distance shifts, and invokes reverse geocoding.
  * `LanguageContext.tsx`: Provides multi-lingual localization supporting 5 languages (English, Hindi, Kannada, Telugu, Tamil).
  * `ThemeContext.tsx`: Dynamically manages 4 contrast-compliant themes (daylight, night, cozy, romantic).
  * `CompareContext.tsx`: Coordinates side-by-side matrix comparisons for up to 4 venues.
* **Specialized Modals:** Interactive dialog components including `BookTableModal.tsx` (calendar date picker, time slot, party size, seating preferences), `SplitBillModal.tsx` (equal, itemized, custom, and treat split modes), `VoiceSearchModal.tsx` (Web Speech API audio visualizer), and `ShareRestaurantModal.tsx`.

```
+--------------------------------------------------------------------------------------------------+
| [FIGURE 6.2: Table reservation booking and status lifecycle state chart - from lifecycle.svg]    |
+--------------------------------------------------------------------------------------------------+
```
*Figure 6.2 displays the state lifecycle transitions for table reservations: confirmed, seated, completed, and cancelled.*

### 6.2.2 Backend Application Gateway & REST Endpoints (Express.js)
The server entry point (`server.ts`, 1,113 lines) registers 208 REST API endpoints and Server-Sent Event (SSE) streams. Key architectural middleware includes:
* **Authentication Guard (`requireAuth`):** Extracts `Authorization: Bearer <token>` headers, validates tokens against active sessions in `db.ts`, attaches `req.user`, and rejects unauthorized requests with HTTP 401.
* **Role-Based Guards (`requireAdmin`, `requireOwnerOrStaff`):** Verifies role privileges and enforces tenant isolation.
* **Server-Sent Events (SSE):** Provides real-time event streaming over persistent connections (`/api/realtime/stream` and `/api/plans/:id/live/stream`), delivering notification updates and collaborative group dining voting events without client-side polling.

```
+--------------------------------------------------------------------------------------------------+
| [FIGURE 6.3: Conversational assistant intent routing and evidence synthesis - from cul assis.svg]|
+--------------------------------------------------------------------------------------------------+
```
*Figure 6.3 depicts the conversational assistant intent classification, constraint extraction, and candidate evidence synthesis pipeline.*

### 6.2.3 The 12-Stage RAG Pipeline (`ragEngine.ts`)
The execution flow operates through 12 atomic stages:
1. `QUERY_RECEIVED`: Validates query length, strips control characters, initializes performance timers.
2. `VOICE_TRANSCRIPT_CONFIRMED`: Ingests speech confidence metrics from `VoiceSearchModal.tsx`; marked `skipped` for text queries.
3. `CONSTRAINT_EXTRACTION`: Invokes Google Gemini or deterministic regex parsing to identify dietary, budget, cuisine, and ambience constraints.
4. `LOCATION_RESOLUTION`: Resolves locality text to spatial coordinates via a local gazetteer or extracts active GPS coordinates.
5. `RESTAURANT_RETRIEVAL`: Executes spatial bounding queries on `smartdine_db.json` to extract 30–50 candidate venues.
6. `HARD_FILTERING`: Deterministic boolean filtering eliminating non-compliant establishments (e.g., pureVeg, Jain, budget caps).
7. `TF_IDF_RANKING`: Tokenizes candidate profiles and computes cosine similarity with query terms.
8. `PERSONALIZATION_FEEDBACK`: Modulates scores based on user dining history and saved favorites.
9. `EVIDENCE_PREPARATION`: Synthesizes verifiable candidate fact blocks containing IDs, verified prices, ratings, and cuisines.
10. `GEMINI_SYNTHESIS`: Google Gemini (`gemini-2.5-flash`) synthesizes natural-language explanations strictly from evidence blocks.
11. `VALIDATION_AUDIT`: Stage 11 programmatic guardrails parse emitted text and verify candidate IDs against primary database keys.
12. `RECOMMENDATIONS_READY`: Packages final scored candidates, trade-off notes, and latency telemetry for client hydration.

```
+--------------------------------------------------------------------------------------------------+
| [FIGURE 6.4: The 12-stage grounded RAG pipeline with Stage 11 validation audit -                 |
|  from rag-pipeline.svg]                                                                          |
+--------------------------------------------------------------------------------------------------+
```
*Figure 6.4 illustrates the four-phase execution sequence of the 12-stage RAG pipeline, highlighting Stage 6 hard filtering, Stage 11 anti-hallucination candidate validation audit, and the sub-25 ms deterministic fallback path.*

### 6.2.4 In-Memory TF-IDF Vectorization Engine (`tfidfEngine.ts`)
The lexical engine builds an in-memory inverted index over candidate venues. Documents concatenate venue name, tagline, cuisines, and menu items. Unigram tokens are filtered against an extensive culinary stopword list. Term frequency ($\text{TF}$) and inverse document frequency ($\text{IDF}$) are computed across the candidate subset, producing normalized cosine similarity scores $S_{\text{tfidf}} \in [0, 100]$ in under 4 ms.

### 6.2.5 Bayesian Rating Smoothing & Composite Ranking Engine (`rankingEngine.ts`)
The ranking engine replaces raw review averages with an empirical Bayesian smoothed estimator:

$$R_{\text{Bayes}} = \frac{3 \cdot 4.0 + n \cdot \bar{x}}{3 + n}$$

Where prior review weight $m = 3$ and global catalog prior mean $\mu = 4.0$. The composite restaurant score is evaluated using the weighted linear utility formula:

$$S_{\text{total}} = 0.20 S_{\text{dietary}} + 0.18 S_{\text{cuisine}} + 0.16 S_{\text{tfidf}} + 0.16 S_{\text{rating}} + 0.12 S_{\text{budget}} + 0.10 S_{\text{dist}} + 0.04 S_{\text{amb}} + 0.04 S_{\text{occ}}$$

### 6.2.6 Spatial Discovery & Live Places Engine (`placesService.ts`, `liveDiscoveryService.ts`)
Spatial candidate retrieval applies the Haversine great-circle distance formula. In `liveDiscoveryService.ts`, spatial queries utilize a grid-cell caching mechanism ($500\text{ m} \times 500\text{ m}$ cells) with a 3-minute list TTL. If initial candidate density is sparse, an adaptive radius expansion routine progressively widens the search radius across tiers (1.0 km, 3.5 km, 6.5 km, 10.0 km, 15.0 km) to return nearest dining options.

### 6.2.7 Multi-Turn Conversational Dialogue State Engine (`conversationalService.ts`)
Dialogue context is tracked across sessions identified by cryptographic `sessionId` keys. The session manager maintains an active constraint profile. When a user submits an iterative refinement query, the engine identifies semantic contradictions (e.g., non-veg versus pure-veg), retracts the opposing constraint, applies the new flag, and preserves non-conflicting geographical and budgetary parameters.

```
+--------------------------------------------------------------------------------------------------+
| [FIGURE 6.5: Group dining planning and collective constraint voting - from group.svg]            |
+--------------------------------------------------------------------------------------------------+
```
*Figure 6.5 illustrates the group dining planning lifecycle: room creation, share code invitation, constraint union, candidate voting, and finalization.*

```
+--------------------------------------------------------------------------------------------------+
| [FIGURE 6.6: Real-time group arrival tracking, privacy modes, and geofence verification -         |
|  from live-group-map.svg]                                                                        |
+--------------------------------------------------------------------------------------------------+
```
*Figure 6.6 displays the real-time group tracking architecture: 90-to-120 minute temporal window gate, three-tier server-side privacy sanitization (Live, 500m Approximate, ETA-Only), 100-meter arrival geofencing, and audience-segmented telemetry.*

```
+--------------------------------------------------------------------------------------------------+
| [FIGURE 6.7: Itemized bill splitting and shareable token workflow - from split.svg]               |
+--------------------------------------------------------------------------------------------------+
```
*Figure 6.7 displays the itemized bill splitting calculation, tip/tax pro-rata allocation, and UPI deep-link generation workflow.*

```
+--------------------------------------------------------------------------------------------------+
| [FIGURE 6.8: Crowdsourced dietary review verification and aspect scoring - from dietry rev.svg]  |
+--------------------------------------------------------------------------------------------------+
```
*Figure 6.8 illustrates the crowdsourced dietary safety reporting workflow and multi-aspect review verification system.*

### 6.2.8 Social Dining & Bill Splitting Modules
* **Group Plans (`groupPlanService.ts`):** Patrons create collaborative dining rooms with 32-character hex share codes. The service computes a collective constraint intersection where the strictest dietary needs of all members win. Members propose candidate venues and vote; the room owner finalizes the booking.
* **Live Group Map & Arrival Geofencing (`liveGroupMapService.ts`):** Real-time spatial coordination engine active during the 90-to-120 minute pre-event window. Supports three distinct privacy levels: Live (full GPS), Approximate (500m grid cell quantization and circular blur), and ETA Only (drops all coordinates; broadcasts only travel duration). Applies Haversine distance geofencing to auto-detect diner arrival at $\le 100\text{ meters}$, automatically purging coordinate traces from memory on arrival to protect personal privacy, and exposes a zero-GPS aggregate headcount station for restaurant staff.
* **Bill Splitting (`splitBillService.ts`):** Supports equal, itemized, custom, and treat split modes. Enforces mathematical conservation invariants (sum of individual shares equals total bill to the exact paisa) and formats UPI payment deep links.

### 6.2.9 Owner & Admin Portal Implementations
* **Owner Dashboard (`OwnerDashboardPage.tsx`):** Enables verified restaurateurs to configure floor plans, manage table reservations, operate waitlists, broadcast flash promotional offers, and review analytics.
* **Admin Dashboard (`AdminRoutePage.tsx`):** Provides platform oversight, user role management, catalog moderation, audit trail inspection, and live discovery cache purging.

```
+--------------------------------------------------------------------------------------------------+
| [FIGURE 6.9: Discovery page multi-filter catalog exploration interface - screenshot placeholder] |
+--------------------------------------------------------------------------------------------------+
```
*Figure 6.9 depicts the Discovery Page user interface, displaying the multi-filter toolbar, spatial radius selector, cuisine chips, and responsive restaurant cards.*

```
+--------------------------------------------------------------------------------------------------+
| [FIGURE 6.10: AIAssistantPage 12-stage RAG visualizer and verified recommendations - screenshot] |
+--------------------------------------------------------------------------------------------------+
```
*Figure 6.10 displays the full-screen conversational RAG interface featuring the live 12-stage telemetry visualizer and evidence-grounded recommendation cards.*

---

## 6.3 Database Schema and Persistence Architecture

Persistence is managed by `src/server/db.ts`, which operates an atomic JSON document store at `data/smartdine_db.json` (30.6 MB). All disk writes utilize atomic write-and-rename routines to prevent corruption.

```
====================================================================================================
TABLE 6.2
DATABASE COLLECTIONS AND RECORD COUNTS IN SMARTDINE_DB.JSON
====================================================================================================
Collection Name           Record Count    Primary Key Schema / Entity Description
----------------------------------------------------------------------------------------------------
restaurants               9,714           id (UUID/String): Full restaurant specifications, ratings,
                                          coordinates, opening hours, dietary flags, and review arrays.
users                     285             id (usr_...): Registered user accounts, bcrypt password hashes,
                                          roles (user, restaurant_owner, restaurant_staff, admin).
sessions                  Dynamic         id (s_sess_...): Cryptographic session tokens with 30-day TTL.
reservations              Dynamic         id (resv_...): Confirmed, seated, and cancelled table bookings.
favourites                Dynamic         userId + restaurantId: User-saved bookmark records.
searchHistory             Dynamic         id: Historical user queries, location tags, and result counts.
dietarySafetyReports      Dynamic         id: Crowdsourced dietary violation reports.
visits                    Dynamic         id (vis_...): Verified dining visits for streak calculations.
groupPlans                Dynamic         id: Social dining rooms, voting records, and member states.
restaurantTables          Dynamic         id: Floor plan tables with seating capacity per venue.
bookingSettings           Dynamic         restaurantId: Operating table reservation parameters.
mergedRestaurantIds       Dynamic         Tombstone remapping table from spatial deduplication.
====================================================================================================
```

Table 6.2 details the primary database collections and entity counts within `smartdine_db.json`.

---

## 6.4 Component Integration and End-to-End Dataflow

When a client initiates a request, the dataflow transitions through the following stages:
1. The user enters a natural-language query in `AIAssistantPage.tsx`. The query is dispatched to `POST /api/chat` or `POST /api/rag/recommend-stream`.
2. `server.ts` validates the bearer session token via `requireAuth` and forwards the request to `ragEngine.ts`.
3. `ragEngine.ts` coordinates intent classification, spatial coordinate resolution, and queries `placesService.ts` for candidate retrieval from `db.ts`.
4. `rankingEngine.ts` enforces hard dietary filters, computes TF-IDF similarity via `tfidfEngine.ts`, applies Bayesian rating smoothing, and ranks candidates.
5. `ragEngine.ts` injects verified candidate evidence blocks into a structured prompt dispatched to the Google Gemini API.
6. `guardrails.ts` parses the generated text, verifies candidate IDs against database primary keys, and eliminates ungrounded entities.
7. The verified recommendations and execution telemetry stream back to the React client, where `RAGVisualizer.tsx` updates stage statuses and renders candidate cards.

---

## Missing / To Confirm

1. **Figure Captions and Placeholders:** Figures 6.1 through 6.8 utilize the vector SVG diagrams in the workspace root (including `live-group-map.svg`). Figures 6.9 and 6.10 are designated as user screenshot placeholders for the active client UI.
2. **Implementation Verification:** All module descriptions, line counts, mathematical formulations, and data schemas reflect working code present in the workspace.
