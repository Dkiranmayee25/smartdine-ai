# APPENDIX A: ALGORITHMS AND PSEUDOCODE

This appendix provides formal algorithmic descriptions and structured pseudocode representations of the primary computational procedures implemented in SmartDine AI, derived directly from the TypeScript source code in `src/server/services/`.

---

## Algorithm 1: The 12-Stage RAG Recommendation Pipeline

**Source Implementation:** `src/server/services/ragEngine.ts`

```text
Algorithm 1: ExecuteRAGRecommendation(query, userLocation, topK)
Input: 
    query: Natural language search string
    userLocation: Coordinates (lat, lng) or null
    topK: Integer number of recommendations requested (default: 5)
Output: 
    recommendations: Scored and validated restaurant entities
    stagesTrace: Telemetry timing and metrics for all 12 stages

Begin
    1.  Stage 1 (QUERY_RECEIVED):
            Sanitize query, strip non-printable characters.
            Initialize execution trace timer.
    
    2.  Stage 2 (VOICE_TRANSCRIPT_CONFIRMED):
            If query has voice metadata then record speech confidence metric
            Else record stage status as "skipped".
    
    3.  Stage 3 (CONSTRAINT_EXTRACTION):
            Extract dietaryFlags, budgetTier, targetCuisines, ambienceKeywords
            via Google Gemini JSON parsing or deterministic regex fallback.
    
    4.  Stage 4 (LOCATION_RESOLUTION):
            If query specifies locality text then resolve via municipal gazetteer
            Else If userLocation is provided then adopt userLocation
            Else default to metropolitan centroid (Bengaluru).
    
    5.  Stage 5 (RESTAURANT_RETRIEVAL):
            Retrieve candidate pool C (30–50 venues) matching locality bounding box
            and initial keyword filters from database.
    
    6.  Stage 6 (HARD_FILTERING):
            F ← ApplyHardFilters(C, dietaryFlags, budgetTier, maxRadius)
            [See Algorithm 2].
    
    7.  Stage 7 (TF_IDF_RANKING):
            For each candidate c in F:
                S_tfidf(c) ← ComputeTFIDFScore(c, query, F)
            [See Algorithm 3].
    
    8.  Stage 8 (PERSONALIZATION_FEEDBACK):
            If user is authenticated then modulate candidate scores using user history.
    
    9.  Stage 9 (EVIDENCE_PREPARATION):
            Rank candidates in F by composite score [See Algorithm 4].
            Select topK surviving candidates.
            Assemble structured evidence block E encoding verified IDs, names,
            prices, ratings, and cuisines.
    
    10. Stage 10 (GEMINI_SYNTHESIS):
            Format prompt template with user query and evidence block E.
            Dispatch to Google Gemini API (gemini-2.5-flash).
            If API call fails or key omitted then
                synthesizedText ← GenerateDeterministicSynthesis(topK candidates)
            Else
                synthesizedText ← Response from Gemini API.
    
    11. Stage 11 (VALIDATION_AUDIT):
            auditedRecommendations ← ValidateCandidateIDs(synthesizedText, topK candidates)
            [See Algorithm 6].
    
    12. Stage 12 (RECOMMENDATIONS_READY):
            Package auditedRecommendations, trade-off notes, and telemetry trace.
            Return result payload to client.
End
```

---

## Algorithm 2: Deterministic Hard Filtering and Candidate Selection

**Source Implementation:** `src/server/services/rankingEngine.ts`

```text
Algorithm 2: ApplyHardFilters(candidates, dietaryRequirements, maxBudget, maxRadiusKm)
Input: 
    candidates: List of retrieved restaurant records
    dietaryRequirements: List of demanded dietary flags (e.g., pureVeg, jain, halal)
    maxBudget: Upper cost ceiling for two diners or null
    maxRadiusKm: Maximum allowable distance in km or null
Output: 
    filteredCandidates: List of compliant restaurant records

Begin
    filteredCandidates ← Empty List

    For each candidate c in candidates:
        isCompliant ← True

        // 1. Mandatory Dietary Compliance
        If "pureVeg" in dietaryRequirements and c.dietary.pureVeg ≠ True then
            isCompliant ← False
        If "jain" in dietaryRequirements and c.dietary.jain ≠ True then
            isCompliant ← False
        If "halal" in dietaryRequirements and c.dietary.halal ≠ True then
            isCompliant ← False
        If "vegan" in dietaryRequirements and c.dietary.vegan ≠ True then
            isCompliant ← False
        If "glutenFree" in dietaryRequirements and c.dietary.glutenFree ≠ True then
            isCompliant ← False

        // 2. Mandatory Budget Ceiling
        If isCompliant is True and maxBudget is not null then
            If c.approxCostForTwo > (2 * maxBudget) then
                isCompliant ← False

        // 3. Mandatory Spatial Radius Boundary
        If isCompliant is True and maxRadiusKm is not null then
            distance ← ComputeHaversineDistance(userLocation, c.coordinates)
            c.distanceKm ← distance
            If distance > maxRadiusKm then
                isCompliant ← False

        If isCompliant is True then
            Append c to filteredCandidates

    Return filteredCandidates
End
```

---

## Algorithm 3: In-Memory TF-IDF Lexical Similarity Scoring

**Source Implementation:** `src/server/services/tfidfEngine.ts`

```text
Algorithm 3: ComputeTFIDFScore(candidate, query, candidatePool)
Input: 
    candidate: Target restaurant record c_i
    query: User natural language search string q
    candidatePool: Active set of surviving candidates F
Output: 
    similarityScore: Normalized cosine similarity in [0, 100]

Begin
    1.  Tokenize query q into unigrams; strip punctuation and culinary stopwords.
        Construct query token bag Q.

    2.  For each candidate c in candidatePool:
            Construct document D_c by concatenating c.name, c.tagline, c.cuisines,
            and c.popularDishes.
            Tokenize D_c into unigrams; strip punctuation and culinary stopwords.
            Compute total token count |D_c|.

    3.  Compute Inverse Document Frequency for each unique token t in Q:
            documentCount ← Number of documents D_c containing token t
            IDF(t) ← ln(1 + (|candidatePool| / (1 + documentCount))) + 1

    4.  Compute Term Frequency vectors for candidate D_target:
            For each token t in Q:
                rawCount ← Frequency of t in D_target
                TF(t, D_target) ← rawCount / |D_target|
                w_t,target ← TF(t, D_target) * IDF(t)
                w_t,query ← (Frequency of t in Q / |Q|) * IDF(t)

    5.  Compute Cosine Similarity:
            dotProduct ← Sum(w_t,target * w_t,query) for all t in Q
            normTarget ← Sqrt(Sum(w_t,target^2))
            normQuery ← Sqrt(Sum(w_t,query^2))
            
            If (normTarget * normQuery) = 0 then
                similarityScore ← 0.0
            Else
                similarityScore ← 100.0 * (dotProduct / (normTarget * normQuery))

    Return similarityScore
End
```

---

## Algorithm 4: Bayesian Rating Smoothing and Composite Ranking

**Source Implementation:** `src/server/services/rankingEngine.ts`

```text
Algorithm 4: ScoreAndRankCandidates(candidates, query, weights)
Input: 
    candidates: Filtered candidate set F
    query: User query string
    weights: Weight vector [w_diet, w_cuis, w_tfidf, w_rating, w_budg, w_dist, w_amb, w_occ]
Output: 
    rankedCandidates: Scored and sorted candidate list

Begin
    m ← 3.0    // Minimum review weight / pseudo-count regularizer
    μ ← 4.0    // Global catalog prior mean rating across 9,714 records

    For each candidate c in candidates:
        // 1. Empirical Bayesian Smoothed Rating
        n ← c.reviewCount
        x_bar ← c.rating
        R_bayes ← (m * μ + n * x_bar) / (m + n)
        S_rating ← 100.0 * ((R_bayes - 1.0) / 4.0)

        // 2. Component Criteria Scores
        S_dietary ← EvaluateDietaryMatch(c)           // in [0, 100]
        S_cuisine ← EvaluateCuisineMatch(c, query)      // in [0, 100]
        S_tfidf   ← ComputeTFIDFScore(c, query, candidates) // in [0, 100]
        S_budget  ← EvaluateBudgetFit(c)              // in [0, 100]
        S_dist    ← Max(0, 100 - (c.distanceKm * 10)) // in [0, 100]
        S_amb     ← EvaluateAmbienceMatch(c, query)    // in [0, 100]
        S_occ     ← EvaluateOccasionMatch(c, query)    // in [0, 100]

        // 3. Composite Linear Utility
        S_total ← (0.20 * S_dietary) + (0.18 * S_cuisine) + (0.16 * S_tfidf) +
                  (0.16 * S_rating)  + (0.12 * S_budget)  + (0.10 * S_dist) +
                  (0.04 * S_amb)     + (0.04 * S_occ)

        c.scoreBreakdown ← { S_total, S_dietary, S_cuisine, S_tfidf, S_rating, S_budget, S_dist }

    Sort candidates in descending order of S_total.
    Return candidates
End
```

---

## Algorithm 5: Multi-Turn Dialogue State Tracking & Constraint Retraction

**Source Implementation:** `src/server/services/conversationalService.ts`

```text
Algorithm 5: UpdateDialogueState(sessionId, incomingMessage, currentSession)
Input: 
    sessionId: Cryptographic session identifier
    incomingMessage: Latest user natural language utterance
    currentSession: Active session record or null
Output: 
    updatedConstraints: Merged and retracted constraint profile

Begin
    If currentSession is null then
        currentSession ← InitializeSession(sessionId)

    // 1. Classify Turn Intent
    intent ← ClassifyIntent(incomingMessage) 
    // intent in { new_search, refine_search, ask_details, book_table, chit_chat }

    If intent = "new_search" then
        currentSession.activeConstraints ← ExtractConstraints(incomingMessage)

    Else If intent = "refine_search" then
        newConstraints ← ExtractConstraints(incomingMessage)

        // 2. Conflict Detection and Retraction
        // Check for dietary opposition (e.g., nonveg vs pureVeg)
        If "pureVeg" in newConstraints.dietary and "nonveg" in currentSession.activeConstraints.dietary then
            Remove "nonveg" from currentSession.activeConstraints.dietary
            Append "pureVeg" to currentSession.activeConstraints.dietary

        If "nonveg" in newConstraints.dietary and "pureVeg" in currentSession.activeConstraints.dietary then
            Remove "pureVeg" from currentSession.activeConstraints.dietary
            Append "nonveg" to currentSession.activeConstraints.dietary

        // 3. Context Preservation
        // Retain previous location and budget if not overwritten in latest turn
        If newConstraints.locationText is defined then
            currentSession.activeConstraints.locationText ← newConstraints.locationText
        
        If newConstraints.maxBudget is defined then
            currentSession.activeConstraints.maxBudget ← newConstraints.maxBudget

    // 4. Update Dialogue History
    Append incomingMessage to currentSession.turnHistory (sliding window max 10 turns)
    Update lastActivityTimestamp

    Return currentSession.activeConstraints
End
```

---

## Algorithm 6: Stage 11 Anti-Hallucination Guardrails Candidate Validation Audit

**Source Implementation:** `src/server/services/guardrails.ts`

```text
Algorithm 6: ValidateCandidateIDs(llmOutputText, candidatePool)
Input: 
    llmOutputText: Natural language response synthesized by Google Gemini
    candidatePool: List of authentic candidate venues approved in Stage 6
Output: 
    auditedCandidates: List of verified candidate venues referenced by the LLM
    groundingPassed: Boolean indicating zero hallucinated entities

Begin
    validIdSet ← Set of c.id for all c in candidatePool
    validNameSet ← Set of Lowercase(c.name) for all c in candidatePool

    // 1. Extract Candidate ID References via Regular Expression
    extractedIds ← ExtractRegexMatches(llmOutputText, pattern: /rest-[a-z0-9-]+|res-[a-z0-9-]+/)
    
    auditedCandidates ← Empty List
    hallucinationDetected ← False

    // 2. Verify Extracted Identifiers against Catalog Primary Keys
    For each id in extractedIds:
        If id in validIdSet then
            candidate ← FindCandidateById(candidatePool, id)
            If candidate not in auditedCandidates then
                Append candidate to auditedCandidates
        Else
            // Entity identifier not in database candidate pool: Hallucination detected
            hallucinationDetected ← True
            LogWarning("Hallucinated candidate ID intercepted: " + id)

    // 3. Fallback to Verified Pool if LLM Failed to Include IDs
    If auditedCandidates is empty then
        // LLM synthesized general prose without explicit IDs; safely adopt top-ranked candidates
        auditedCandidates ← candidatePool.slice(0, 3)

    groundingPassed ← (hallucinationDetected is False)

    Return { auditedCandidates, groundingPassed }
End
```

---

## Missing / To Confirm

1. **Codebase Synchronization:** All pseudocode algorithms directly correspond to working TypeScript functions implemented in `src/server/services/`.
