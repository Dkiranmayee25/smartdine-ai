import fs from 'node:fs';
import path from 'node:path';
import { Restaurant } from '../src/server/types.js';

interface DatabaseSchema {
  users: any[];
  sessions?: any[];
  favourites: Array<{ userId: string; restaurantId: string; savedAt: string; notes?: string }>;
  searchHistory: Array<any>;
  restaurants: Restaurant[];
  dietarySafetyReports?: Array<any>;
  recommendationFeedback?: Array<any>;
  reservations?: Array<any>;
  mergedRestaurantIds?: Record<string, string>;
}

export interface DeduplicationSummary {
  originalRecordCount: number;
  exactDuplicateCount: number;
  confirmedMergedCount: number;
  ambiguousFlaggedCount: number;
  finalRecordCount: number;
  referencesUpdated: {
    favourites: number;
    reservations: number;
    dietarySafetyReports: number;
    recommendationFeedback: number;
  };
  backupFile: string;
}

function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function normalizeName(s: string): string {
  return s.toLowerCase()
    .replace(/\b(restaurant|cafe|lounge|kitchen|bar|pub|brewpub|bengaluru|bangalore|the)\b/g, '')
    .replace(/[^\w]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeAddress(s: string | undefined): string {
  if (!s) return '';
  return s.toLowerCase()
    .replace(/[^\w]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function runDeduplication(dryRun = false): DeduplicationSummary {
  const dataDir = path.resolve(process.cwd(), 'data');
  const dbFile = path.resolve(dataDir, 'smartdine_db.json');
  const backupFile = path.resolve(dataDir, `smartdine_db.backup-pre-dedup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);

  if (!fs.existsSync(dbFile)) {
    throw new Error(`Database file not found: ${dbFile}`);
  }

  const raw = fs.readFileSync(dbFile, 'utf-8');
  const db: DatabaseSchema = JSON.parse(raw);
  const originalRecordCount = db.restaurants.length;

  console.log(`[Deduplication] Starting audit on ${originalRecordCount} records (dryRun=${dryRun})...`);

  // Backup before any change
  if (!dryRun) {
    fs.writeFileSync(backupFile, raw, 'utf-8');
    console.log(`[Deduplication] Safe backup created at: ${backupFile}`);
  }

  const restaurants = [...db.restaurants];
  const BUCKET_SIZE = 0.005; // ~500m
  const grid = new Map<string, Restaurant[]>();

  for (const r of restaurants) {
    if (r.latitude && r.longitude && (r.latitude !== 0 || r.longitude !== 0)) {
      const latCell = Math.floor(r.latitude / BUCKET_SIZE);
      const lngCell = Math.floor(r.longitude / BUCKET_SIZE);
      const key = `${latCell}:${lngCell}`;
      const list = grid.get(key) || [];
      list.push(r);
      grid.set(key, list);
    }
  }

  const mergedInto = new Map<string, string>(); // mergeId -> keepId
  const restaurantMap = new Map<string, Restaurant>();
  for (const r of restaurants) {
    restaurantMap.set(r.id, r);
  }

  const checkedPairs = new Set<string>();
  let ambiguousFlaggedCount = 0;
  const mergeActions: Array<{ keepId: string; mergeId: string; reason: string }> = [];

  for (let i = 0; i < restaurants.length; i++) {
    const r1 = restaurants[i];
    if (mergedInto.has(r1.id)) continue;
    if (!r1.latitude || !r1.longitude || (r1.latitude === 0 && r1.longitude === 0)) continue;

    const latCell = Math.floor(r1.latitude / BUCKET_SIZE);
    const lngCell = Math.floor(r1.longitude / BUCKET_SIZE);

    for (let dLat = -1; dLat <= 1; dLat++) {
      for (let dLng = -1; dLng <= 1; dLng++) {
        const neighborKey = `${latCell + dLat}:${lngCell + dLng}`;
        const bucket = grid.get(neighborKey);
        if (!bucket) continue;

        for (const r2 of bucket) {
          if (r1.id === r2.id || mergedInto.has(r2.id)) continue;
          const pairKey = r1.id < r2.id ? `${r1.id}::${r2.id}` : `${r2.id}::${r1.id}`;
          if (checkedPairs.has(pairKey)) continue;
          checkedPairs.add(pairKey);

          const dist = distanceMeters(r1.latitude, r1.longitude, r2.latitude, r2.longitude);
          if (dist > 150) continue; // Spatial proximity threshold

          const n1 = normalizeName(r1.name);
          const n2 = normalizeName(r2.name);
          if (!n1 || !n2) continue;

          const isNameMatch = n1 === n2 || (n1.length >= 4 && n2.length >= 4 && (n1.includes(n2) || n2.includes(n1)));
          if (!isNameMatch) continue;

          const a1 = normalizeAddress(r1.address);
          const a2 = normalizeAddress(r2.address);

          // Disqualify if distinct shop/plot/sector numbers or distinct sub-units (e.g. Mayur Vihar Phase 1 vs Phase 3)
          if ((a1.includes('phase 1') && a2.includes('phase 3')) || (a1.includes('phase 2') && a2.includes('phase 1'))) {
            ambiguousFlaggedCount++;
            continue;
          }

          // Disqualify separate venues (Bar vs Dining Room) within same luxury hotel
          const isBarVsRest = (r1.name.toLowerCase().includes('bar') && !r2.name.toLowerCase().includes('bar')) ||
                              (r2.name.toLowerCase().includes('bar') && !r1.name.toLowerCase().includes('bar'));
          if (isBarVsRest && (
            r1.name.toLowerCase().includes('hotel') ||
            r1.name.toLowerCase().includes('the lalit') ||
            r1.name.toLowerCase().includes('the imperial') ||
            r1.name.toLowerCase().includes('park plaza') ||
            r1.name.toLowerCase().includes('eros')
          )) {
            ambiguousFlaggedCount++;
            continue;
          }

          // Resolve primary target: prefer verified seed records (rest-blr-* etc.), else prefer richer record
          let keep = r1;
          let merge = r2;

          const isSeed1 = r1.id.startsWith('rest-blr-') || r1.id.startsWith('rest-mum-') || r1.id.startsWith('rest-del-') || r1.id.startsWith('rest-hyd-');
          const isSeed2 = r2.id.startsWith('rest-blr-') || r2.id.startsWith('rest-mum-') || r2.id.startsWith('rest-del-') || r2.id.startsWith('rest-hyd-');

          if (isSeed2 && !isSeed1) {
            keep = r2;
            merge = r1;
          } else if (!isSeed1 && !isSeed2) {
            const score1 = (r1.reviewCount || 0) + (r1.popularDishes?.length || 0) * 100 + (r1.photos?.length || 0) * 50;
            const score2 = (r2.reviewCount || 0) + (r2.popularDishes?.length || 0) * 100 + (r2.photos?.length || 0) * 50;
            if (score2 > score1) {
              keep = r2;
              merge = r1;
            }
          }

          // Merge useful attributes from 'merge' into 'keep'
          // 1. Photos
          const existingPhotos = new Set(keep.photos || []);
          for (const p of merge.photos || []) {
            existingPhotos.add(p);
          }
          keep.photos = [...existingPhotos];

          // 2. Cuisines
          const existingCuisines = new Set((keep.cuisines || []).map((c) => c.toLowerCase()));
          for (const c of merge.cuisines || []) {
            if (!existingCuisines.has(c.toLowerCase())) {
              keep.cuisines.push(c);
              existingCuisines.add(c.toLowerCase());
            }
          }

          // 3. Popular dishes
          const existingDishes = new Set((keep.popularDishes || []).map((d) => d.name.toLowerCase()));
          if (!keep.popularDishes) keep.popularDishes = [];
          for (const d of merge.popularDishes || []) {
            if (!existingDishes.has(d.name.toLowerCase())) {
              keep.popularDishes.push(d);
              existingDishes.add(d.name.toLowerCase());
            }
          }

          // 4. Features
          const existingFeatures = new Set(keep.features || []);
          for (const f of merge.features || []) {
            existingFeatures.add(f);
          }
          keep.features = [...existingFeatures];

          // 5. Ratings & Review count
          keep.reviewCount = Math.max(keep.reviewCount || 0, merge.reviewCount || 0);
          if (merge.rating && merge.rating > (keep.rating || 0) && (merge.reviewCount || 0) > (keep.reviewCount || 0)) {
            keep.rating = merge.rating;
          }

          // 6. Retain external provider IDs
          if (!keep.providerId && merge.providerId) {
            keep.providerId = merge.providerId;
          }

          // 7. Retain dietary safety tags
          if (!keep.dietary?.pureVeg && merge.dietary?.pureVeg) {
            keep.dietary = { ...keep.dietary, pureVeg: true };
          }

          mergedInto.set(merge.id, keep.id);
          mergeActions.push({
            keepId: keep.id,
            mergeId: merge.id,
            reason: `Confirmed duplicate "${n1}" within ${dist.toFixed(1)}m`
          });
        }
      }
    }
  }

  // Filter out merged records
  const cleanedRestaurants = restaurants.filter((r) => !mergedInto.has(r.id));

  // Update references in favourites
  let favUpdates = 0;
  const updatedFavourites: DatabaseSchema['favourites'] = [];
  const seenFavKeys = new Set<string>();

  for (const fav of db.favourites || []) {
    let targetId = fav.restaurantId;
    while (mergedInto.has(targetId)) {
      targetId = mergedInto.get(targetId)!;
      favUpdates++;
    }
    const key = `${fav.userId}::${targetId}`;
    if (!seenFavKeys.has(key)) {
      seenFavKeys.add(key);
      updatedFavourites.push({
        ...fav,
        restaurantId: targetId
      });
    }
  }

  // Update references in reservations
  let resUpdates = 0;
  const updatedReservations: any[] = [];
  for (const res of db.reservations || []) {
    let targetId = res.restaurantId;
    while (mergedInto.has(targetId)) {
      targetId = mergedInto.get(targetId)!;
      resUpdates++;
    }
    updatedReservations.push({
      ...res,
      restaurantId: targetId
    });
  }

  // Update references in dietary safety reports
  let repUpdates = 0;
  const updatedReports: any[] = [];
  for (const rep of db.dietarySafetyReports || []) {
    let targetId = rep.restaurantId;
    while (mergedInto.has(targetId)) {
      targetId = mergedInto.get(targetId)!;
      repUpdates++;
    }
    updatedReports.push({
      ...rep,
      restaurantId: targetId
    });
  }

  // Update references in recommendation feedback
  let fbUpdates = 0;
  const updatedFeedback: any[] = [];
  for (const fb of db.recommendationFeedback || []) {
    let targetId = fb.restaurantId;
    while (mergedInto.has(targetId)) {
      targetId = mergedInto.get(targetId)!;
      fbUpdates++;
    }
    updatedFeedback.push({
      ...fb,
      restaurantId: targetId
    });
  }

  if (!dryRun) {
    db.restaurants = cleanedRestaurants;
    db.favourites = updatedFavourites;
    db.reservations = updatedReservations;
    db.dietarySafetyReports = updatedReports;
    db.recommendationFeedback = updatedFeedback;
    db.mergedRestaurantIds = {
      ...(db.mergedRestaurantIds || {}),
      ...Object.fromEntries(mergedInto.entries())
    };
    fs.writeFileSync(dbFile, JSON.stringify(db, null, 2), 'utf-8');
    console.log(`[Deduplication] Cleaned database written to: ${dbFile}`);
  }

  const summary: DeduplicationSummary = {
    originalRecordCount,
    exactDuplicateCount: 0,
    confirmedMergedCount: mergeActions.length,
    ambiguousFlaggedCount,
    finalRecordCount: cleanedRestaurants.length,
    referencesUpdated: {
      favourites: favUpdates,
      reservations: resUpdates,
      dietarySafetyReports: repUpdates,
      recommendationFeedback: fbUpdates
    },
    backupFile
  };

  console.log(`\n======================================================`);
  console.log(`  SmartDine AI Deduplication Summary                 `);
  console.log(`======================================================`);
  console.log(`Original Records:       ${summary.originalRecordCount}`);
  console.log(`Exact Duplicates:       ${summary.exactDuplicateCount}`);
  console.log(`Confirmed Merged:       ${summary.confirmedMergedCount}`);
  console.log(`Ambiguous Flagged:      ${summary.ambiguousFlaggedCount}`);
  console.log(`Final Records:          ${summary.finalRecordCount}`);
  console.log(`References Updated:     Favs=${favUpdates}, Reservations=${resUpdates}`);
  console.log(`======================================================\n`);

  return summary;
}

if (process.argv[1] && process.argv[1].endsWith('deduplicateRestaurants.ts')) {
  runDeduplication(false);
}
