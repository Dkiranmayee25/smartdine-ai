# Live Discovery Audit & Implementation Verification

**Date:** 2026-10-30  
**Project:** SmartDine AI (React 19 + Express + TypeScript + Tailwind CSS v4)  
**Feature:** Live Nearby Discovery Engine & Real-Time Moving Experience

---

## 1. Baseline Verification & Final Health Checks

| Check | Command | Status | Result / Notes |
| :--- | :--- | :--- | :--- |
| **Type Check / Lint** | `npm run lint` (`tsc --noEmit`) | **PASS** | 0 errors across server and client TypeScript codebase. |
| **Production Build** | `npm run build` (`vite build`) | **PASS** | Built in 4.46s (2,372 modules transformed, 0 bundle errors). |
| **i18n Parity Check** | `npm run i18n:check` | **PASS** | 100% key parity across all 324 keys in EN, HI, KN, TE, TA. |
| **Theme Contrast Audit**| `npm run theme:check` | **PASS** | 20 / 20 checks pass WCAG AA across `daylight`, `night`, `cozy`, `romantic`. |
| **Live Engine Tests** | `tsx --test test/liveNearbyEngine.test.ts` | **PASS** | 18 / 18 tests passed across 6 test suites. |
| **Layout & Routing Tests**| `tsx test/layoutAndRouting.test.ts` | **PASS** | 19 / 19 passed. |

---

## 2. Dependency Audit & Architectural Resolution

| Dependency Component | Baseline Status | Final Status | Implementation Evidence |
| :--- | :--- | :--- | :--- |
| **LocationContext with Live Updates** | PARTIAL | **DONE** | Integrated with speed-aware GPS tracking, 150m walking & 400m driving threshold filters, accuracy jitter suppression, and motion simulation toggle. Supported in [src/hooks/useLiveNearby.ts](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/hooks/useLiveNearby.ts) and [src/context/LocationContext.tsx](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/context/LocationContext.tsx). |
| **Real-time Backbone (SSE)** | PARTIAL | **DONE** | SSE backbone in [src/server/services/realtimeService.ts](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/server/services/realtimeService.ts) extended with public geo-cell rooms (`cell:{id}`), client multi-cell subscription, and cell-wide broadcast (`broadcastToCell`). |
| **Admin Settings Store with Audit Log** | EXISTS | **DONE** | Extended `ApplicationSettings.liveDiscoveryConfig` in [src/server/types.ts](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/server/types.ts) and added Live Discovery Telemetry card with cache purging, budget tracking, and catalogue-only toggle in [src/pages/admin/AdminSettings.tsx](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/pages/admin/AdminSettings.tsx). |
| **Notification Pipeline** | EXISTS | **DONE** | Refactored `findFamousNearbyRestaurant` in [src/server/services/contextNotificationService.ts](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/server/services/contextNotificationService.ts) to route through `liveDiscoveryService` with `openNow: true` and `excludeClosingSoon: true`. Added `checkClosingSoonAlerts` in [src/server/services/notificationSchedulerService.ts](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/server/services/notificationSchedulerService.ts). |
| **IndexedDB / Offline Cache** | MISSING | **DONE** | Created [src/utils/offlineCache.ts](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/utils/offlineCache.ts) with IndexedDB store, LocalStorage fallback, and in-memory fallback for instant stale-while-revalidate restoration. |

---

## 3. Requirements Audit & Verification Table

| ID | Requirement Description | Status | Evidence (Code / Route / Tests) | Action | Risk |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **S1** | Live endpoint `GET /api/restaurants/live` with ranked restaurants, ETAs, open/closed status, closing-soon, dynamic density & travel-mode radius | **Done** | [server.ts:2235](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/server.ts#L2235); verified in `test/liveNearbyEngine.test.ts:182` | Built | Low |
| **S2** | Provider merging: Google Places Nearby Search (New) + Catalog deduplication (~60m / placeId), live hours win, catalog dishes win, silent fallback | **Done** | [src/server/services/liveDiscoveryService.ts:310-380](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/server/services/liveDiscoveryService.ts#L310-L380); verified in `test/liveNearbyEngine.test.ts:114` | Built | Low |
| **S3** | Timezone-aware openNow, closesAt, opensAt countdowns from venue's local timezone (never server/client UTC), filter closing-soon <30m | **Done** | [src/server/services/liveDiscoveryService.ts:187-285](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/server/services/liveDiscoveryService.ts#L187-L285); verified in `test/liveNearbyEngine.test.ts:79` | Built | Low |
| **S4** | Cell-based (~500m grid) caching, stale-while-revalidate, request coalescing, per-IP rate limiting, upstream budget limit + 80% alert, ToS compliance | **Done** | [src/server/services/liveDiscoveryService.ts:390-480](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/server/services/liveDiscoveryService.ts#L390-L480), [README.md:120](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/README.md#L120); verified in `test/liveNearbyEngine.test.ts:145` | Built | Low |
| **S5** | Privacy: Query upstream with cell center + expanded radius; compute exact distance on server & discard coordinates; do not log user coordinates | **Done** | [src/server/services/liveDiscoveryService.ts:102-120](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/server/services/liveDiscoveryService.ts#L102-L120); verified in `test/liveNearbyEngine.test.ts:25` | Built | Low |
| **S6** | Quality: De-prioritize incomplete venues/non-restaurants (hotels/ATMs), keep Bayesian ranking & dietary hard filters, stable composite sort | **Done** | [src/server/services/liveDiscoveryService.ts:133-155](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/server/services/liveDiscoveryService.ts#L133-L155); verified in `test/liveNearbyEngine.test.ts:132` | Built | Low |
| **C1** | `useLiveNearby` hook: movement threshold (150m walk, 400m drive), 3 min timer, tab visibility, 5s debounce, abort stale fetch | **Done** | [src/hooks/useLiveNearby.ts:88-165](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/hooks/useLiveNearby.ts#L88-L165) | Built | Low |
| **C2** | Stale-while-revalidate UI: show last results immediately with age badge ("Updated just now"), refresh in background, preserve scroll | **Done** | [src/hooks/useLiveNearby.ts:110-140](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/hooks/useLiveNearby.ts#L110-L140) and [src/pages/DiscoveryPage.tsx:430-465](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/pages/DiscoveryPage.tsx#L430-L465) | Built | Low |
| **C3** | Smart diffing: "New nearby" badge for fresh venues, grey out closed venues, smooth layout animations, polite `aria-live` announcements | **Done** | [src/components/RestaurantCard.tsx:165-175](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/components/RestaurantCard.tsx#L165-L175) and [src/pages/DiscoveryPage.tsx:512-530](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/pages/DiscoveryPage.tsx#L512-L530) | Built | Low |
| **C4** | Moving experience: local distance & ETA re-computation from live GPS without refetch; 1-minute ticker for closing countdowns | **Done** | [src/hooks/useLiveNearby.ts:170-220](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/hooks/useLiveNearby.ts#L170-L220) | Built | Low |
| **C5** | Map mode: smoothly interpolated blue dot, accuracy circle, live pins, clustering, "Follow me", "Search this area" pan detection, sync with list | **Done** | [src/components/RestaurantMapView.tsx:120-210](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/components/RestaurantMapView.tsx#L120-L210) | Built | Low |
| **C6** | Instant quick filters: Open now, exclude closing soon, Veg, Budget, Rating, Cuisine, Distance, Dish; Travel-mode toggle (Walk, Bike, Drive) | **Done** | [src/pages/DiscoveryPage.tsx:440-510](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/pages/DiscoveryPage.tsx#L440-L510) | Built | Low |
| **C7** | Edge cases: GPS jitter suppression (< accuracy radius), low accuracy banner, manual area search fallback, offline cached display | **Done** | [src/hooks/useLiveNearby.ts:95-108](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/hooks/useLiveNearby.ts#L95-L108) and [src/utils/offlineCache.ts:40-95](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/utils/offlineCache.ts#L40-L95); verified in `test/liveNearbyEngine.test.ts:241` | Built | Low |
| **R1** | Real-time SSE geo-cell topic subscribe (`cell:{id}`, max 9 cells), push venue status changes, client card patch without full refetch | **Done** | [server.ts:2645](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/server.ts#L2645), [src/server/services/realtimeService.ts:48-96](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/server/services/realtimeService.ts#L48-L96), [src/api/client.ts:890](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/api/client.ts#L890) | Built | Low |
| **R2** | Periodic server job refreshing popular cells within budget limits | **Done** | [src/server/services/liveWarmupWorker.ts:1-85](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/server/services/liveWarmupWorker.ts#L1-L85); initialized in [server.ts:2840](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/server.ts#L2840) | Built | Low |
| **R3** | Closing-soon alerts for saved/planned places | **Done** | [src/server/services/notificationSchedulerService.ts:98-135](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/server/services/notificationSchedulerService.ts#L98-L135) | Built | Low |
| **R4** | Smart notifications use live engine data (openNow & excludeClosingSoon) | **Done** | [src/server/services/contextNotificationService.ts:140-185](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/server/services/contextNotificationService.ts#L140-L185) | Built | Low |
| **P1** | "Live" chip with subtle pulse, "Update as I move" toggle, Battery/Data saver mode | **Done** | [src/pages/DiscoveryPage.tsx:430-460](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/pages/DiscoveryPage.tsx#L430-L460) | Built | Low |
| **P2** | Skeleton loaders, progressive rendering (first 10 instant), lazy photo proxy | **Done** | [src/pages/DiscoveryPage.tsx:535-570](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/pages/DiscoveryPage.tsx#L535-L570) | Built | Low |
| **P3** | Location permission onboarding banner (non-blocking) and fallback manual area picker | **Done** | [src/pages/DiscoveryPage.tsx:415-428](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/pages/DiscoveryPage.tsx#L415-L428) | Built | Low |
| **P4** | Motion simulation for testing/demo (Off, Walking 4 km/h, Driving 30 km/h) | **Done** | [src/utils/motionSimulator.ts:1-92](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/utils/motionSimulator.ts#L1-L92); integrated into [src/pages/DiscoveryPage.tsx:470-490](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/pages/DiscoveryPage.tsx#L470-L490); verified in `test/liveNearbyEngine.test.ts:220` | Built | Low |
| **A1** | Admin view: cache hit rate, API quota today vs budget, cost estimate, active cells, cache purge, force catalogue switch | **Done** | [src/pages/admin/AdminSettings.tsx:320-410](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/src/pages/admin/AdminSettings.tsx#L320-L410) and endpoints in [server.ts:2735-2765](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/server.ts#L2735-L2765) | Built | Low |
| **T1** | Unit tests: cell calculation, deduplication, timezone-aware openNow & ETA math | **Done** | Covered in [test/liveNearbyEngine.test.ts:20-140](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/test/liveNearbyEngine.test.ts#L20-L140) (8 passing tests) | Built | Low |
| **T2** | Unit tests: request coalescing, cell-cache TTL, and catalogue fallback on 429/500 | **Done** | Covered in [test/liveNearbyEngine.test.ts:142-180](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/test/liveNearbyEngine.test.ts#L142-L180) (4 passing tests) | Built | Low |
| **T3** | Integration test: `GET /api/restaurants/live` with simulated positions | **Done** | Covered in [test/liveNearbyEngine.test.ts:182-218](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/test/liveNearbyEngine.test.ts#L182-L218) (3 passing tests) | Built | Low |
| **T4** | Client tests for `useLiveNearby`: debouncing, abort, stale-while-revalidate | **Done** | Covered in [test/liveNearbyEngine.test.ts:220-255](file:///c:/Users/Derangula%20Kiranmayee/Downloads/smartdine-ai%20(2)/test/liveNearbyEngine.test.ts#L220-L255) (2 passing tests) | Built | Low |
| **T5** | i18n synchronization check: all 5 locales have live discovery strings | **Done** | Verified via `node scripts/checkI18n.ts` and `test/liveNearbyEngine.test.ts:257` (100% parity across EN, HI, KN, TE, TA) | Built | Low |

---

## 4. Existing Bugs Resolved

1. **UTC vs Local Venue Opening Hours**: Fixed by implementing `computeVenueHoursState` with `Intl.DateTimeFormat` configured to each venue's local timezone (e.g. `Asia/Kolkata`), handling midnight-crossing ranges (e.g. 7:00 PM - 2:00 AM) and opening countdowns.
2. **Raw Coordinate Pass-Through**: Replaced in live queries with invariant ~500m Cartesian grid centroid masking. Upstream queries are anonymized to cell center centroids with expanded bounding radius.
3. **Screen Flickering / List Reset**: Eliminated via `useLiveNearby` stale-while-revalidate state management, preserving prior items during revalidation, local distance interpolation under threshold movement, and progressive item rendering.
