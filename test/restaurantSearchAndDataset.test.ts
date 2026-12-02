import { placesService } from '../src/server/services/placesService.js';
import { db } from '../src/server/db.js';
import { importZomatoDataset } from '../scripts/importDataset.js';

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    console.log(`  ✓ ${msg}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${msg}`);
    failed++;
  }
}

async function run() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Restaurant Search & Dataset Integration Tests');
  console.log('======================================================\n');

  // 1. Dataset Integrity & Persistence Check
  console.log('1. Dataset Record Count & Persistence (Post-Deduplication):');
  const allRestaurants = db.getRestaurants();
  assert(allRestaurants.length >= 9700, `Database contains >= 9700 cleaned restaurants (current: ${allRestaurants.length})`);
  const datasetRecords = allRestaurants.filter((r) => r.source === 'dataset');
  assert(datasetRecords.length >= 9450, `Imported dataset records count is >= 9,450 post-dedup (current: ${datasetRecords.length})`);
  const originalCatalog = allRestaurants.filter((r) => r.source === 'live');
  assert(originalCatalog.length >= 240, `Original catalog records are preserved (count: ${originalCatalog.length})`);

  // 2. Partial & Case-Insensitive Restaurant Name Search
  console.log('\n2. Partial & Case-Insensitive Restaurant Name Search:');
  const resExact = await placesService.searchRestaurants({ query: 'Barbeque Nation' });
  assert(resExact.restaurants.length > 0, `Exact name "Barbeque Nation" returned results (${resExact.restaurants.length} found)`);
  assert(resExact.restaurants.some((r) => r.name.toLowerCase().includes('barbeque nation')), 'Matches Barbeque Nation');

  const resPartial = await placesService.searchRestaurants({ query: 'barbeque' });
  assert(resPartial.restaurants.length > 0, `Partial lowercase name "barbeque" returned results (${resPartial.restaurants.length} found)`);

  const resUpper = await placesService.searchRestaurants({ query: 'BARBEQUE' });
  assert(resUpper.restaurants.length === resPartial.restaurants.length, 'Case-insensitive search returns identical count to lowercase');

  const resPetit = await placesService.searchRestaurants({ query: 'petit' });
  assert(resPetit.restaurants.length > 0, `Partial name "petit" matched restaurants (${resPetit.restaurants.length} found)`);

  // 3. Cuisine Search
  console.log('\n3. Cuisine Search:');
  const resItalian = await placesService.searchRestaurants({ query: 'Italian' });
  assert(resItalian.restaurants.length > 0, `Query "Italian" returned results (${resItalian.total} total)`);
  assert(resItalian.restaurants[0].cuisines.some((c) => c.toLowerCase().includes('italian')), 'Top result has Italian cuisine');

  const resCafe = await placesService.searchRestaurants({ query: 'cafe' });
  assert(resCafe.restaurants.length > 0, `Query "cafe" returned results (${resCafe.total} total)`);

  // 4. City Search
  console.log('\n4. City Search:');
  const resDelhi = await placesService.searchRestaurants({ query: 'New Delhi' });
  assert(resDelhi.restaurants.length > 0, `Query "New Delhi" returned results (${resDelhi.total} total)`);
  assert(resDelhi.restaurants.some((r) => r.city?.toLowerCase().includes('new delhi')), 'Matches restaurants in New Delhi');

  const resBangalore = await placesService.searchRestaurants({ query: 'Bangalore' });
  assert(resBangalore.restaurants.length > 0, `Query "Bangalore" returned results (${resBangalore.total} total)`);

  const resGurgaon = await placesService.searchRestaurants({ query: 'Gurgaon' });
  assert(resGurgaon.restaurants.length > 0, `Query "Gurgaon" returned results (${resGurgaon.total} total)`);

  // 5. Locality and Address Search
  console.log('\n5. Locality and Address Search:');
  const resMall = await placesService.searchRestaurants({ query: 'Century City Mall' });
  assert(resMall.restaurants.length > 0, `Query "Century City Mall" returned results (${resMall.total} total)`);

  const resIndiranagar = await placesService.searchRestaurants({ query: 'Indiranagar' });
  assert(resIndiranagar.restaurants.length > 0, `Query "Indiranagar" returned results (${resIndiranagar.total} total)`);

  // 6. Combined Query Search (e.g. "Italian restaurants in Bangalore")
  console.log('\n6. Combined Query Search:');
  const resCombined = await placesService.searchRestaurants({ query: 'Italian restaurants in Bangalore' });
  assert(resCombined.restaurants.length > 0, `Combined query "Italian restaurants in Bangalore" returned results (${resCombined.total} total)`);
  assert(resCombined.restaurants[0].cuisines.some((c) => c.toLowerCase().includes('italian')), 'Top combined result has Italian cuisine');

  const resNorthDelhi = await placesService.searchRestaurants({ query: 'North Indian in New Delhi' });
  assert(resNorthDelhi.restaurants.length > 0, `Combined query "North Indian in New Delhi" returned results (${resNorthDelhi.total} total)`);

  // 7. Empty and Non-Matching Queries
  console.log('\n7. Empty and Non-Matching Queries:');
  const resNonExistent = await placesService.searchRestaurants({ query: 'xyznonexistentrestaurant987654321' });
  assert(resNonExistent.restaurants.length === 0, 'Non-existent search term returns 0 restaurants');
  assert(resNonExistent.total === 0, 'Total count is 0 for non-existent term');

  const resEmptyQuery = await placesService.searchRestaurants({ query: '', limit: 15 });
  assert(resEmptyQuery.restaurants.length === 15, `Empty query with limit 15 returns 15 bounded records (got ${resEmptyQuery.restaurants.length})`);
  assert(resEmptyQuery.total > 0, `Empty query returns non-zero total available (${resEmptyQuery.total})`);

  // 8. Pagination and Bounded Results
  console.log('\n8. Pagination and Bounded Results:');
  const page1 = await placesService.searchRestaurants({ query: 'cafe', page: 1, limit: 10 });
  const page2 = await placesService.searchRestaurants({ query: 'cafe', page: 2, limit: 10 });
  assert(page1.restaurants.length === 10, 'Page 1 returns 10 items');
  assert(page2.restaurants.length === 10, 'Page 2 returns 10 items');
  assert(page1.restaurants[0].id !== page2.restaurants[0].id, 'Page 1 and Page 2 contain distinct records');
  assert(page1.total === page2.total, 'Total matches are identical across pagination pages');

  // 9. Filters & Sorting
  console.log('\n9. Filters and Sorting:');
  const resHighRating = await placesService.searchRestaurants({ minRating: 4.5, limit: 10 });
  assert(resHighRating.restaurants.every((r) => r.rating >= 4.5), 'All results meet minRating >= 4.5');

  const resSortedRating = await placesService.searchRestaurants({ query: 'restaurant', sortBy: 'rating', limit: 10 });
  for (let i = 1; i < resSortedRating.restaurants.length; i++) {
    assert(resSortedRating.restaurants[i - 1].rating >= resSortedRating.restaurants[i].rating, `Rating sort order is descending (${resSortedRating.restaurants[i - 1].rating} >= ${resSortedRating.restaurants[i].rating})`);
  }

  const resCostAsc = await placesService.searchRestaurants({ query: 'restaurant', sortBy: 'cost_asc', limit: 10 });
  for (let i = 1; i < resCostAsc.restaurants.length; i++) {
    assert(resCostAsc.restaurants[i - 1].approxCostForTwo <= resCostAsc.restaurants[i].approxCostForTwo, `Cost asc sort order is ascending (${resCostAsc.restaurants[i - 1].approxCostForTwo} <= ${resCostAsc.restaurants[i].approxCostForTwo})`);
  }

  // 10. Source Provenance Distinguishing
  console.log('\n10. Source Provenance Distinguishing:');
  const sampleDataset = allRestaurants.find((r) => r.source === 'dataset');
  assert(sampleDataset !== undefined && sampleDataset.source === 'dataset', 'Dataset records have source = "dataset"');
  const sampleLive = allRestaurants.find((r) => r.source === 'live');
  assert(sampleLive !== undefined && sampleLive.source === 'live', 'Live discovery records have source = "live"');

  // 11. Repeat Import Idempotency Verification
  console.log('\n11. Repeat Import Idempotency Check:');
  const initialTotal = db.getRestaurants().length;
  const repeatSummary = importZomatoDataset();
  assert(repeatSummary.newImported === 0, `Repeat import added 0 new records (got ${repeatSummary.newImported})`);
  assert(repeatSummary.skippedExisting >= 9400, `Repeat import skipped all existing records (skipped: ${repeatSummary.skippedExisting})`);
  assert(db.getRestaurants().length === initialTotal, `Total DB count unchanged after repeat import (${initialTotal})`);

  // 12. Deduplication Safety & Relationship Integrity Check
  console.log('\n12. Deduplication Safety & Relationship Integrity Check:');
  const currentCatalog = db.getRestaurants();
  const idSet = new Set(currentCatalog.map((r) => r.id));
  assert(idSet.size === currentCatalog.length, `100% of restaurant IDs are strictly unique (${idSet.size} unique IDs)`);

  const userFavs = db.getFavourites('usr-demo-01');
  for (const fav of userFavs) {
    assert(idSet.has(fav.restaurant.id), `Favourite restaurant ID [${fav.restaurant.id}] exists in cleaned catalog`);
  }

  const multiBranchChains = currentCatalog.filter((r) => r.name.toLowerCase().includes('barbeque nation'));
  assert(multiBranchChains.length > 1, `Distinct branches preserved: Barbeque Nation has ${multiBranchChains.length} separate branches`);

  // Summary
  console.log('\n======================================================');
  console.log(`  Search & Dataset Tests: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('Test run failed with error:', err);
  process.exit(1);
});
