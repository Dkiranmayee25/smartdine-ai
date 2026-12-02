import fs from 'node:fs';
import path from 'node:path';
import { Dish, DishSearchResult, PriceLevel, DietaryOptions, Restaurant } from '../../types/index.js';
import { db } from '../db.js';

// Common Indian culinary aliases, transliterations, and typos
const CULINARY_ALIASES: Record<string, string[]> = {
  'masala dosa': ['dosa', 'dose', 'dosai', 'dhosai', 'masale dose', 'benne dose', 'mysore masala dosa', 'ದೋಸೆ', 'దోశ', 'डोसा'],
  'biryani': ['briyani', 'biriyani', 'beriyani', 'dum biryani', 'hyderabadi biryani', 'biryani rice', 'బిర్యానీ', 'ಬಿರಿಯಾನಿ', 'बिरयानी'],
  'butter chicken': ['murgh makhani', 'makhani chicken', 'butter murgh', 'chicken makhani', 'बटर चिकन'],
  'paneer butter masala': ['paneer makhani', 'paneer butter', 'panner butter masala', 'butter paneer', 'पनीर बटर मसाला'],
  'idli vada': ['idli', 'iddly', 'vada', 'wada', 'medu vada', 'sambhar idli', 'ಇಡ್ಲಿ', 'ఇడ్లీ', 'इडली'],
  'filter coffee': ['filter kaapi', 'kaapi', 'mysore coffee', 'degree coffee', 'ಫಿಲ್ಟರ್ ಕಾಫಿ', 'कॉफ़ी'],
  'palak paneer': ['saag paneer', 'spinach paneer', 'palak', 'पालक पनीर'],
  'tandoori chicken': ['tandoori murgh', 'tandoori', 'grilled chicken', 'तंदूरी चिकन'],
  'dal makhani': ['dal makhni', 'makhani dal', 'black dal', 'दाल मखनी'],
  'chole bhature': ['chana bhatura', 'chole puri', 'chhola bhatura', 'छोले भटूरे'],
  'paratha': ['parotta', 'porotta', 'malabar parotta', 'laccha paratha', 'aloo paratha', 'परांठा', 'ಪರೋಟ'],
  'gulab jamun': ['jamun', 'gulab jamoon', 'गुलाब जामुन'],
  'hakka noodles': ['noodles', 'veg noodles', 'chowmein', 'chow mein'],
  'momos': ['dumplings', 'steamed momos', 'dimsum', 'dim sum', 'मोमोज'],
  'shawarma': ['shwarma', 'chicken shawarma', 'roll', 'kathi roll']
};

const CATEGORY_PLACEHOLDERS: Record<string, string> = {
  main: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80',
  starter: 'https://images.unsplash.com/photo-1541544741938-0af808871cc0?auto=format&fit=crop&w=800&q=80',
  dessert: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80',
  beverage: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80',
  special: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80'
};

function calculateHaversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export class DishService {
  private dishes: Map<string, Dish> = new Map();
  private invertedIndex: Map<string, Set<string>> = new Map(); // token -> Set of dish IDs
  private uploadsDir: string;
  private isInitialized = false;

  constructor() {
    this.uploadsDir = path.resolve(process.cwd(), 'data', 'uploads', 'dishes');
    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
    }
  }

  public initialize(restaurants: Restaurant[]): void {
    this.dishes.clear();
    this.invertedIndex.clear();

    for (const r of restaurants) {
      this.populateDishesForRestaurant(r);
    }
    this.isInitialized = true;
    console.log(`[DishService] Indexed ${this.dishes.size} dishes across ${restaurants.length} restaurants.`);
  }

  private populateDishesForRestaurant(r: Restaurant): void {
    const popularList = Array.isArray(r.popularDishes) ? r.popularDishes : [];

    // Fallback seed list if restaurant has no explicit popularDishes
    const fallbackSeed = [
      { name: `${(r.cuisines && r.cuisines[0]) || 'Chef'} Special Thali`, price: Math.round(r.approxCostForTwo * 0.4), isVeg: r.dietary.pureVeg, category: 'main' },
      { name: r.dietary.pureVeg ? 'Paneer Butter Masala' : 'Chicken Biryani', price: Math.round(r.approxCostForTwo * 0.35), isVeg: r.dietary.pureVeg, category: 'main' },
      { name: 'Crispy Garlic Bread & Dip', price: Math.round(r.approxCostForTwo * 0.2), isVeg: true, category: 'starter' },
      { name: 'House Special Dessert', price: Math.round(r.approxCostForTwo * 0.18), isVeg: true, category: 'dessert' },
      { name: 'Artisanal Filter Coffee', price: Math.round(r.approxCostForTwo * 0.12), isVeg: true, category: 'beverage' }
    ];

    const sourceDishes = popularList.length > 0 ? popularList : fallbackSeed;

    sourceDishes.forEach((item: any, idx: number) => {
      const name = typeof item === 'string' ? item : item.name || 'Signature Item';
      const cleanName = name.trim();
      const dishId = `dish-${r.id}-${idx}`;

      // Extract aliases
      const aliases: string[] = [];
      const lower = cleanName.toLowerCase();
      for (const [key, aliasList] of Object.entries(CULINARY_ALIASES)) {
        if (lower.includes(key) || key.includes(lower)) {
          aliases.push(key, ...aliasList);
        }
      }

      // Review mining: count mentions in reviews
      let mentionsCount = 0;
      let positiveScore = 0;
      if (Array.isArray(r.reviews)) {
        for (const rev of r.reviews) {
          const revText = (rev.comment || '').toLowerCase();
          if (revText.includes(lower) || aliases.some((a) => revText.includes(a.toLowerCase()))) {
            mentionsCount++;
            if (rev.rating >= 4) positiveScore++;
          }
        }
      }

      const isVeg =
        r.dietary.pureVeg ||
        (item.dietary && item.dietary.includes('veg')) ||
        item.isVeg === true ||
        (!lower.includes('chicken') && !lower.includes('mutton') && !lower.includes('fish') && !lower.includes('meat') && !lower.includes('pork') && !lower.includes('beef'));

      const dietaryTags: string[] = [];
      if (isVeg) dietaryTags.push('pureVeg');
      if (r.dietary.halal) dietaryTags.push('halal');
      if (r.dietary.jain && isVeg) dietaryTags.push('jain');
      if (r.dietary.vegan && isVeg) dietaryTags.push('vegan');
      if (r.dietary.glutenFree) dietaryTags.push('glutenFree');

      // Photo fallback chain: Dish photo -> Restaurant photo -> Category placeholder
      const category = (item.category || (idx === 0 ? 'main' : idx === 1 ? 'starter' : 'special')).toLowerCase();
      const photoUrl =
        item.photoUrl ||
        (r.photos && r.photos[idx % r.photos.length]) ||
        CATEGORY_PLACEHOLDERS[category] ||
        CATEGORY_PLACEHOLDERS.special;

      const price = item.price && item.price > 0 ? item.price : Math.round(r.approxCostForTwo * 0.35);
      const isSignature = idx === 0 || item.isPopular || mentionsCount >= 3;
      const guestsLoveThis = mentionsCount >= 2 || (isSignature && r.rating >= 4.3);

      const dish: Dish = {
        id: dishId,
        restaurantId: r.id,
        name: cleanName,
        aliases: Array.from(new Set(aliases)),
        description: item.description || `Freshly prepared ${cleanName} served with authentic house seasonings at ${r.name}.`,
        price,
        currency: '₹',
        category,
        isVeg,
        dietaryTags,
        spiceLevel: lower.includes('spicy') || lower.includes('chilli') || lower.includes('tandoori') ? 'spicy' : 'medium',
        photoUrl,
        isSignature,
        mentionsCount,
        popularityScore: Math.round(r.rating * 15 + mentionsCount * 5 + (isSignature ? 15 : 0)),
        guestsLoveThis
      };

      this.dishes.set(dishId, dish);
      this.indexDish(dish);
    });
  }

  private indexDish(dish: Dish): void {
    const tokens = this.tokenize(`${dish.name} ${dish.aliases.join(' ')} ${dish.category}`);
    for (const token of tokens) {
      if (!this.invertedIndex.has(token)) {
        this.invertedIndex.set(token, new Set());
      }
      this.invertedIndex.get(token)!.add(dish.id);
    }
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2);
  }

  // Parse natural language queries e.g. "butter chicken under 300 near me", "veg pizza spicy"
  public parseNaturalFilters(query: string): {
    cleanQuery: string;
    maxPrice?: number;
    vegOnly?: boolean;
    spicyOnly?: boolean;
    openNowOnly?: boolean;
  } {
    let clean = query.trim();
    let maxPrice: number | undefined;
    let vegOnly: boolean | undefined;
    let spicyOnly: boolean | undefined;
    let openNowOnly: boolean | undefined;

    // Price regex: "under 300", "below 500", "< 400", "under ₹ 250"
    const priceMatch = clean.match(/(?:under|below|<|less\s+than)\s*₹?\s*(\d+)/i);
    if (priceMatch) {
      maxPrice = parseInt(priceMatch[1], 10);
      clean = clean.replace(priceMatch[0], ' ');
    }

    // Veg indicators
    if (/\b(pure\s*veg|vegetarian|veg\s*only)\b/i.test(clean)) {
      vegOnly = true;
      clean = clean.replace(/\b(pure\s*veg|vegetarian|veg\s*only)\b/gi, ' ');
    } else if (/\bveg\b/i.test(clean) && !/\bnon\s*veg\b/i.test(clean)) {
      vegOnly = true;
      clean = clean.replace(/\bveg\b/gi, ' ');
    }

    // Spicy indicators
    if (/\b(spicy|extra\s*spicy|hot)\b/i.test(clean)) {
      spicyOnly = true;
      clean = clean.replace(/\b(spicy|extra\s*spicy|hot)\b/gi, ' ');
    }

    // Open now indicators
    if (/\b(open\s*now|open)\b/i.test(clean)) {
      openNowOnly = true;
      clean = clean.replace(/\b(open\s*now|open)\b/gi, ' ');
    }

    // Near me indicator
    clean = clean.replace(/\b(near\s*me|nearby|around\s*here)\b/gi, ' ');

    clean = clean.trim().replace(/\s+/g, ' ');
    return { cleanQuery: clean, maxPrice, vegOnly, spicyOnly, openNowOnly };
  }

  public searchDishes(params: {
    q?: string;
    lat?: number;
    lng?: number;
    radiusKm?: number;
    minPrice?: number;
    maxPrice?: number;
    basis?: 'perPerson' | 'forTwo' | 'forGroup';
    groupSize?: number;
    veg?: boolean;
    spicy?: boolean;
    openNow?: boolean;
    dietaryRestrictions?: Array<keyof DietaryOptions>;
    sortBy?: 'relevance' | 'rating' | 'distance' | 'price_asc' | 'price_desc' | 'popularity' | 'best_value';
    limit?: number;
  }): DishSearchResult[] & { stretchDishes?: DishSearchResult[] } {
    const rawQ = params.q || '';
    const { cleanQuery, maxPrice: parsedPrice, vegOnly: parsedVeg, spicyOnly: parsedSpicy, openNowOnly: parsedOpenNow } =
      this.parseNaturalFilters(rawQ);

    const basis = params.basis || 'perPerson';
    const groupSize = Math.max(1, Math.min(50, params.groupSize || 4));

    let rawMinPrice = params.minPrice !== undefined ? Math.max(0, params.minPrice) : undefined;
    let rawMaxPrice = params.maxPrice ?? parsedPrice;
    if (rawMaxPrice !== undefined) rawMaxPrice = Math.max(0, rawMaxPrice);

    if (rawMinPrice !== undefined && rawMaxPrice !== undefined && rawMaxPrice < rawMinPrice) {
      const temp = rawMinPrice;
      rawMinPrice = rawMaxPrice;
      rawMaxPrice = temp;
    }

    let targetMinPrice = rawMinPrice;
    let targetMaxPrice = rawMaxPrice;

    if (basis === 'forTwo') {
      targetMinPrice = rawMinPrice !== undefined ? Math.round(rawMinPrice / 2) : undefined;
      targetMaxPrice = rawMaxPrice !== undefined ? Math.round(rawMaxPrice / 2) : undefined;
    } else if (basis === 'forGroup') {
      targetMinPrice = rawMinPrice !== undefined ? Math.round(rawMinPrice / groupSize) : undefined;
      targetMaxPrice = rawMaxPrice !== undefined ? Math.round(rawMaxPrice / groupSize) : undefined;
    }

    const targetVeg = params.veg ?? parsedVeg;
    const targetSpicy = params.spicy ?? parsedSpicy;
    const targetOpenNow = params.openNow ?? parsedOpenNow;
    const maxRadius = params.radiusKm || 25;
    const userLat = params.lat;
    const userLng = params.lng;
    const dietaryLimits = params.dietaryRestrictions || [];

    const queryTokens = this.tokenize(cleanQuery);

    const candidateDishIds = new Set<string>();

    if (queryTokens.length === 0) {
      // Return top popular dishes
      for (const id of this.dishes.keys()) {
        candidateDishIds.add(id);
      }
    } else {
      // Inverted index match with alias awareness
      for (const token of queryTokens) {
        // Direct token
        const matches = this.invertedIndex.get(token);
        if (matches) {
          for (const id of matches) candidateDishIds.add(id);
        }

        // Substring / alias expansion
        for (const [idxToken, idSet] of this.invertedIndex.entries()) {
          if (idxToken.includes(token) || token.includes(idxToken)) {
            for (const id of idSet) candidateDishIds.add(id);
          }
        }
      }
    }

    const results: DishSearchResult[] = [];

    for (const dishId of candidateDishIds) {
      const dish = this.dishes.get(dishId);
      if (!dish) continue;

      const restaurant = db.getRestaurantById(dish.restaurantId);
      if (!restaurant) continue;

      // 1. HARD DIETARY FILTER: Never violate user's dietary safety
      if (dietaryLimits.includes('pureVeg') && !dish.isVeg) continue;
      if (dietaryLimits.includes('jain') && (!dish.isVeg || !dish.dietaryTags.includes('jain'))) continue;
      if (dietaryLimits.includes('halal') && !restaurant.dietary.halal) continue;

      if (targetVeg === true && !dish.isVeg) continue;

      // 2. PRICE FILTER
      if (targetMinPrice !== undefined && dish.price < targetMinPrice) continue;
      if (targetMaxPrice !== undefined && dish.price > targetMaxPrice) continue;

      // 3. SPICE FILTER
      if (targetSpicy === true && dish.spiceLevel !== 'spicy' && dish.spiceLevel !== 'extra_spicy') continue;

      // 4. DISTANCE CALCULATION
      let distanceKm: number | undefined;
      if (userLat !== undefined && userLng !== undefined) {
        distanceKm = calculateHaversineDistanceKm(userLat, userLng, restaurant.latitude, restaurant.longitude);
        if (distanceKm > maxRadius) continue; // Outside search boundary
      }

      // 5. OPEN NOW FILTER
      const isOpenNow = Boolean(restaurant.openingHours); // Simplified active catalog check
      if (targetOpenNow === true && !isOpenNow) continue;

      // 6. RELEVANCE SCORING
      let score = 0;
      const lowerName = dish.name.toLowerCase();
      const lowerQuery = cleanQuery.toLowerCase();

      if (lowerName === lowerQuery) {
        score += 100;
      } else if (lowerName.includes(lowerQuery)) {
        score += 70;
      } else if (dish.aliases.some((a) => a.toLowerCase() === lowerQuery || a.toLowerCase().includes(lowerQuery))) {
        score += 65;
      } else {
        score += 30;
      }

      // Bayesian restaurant rating boost
      score += restaurant.rating * 8;

      // Mentions boost
      score += dish.mentionsCount * 4;

      // Proximity boost (closer is better)
      if (distanceKm !== undefined) {
        score += Math.max(0, 30 - distanceKm * 2);
      }

      // Budget fit boost
      if (targetMaxPrice !== undefined) {
        const saving = targetMaxPrice - dish.price;
        if (saving >= 0) score += Math.min(15, saving * 0.05);
      }

      results.push({
        dish,
        restaurant: {
          id: restaurant.id,
          name: restaurant.name,
          rating: restaurant.rating,
          reviewCount: restaurant.reviewCount,
          priceLevel: restaurant.priceLevel,
          approxCostForTwo: restaurant.approxCostForTwo,
          distanceKm: distanceKm !== undefined ? parseFloat(distanceKm.toFixed(1)) : undefined,
          isOpenNow,
          address: restaurant.address,
          neighborhood: restaurant.neighborhood,
          photos: restaurant.photos || [],
          dietary: restaurant.dietary
        },
        relevanceScore: Math.round(score),
        highlights: dish.guestsLoveThis ? ['Guests love this', 'Highly rated'] : undefined
      });
    }

    // Sort results
    const sortBy = params.sortBy || 'relevance';
    results.sort((a, b) => {
      if (sortBy === 'price_asc') return a.dish.price - b.dish.price;
      if (sortBy === 'price_desc') return b.dish.price - a.dish.price;
      if (sortBy === 'rating') return b.restaurant.rating - a.restaurant.rating;
      if (sortBy === 'distance') return (a.restaurant.distanceKm || 999) - (b.restaurant.distanceKm || 999);
      if (sortBy === 'popularity') return b.dish.popularityScore - a.dish.popularityScore;
      if (sortBy === 'best_value') {
        const valB = (b.restaurant.rating * 100) / Math.sqrt(Math.max(50, b.dish.price));
        const valA = (a.restaurant.rating * 100) / Math.sqrt(Math.max(50, a.dish.price));
        return valB - valA;
      }
      return b.relevanceScore - a.relevanceScore;
    });

    const limit = params.limit || 30;
    const paginated = results.slice(0, limit);

    // Stretch suggestions: if fewer than 5 results and maxPrice is set, include dishes up to +15% above budget
    const stretchDishes: DishSearchResult[] = [];
    if (targetMaxPrice !== undefined && results.length < 5) {
      const stretchMax = targetMaxPrice * 1.15;
      for (const dishId of candidateDishIds) {
        const dish = this.dishes.get(dishId);
        if (!dish) continue;
        if (dish.price <= targetMaxPrice || dish.price > stretchMax) continue;

        const restaurant = db.getRestaurantById(dish.restaurantId);
        if (!restaurant) continue;
        if (dietaryLimits.includes('pureVeg') && !dish.isVeg) continue;
        if (dietaryLimits.includes('jain') && (!dish.isVeg || !dish.dietaryTags.includes('jain'))) continue;
        if (dietaryLimits.includes('halal') && !restaurant.dietary.halal) continue;
        if (targetVeg === true && !dish.isVeg) continue;

        let distanceKm: number | undefined;
        if (userLat !== undefined && userLng !== undefined) {
          distanceKm = calculateHaversineDistanceKm(userLat, userLng, restaurant.latitude, restaurant.longitude);
          if (distanceKm > maxRadius) continue;
        }

        stretchDishes.push({
          dish,
          restaurant: {
            id: restaurant.id,
            name: restaurant.name,
            rating: restaurant.rating,
            reviewCount: restaurant.reviewCount,
            priceLevel: restaurant.priceLevel,
            approxCostForTwo: restaurant.approxCostForTwo,
            distanceKm: distanceKm !== undefined ? parseFloat(distanceKm.toFixed(1)) : undefined,
            isOpenNow: Boolean(restaurant.openingHours),
            address: restaurant.address,
            neighborhood: restaurant.neighborhood,
            photos: restaurant.photos || [],
            dietary: restaurant.dietary
          },
          relevanceScore: Math.round(dish.mentionsCount * 4 + restaurant.rating * 8),
          highlights: ['Slightly above budget (+15%)']
        });
        if (stretchDishes.length >= 10) break;
      }
    }

    const output = paginated as DishSearchResult[] & { stretchDishes?: DishSearchResult[] };
    output.stretchDishes = stretchDishes;
    return output;
  }

  public getTypicalMealCostPerPerson(restaurantId: string): number | null {
    const dishes = this.getDishesByRestaurant(restaurantId);
    if (!dishes || dishes.length === 0) return null;

    const mains = dishes.filter(
      (d) =>
        ['mains', 'main_course', 'curries', 'rice', 'biryani', 'noodles', 'thali', 'pizza', 'burgers'].includes(
          d.category.toLowerCase()
        ) || d.price >= 140
    );
    const sides = dishes.filter(
      (d) =>
        ['sides', 'beverages', 'drinks', 'breads', 'starters', 'appetizers', 'desserts', 'snacks'].includes(
          d.category.toLowerCase()
        ) || (d.price < 140 && d.price >= 30)
    );

    if (mains.length > 0 && sides.length > 0) {
      const avgMain = mains.reduce((acc, d) => acc + d.price, 0) / mains.length;
      const avgSide = sides.reduce((acc, d) => acc + d.price, 0) / sides.length;
      return Math.round((avgMain + avgSide) / 10) * 10;
    }
    if (mains.length > 0) {
      const avgMain = mains.reduce((acc, d) => acc + d.price, 0) / mains.length;
      return Math.round((avgMain * 1.35) / 10) * 10;
    }
    const avgDish = dishes.reduce((acc, d) => acc + d.price, 0) / dishes.length;
    return Math.round((avgDish * 1.5) / 10) * 10;
  }

  public getDishById(id: string): { dish: Dish; restaurant: Restaurant; similarDishes: Dish[]; otherPlacesServing: DishSearchResult[] } | null {
    const dish = this.dishes.get(id);
    if (!dish) return null;

    const restaurant = db.getRestaurantById(dish.restaurantId);
    if (!restaurant) return null;

    // Similar dishes in the same restaurant
    const similarDishes = Array.from(this.dishes.values())
      .filter((d) => d.restaurantId === dish.restaurantId && d.id !== dish.id && d.category === dish.category)
      .slice(0, 4);

    // Other restaurants serving this dish
    const otherPlacesServing = this.searchDishes({ q: dish.name, limit: 5 })
      .filter((r) => r.dish.id !== dish.id);

    return { dish, restaurant, similarDishes, otherPlacesServing };
  }

  public getDishesByRestaurant(restaurantId: string): Dish[] {
    return Array.from(this.dishes.values()).filter((d) => d.restaurantId === restaurantId);
  }

  public getAutocomplete(q: string): Array<{ text: string; type: 'dish' | 'cuisine' }> {
    const clean = q.trim().toLowerCase();
    if (!clean) return [];

    const suggestions = new Map<string, 'dish' | 'cuisine'>();

    for (const dish of this.dishes.values()) {
      if (dish.name.toLowerCase().startsWith(clean) || dish.name.toLowerCase().includes(clean)) {
        suggestions.set(dish.name, 'dish');
        if (suggestions.size >= 8) break;
      }
    }

    return Array.from(suggestions.entries()).map(([text, type]) => ({ text, type }));
  }

  public upsertDish(dishData: Partial<Dish> & { restaurantId: string; name: string }): Dish {
    const id = dishData.id || `dish-${dishData.restaurantId}-${Date.now()}`;
    const existing = this.dishes.get(id);

    const updated: Dish = {
      id,
      restaurantId: dishData.restaurantId,
      name: dishData.name ? dishData.name.trim() : (existing?.name || 'Dish'),
      aliases: dishData.aliases || existing?.aliases || [],
      description: dishData.description || existing?.description || '',
      price: dishData.price || existing?.price || 250,
      currency: '₹',
      category: dishData.category || existing?.category || 'main',
      isVeg: dishData.isVeg !== undefined ? dishData.isVeg : (existing?.isVeg ?? true),
      dietaryTags: dishData.dietaryTags || existing?.dietaryTags || [],
      spiceLevel: dishData.spiceLevel || existing?.spiceLevel || 'medium',
      photoUrl: dishData.photoUrl || existing?.photoUrl,
      isSignature: dishData.isSignature !== undefined ? dishData.isSignature : (existing?.isSignature ?? false),
      mentionsCount: existing?.mentionsCount || 0,
      popularityScore: existing?.popularityScore || 50,
      guestsLoveThis: existing?.guestsLoveThis || false
    };

    this.dishes.set(id, updated);
    this.indexDish(updated);
    return updated;
  }

  public deleteDish(restaurantId: string, dishId: string): boolean {
    const dish = this.dishes.get(dishId);
    if (!dish || dish.restaurantId !== restaurantId) {
      return false;
    }
    this.dishes.delete(dishId);
    return true;
  }

  public saveUploadedPhoto(dishId: string, mimeType: string, buffer: Buffer): string {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(mimeType)) {
      throw new Error('Invalid image format. Allowed formats are JPEG, PNG, and WebP.');
    }

    if (buffer.length > 5 * 1024 * 1024) {
      throw new Error('Image size exceeds 5 MB limit.');
    }

    const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
    const filename = `${dishId}-${Date.now()}.${ext}`;
    const filePath = path.join(this.uploadsDir, filename);

    // Write file outside public directory
    fs.writeFileSync(filePath, buffer);

    const photoUrl = `/api/dishes/photos/${filename}`;
    const dish = this.dishes.get(dishId);
    if (dish) {
      dish.photoUrl = photoUrl;
    }
    return photoUrl;
  }

  public getPhotoPath(filename: string): string | null {
    // Prevent path traversal
    const safeName = path.basename(filename);
    const fullPath = path.join(this.uploadsDir, safeName);
    if (fs.existsSync(fullPath)) return fullPath;
    return null;
  }
}

export const dishService = new DishService();
