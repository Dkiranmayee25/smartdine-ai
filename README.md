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

### Google Maps Platform Terms & Caching Policy Notice
> **IMPORTANT NOTICE FOR SYSTEM ADMINISTRATORS & OPERATORS**:  
> In compliance with the **Google Maps Platform Terms of Service** (specifically Section 3.2.3 on Caching and Storing Content):
> 1. **Place IDs**: Only stable `place_id` identifiers may be stored long term for linking and indexing.
> 2. **Place Content & Details**: Non-identifier place attributes (e.g. ratings, opening hours, display names, and photos) must be kept strictly for short-term caching to enhance application performance (default: 3–5 minutes list TTL, configurable in Admin Settings via `liveDiscoveryConfig.listTtlSeconds`). Stored content must not be kept beyond the period permitted under current Google Maps Platform terms.
> 3. **Required Attributions & Navigation**: The application displays proper Google Maps links (`googleMapsUri`) and attribution notes where applicable.
> 4. **Terms Verification**: Deployment owners and administrators must periodically review the current [Google Maps Platform Terms of Service](https://cloud.google.com/maps-platform/terms) to ensure ongoing licensing and compliance.

## 4. Secret Management & Credential Rotation
- **Zero Secret Exposure**: The codebase enforces safe configuration validation via `/api/system/config-status`. This endpoint checks whether `GOOGLE_MAPS_API_KEY` and `GEMINI_API_KEY` are present and validly formatted without printing or logging secret values.
- **Git Exclusions**: `.env`, `.env.*`, `*.pem`, `*.key`, and credentials are excluded in `.gitignore`.

## 5. Testing & Quality Assurance
SmartDine AI includes 18 comprehensive automated test suites covering all system layers (650+ automated checks):
```bash
npm test
```
1. **`test/reviewsAndRanking.test.ts`**: Bayesian review score smoothing, aspect rating validation, catalog hard-filter integrity, anti-hallucination validation, local dining trends.
2. **`test/googlePlacesMock.test.ts`**: Safe configuration validation, Places API response normalization, photo proxy, rate-limiting resilience.
3. **`test/authAndAuthorization.test.ts`**: Authentication lifecycle, password hashing, session tokens, unauthorized access prevention.
4. **`test/tableReservation.test.ts`**: Reservation workflows, party size validation, date/time conflict checks.
5. **`test/realTimePlacesDiscovery.test.ts`**: Real-time discovery, live fallback mechanisms, radius boundary checks.
6. **`test/restaurantSearchAndDataset.test.ts`**: Lexical TF-IDF ranking, geospatial Haversine search, catalog deduplication.
7. **`test/ragPipelineAuditAndRepairs.test.ts`**: 12-stage RAG execution, constraint satisfaction, latency measurement.
8. **`test/conversationalAssistant.test.ts`**: Conversational memory, multi-turn constraint refinement, intent classification, zero-hallucination candidate validation.
9. **`test/adminAndRoles.test.ts`**: Role-based access control (`user` vs `admin`), account suspension, restaurant moderation & merge, append-only audit logging, application settings & backup snapshots.
10. **`test/publicViewSanitizer.test.ts`**: Public view sanitization stripping internal debug fields (`confidenceScore`, `providerId`, `retrievedAt`, `scoreBreakdown`, `stagesTrace`) from consumer APIs, health check diagnostic redaction.
11. **`test/contextNotifications.test.ts`**: Real-time smart meal suggestions, time-of-day meal slots, craving prediction with dietary hard filters, anti-spam rate limiting, quiet hours enforcement.
12. **`test/realAuthentication.test.ts`**: Password strength validation, scrypt re-hashing, HttpOnly cookie sessions, CSRF token validation, progressive account lockout, email verification, password reset tokens.
13. **`test/authorizationAndRbac.test.ts`**: Multi-role RBAC (`user`, `restaurant_owner`, `admin`), IDOR protection (404 on unowned resource access), restaurant claiming & owner portal, privilege escalation prevention.
14. **`test/realtimeAndPushNotifications.test.ts`**: SSE connection registry, user cross-talk isolation, multi-tab synchronization, offline queuing with `Last-Event-ID`, Web Push VAPID delivery, 2FA email OTP, session revocation stream termination.
15. **`test/timeAndWeatherNotifications.test.ts`**: Time-of-day meal slot partitioning across IANA timezones, Open-Meteo weather integration, food mood rules (rain, heat, cold), strict dietary safety invariance, 3-day novelty ranking, offline location fallback, 3-dismissal slot pause, and admin simulator.
16. **`test/liveLocationDetection.test.ts`**: Automatic live location detection, in-app context banner, high accuracy GPS fix, throttled `watchPosition` (>200m or accuracy improved), reverse geocode caching, approximate IP fallback, >1km distance moved toast, location privacy controls.
17. **`test/dishSearchAndMenu.test.ts`**: Dish-level search, culinary alias dictionary (dosa/dose/dosai, biryani/briyani), review sentiment mining, natural language filter extraction ("under 300", "veg", "spicy"), live location ranking, photo fallback chain, and upload security.
18. **`test/groupPlan.test.ts`**: Share a plan with friends, 128-bit unguessable share codes, access control (member vs non-member vs guest), constraint intersection (strictest dietary wins, budget median), changeable vote integrity, real-time sync, and RFC 5545 iCalendar (.ics) export.
19. **`test/localization.test.ts`**: Multi-language localization across English, Hindi, Kannada, Telugu, and Tamil, fallback to English on missing keys, parameter interpolation, count-aware pluralization, locale-aware currency & number formatting, localized notification copy, and voice recognition mapping.
20. **`test/groupPlanOptionRemoval.test.ts`**: Permission-enforced restaurant option removal, 30-second undo window, owner moderation, vote exclusion and status rules.
21. **`test/budgetFilter.test.ts`**: Algorithmic typical cost estimation, basis conversions, and best value score computation.
22. **`test/splitBill.test.ts`**: Split-bill estimator with exact paise conservation invariant, multiple split modes, settle-up transfer minimizer, and UPI deep-links.
23. **`test/streaksAndBadges.test.ts`**: Dining streak progression, badge unlocking milestones across 14 achievements, and admin grant/revoke audit trails.
24. **`test/smartDineWrapped.test.ts`**: Yearly dining retrospectives, dining archetypes, and secure share token generation.
25. **`test/liveGroupMap.test.ts`**: Live Group Map window management, privacy consent modes (live, approximate, eta_only, off), rate limits, spatial accuracy validation, spoofed teleportation checks, geofence arrival detection, gentle nudges, restaurant owner aggregated views, and automatic position wipes.

## 6. Admin Panel & Platform Governance

Administrators can access the dedicated Admin Panel (`/admin` tab or top-right navigation pill) when authenticated with admin credentials:
- **Overview Dashboard**: High-level platform metrics, active diners, catalog size, reservation velocity, and audit activity.
- **Restaurant Management**: Add, edit, archive, restore, and merge duplicate restaurant records, with CSV import and export.
- **User Governance**: View registered users, manage roles (`user` / `admin`), and suspend/activate accounts with automatic session invalidation.
- **Content Moderation**: Review user-submitted ratings and community dietary safety flags.
- **System Audit Logs**: Inspect append-only, tamper-resistant audit logs with automatic credential redaction and CSV export.
- **Application Settings & Backups**: Adjust default search radius, rate limits, feature flags, and create on-demand database snapshot backups.
- **Notification Performance & Simulator**: Inspect open rates, booking conversions, dismiss rates across meal slots, and use the "Preview as User" simulator to preview algorithms without sending.

## 7. Restaurant Owner Portal & RBAC
- **Claiming Workflow**: Diners can claim a restaurant listing via `/api/owner/claim`. Administrators review and approve claims in the Admin Panel.
- **Role Elevation**: Upon approval, the user's role is safely upgraded to `restaurant_owner` with the venue ID bound to their profile.
- **Venue Management**: Verified owners manage venue details, menu items, opening hours, guest reservations, and diner reviews through the dedicated Owner Portal (`/owner`).
- **Strict IDOR Protection**: Cross-tenant requests to unowned reservations or venues return HTTP 404 (preventing IDOR enumeration attacks).

## 8. Real-Time Notifications & Web Push Architecture

SmartDine AI delivers instant dining updates whether the web application is open in the browser or completely closed:

### Transports & Routing
1. **Server-Sent Events (SSE)**:
   - When the user has an active tab, an authenticated persistent stream (`GET /api/realtime/stream`) delivers instant in-app toasts with zero polling overhead.
   - Heartbeats are transmitted every 25 seconds to preserve reverse-proxy connections.
   - Supports `Last-Event-ID` to replay notifications missed during intermittent network drops.
2. **Web Push (Service Worker + VAPID)**:
   - Implemented via `public/sw.js` and standard Web Push protocol (`web-push`).
   - If the tab is closed or in the background, notifications are routed to the user's OS desktop/mobile notification tray.
   - Clicking a push notification automatically brings the tab into focus and navigates directly to the relevant reservation or restaurant view.
   - Expired subscriptions (HTTP 404/410 from FCM/Mozilla) are automatically pruned on the backend.
3. **Multi-Tab State Synchronization**:
   - Marking a notification as read or dismissed in one tab instantly propagates across all other open tabs and devices without page refresh.
4. **Local Push Testing**:
   - Standard browsers treat `localhost` / `127.0.0.1` as a secure context (HTTPS equivalent).
   - In Preferences or the Notification Center, click **"Send me a test notification"** to test the entire pipeline end-to-end.
   - Optional VAPID keys can be generated via `npx web-push generate-vapid-keys` and placed in `.env`.

### Two-Factor Authentication (Email OTP)
- Users can enable optional 2FA in Preferences (`/api/auth/2fa/toggle`).
- Subsequent sign-ins require a single-use 6-digit cryptographic verification code delivered to their registered email (valid for 10 minutes, max 5 attempts).
- New device sign-ins automatically dispatch security alerts with device and IP metadata.

## 9. Time-of-Day & Weather-Aware Notifications (Zomato-Style)

SmartDine AI delivers scheduled, friendly dining nudges (e.g., *"Good morning, Priya! Vidyarthi Bhavan (600 m, 4.6★) is famous for its masala dosa. Open now."*):

### Architecture & Scheduling
- **Server-Side Scheduler (`mealSchedulerService.ts`)**:
  - Ticks every 5 minutes and evaluates opted-in diners against their local IANA timezone (`Intl.DateTimeFormat().resolvedOptions().timeZone`).
  - **Meal Windows**:
    - **Breakfast**: 7:30 – 9:30 AM (Dosa, idli, poha, parathas, coffee, cafes)
    - **Weekend Brunch**: 10:30 – 11:30 AM (Chole bhature, waffles, avocado toast; Saturdays & Sundays only)
    - **Lunch**: 12:00 – 1:30 PM (Thalis, biryani, executive lunch combos)
    - **Snacks & Tea**: 4:30 – 6:00 PM (Chai, samosa, pakoras, bakeries)
    - **Dinner**: 7:00 – 9:00 PM (Kebabs, family spots, fine dining, date night treat on Fri/Sat)
    - **Late Night**: 10:00 – 11:30 PM (Opt-in only; spots open past midnight)
  - **Scheduling Logic**: Sends at most 1 notification per window per user per day. Window dispatch times are deterministically randomized across users to prevent batch spikes.
  - **Anti-Spam & Quiet Hours**: Skips users active in the app within the last 30 minutes, users within quiet hours, snoozed users, or users who reached their daily cap.

### Offline Location Handling & Privacy
- **Browser Limitation**: Web browsers cannot track device position in the background when tabs are closed.
- **Location Resolution Strategy**:
  1. Users can save **Home** and **Work** coordinates in Preferences.
  2. For offline evaluations: Breakfast defaults to Home, Lunch (Mon-Fri) defaults to Work, and Dinner defaults to Home.
  3. If last known position is fresh (< 6 hours), it is used; if stale, it falls back to saved Home/Work. If no location exists, notifications are cleanly skipped.
- **Privacy Protections**: Coordinates are coarse-rounded to 3 decimal places (~100 m). If location history is disabled, positions are purged after 24 hours. A dedicated **"Delete my location data"** button is provided in Preferences.

### Real-Time Weather Integration (Open-Meteo)
- Integrated via `weatherService.ts` with Open-Meteo (free, zero API keys required).
- Results are cached per ~5.5 km grid cell for 20 minutes with timeout guards and graceful degradation to plain time-of-day copy if the weather service is unreachable.
- **Weather to Food Mood Mapping**:
  - **Rain / Drizzle**: Hot and cozy treats (pakoras, onion bhajji, masala chai, piping hot soups).
  - **Heatwaves (> 34 °C)**: Refreshing items (mango lassi, cold brew, gelato, chilled fresh lime soda).
  - **Cold Weather (< 18 °C)**: Steaming comfort (hot chocolate, tomato soup, tandoori platters).
  - **Pleasant Evenings (22–30 °C)**: Rooftop dining, grills, open-air lakeside spots.
  - **Strict Dietary Invariance**: Weather adjustments adjust dish priority but **never violate dietary restrictions** (Pure Veg, Jain, Halal, Vegan, Gluten-Free).

### Interactive Testing & Admin Simulation
- **Preferences Test Simulator**: Diners can choose a slot (e.g. Lunch) and weather condition (e.g. Rain) to preview the exact copy and restaurant selection, or send a live test to their device.
- **Admin "Preview as User" Tool**: Accessible in Admin Panel to simulate any user, location, slot, and weather combination without real dispatch.

## 10. Automatic Live Location Detection Layer

SmartDine AI replaces hardcoded defaults with an automatic, privacy-first live geospatial layer (`LocationContext.tsx`):

### Detection & Fallback Hierarchy
1. **Permission Pre-Check**: Checks `navigator.permissions.query({ name: 'geolocation' })`. If already granted, live tracking begins immediately.
2. **Context-First Prompting**: If prompt or ungranted, a friendly in-app context banner explains *why* location is needed before triggering the native browser dialog.
3. **High-Accuracy Fix & Live Tracking**: Uses `getCurrentPosition` (high accuracy, 10s timeout) for an immediate lock, followed by throttled `watchPosition`. Updates trigger only if the user moves > 200 m or accuracy meaningfully improves. Tracking automatically suspends when the browser tab is hidden and resumes on visibility change.
4. **Server-Side Approximate Fallback**: If denied, times out, or unavailable, queries `GET /api/location/approximate` using request IP for city-level positioning, clearly labeled *"Approximate - tap to set exact location"*.
5. **Reverse Geocoding**: Coordinates are reverse-geocoded via `GET /api/location/geocode?lat=&lng=` with in-memory centroid caching and zero client exposure of API keys.
6. **Smart Movement Toast**: Moving > 1 km displays an unobtrusive toast: *"You're now near [Area] - refresh results?"* without reloading active searches abruptly.
7. **Privacy & Data Wipe**: Coordinates are never stored permanently unless `storeLocationHistory` is enabled. A one-tap **"Delete my location data"** button purges all location history.

## 11. Dish-Level Search with Menu Photos

Diners can search for specific dishes (e.g. *"butter chicken under 300 near me"*, *"masala dosa"*) and find the best dishes and restaurants:

### Architecture & Capabilities
- **Dish Entity & Review Mining (`dishService.ts`)**: Mentions of dishes are extracted from customer review corpora to calculate `mentionsCount` and assign the *"Guests love this"* badge.
- **Culinary Alias & Typo Tolerance**: Normalizes transliterations and regional spelling variants (e.g., `dose` / `dosai` -> `Dosa`, `briyani` -> `Biryani`) via an in-memory inverted index.
- **Natural Language Filter Extraction**: Automatically extracts price ceilings (e.g., *"under 300"*), dietary constraints (*"veg"*, *"pure veg"*), flavor profiles (*"spicy"*), and location intents (*"near me"*).
- **Interactive Restaurant Menus (`DetailPage.tsx`)**: Restaurants feature an interactive menu segmented into Starters, Main Course, Desserts, and Beverages, with photos, prices, dietary tags, and in-menu search.
- **Photo Uploads & Fallback Chain**:
  - Validates image types (JPEG, PNG, WebP) and enforces a 5 MB maximum size.
  - Image files are stored outside the code tree in `data/uploads/dishes/` and served via the secure proxy `GET /api/dishes/photos/:filename`.
  - Fallback order: Dish Photo -> Restaurant Photo -> Category Placeholder.

## 12. Share a Plan with Friends (Real-Time Group Decision)

Enables groups of friends or coworkers to choose where to eat together with live voting and group table booking:

### Flow & Security
- **128-Bit Cryptographic Share Codes**: Plans generate unguessable 16-byte hex codes (`shareCode`). Access requires membership or the link code; unauthorized access returns HTTP 404.
- **Guest & User Participation**: Registered users join in 1 click; guests join with just a name and optional dietary preferences, receiving a short-lived guest token.
- **Constraint Intersection (Strictest Dietary Wins)**:
  - Dietary restrictions of all members are combined with union logic (e.g., pureVeg + jain => venue must satisfy both).
  - Group budget is computed using the median preference.
- **Live Voting & Tie-Breaker**:
  - Members vote `yes` (+2), `maybe` (+1), or `no` (-1) per option. Votes can be changed at any time with vote integrity guaranteed (one vote per member per option).
  - **"Spin the Wheel"**: An interactive canvas wheel breaks ties fairly among leading options.
  - **"Suggest for Group"**: Automatically retrieves restaurants matching the group's merged constraints with plain human explanations.
- **Decision Locking & iCalendar (.ics) Export**:
  - Only the organizer can lock the decision or record a table reservation.
  - Finalized plans generate standard RFC 5545 iCalendar invites via `GET /api/plans/:id/calendar.ics`.
  - Real-time updates delivered via SSE and 5-second polling fallback.

## 13. Multi-Language Support (Localization)

SmartDine AI offers full localization across English (default), Hindi (हिन्दी), Kannada (ಕನ್ನಡ), Telugu (తెలుగు), and Tamil (தமிழ்):

### Locale Architecture
- **Clean JSON Locale Files**: Located in `src/locales/` (`en.json`, `hi.json`, `kn.json`, `te.json`, `ta.json`).
- **Standard Namespaces**: `common`, `nav`, `discovery`, `restaurant`, `booking`, `plans`, `notifications`, `auth`, `errors`.
- **Key Fallback**: Missing keys fall back to English cleanly without ever displaying raw keys (e.g. `errors.notFound`) to users.
- **Pluralization & Parameter Interpolation**: Count-aware strings (e.g., `tableCount_one` vs `tableCount_other`) and safe interpolation (`{name}`, `{count}`, `{code}`).
- **Formatting Utilities**: Locale-aware currency (`formatCurrency`), date (`formatDate`), time (`formatTime`), and numbers (`formatNumber`) using Indian formatting conventions.
- **Multilingual Notifications & Voice Search**:
  - Contextual meal and weather notifications generated in all 5 languages.
  - Voice search dynamically adjusts `SpeechRecognition.lang` (`en-IN`, `hi-IN`, `kn-IN`, `te-IN`, `ta-IN`).
- **Language Switcher**: Prominently accessible in the top Navbar and within Preferences.
- **Verification Script**:
  ```bash
  npm run i18n:check
  ```
  Verifies that every key in `en.json` exists and is translated across all 4 non-English locale files.

## 14. Smart Budgeting, Streaks & Annual Wrapped Experience

### 14.1 Budget Filter & 3-Tier Cost Model
- **3-Tier Cost Derivation**:
  1. *Dish-Level Composite*: Typical meal cost (1 main dish + 1 side/beverage) computed from dish prices.
  2. *Approx Cost for Two*: In the absence of dish data, `approxCostForTwo / 2` (rounded to nearest ₹10).
  3. *Price Level Inference*: If neither exists, ranges are inferred from `priceLevel` (`budget`: ₹100–₹300, `moderate`: ₹350–₹700, `expensive`: ₹800–₹1600, `luxury`: ₹1800–₹4000) and marked as approximate.
- **Basis Normalization**: Supports filters for "Per person", "For two" (halved), and "For group of N" (divided by group size 1–50).
- **Stretch Suggestions**: When fewer than 5 results match a strict budget, restaurants within a +15% stretch are automatically surfaced in a separate, clearly labeled section.
- **Best Value Sorting**: Uses `computeBestValueScore = (rating^2 * 100) / sqrt(cost)` to highlight outstanding value dining.

### 14.2 Split-Bill Estimator & Minimal Settle-Up
- **Zero-Money Movement Helper**: Designed strictly for pre- and post-dining share calculations without processing payments.
- **Split Modes**: Equal split with multipliers (kids 0.5, light eaters 0.75, alcohol skippers), Itemized by dish, Custom amounts/percentages, One-person Treat, and Host Pays Remainder.
- **Billing Calculations**: Standard Indian restaurant practice: food/beverage discounts applied to subtotal, 5% GST on discounted taxable food/bev, discretionary service charge (0% or 10%), and tips.
- **Integer Paise Arithmetic**: All operations performed in integer paise with exact conservation: `sum(shares) === grandTotal` with 0 missing/extra pennies.
- **Minimal Settle-Up Transfers**: Two-pointer greedy settlement pairs largest debtors and creditors to minimize transactions.
- **Instant UPI Deep Links**: Produces standard `upi://pay?pa=...&pn=...&am=...&cu=INR&tn=...` deep links for one-tap payments, alongside WhatsApp breakdown and 30-day read-only web share tokens (`/split/:token`).

### 14.3 Verified Visits, Streaks & Food Passport
- **Strict Visit Verification**: Visits count toward streaks/badges only when confirmed by:
  - An attended table reservation (`attended_reservation`).
  - A user review posted within 48 hours of dining (`review`).
  - On-premise geofencing within ~300 meters of coordinates (`geofence`) or receipt upload (`receipt`).
  - *No credit for browsing, searching, or directions.*
- **Anti-Abuse Safeguards**: At most 2 verified visits per calendar day; duplicate visits to the same restaurant on the same day count as 1; reviews on the same restaurant must be >= 7 days apart.
- **Streaks & Monthly Freeze**:
  - *Weekly Dining Streak*: Minimum 1 verified visit per ISO calendar week (Monday 00:00 to Sunday 23:59).
  - *Explorer Streak*: Visit a new, never-before-visited restaurant every 2 weeks.
  - *Streak Freeze*: 1 free freeze per calendar month automatically protects the streak if a week is missed.
- **14 Starter Badges**: Categorized into Explorer (First Bite, City Wanderer, Cuisine Hopper, Hidden Gem Finder), Social (Table Captain, Squad Goals, Bill Splitter), Loyalty & Taste (Biryani Connoisseur, Veg Champion, Weekend Warrior, Night Owl, Early Bird), and Milestones (Century Club, Streak Legend).
- **Admin Audit Trail**: Admins can view, grant, or revoke badges with full audit logging in `db.logAudit`.

### 14.4 Yearly "SmartDine Wrapped" Story Experience
- **Annual Culinary Story**: 7-card interactive story experience covering total meals out, estimated spend, favorite venues, top cuisines, unlocked badges, and culinary personality archetype.
- **Eligibility Gate**: Requires at least 3 verified visits in that year to generate.
- **Dining Personality Archetypes**: Derived rule-based archetypes including *The Adventurous Omnivore*, *The Pure-Veg Connoisseur*, *The Biryani Devotee*, *The Night Owl*, *The Weekend Bruncher*, *The Squad Leader*, and *The Neighborhood Regular*.
- **Accessibility & Privacy**: Full support for `prefers-reduced-motion` with static transitions and screen-reader accessible summary tables. Private by default with revocable public link generation (`POST /api/wrapped/:year/share` / `DELETE /api/wrapped/:year/share`) that sanitizes private spend amounts from public view.

## 15. The Four Visual Themes & Design Token System

SmartDine AI includes four cohesive visual themes, each engineered with strict WCAG AA contrast compliance, tailored typography, custom corner radii, and dynamic chart/map adaptations:

### 15.1 The Four Themes
1. **DAYLIGHT**:
   - *Ambiance*: Bright and fresh morning cafe atmosphere.
   - *Palette*: Crisp warm off-white surfaces (`#ffffff`, `#fcfbfa`), dark slate typography (`#1c1917`), and a vibrant tomato/saffron accent (`#c2410c`).
   - *Typography*: Playfair Display display headings with Plus Jakarta Sans body.
2. **NIGHT**:
   - *Ambiance*: The refined late-night food street dark experience.
   - *Palette*: Deep charcoal surfaces (`#1a1715`, `#0b0a09` - avoids pure flat black) with an electric warm amber accent (`#f59e0b`).
   - *Typography*: Playfair Display with soft warm white typography (`#f7f6f4`).
3. **COZY**:
   - *Ambiance*: Warm creamy parchment and rainy evening comfort.
   - *Palette*: Oat and latte parchment surfaces (`#fffcf7`, `#f5ede2`) with rich terracotta (`#b44315`), mocha typography (`#2c2118`), and generous organic curves (1.75rem card radius).
   - *Typography*: Fraunces humanist serif headings with subtle CSS paper-grain texture.
4. **ROMANTIC**:
   - *Ambiance*: Intimate candlelit dinner and date night luxury.
   - *Palette*: Deep velvet midnight-plum surfaces (`#25182b`, `#150d18`) with rose-gold blush (`#e27b9b`) and champagne accents.
   - *Typography*: Cormorant Garamond display headings with gentle ambient glows.

### 15.2 Auto Schedule & Intelligence
- **Time-of-Day Transition**: Follows user local time (Daylight ~6:00 to 17:00, Cozy ~17:00 to 21:00, Night ~21:00 to 6:00) with customizable schedule hours in Preferences.
- **First-Time Detection**: Automatically queries OS `prefers-color-scheme` on first visit (light -> Daylight, dark -> Night).
- **Date Night Detection**: Automatically detects romantic plans or date occasions and offers a non-intrusive one-tap banner to "Set the mood: Romantic".
- **Anti-Flash Pre-Render Script**: Inline snippet in `index.html` inspects localStorage and applies `data-theme` prior to DOM paint, preventing white flashes.
- **Accessibility Safeguards**: Supports `prefers-contrast: more` (strengthens borders and text contrast) and a user-facing **Reduce Effects** setting that turns off glow animations, grain, and heavy glassmorphism.

### 15.3 How to Add a New Theme
Adding a new theme to SmartDine AI requires only a few declarative steps:
1. **Define the CSS Tokens in `src/index.css`**:
   Add a `[data-theme="your_theme_name"]` block providing `--bg`, `--surface`, `--surface-hover`, `--border`, `--fg`, `--fg-muted`, `--fg-subtle`, `--accent`, `--accent-hover`, `--accent-fg`, `--radius-card`, `--radius-button`, `--font-display`, and `--hero-gradient`.
2. **Register the Type in `src/types/index.ts`**:
   Update `VisualTheme`:
   ```ts
   export type VisualTheme = 'daylight' | 'night' | 'cozy' | 'romantic' | 'your_theme_name';
   ```
3. **Register Metadata & Colors in `src/context/ThemeContext.tsx` and `src/components/ThemeSwitcher.tsx`**:
   Add your theme's primary color in `THEME_COLORS` and list it in `themesList`.
4. **Add Localized Strings in `src/locales/*.json`**:
   Add `theme.your_theme_name` and `theme.your_theme_nameDesc` across `en.json`, `hi.json`, `kn.json`, `te.json`, and `ta.json`.
5. **Verify Contrast and Translation Parity**:
   Run the automated audit scripts:
   ```bash
   npm run theme:check   # Verifies WCAG AA 4.5:1 / 3:1 contrast compliance
   npm run i18n:check    # Verifies 100% translation key sync
   ```
6. **Inspect in the QA Gallery**:
   Visit `/?tab=theme-preview` to inspect live cards, buttons, charts, radar maps, and forms side-by-side.

---

## 16. Live Group Map: Privacy-First Real-Time Location Sharing

SmartDine AI includes a privacy-first Live Group Map for group dining plans. Inspired by Snap Map but strictly bound to a single plan and destination, it operates under tight time constraints and strict opt-in consent.

### 16.1 Time Window & Lifecycle Rules
- **Eligibility**: The Live Group Map is active only when a dining plan has finalized a decision (`status: 'decided'` or `'booked'`) and has a confirmed reservation date and time.
- **Pre-Reservation Window**: Opens automatically $X$ minutes before the reservation (default 120 minutes, organizer customizable between 30 and 180 minutes).
- **Auto-Close Rules**: The map automatically closes and ceases sharing:
  1. 60 minutes after the reservation time.
  2. When all attending members have arrived at the destination venue.
  3. Immediately if the organizer manually clicks **End Map**.
  4. Immediately if the dining plan is cancelled.
- **Before / After Window**: Before the window opens, members see a clear countdown message ("Live map opens at 5:30 pm"). After closure, the map displays "This plan's live map has ended." All positions are instantly purged.

### 16.2 Explicit Opt-In Consent & Modes
Location sharing is **OFF by default** for every member. When the window opens, members receive an opt-in prompt and may select or switch their sharing mode at any time:
1. **Live (Exact)**: Shares exact GPS coordinates on the interactive map with avatar bubble, heading direction arrow, and speed.
2. **Approximate**: Coordinates are rounded on the **server** to a ~500m grid cell before storing or broadcasting via SSE. The exact coordinate never leaves the server. On the map, an approximate translucent circle is rendered instead of a pin.
3. **ETA Only**: Exact GPS coordinates are completely stripped on the server. The member appears only in the group readiness list with their status and estimated arrival time, with zero dots or circles on the map.
4. **Off**: Ceases sharing immediately and purges the member's stored position from memory. The member can still view others who choose to share.

### 16.3 Anti-Doxxing: "Start Sharing When I Start Moving"
To prevent exposing home addresses before departing, members can enable **Start sharing when I start moving**:
- **Movement Trigger**: Withholds location broadcast until the member moves more than 300 meters from their initial position.
- **Distance Trigger**: Withholds location broadcast until the member is within a specified radius (e.g. 2 km) of the restaurant.

### 16.4 Minimal Data Retention & Security
- **Latest Position Only**: The system stores only each member's latest position `{ planId, memberId, lat, lng, accuracy, heading, speed, updatedAt, mode, travelMode, status, etaMinutes }`. No location trails, breadcrumbs, or travel history are ever recorded.
- **Immediate Wipes**: Stopping sharing, ending the live session, cancelling the plan, or marking "can't make it" immediately clears positions from memory and databases.
- **24-Hour Safety Net**: An automated background sweep purges any stale positions older than 24 hours.
- **Impossible Speed & Teleportation Rejection**: Updates indicating travel speeds in excess of 300 km/h between updates are rejected as spoofed jumps.
- **Accuracy Filter**: Updates with GPS accuracy worse than 500 meters are rejected to avoid spurious jitter.

### 16.5 ETA Calculation & Geofence Arrival
- **Multi-Modal ETA**: Computes arrival time based on travel mode (`driving`, `walking`, `transit`, `bicycling`) using Haversine distance and calibrated travel speeds, cached for 60 seconds.
- **Geofence Auto-Arrival**: Members within 100 meters of the venue are automatically marked as `arrived`. When `autoStopOnArrival` is active (default), their location sharing stops automatically upon arrival to preserve battery and privacy.
- **Running Late Detection**: If a member's ETA is more than 10 minutes past the reservation time, their status dynamically updates to `running_late` for the group.
- **Owner Grace Period Alert**: If the group overall is delayed beyond the restaurant's grace period (default 15 minutes), the organizer is notified to inform the restaurant or adjust the reservation.

### 16.6 Role-Based Privacy Views
- **Restaurant Owners**: Authenticated restaurant owners can view aggregated arrival summaries for upcoming reservations (`arrivedCount`, `onTheWayCount`, `expectedArrivalTime`), but are strictly barred from seeing individual member names or any GPS coordinates.
- **Group Members**: Only confirmed plan members marked as "going" can view the live map. Members marked as "can't make it" or removed from the plan are strictly excluded (HTTP 404).
- **Global Privacy Controls**: Users can review all active live sharing sessions and invoke **Stop All Sharing** in one tap from their Account Privacy settings.

