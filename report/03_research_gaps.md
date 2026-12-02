# CHAPTER 3: RESEARCH GAPS

## 3.1 Identification of Limitations in Existing Paradigms

A critical analysis of existing information systems in the dining domain reveals a fundamental technological disconnect. On one hand, commercial dining aggregators (such as Zomato and Yelp) maintain structured catalogs of local businesses but compel users to navigate rigid boolean search forms, offer no conversational adaptability, and employ uncalibrated arithmetic rating metrics susceptible to sample-size distortions. On the other hand, contemporary generative conversational agents (such as ungrounded large language models) exhibit strong linguistic understanding but lack access to real-time spatial data stores, producing factual hallucinations and dangerous dietary misclassifications.

Bridging these two distinct paradigms requires identifying the specific architectural and algorithmic failure modes that persist in current academic and commercial solutions. This chapter provides a detailed examination of five core research gaps that motivate the engineering of the SmartDine AI system.

---

## 3.2 Detailed Analysis of Core Research Gaps

### 3.2.1 Gap 1: Inadequate Dietary and Safety Constraint Enforcement in Conversational AI
Conversational recommender systems typically treat recommendation as a probabilistic nearest-neighbor retrieval problem over dense vector embeddings (Gao et al., 2023). In these conventional frameworks, all user preferences—including soft preferences like ambience or cuisine, and hard requirements like dietary restrictions—are mapped into a continuous vector space where semantic proximity dictates ranking. 

However, in dining discovery, dietary requirements based on religious observances (e.g., Jain and Halal regimens), ethical commitments (e.g., pure vegetarianism, veganism), or physiological health conditions (e.g., celiac gluten-free needs, nut allergies) represent non-negotiable hard constraints rather than soft preferences. If a recommendation pipeline fails to eliminate non-compliant establishments before scoring, venues serving animal products can be recommended to pure-vegetarian or Jain patrons simply because their atmospheric or price attributes score highly. Existing conversational architectures lack a formal decoupled mechanism that applies deterministic set-theoretic hard filters prior to semantic ranking, guaranteeing zero violation of dietary safety boundaries.

### 3.2.2 Gap 2: Hallucination of Geographic and Entity Metadata in Autoregressive LLMs
When general-purpose conversational LLMs are queried for local recommendations, they generate text via statistical autoregression without validating entity existence against an underlying geospatial knowledge base (Lewis et al., 2020). Consequently, ungrounded conversational agents exhibit widespread entity hallucination:
* Fabricating non-existent restaurant names and inventing fictional culinary specialties.
* Providing incorrect, non-navigable street addresses or misattributing venues to distant localities.
* Generating inaccurate pricing structures, misleading patrons regarding dining affordability.
* Reporting outdated operating schedules and asserting delivery or dine-in availability for permanently closed venues.

Even when standard RAG pipelines inject retrieved context into prompts, LLMs frequently experience context distortion, introducing ungrounded entity names or confusing attributes between adjacent records in the prompt (Gao et al., 2023). There is an absence of an automated, post-generation candidate validation audit that programmatically extracts entity identifiers from the synthesized text and verifies them against canonical database primary keys before client transmission.

### 3.2.3 Gap 3: Small-Sample Rating Bias in Aggregator Recommender Systems
Commercial platforms evaluate restaurant quality using raw arithmetic averages of user-submitted star ratings. This approach introduces small-sample rating bias (Adomavicius and Tuzhilin, 2005):
* A newly registered establishment with two 5.0-star reviews achieves a perfect rating of 5.0, artificially outranking a well-established institution holding 2,000 reviews averaging 4.8 stars.
* Conversely, a single unrepresentative negative review on a sparse profile disproportionately depresses an establishment's score, distorting algorithmic visibility.

While empirical Bayesian smoothing has been investigated theoretically in collaborative filtering research (Canny, 2002), existing dining search engines rarely integrate closed-form Bayesian prior regularizers alongside spatial proximity and lexical similarity in unified multi-criteria ranking pipelines.

### 3.2.4 Gap 4: Conversational Amnesia and Constraint Contradiction in Multi-Turn Dialogue
Dialogue-driven search requires tracking user intent across successive conversational turns. In real-world dining inquiries, users frequently engage in iterative query refinement (e.g., Turn 1: *"Find budget non-veg spots in Indiranagar under ₹500"*; Turn 2: *"Actually, make it vegetarian"*). Current conversational systems exhibit two opposing failure modes during such interactions:
1. **Context Loss (Conversational Amnesia):** The assistant treats the second turn as an independent query, dropping the previously established geographical location (`Indiranagar`) and budget cap (`₹500`).
2. **Constraint Accumulation (Contradiction):** The assistant naively appends the new dietary flag to the active constraint array, resulting in contradictory parameters (`['nonveg', 'pureVeg']`), which yields zero search results or undefined behavior.

There is a lack of structured session management that performs atomic constraint merging and retraction, recognizing semantic opposition between dietary flags to retract prior constraints while preserving non-conflicting spatial and economic bounds.

### 3.2.5 Gap 5: Opacity and Lack of Real-Time Telemetry in RAG Pipelines
Existing RAG prototypes operate predominantly as black-box execution workflows. Users are presented with an opaque loading indicator followed by a generated response, with no visibility into intermediate stages: what geographical coordinates were resolved, which candidate venues survived hard filtering, or why a specific establishment was selected over alternatives. Furthermore, if external cognitive APIs experience rate limits, network timeouts, or authorization failures, conventional implementations crash or return generic error messages, lacking an algorithmic deterministic fallback that guarantees continuous operational availability.

---

## 3.3 Summary of Addressed Gaps

```
====================================================================================================
TABLE 3.1
MAPPING OF IDENTIFIED RESEARCH GAPS TO SMARTDINE AI ARCHITECTURAL SOLUTIONS
====================================================================================================
Identified Research Gap       Failure Mode in Existing Systems           SmartDine AI Architectural Solution
----------------------------------------------------------------------------------------------------
Gap 1: Inadequate Dietary      Probabilistic soft-matching allows         Deterministic set-theoretic hard filters
and Safety Enforcement        non-compliant venues to leak to users      in Stage 6; 100% verified compliance rate
Gap 2: Factual and Entity     LLMs invent fake restaurants, wrong        Stage 11 Guardrails Candidate Validation Audit;
Hallucinations                addresses, and fabricated pricing          cross-checks IDs against database primary keys
Gap 3: Small-Sample           Naive arithmetic rating averages distort    Empirical Bayesian smoothed rating prior
Rating Bias                   quality ranking in favor of sparse venues  (m = 3, μ = 4.0) deployed in ranking engine
Gap 4: Conversational         Dialogue amnesia drops location; naively   Stateful session dialogue tracking with atomic
Amnesia & Contradictions      accumulates mutually exclusive flags       constraint merging and retraction
Gap 5: Opaque Pipelines       Black-box execution; unhandled external    Observable 12-stage RAG event pipeline with
& Single Points of Failure    API outages lead to service failure        telemetry visualizer and deterministic fallback
====================================================================================================
```

Table 3.1 summarizes how the five research gaps identified across literature and existing platforms are resolved through specific engineering innovations within the SmartDine AI architecture.

---

## Missing / To Confirm

1. **Formatting Compliance:** Structured according to formal academic guidelines with Harvard author-date in-text citations, ready for inclusion in institutional report compilations.
2. **Empirical Linkage:** The gaps identified here directly substantiate the design decisions detailed in Chapter 4 (Proposed Methodology) and the experimental evaluations analyzed in Chapter 9 (Results and Discussion).
