# CHAPTER 7: TIMELINE

## 7.1 Project Execution Overview

The SmartDine AI project was executed across the 2026–27 academic year as a final-year Bachelor of Technology (B.Tech) capstone project in the Department of Computer Science and Engineering, Presidency University, Bengaluru. The project followed an iterative software engineering lifecycle encompassing domain research, dataset collection and spatial cleaning, mathematical modeling, full-stack architectural implementation, automated quality assurance testing, and academic documentation.

---

## 7.2 Phase-Wise Project Schedule

The execution schedule was divided into six sequential, interrelated phases:

### Phase 1: Problem Formulation, Requirements Gathering, and Literature Survey
* **Duration:** [INSERT DATES: Phase 1 Start Date] to [INSERT DATES: Phase 1 End Date]
* **Key Activities:**
  * Investigated limitations of commercial dining aggregators (faceted boolean search, uncalibrated review averages) and ungrounded Large Language Models (factual hallucinations, dietary non-compliance).
  * Formulated the formal research question and conceptualized the decoupled Retrieval-Augmented Generation (RAG) architecture.
  * Conducted an extensive literature survey covering vector space information retrieval (TF-IDF), great-circle spatial mathematics (Haversine formula), and empirical Bayesian rating smoothing.
* **Deliverables:** Project charter, problem definition statement, and comprehensive literature survey review.

### Phase 2: Dataset Ingestion, Cleaning, and Spatial Deduplication
* **Duration:** [INSERT DATES: Phase 2 Start Date] to [INSERT DATES: Phase 2 End Date]
* **Key Activities:**
  * Collected and evaluated metropolitan dining datasets (`Dataset .csv` and `zomato.csv`, 9,551 records each).
  * Implemented the ingestion pipeline (`scripts/importDataset.ts`) to normalize sovereign currency codes, map price bands into four operational enums, and parse dietary safety flags.
  * Engineered the spatial grid deduplication engine (`scripts/deduplicateRestaurants.ts`), clustering venues into $500\text{ m} \times 500\text{ m}$ cells ($\Delta = 0.005^{\circ}$), applying string normalization and Levenshtein distance metrics, and establishing the atomic `smartdine_db.json` database of 9,714 canonical records.
* **Deliverables:** Cleaned canonical database, spatial deduplication utility, and verified data schema.

### Phase 3: Core Algorithmic Engineering and Computational Services
* **Duration:** [INSERT DATES: Phase 3 Start Date] to [INSERT DATES: Phase 3 End Date]
* **Key Activities:**
  * Implemented spherical Haversine distance calculations and bounding box filtering in `placesService.ts`.
  * Constructed the in-memory TF-IDF vectorization engine (`tfidfEngine.ts`) with culinary stopword pruning and cosine similarity scoring.
  * Formulated and calibrated the empirical Bayesian rating smoothing estimator ($m=3, \mu=4.0$) and multi-criteria composite scoring function in `rankingEngine.ts`.
  * Engineered the observable 12-stage RAG coordinator (`ragEngine.ts`), Stage 11 post-generation candidate validation audit (`guardrails.ts`), and deterministic algorithmic fallback generator.
  * Developed the multi-turn conversational session manager (`conversationalService.ts`) with dynamic constraint merging and retraction.
* **Deliverables:** Core domain computational services, mathematical formulations, and algorithmic unit test suites.

### Phase 4: Full-Stack Application Development and Multi-Role Portals
* **Duration:** [INSERT DATES: Phase 4 Start Date] to [INSERT DATES: Phase 4 End Date]
* **Key Activities:**
  * Developed the Express.js REST API gateway (`server.ts`, 208 endpoints) with bearer session authentication, RBAC authorization, and Server-Sent Event (SSE) streaming.
  * Engineered the React 19 Single-Page Application (SPA) utilizing Vite 8.3 and Tailwind CSS v4, constructing 38 routed views and 45 reusable UI components.
  * Implemented the dual conversational interface: full-screen assistant with 12-stage RAG visualizer (`AIAssistantPage.tsx`) and persistent floating mini-chatbot (`AIMiniChatBox.tsx`).
  * Constructed interactive workflows: table reservation desk (`BookTableModal.tsx`), collaborative group dining rooms (`GroupPlansPage.tsx`), itemized bill splitting (`SplitBillModal.tsx`), owner management dashboard (`OwnerDashboardPage.tsx`), and admin overview portal (`AdminRoutePage.tsx`).
* **Deliverables:** Complete full-stack web application, responsive UI components, and role-based portal endpoints.

### Phase 5: Verification, Automated Testing, and Quantitative Benchmarking
* **Duration:** [INSERT DATES: Phase 5 Start Date] to [INSERT DATES: Phase 5 End Date]
* **Key Activities:**
  * Authored and executed 31 automated test suites (`test/*.test.ts`) covering authentication, security, IDOR protection, spatial math, RAG execution, and owner workflows, achieving 745 passing assertions with zero failures.
  * Constructed the automated evaluation harness (`evaluationService.ts`) and executed the standardized 5-scenario benchmark suite (`POST /api/evaluation/run`), measuring Precision@3, Precision@5, Recall@5, NDCG@5, constraint satisfaction, and latency profiles.
  * Conducted automated internationalization parity checks (`scripts/checkI18n.ts`) across 5 languages and WCAG AA contrast checks (`scripts/checkThemeContrast.ts`) across 4 themes.
* **Deliverables:** Empirical evaluation report, test execution logs, and benchmark performance metrics.

### Phase 6: Documentation, Final Report Compilation, and Defense Preparation
* **Duration:** [INSERT DATES: Phase 6 Start Date] to [INSERT DATES: Phase 6 End Date]
* **Key Activities:**
  * Compiled the comprehensive technical project report following institutional B.Tech guidelines.
  * Formatted system architecture diagrams, state transition charts, and pseudocode representations.
  * Prepared presentation materials, project demonstration scripts, and viva voce defense documentation.
* **Deliverables:** Final project report, presentation slide deck, and project defense manual.

---

## 7.3 Milestone Summary

```
====================================================================================================
TABLE 7.1
PROJECT EXECUTION MILESTONES AND PLANNED DELIVERABLES
====================================================================================================
Milestone ID   Phase Description                          Target Window              Status
----------------------------------------------------------------------------------------------------
M1             Problem Definition & Literature Survey     [INSERT DATES: M1 Target]  Completed
M2             Dataset Ingestion & Spatial Deduplication  [INSERT DATES: M2 Target]  Completed
M3             Core RAG, TF-IDF & Bayesian Smoothing      [INSERT DATES: M3 Target]  Completed
M4             Full-Stack Express & React 19 Platform     [INSERT DATES: M4 Target]  Completed
M5             Automated Test Suite & Benchmarking        [INSERT DATES: M5 Target]  Completed
M6             Final Project Report & Defense Submission  [INSERT DATES: M6 Target]  Completed
====================================================================================================
```

Table 7.1 summarizes the major project execution milestones, their target completion windows, and final verification status across the academic year.

---

## Missing / To Confirm

1. **Exact Calendar Dates:** Specific project phase dates and milestone deadlines depend on institutional departmental academic calendars and are maintained as `[INSERT DATES]` placeholders for final student customization.
