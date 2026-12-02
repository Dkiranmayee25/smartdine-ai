# APPENDIX B: LIST OF SYSTEM FIGURES AND SCREENSHOT CAPTURE GUIDE

This appendix catalogs all architectural vector figures currently available in the project workspace, followed by a structured capture guide for user interface screenshots required for the final institutional report submission.

---

## Part 1: Architectural Vector Figures (Existing SVG Files in Workspace)

```
====================================================================================================
TABLE B.1
CATALOG OF ARCHITECTURAL VECTOR DIAGRAMS AVAILABLE IN WORKSPACE ROOT
====================================================================================================
Figure Number  Workspace File Path   Diagram Title and Detailed Description
----------------------------------------------------------------------------------------------------
Figure 1.1 /   mermaid-diagram.svg   High-Level Architectural Dataflow:
Figure 4.1 /                         Illustrates the multi-tier interaction between the React 19
Figure 6.1                           presentation layer, Express API gateway, core computational
                                     engines (RAG, TF-IDF, Ranking, Places), and the persistence tier.
Figure 6.2     lifecycle.svg         Table Reservation & Seating Status Lifecycle:
                                     State transition chart illustrating booking states: confirmed,
                                     seated, completed, and cancelled with transition triggers.
Figure 2.1 /   cul assis.svg         Conversational Assistant & Intent Routing Workflow:
Figure 4.2 /                         Flowchart detailing user query ingestion, intent classification,
Figure 6.3                           constraint extraction, evidence block preparation, and synthesis.
Figure 4.3 /   rag-pipeline.svg      The 12-Stage Grounded RAG Execution Pipeline:
Figure 6.4                           Comprehensive 4-phase architectural diagram depicting all 12 stages,
                                     Stage 6 Hard Filtering, Stage 11 Anti-Hallucination Guardrails
                                     Audit, and the 12–25 ms deterministic fallback pathway.
Figure 6.5     group.svg             Group Dining Planning & Constraint Intersection Sequence:
                                     Sequence diagram illustrating group room creation, 32-character
                                     share code invitations, constraint union, and voting finalization.
Figure 6.6     live-group-map.svg    Real-Time Group Arrival Tracking, Privacy Modes & Geofence:
                                     Multi-tier tracking architecture illustrating the 90–120 min window,
                                     3 privacy modes (Live, 500m Approximate, ETA-Only), 100m geofence
                                     arrival auto-detection, and zero-GPS restaurant owner telemetry.
Figure 6.7     split.svg             Itemized Bill Splitting & UPI Deep-Link Generation:
                                     Workflow diagram depicting equal, itemized, and treat splitting,
                                     pro-rata tax/tip allocation, and exact paise conservation.
Figure 6.8     dietry rev.svg        Crowdsourced Dietary Safety Reporting & Aspect Scoring:
                                     Workflow depicting user review submission, aspect ratings,
                                     dietary violation tagging, and moderation verification.
====================================================================================================
```

---

## Part 2: User Interface Screenshot Capture Guide (Report Placeholders)

To finalize the report document in Microsoft Word, capture and embed high-resolution screenshots for each of the following eight interface views from the running application (`http://localhost:3000`):

### Screenshot 1: Discovery Page Multi-Filter Catalog View
* **Report Placeholder Reference:** `[FIGURE 6.9: Discovery page multi-filter catalog exploration interface]`
* **URL Route:** `http://localhost:3000/explore`
* **What to Capture:** Full viewport displaying the top search bar, spatial radius selector slider, quick cuisine category chips (e.g., South Indian, Biryani, Italian), active dietary toggles (Pure Veg, Halal), and the responsive grid of restaurant cards showing Bayesian ratings and distances.

### Screenshot 2: Full-Screen Conversational RAG Interface with 12-Stage Visualizer
* **Report Placeholder Reference:** `[FIGURE 6.10: AIAssistantPage 12-stage RAG visualizer and verified recommendations]`
* **URL Route:** `http://localhost:3000/assistant`
* **What to Capture:** View after executing a conversational search query (e.g., *"Find budget pure veg restaurants in Indiranagar under ₹400"*). Ensure the expanded `RAGVisualizer` component is visible, displaying completed stages with checkmarks and elapsed milliseconds, alongside the synthesized explanation and verified recommendation cards.

### Screenshot 3: Restaurant Detail Page with Menus and Aspect Reviews
* **Report Placeholder Reference:** `[FIGURE B.1: Comprehensive restaurant detail view with menu items and reviews]`
* **URL Route:** `http://localhost:3000/restaurant/rest-blr-01` (or any catalog venue)
* **What to Capture:** The header hero banner with restaurant photography, cuisine badges, opening hours, popular dishes listing with unit prices, and the community reviews section with aspect rating sliders.

### Screenshot 4: Table Reservation Modal
* **Report Placeholder Reference:** `[FIGURE B.2: Interactive table reservation modal]`
* **Trigger:** Click the **"Reserve Table"** button on any restaurant profile or card.
* **What to Capture:** The open `BookTableModal` dialog displaying the custom calendar date picker, time slot selector buttons, guest party count selector, and seating preference radio buttons (Indoor, Outdoor, Rooftop).

### Screenshot 5: Group Dining Coordination Room & Voting View
* **Report Placeholder Reference:** `[FIGURE B.3: Collaborative group dining room and voting interface]`
* **URL Route:** `http://localhost:3000/plans`
* **What to Capture:** An active group plan showing the 32-character join code, participating member avatars, combined dietary constraints summary, proposed restaurant candidate cards, and member upvote/downvote tallies.

### Screenshot 6: Itemized Split-Bill Modal with UPI Deep Links
* **Report Placeholder Reference:** `[FIGURE B.4: Split-Bill calculator with itemized cost distribution]`
* **Trigger:** Open the bill splitting modal from the navigation header or plan view.
* **What to Capture:** The `SplitBillModal` dialog illustrating itemized dishes assigned to diners, pro-rata tax and tip distribution, individual breakdown amounts, and the generated UPI payment deep-link button.

### Screenshot 7: Restaurant Owner Management Dashboard
* **Report Placeholder Reference:** `[FIGURE B.5: Restaurant owner operations desk]`
* **URL Route:** `http://localhost:3000/owner` (Logged in as an owner account)
* **What to Capture:** The owner operational desk showing floor plan table layouts, live table reservation queue, walk-in waitlist counter, and promotional flash offer broadcast controls.

### Screenshot 8: System Administrator Control & Audit Overview
* **Report Placeholder Reference:** `[FIGURE B.6: Administrator platform overview and audit log trail]`
* **URL Route:** `http://localhost:3000/admin` (Logged in as an administrator account)
* **What to Capture:** The admin overview metrics cards (total venues, active users, catalog health), venue claim verification queue, and the audit log inspection table with export buttons.
