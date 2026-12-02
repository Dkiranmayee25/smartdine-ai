# CHAPTER 2: LITERATURE SURVEY

## 2.1 Related Work

The development of SmartDine AI intersects four primary domains of computer science research: Retrieval-Augmented Generation (RAG) in conversational agents, spatial information retrieval in location-based services, vector space document indexing via Term Frequency-Inverse Document Frequency (TF-IDF), and statistical rating regularization in recommender systems.

### 2.1.1 Retrieval-Augmented Generation (RAG) in Conversational Systems
Large Language Models (LLMs) parameterized by billions of weights possess broad conversational capabilities but exhibit critical structural vulnerabilities when deployed in factual information domains. Chief among these is parametric hallucination, wherein models generate syntactically convincing yet factually fabricated assertions due to the probabilistic nature of autoregressive next-token prediction (Gao et al., 2023). To address parametric drift and temporal knowledge cutoffs, Lewis et al. (2020) formalized the Retrieval-Augmented Generation (RAG) paradigm. In a standard RAG framework, an external non-parametric document store is indexed, and a retrieval mechanism extracts relevant context passages corresponding to a user query. These passages are concatenated into a structured prompt, conditioning the generative model to synthesize answers strictly grounded in retrieved evidence.

While early RAG implementations focused primarily on open-domain question answering across text encyclopedias (Guu et al., 2020; [ADD REFERENCE]), recent research has extended RAG to domain-specific decision support and e-commerce recommendation (Gao et al., 2023). However, conventional conversational RAG architectures typically treat retrieval as an unconstrained nearest-neighbor ranking problem over text embeddings. In mission-critical consumer domains such as dining discovery, standard semantic retrieval fails to enforce non-negotiable logical boundaries, such as strict dietary exclusions (e.g., pure-vegetarian or Halal compliance) or physical spatial reachability. SmartDine AI builds directly upon RAG principles by introducing deterministic hard-filtering and post-generation candidate audits, ensuring that neural text generation cannot violate verified database constraints.

### 2.1.2 Spatial Information Retrieval and Great-Circle Proximity
Spatial information retrieval encompasses the querying, indexing, and distance computation of geographic entities situated across coordinate space (Shekhar and Chawla, 2003). In municipal dining recommendation, geographic proximity represents an essential operational constraint. The spherical separation between two geographic coordinates defined by decimal latitude and longitude $(\phi, \lambda)$ on the Earth's surface is calculated using spherical trigonometry. Sinnott (1984) detailed the computational stability of the Haversine formula, which computes great-circle distances while remaining computationally resilient against floating-point rounding errors at small angular separations.

To accelerate spatial querying across municipal scales, spatial databases traditionally deploy spatial indexing mechanisms such as bounding box filtering, Quadtrees, or R-Trees (Samet, 1984; [ADD REFERENCE]). In SmartDine AI, spatial calculations are integrated directly into candidate retrieval through bounding box pre-filtering followed by exact Haversine distance computations ($R = 6,371\text{ km}$), ensuring that spatial constraints specified by users are verified deterministically before candidate scoring.

### 2.1.3 Lexical Vector Space Modeling (TF-IDF)
Information retrieval systems rely on vector space models to quantify semantic relevance between unstructured user queries and document collections. Salton and Buckley (1988) established Term Frequency-Inverse Document Frequency (TF-IDF) weighting, demonstrating that evaluating document relevance via vector dot products and cosine similarity provides high retrieval precision across domain-specific lexicons. 

While recent natural language processing research emphasizes dense neural embeddings generated via transformer encoders (Karpukhin et al., 2020), sparse lexical approaches like TF-IDF retain distinct operational advantages in structured catalog discovery. TF-IDF executes deterministically in sub-millisecond runtimes without requiring dedicated GPU infrastructure, eliminates neural inference latency, and provides exact lexical matching for specialized culinary vocabulary, regional dish names (such as *masala dosa*, *paneer tikka*, or *biryani*), and distinct dietary keywords. SmartDine AI incorporates an in-memory TF-IDF vectorization engine to compute lexical query-candidate alignment over filtered catalog subsets.

### 2.1.4 Bayesian Rating Smoothing and Cold-Start Stabilization
Recommender systems frequently rely on user-submitted ratings to quantify establishment quality. However, raw arithmetic rating averages are vulnerable to small-sample bias and extreme-value distortion (Adomavicius and Tuzhilin, 2005). For example, an establishment possessing two 5.0-star reviews yields an uncalibrated mean of 5.0, unfairly outranking an established institution with 1,500 reviews averaging 4.8 stars. 

To mitigate this distortion, empirical Bayesian estimation techniques regularize sparse observations toward a global empirical prior mean (Canny, 2002; [ADD REFERENCE]). By incorporating a pseudo-count parameter ($m$), Bayesian smoothed estimators pull establishments with low review volumes toward the global catalog average until sufficient empirical observations are accumulated. SmartDine AI applies this theoretical formulation to stabilize consumer ratings across 9,714 catalog establishments, ensuring fair ranking across heterogeneous review distributions.

---

## 2.2 Survey of Existing Systems

To evaluate current industry and academic solutions, existing restaurant discovery and dining recommendation systems can be categorized into three representative architectural models:

1. **Commercial Multi-Criteria Aggregators (e.g., Zomato, Yelp, OpenTable):** These commercial platforms host large metropolitan restaurant directories and feature comprehensive faceted search interfaces. Users can apply filter criteria across cuisines, price bands, and coarse dietary tags. However, these platforms cannot interpret conversational natural-language queries. Users must manually configure multiple dropdown menus and range sliders. Furthermore, their ranking algorithms are frequently influenced by commercial monetization, sponsored listings, and paid placements rather than objective constraint satisfaction. Rating displays depend on arithmetic averages, leaving quality indicators vulnerable to small-sample distortions.
2. **Standalone Conversational LLM Interfaces (e.g., ChatGPT, Claude, Gemini Web Interface):** Conversational AI assistants process nuanced natural-language expressions and can engage in multi-turn dialogue. Nevertheless, when applied to dining discovery, standalone models exhibit severe parametric hallucinations. Because they operate without direct, real-time connectivity to verified spatial databases, they fabricate restaurant names, report incorrect addresses, provide inaccurate pricing, and routinely misclassify dietary safety attributes. Furthermore, standard chat sessions suffer from conversational amnesia, frequently discarding prior spatial boundaries when a user attempts to refine a dietary preference over successive turns.
3. **Experimental RAG Recommendation Prototypes:** Academic research has explored coupling dense vector retrieval with LLM generation for product recommendation (Gao et al., 2023). However, existing prototypes predominantly treat recommendation as an unconstrained top-$k$ semantic search. They lack deterministic hard filtering, allowing non-compliant items (such as meat-serving restaurants in response to pure-vegetarian requests) to leak into the prompt context. Moreover, they rarely provide verifiable post-generation auditing, failing to guarantee that every entity generated by the language model exists in the underlying catalog.

```
====================================================================================================
TABLE 2.1
COMPARATIVE SURVEY OF DINING DISCOVERY PARADIGMS
====================================================================================================
Architectural Dimension       Commercial Aggregators       Standalone LLM Interfaces    SmartDine AI (Proposed)
----------------------------------------------------------------------------------------------------
Query Interaction Model       Rigid boolean faceted search Free-form natural language  Conversational natural language
                                                           (unconstrained chat)         and voice interface
Factual Grounding Basis       Static database queries      Parametric neural memory     Retrieval-Augmented Generation
                                                           (high hallucination risk)    over 9,714 verified venues
Dietary Safety Compliance     Coarse categorical tags;     High risk of dangerous       Deterministic hard filter;
                               no strict safety guarantee   hallucinations and errors    100% verified compliance
Spatial Verification Basis    Zip code / rough radius      Estimated from web text;     Exact Haversine great-circle
                                                           frequently inaccurate        distance calculation
Rating Calibration            Naive arithmetic average     Not applicable / subjective  Bayesian smoothed rating prior
                               (small-sample bias)                                      (m = 3, μ = 4.0)
Dialogue Context Tracking     Non-existent (stateless)     General conversational       Structured session memory with
                                                           context without bounds       atomic constraint retraction
Candidate Integrity Audit     Not applicable               None (black-box generation)  Stage 11 programmatic audit
                                                                                        (0.0% entity hallucination)
High-Availability Fallback    Static UI error message      Service unavailable error    Algorithmic deterministic
                                                                                        synthesis (12–25 ms)
====================================================================================================
```

Table 2.1 summarizes the architectural differences between commercial aggregators, standalone conversational models, and SmartDine AI across critical operational dimensions.

---

## 2.3 Research Gaps

Based on the survey of related literature and existing systems, four critical research gaps are identified:

1. **Absence of Deterministic Dietary Safety Enforcement in Conversational AI:** Existing conversational recommendation frameworks delegate filtering decisions entirely to generative neural models. In food discovery, dietary restrictions based on religious observances (such as Jain and Halal regimens) or physiological health requirements (such as celiac gluten-free needs) cannot tolerate probabilistic failure. A research gap exists in creating an architectural mechanism that enforces deterministic set-theoretic hard filters prior to neural generation, guaranteeing that non-compliant establishments are completely excluded from the candidate pool.
2. **Entity Hallucination and Lack of Post-Generation Verification:** Current RAG systems rely on prompt engineering instructions to prevent language models from fabricating information. However, empirical studies show that LLMs can still introduce extraneous entity names or distort factual details during generation (Gao et al., 2023). There is an absence of automated, programmatic validation audits that parse the generated output in real time and verify candidate identifiers directly against database primary keys before client delivery.
3. **Vulnerability to Small-Sample Rating Distortions:** Public review platforms continue to display unweighted arithmetic rating averages, allowing establishments with very few positive reviews to dominate search rankings over proven venues. While Bayesian smoothing is theoretically recognized in collaborative filtering literature (Adomavicius and Tuzhilin, 2005), it is rarely integrated alongside lexical semantic similarity and spatial proximity within composite multi-criteria RAG scoring pipelines.
4. **Context Loss and Inability to Retract Opposing Constraints in Multi-Turn Dialogue:** Standard conversational agents struggle to maintain structured state across successive turns. When a user changes or narrows a preference mid-dialogue—for instance, changing from *"non-veg spots"* to *"actually, make it pure vegetarian"*—existing conversational systems either accumulate conflicting constraints or discard previously established geographical context (such as neighborhood and budget bounds). A structured mechanism is required to perform atomic constraint merging and retraction within multi-turn recommendation sessions.

---

## 2.4 Summary

This chapter reviewed the theoretical foundations and existing technologies relevant to intelligent conversational dining discovery. While Large Language Models provide natural-language fluency, their deployment in location-based recommender systems is severely compromised by factual hallucinations, dietary safety violations, and lack of deterministic spatial awareness. Concurrently, commercial platforms lack conversational intelligence and remain vulnerable to uncalibrated review averages. 

These identified research gaps justify the development of SmartDine AI. By decoupling deterministic spatial retrieval, hard constraint verification, and Bayesian rating smoothing from generative explanation, and by validating outputs through a post-generation candidate audit, the proposed system establishes a robust, zero-hallucination conversational discovery architecture.

---

## Missing / To Confirm

1. **Specific Reference Verifications:** Foundational citations (Lewis et al., 2020; Salton and Buckley, 1988; Sinnott, 1984; Adomavicius and Tuzhilin, 2005; Gao et al., 2023) are incorporated. Secondary citations are marked with `[ADD REFERENCE]` placeholders for final bibliography compilation.
2. **Formatting Compliance:** The text maintains a formal academic third-person perspective with Harvard author-date citation formatting, organized for subsequent compilation into the institutional Word report template.
