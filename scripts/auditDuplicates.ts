import fs from 'node:fs';
import path from 'node:path';

interface Restaurant {
  id: string;
  name: string;
  address?: string;
  city?: string;
  neighborhood?: string;
  latitude?: number;
  longitude?: number;
  cuisines?: string[];
  rating?: number;
  reviewCount?: number;
  providerId?: string;
  priceLevel?: string;
}

interface DatabaseSchema {
  restaurants: Restaurant[];
  favourites?: Array<{ userId: string; restaurantId: string }>;
  searchHistory?: Array<{ id: string; userId?: string }>;
  reservations?: Array<{ id: string; restaurantId: string; userId: string }>;
  reviews?: Array<{ id: string; restaurantId: string; userId: string }>;
}

function normalizeStr(s: string | undefined): string {
  if (!s) return '';
  return s
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function runAudit() {
  const dbPath = path.resolve(process.cwd(), 'data/smartdine_db.json');
  if (!fs.existsSync(dbPath)) {
    console.error('Database file not found:', dbPath);
    return;
  }

  const raw = fs.readFileSync(dbPath, 'utf-8');
  const db: DatabaseSchema = JSON.parse(raw);
  const total = db.restaurants.length;
  console.log(`=== SmartDine AI Restaurant Duplicate Audit ===`);
  console.log(`Total restaurants in live DB: ${total}`);

  // Count by ID prefix
  const prefixCount: Record<string, number> = {};
  for (const r of db.restaurants) {
    const prefix = r.id.split('-').slice(0, 2).join('-');
    prefixCount[prefix] = (prefixCount[prefix] || 0) + 1;
  }
  console.log('Count by ID prefix:', prefixCount);

  // 1. Check exact ID duplicates
  const idCounts = new Map<string, number>();
  for (const r of db.restaurants) {
    idCounts.set(r.id, (idCounts.get(r.id) || 0) + 1);
  }
  const duplicateIds = [...idCounts.entries()].filter(([_, count]) => count > 1);
  console.log(`\nExact Duplicate IDs: ${duplicateIds.length}`);
  if (duplicateIds.length > 0) {
    console.log('Sample duplicate IDs:', duplicateIds.slice(0, 5));
  }

  // 2. Check duplicate providerIds
  const providerCounts = new Map<string, string[]>();
  for (const r of db.restaurants) {
    if (r.providerId) {
      const list = providerCounts.get(r.providerId) || [];
      list.push(r.id);
      providerCounts.set(r.providerId, list);
    }
  }
  const duplicateProviders = [...providerCounts.entries()].filter(([_, ids]) => ids.length > 1);
  console.log(`Duplicate providerId occurrences: ${duplicateProviders.length}`);

  // 3. Exact Normalized (Name + Coordinates) matches
  // If two records have the exact same name and coordinates (within ~20 meters: ~0.0002 deg)
  const exactLocationMatches = new Map<string, Restaurant[]>();
  for (const r of db.restaurants) {
    if (r.latitude && r.longitude && (r.latitude !== 0 || r.longitude !== 0)) {
      const normName = normalizeStr(r.name);
      // round to 4 decimal places (~11 meters)
      const locKey = `${normName}|${r.latitude.toFixed(4)}|${r.longitude.toFixed(4)}`;
      const list = exactLocationMatches.get(locKey) || [];
      list.push(r);
      exactLocationMatches.set(locKey, list);
    }
  }
  const duplicateExactLocations = [...exactLocationMatches.entries()].filter(([_, list]) => list.length > 1);
  console.log(`\nDuplicate (Name + Exact Geo Coordinates): ${duplicateExactLocations.length} groups`);
  let totalInExactLoc = 0;
  for (const [key, group] of duplicateExactLocations) {
    totalInExactLoc += group.length;
    if (duplicateExactLocations.indexOf([key, group] as any) < 10) {
      console.log(`  Key: "${key}" -> IDs: ${group.map(g => `${g.id} (${g.address})`).join(' vs ')}`);
    }
  }
  console.log(`Total records involved in exact name+coord duplicates: ${totalInExactLoc}`);

  // 4. Exact Normalized (Name + Address + City)
  const exactAddressMatches = new Map<string, Restaurant[]>();
  for (const r of db.restaurants) {
    const normName = normalizeStr(r.name);
    const normAddr = normalizeStr(r.address);
    const normCity = normalizeStr(r.city);
    if (normName && normAddr) {
      const addrKey = `${normName}|${normAddr}|${normCity}`;
      const list = exactAddressMatches.get(addrKey) || [];
      list.push(r);
      exactAddressMatches.set(addrKey, list);
    }
  }
  const duplicateAddresses = [...exactAddressMatches.entries()].filter(([_, list]) => list.length > 1);
  console.log(`\nDuplicate (Name + Full Address + City): ${duplicateAddresses.length} groups`);
  for (let i = 0; i < Math.min(10, duplicateAddresses.length); i++) {
    const [key, group] = duplicateAddresses[i];
    console.log(`  Key: "${key.slice(0, 60)}" -> IDs: ${group.map(g => g.id).join(', ')}`);
  }

  // 5. Cross-origin duplicates (e.g. rest-blr-* seed vs rest-zom-* or gplace-*)
  let seedVsZomato = 0;
  for (const [_, group] of duplicateExactLocations) {
    const hasSeed = group.some(g => g.id.startsWith('rest-blr-') || g.id.startsWith('gplace-'));
    const hasZom = group.some(g => g.id.startsWith('rest-zom-'));
    if (hasSeed && hasZom) {
      seedVsZomato++;
      console.log(`  Seed vs Zomato cross-match:`, group.map(g => `${g.id}: ${g.name} at ${g.address}`));
    }
  }
  console.log(`\nSeed vs Zomato exact cross-matches: ${seedVsZomato}`);

  // 6. Distinct branches analysis (Same name, different address / different coordinates)
  const nameGroups = new Map<string, Restaurant[]>();
  for (const r of db.restaurants) {
    const normName = normalizeStr(r.name);
    const list = nameGroups.get(normName) || [];
    list.push(r);
    nameGroups.set(normName, list);
  }
  const multiBranchChains = [...nameGroups.entries()].filter(([_, list]) => list.length > 1);
  console.log(`\nChains/Brands with multiple locations across database: ${multiBranchChains.length}`);
  console.log('Top multi-branch chains (should NOT be merged!):');
  multiBranchChains
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 8)
    .forEach(([name, list]) => {
      console.log(`  - "${name}": ${list.length} distinct locations (e.g. cities: ${[...new Set(list.map(r => r.city))].slice(0, 3).join(', ')})`);
    });

  // Check relationship references
  const favourites = db.favourites || [];
  const reservations = db.reservations || [];
  console.log(`\nActive references: Favourites=${favourites.length}, Reservations=${reservations.length}`);
}

runAudit();
