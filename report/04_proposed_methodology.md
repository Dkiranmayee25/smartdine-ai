# CHAPTER 4: PROPOSED METHODOLOGY

## 4.1 Methodology Outline

SmartDine AI implements a decoupled, grounded architecture that combines Information Retrieval (IR), spatial mathematics, Bayesian probability, and generative artificial intelligence. Rather than relying on unconstrained neural text generation, the system enforces a strict operational separation:
1. **Deterministic Retrieval and Safety Verification:** Spatial proximity calculations, catalog searches, and non-negotiable dietary safety bounds are executed through deterministic algorithms and set-theoretic hard filters.
2. **Probabilistic and Lexical Relevance Scoring:** Surviving candidates are scored through an empirical Bayesian smoothed rating estimator and an in-memory Term Frequency-Inverse Document Frequency (TF-IDF) vectorization engine.
3. **Grounded Natural-Language Synthesis:** Generative Large Language Models (Google Gemini) synthesize human-readable explanations conditioned strictly on verified candidate evidence blocks.
4. **Automated Post-Generation Auditing:** Programmatic guardrails inspect generated outputs to eliminate entity hallucinations before responses reach the user.

---

## 4.2 Tools and Technologies

The system is constructed using a modern, type-safe full-stack software architecture:
* **Runtime Environment:** Node.js v24 LTS (`v24.20.0`) providing an asynchronous, event-driven JavaScript/TypeScript execution runtime.
* **Backend Framework:** Express.js (`v4.21.2`) in TypeScript (`v5.8.2`), orchestrating REST API endpoints, JSON payload validation, role-based authorization, and Server-Sent Events (SSE).
* **Frontend SPA Framework:** React 19 (`v19.0.1`) with TypeScript, utilizing a single-page application (SPA) architecture, custom global context providers, and client-side routing via React Router DOM (`v7.18.5`).
* **Styling & User Interface:** Tailwind CSS (`v4.3.3`) with custom design tokens for four accessibility-compliant themes (daylight, night, cozy, romantic), Lucide-react (`v0.546.0`) for vector icons, and Motion (`v12.23.24`) for interface transitions.
* **Analytical Visualization:** Recharts (`v3.10.1`) for declarative SVG rendering of dining demand trends and price histograms.
* **Generative Language Model:** Google Gemini API (`@google/genai` v2.4.0), executing `gemini-2.5-flash` with algorithmic fallback routines.
* **External Places Integration:** Google Places API (New) proxy adapter with local in-memory caching to supplement local catalog discovery.
* **Database Engine:** Atomic JSON document store managed by `src/server/db.ts` persisting to `data/smartdine_db.json` (30.6 MB).
* **Automated Test Harness:** `tsx` (`v4.21.0`) running Node.js native assert modules across 31 automated test suites.

---

## 4.3 System Architecture

The SmartDine AI architecture is partitioned into four decoupled layers, ensuring modularity, security, and independent testability:

```
+--------------------------------------------------------------------------------------------------+
| [FIGURE 4.1: High-level architectural dataflow of SmartDine AI - from mermaid-diagram.svg]      |
+--------------------------------------------------------------------------------------------------+
```
*Figure 4.1 illustrates the four-tier architectural dataflow between the Presentation Layer, Application Gateway, Domain Services, and Data/AI Persistence.*

1. **Presentation Layer (Client SPA):** Built in React 19, this layer provides a dual conversational interface: an immersive full-screen conversational RAG interface (`AIAssistantPage.tsx`) with a live 12-stage telemetry visualizer (`RAGVisualizer.tsx`), and a persistent floating action button (FAB) mini-chatbot (`AIMiniChatBox.tsx`). Global state is managed via React Context providers (`AuthContext`, `LocationContext`, `CompareContext`, `LanguageContext`, `ThemeContext`, `RealtimeContext`).
2. **Application Gateway Layer (Express Server):** Located in `server.ts` (1,113 lines), this layer parses HTTP requests, extracts bearer session tokens, enforces Role-Based Access Control (RBAC), and manages real-time event streaming via Server-Sent Events (`text/event-stream`).
3. **Core Domain Service Layer:** A collection of specialized TypeScript computational engines:
   * `ragEngine.ts`: Coordinates the 12-stage RAG pipeline and manages deterministic fallback execution.
   * `tfidfEngine.ts`: Builds candidate-specific vector spaces and computes cosine semantic similarity.
   * `rankingEngine.ts`: Executes Bayesian rating smoothing and multi-criteria composite scoring.
   * `placesService.ts` & `liveDiscoveryService.ts`: Implements spherical Haversine spatial calculations, bounding box searches, and grid-cell caching.
   * `guardrails.ts`: Performs Stage 11 post-generation candidate verification audits.
   * `conversationalService.ts`: Tracks multi-turn dialogue state and manages constraint merging and retraction.
4. **Data Persistence and External AI Tier:** Encompasses the atomic JSON document database (`data/smartdine_db.json`, 9,714 records), the Google Gemini API, and the Google Places API proxy adapter.

---

## 4.4 Data Collection and Preprocessing

The catalog foundation was assembled by ingesting and normalizing real-world metropolitan dining datasets: `Dataset .csv` (9,551 rows, 21 columns) and `zomato.csv` (9,551 rows, 21 columns). Data normalization is executed via `scripts/importDataset.ts`:
* **Currency and Geographic Normalization:** Country codes (e.g., Code 1 = India, Code 14 = Australia, Code 216 = USA) were standardized to sovereign currency symbols ($₹$, $\$$, $£$, $\text{AED}$). Numerical price tiers (1 to 4) were mapped to operational categories: `budget`, `moderate`, `expensive`, and `luxury`.
* **Dietary Classification Engine:** Evaluated establishment titles and cuisine descriptors. Strict evidence verification rules were enforced: an establishment was tagged `pureVeg: true` only if explicit confirmation existed (e.g., "Pure Veg", "South Indian Vegetarian", "Sattvic"). Mixed-kitchen venues were classified as `pureVeg: false, nonveg: true`. Flags for `vegan`, `halal`, `glutenFree`, and `jain` were extracted from verified descriptors.
* **Curated Photography & Dishes:** Representative high-resolution food photography URLs and itemized menu dishes with realistic local pricing were seeded across cuisine classifications.

### Spatial Grid Deduplication (`scripts/deduplicateRestaurants.ts`)
To eliminate duplicate records resulting from merged datasets, an automated deduplication utility was implemented:
1. Spatial coordinates were partitioned into bounding grid cells of $500\text{ m} \times 500\text{ m}$ ($\Delta = 0.005^{\circ}$ latitude/longitude).
2. Entity names within identical or adjacent cells underwent text normalization (stripping culinary stopwords and generic terms). String similarity was computed using Levenshtein distance ($\ge 0.85$ threshold).
3. Duplicates were merged: the establishment with higher review volume was designated master record $A$, while secondary record $B$ was retired. References (favorites, reservations, reviews) pointing to ID $B$ were remapped to ID $A$, and recorded in the persistent `mergedRestaurantIds` tombstone table.

---

## 4.5 Dataset Description

The resulting canonical database (`data/smartdine_db.json`, 30.6 MB) comprises:
* **9,714 Canonical Restaurants:** 9,457 ingested from cleaned real-world CSV datasets, 253 discovered and cached via live Google Places queries, and 4 curated anchor venues.
* **9,494 Verified Community Reviews:** Spanning 9,470 establishments, providing observational text and star ratings (1.0 to 5.0).
* **18,583 Itemized Menu Dishes:** Spanning 9,710 establishments, supporting dish-level keyword search and typical meal cost estimation.
* **9,714 Photo Collections:** Categorized culinary photography mapped to dining genres.
* **285 Registered User Profiles:** Supporting multi-role authorization testing (diner, owner, staff, admin).

---

## 4.6 Complete End-to-End Workflow

```
+--------------------------------------------------------------------------------------------------+
| [FIGURE 4.2: Conversational assistant intent classification and RAG workflow - from cul assis.svg] |
+--------------------------------------------------------------------------------------------------+
```
*Figure 4.2 details the conversational intent classification, query parameter resolution, candidate retrieval, and evidence-grounded response generation workflow.*

The execution workflow proceeds through twelve discrete, observable stages:

1. **Stage 1 (`QUERY_RECEIVED`):** The client transmits the search string. Input is sanitized, control characters are stripped, and execution timers initialize.
2. **Stage 2 (`VOICE_TRANSCRIPT_CONFIRMED`):** If initiated via the Web Speech API, acoustic transcription confidence is recorded; marked `skipped` for text input.
3. **Stage 3 (`CONSTRAINT_EXTRACTION`):** Google Gemini or deterministic regex parsing extracts structured parameters: dietary rules, budget bands, cuisine tags, and atmospheric keywords.
4. **Stage 4 (`LOCATION_RESOLUTION`):** Locality strings (e.g., "Indiranagar") are mapped to coordinates via a gazetteer, or active browser coordinates are resolved ($WGS\ 84$).
5. **Stage 5 (`RESTAURANT_RETRIEVAL`):** The 9,714-record catalog is filtered using spatial bounding boxes and text indexes, assembling an initial pool of 30 to 50 candidates.
6. **Stage 6 (`HARD_FILTERING`):** Set-theoretic compliance eliminates venues failing mandatory dietary bounds or exceeding budget ceilings.
7. **Stage 7 (`TF_IDF_RANKING`):** Candidate documents are vectorized and evaluated for cosine similarity against query tokens.
8. **Stage 8 (`PERSONALIZATION_FEEDBACK`):** Scores are modulated based on authenticated user dining history and favorite venues.
9. **Stage 9 (`EVIDENCE_PREPARATION`):** Verifiable candidate fact blocks (authenticated IDs, verified prices, ratings, and cuisines) are assembled.
10. **Stage 10 (`GEMINI_SYNTHESIS`):** A grounded prompt containing evidence blocks is dispatched to Google Gemini (`gemini-2.5-flash`) for summary synthesis.
11. **Stage 11 (`VALIDATION_AUDIT`):** The guardrails engine parses the LLM output, verifying that 100% of referenced restaurant IDs exist in the verified candidate pool. Any ungrounded entity is removed.
12. **Stage 12 (`RECOMMENDATIONS_READY`):** Scored recommendations, trade-off notes, and telemetry metrics are delivered to the client for rendering.

```
+--------------------------------------------------------------------------------------------------+
| [FIGURE 4.3: The 12-stage grounded RAG pipeline with Stage 11 validation audit - from rag-pipeline.svg] |
+--------------------------------------------------------------------------------------------------+
```
*Figure 4.3 illustrates the four-phase execution sequence of the 12-stage RAG pipeline, highlighting Stage 6 hard filtering, Stage 11 anti-hallucination candidate validation audit, and the sub-25 ms deterministic fallback path.*

---

## 4.7 Mathematical Formulations

### 4.7.1 Spatial Haversine Distance Formulation
Great-circle spatial distance between user coordinates $(\phi_u, \lambda_u)$ and venue coordinates $(\phi_r, \lambda_r)$ is calculated as:

$$\Delta\phi = \frac{\pi}{180}(\phi_r - \phi_u), \quad \Delta\lambda = \frac{\pi}{180}(\lambda_r - \lambda_u)$$

$$a = \sin^2\left(\frac{\Delta\phi}{2}\right) + \cos\left(\frac{\pi\phi_u}{180}\right)\cos\left(\frac{\pi\phi_r}{180}\right)\sin^2\left(\frac{\Delta\lambda}{2}\right)$$

$$c = 2 \cdot \text{atan2}\left(\sqrt{a}, \sqrt{1 - a}\right)$$

$$d = R \cdot c$$

where $R = 6,371\text{ km}$ represents the mean volumetric radius of the Earth, and $d$ denotes distance in kilometers.

### 4.7.2 Deterministic Hard Filtering Predicates
Let $\mathcal{C}$ represent the retrieved candidate set. Hard filtering defines a restricted subset $\mathcal{F} \subseteq \mathcal{C}$:

$$\mathcal{F} = \{c_i \in \mathcal{C} \mid \text{DietaryMatch}(c_i) \land \text{BudgetMatch}(c_i) \land \text{SpatialMatch}(c_i)\}$$

$$\text{DietaryMatch}(c_i) = \begin{cases} 
c_i.\text{dietary.pureVeg} = \text{true}, & \text{if } \text{pureVeg} \in \mathcal{D}_{\text{req}} \\
c_i.\text{dietary.jain} = \text{true}, & \text{if } \text{jain} \in \mathcal{D}_{\text{req}} \\
c_i.\text{dietary.halal} = \text{true}, & \text{if } \text{halal} \in \mathcal{D}_{\text{req}} \\
c_i.\text{dietary.vegan} = \text{true}, & \text{if } \text{vegan} \in \mathcal{D}_{\text{req}} \\
\text{true}, & \text{otherwise}
\end{cases}$$

$$\text{BudgetMatch}(c_i) = \begin{cases}
c_i.\text{approxCostForTwo} \le 2 \cdot \text{Budget}_{\text{max}}, & \text{if } \text{Budget}_{\text{max}} \text{ defined} \\
\text{true}, & \text{otherwise}
\end{cases}$$

$$\text{SpatialMatch}(c_i) = \begin{cases}
d(u, c_i) \le \text{Radius}_{\text{max}}, & \text{if } \text{Radius}_{\text{max}} \text{ defined} \\
\text{true}, & \text{otherwise}
\end{cases}$$

### 4.7.3 In-Memory TF-IDF Lexical Vectorization
Candidate venues surviving hard filtering are mapped to documents $D_i$ concatenating restaurant name, tagline, cuisines, and dish names. Unigram token frequency and inverse document frequency are formulated as:

$$\text{TF}(t, D_i) = \frac{f_{t, D_i}}{\sum_{t' \in D_i} f_{t', D_i}}$$

$$\text{IDF}(t, \mathcal{F}) = \ln\left(1 + \frac{|\mathcal{F}|}{1 + |\{D \in \mathcal{F} : t \in D\}|}\right) + 1$$

Cosine semantic similarity between query vector $\vec{q}$ and candidate document vector $\vec{D}_i$ in vocabulary $V$ yields normalized score $S_{\text{tfidf}} \in [0, 100]$:

$$S_{\text{tfidf}}(c_i) = 100 \cdot \frac{\sum_{t \in V} (\text{TF}(t, q) \cdot \text{IDF}(t, \mathcal{F})) \cdot (\text{TF}(t, D_i) \cdot \text{IDF}(t, \mathcal{F}))}{\sqrt{\sum_{t \in V} (\text{TF}(t, q) \cdot \text{IDF}(t, \mathcal{F}))^2} \cdot \sqrt{\sum_{t \in V} (\text{TF}(t, D_i) \cdot \text{IDF}(t, \mathcal{F}))^2}}$$

### 4.7.4 Bayesian Smoothed Rating Prior
To eliminate small-sample rating bias, observed venue review averages are regularized toward the global empirical catalog prior:

$$R_{\text{Bayes}}(c_i) = \frac{m \cdot \mu + n_i \cdot \bar{x}_i}{m + n_i}$$

where:
* $\mu = 4.0$ (Global empirical prior mean rating across 9,714 catalog establishments).
* $m = 3$ (Minimum review weight / confidence regularizer).
* $n_i$ = Total verified review count for candidate $c_i$.
* $\bar{x}_i$ = Observed arithmetic sample mean rating.

The normalized rating score $S_{\text{rating}}(c_i) \in [0, 100]$ is computed as:

$$S_{\text{rating}}(c_i) = 100 \cdot \left(\frac{R_{\text{Bayes}}(c_i) - 1.0}{4.0}\right)$$

### 4.7.5 Multi-Criteria Composite Utility Function
Candidate scoring combines individual criterion dimensions into a normalized utility score $S_{\text{total}}(c_i) \in [0, 100]$:

$$S_{\text{total}}(c_i) = \sum_{k \in \mathcal{K}} w_k \cdot S_k(c_i), \quad \sum_{k \in \mathcal{K}} w_k = 1.0$$

```
====================================================================================================
TABLE 4.1
MULTI-CRITERIA COMPOSITE RANKING WEIGHT COEFFICIENTS
====================================================================================================
Criterion Dimension ($k$)     Weight ($w_k$)  Operational Rationale
----------------------------------------------------------------------------------------------------
Dietary Compliance Score       0.20            Highest weight; non-negotiable dietary safety assurance
Cuisine Alignment Score        0.18            Culinary category and regional style match
TF-IDF Lexical Similarity      0.16            Query semantic and menu item textual similarity
Bayesian Smoothed Rating       0.16            Calibrated public quality score regularized by prior
Budget Suitability Score       0.12            Closeness to target price band and economic ceiling
Spatial Proximity Score        0.10            Inverse distance decay from user coordinates
Ambience Alignment Score       0.04            Atmospheric matching (e.g., Cozy, Romantic, Rooftop)
Occasion Compatibility Score   0.04            Event matching (e.g., Family Dinner, Business)
====================================================================================================
```

Table 4.1 outlines the calibrated multi-criteria scoring weights implemented in `rankingEngine.ts`. Candidates are ranked in descending order of $S_{\text{total}}(c_i)$, and the top $k = 5$ establishments are selected for evidence preparation.

### 4.7.6 Multi-Turn Dialogue State Tracking & Constraint Retraction
Session continuity is maintained within `conversationalService.ts`. In multi-turn dialogue, constraints are merged or retracted based on intent classification. When an opposing constraint is recognized (e.g., a transition from non-vegetarian to vegetarian):

$$\mathcal{D}_{\text{active}}^{(t)} = \left(\mathcal{D}_{\text{active}}^{(t-1)} \setminus \mathcal{D}_{\text{opposing}}\right) \cup \mathcal{D}_{\text{new}}$$

$$\text{Location}_{\text{active}}^{(t)} = \begin{cases} 
\text{Location}_{\text{new}}, & \text{if location specified in turn } t \\
\text{Location}_{\text{active}}^{(t-1)}, & \text{otherwise (preserve spatial context)}
\end{cases}$$

This formulation guarantees that modifying dietary parameters does not drop active geographical coordinates, resolving conversational amnesia.

---

## Missing / To Confirm

1. **Figure Integration:** Includes references to `[FIGURE 4.1: High-level architectural dataflow of SmartDine AI - from mermaid-diagram.svg]`, `[FIGURE 4.2: Conversational assistant intent classification and RAG workflow - from cul assis.svg]`, and `[FIGURE 4.3: The 12-stage grounded RAG pipeline with Stage 11 validation audit - from rag-pipeline.svg]`.
2. **Formatting Compliance:** Mathematical formulations are presented in standard formal syntax with Harvard author-date citations.
