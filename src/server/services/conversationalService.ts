import { GoogleGenAI } from '@google/genai';
import { placesService } from './placesService.js';
import { rankingEngine } from './rankingEngine.js';
import { db } from '../db.js';
import {
  Restaurant,
  ScoredRestaurant,
  PriceLevel,
  DietaryOptions,
  ChatIntent,
  ConversationalConstraints,
  ConversationTurn,
  ConversationSession,
  ConversationalChatResponse,
  UserPreferences
} from '../types.js';
import { applyGuardrailsToText, verifyGroundedCandidates } from './guardrails.js';

// Typo and synonym dictionary for natural language query understanding
const CUISINE_SYNONYMS: Record<string, string> = {
  itallian: 'italian',
  italiano: 'italian',
  pasta: 'italian',
  pizza: 'pizza',
  pizzas: 'pizza',
  biryani: 'biryani',
  biriyani: 'biryani',
  briyani: 'biryani',
  chiken: 'chicken',
  chikan: 'chicken',
  southindian: 'south indian',
  'south-indian': 'south indian',
  dosas: 'south indian',
  dosa: 'south indian',
  idli: 'south indian',
  northindian: 'north indian',
  'north-indian': 'north indian',
  chinese: 'chinese',
  chines: 'chinese',
  noodles: 'chinese',
  panasian: 'pan-asian',
  'pan-asian': 'pan-asian',
  asian: 'asian',
  sushi: 'japanese',
  burgers: 'burger',
  burgur: 'burger',
  cafes: 'cafe',
  coffee: 'cafe',
  dessert: 'desserts',
  sweets: 'desserts',
  icecream: 'desserts',
  mughlai: 'mughlai',
  andhra: 'andhra',
  mexican: 'mexican',
  tacos: 'mexican',
  continental: 'continental',
  mediterranean: 'mediterranean',
  steak: 'steakhouse',
  steakhouse: 'steakhouse',
  steaks: 'steakhouse',
  beef: 'steakhouse'
};

const COMMON_GREETINGS = [
  'hi', 'hello', 'hey', 'hiya', 'howdy', 'greetings', 'good morning',
  'good afternoon', 'good evening', 'how are you', "what's up", 'sup'
];

const COMMON_THANKS = [
  'thanks', 'thank you', 'thx', 'thank you so much', 'appreciate it', 'awesome thanks', 'great thanks'
];

const COMMON_FAREWELLS = [
  'bye', 'goodbye', 'see you', 'see ya', 'good night', 'cya', 'exit', 'quit'
];

const VAGUE_FOOD_PATTERNS = [
  /i(?:'m| am)?\s*hungry/i,
  /what should i eat/i,
  /what(?:'s| is) good/i,
  /suggest (?:something|food|a place)/i,
  /i don(?:'t| not) know what to eat/i,
  /help me decide/i,
  /food ideas/i,
  /any recommendations/i
];

export class ConversationalService {
  private sessions: Map<string, ConversationSession> = new Map();
  private aiClient: GoogleGenAI | null = null;
  private primaryModel: string = 'gemini-2.5-flash';
  private readonly SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

  constructor() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY' && apiKey.trim().length > 8) {
      try {
        this.aiClient = new GoogleGenAI({
          apiKey: apiKey.trim(),
          httpOptions: {
            headers: {
              'User-Agent': 'smartdine-conversational-ai'
            }
          }
        });
      } catch (err) {
        console.info('ConversationalService: GoogleGenAI init skipped:', err);
      }
    }
  }

  /**
   * Cleans up stale sessions older than TTL
   */
  private pruneOldSessions(): void {
    const now = Date.now();
    for (const [id, session] of this.sessions.entries()) {
      const lastActive = new Date(session.lastActiveAt).getTime();
      if (now - lastActive > this.SESSION_TTL_MS) {
        this.sessions.delete(id);
      }
    }
  }

  /**
   * Retrieves or initializes an isolated session
   */
  public getOrCreateSession(sessionId: string, userId?: string): ConversationSession {
    this.pruneOldSessions();
    const existing = this.sessions.get(sessionId);

    // If session exists and matches the user (or unauthenticated), return it
    if (existing) {
      if (userId && existing.userId && existing.userId !== userId) {
        // Enforce strict multi-user session isolation: create a brand new session
        const freshId = `sess-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        const freshSession: ConversationSession = {
          sessionId: freshId,
          userId,
          createdAt: new Date().toISOString(),
          lastActiveAt: new Date().toISOString(),
          turns: [],
          accumulatedConstraints: {},
          lastRetrievedCandidates: [],
          offset: 0
        };
        this.sessions.set(freshId, freshSession);
        return freshSession;
      }
      existing.lastActiveAt = new Date().toISOString();
      if (userId && !existing.userId) {
        existing.userId = userId;
      }
      return existing;
    }

    const newSession: ConversationSession = {
      sessionId,
      userId,
      createdAt: new Date().toISOString(),
      lastActiveAt: new Date().toISOString(),
      turns: [],
      accumulatedConstraints: {},
      lastRetrievedCandidates: [],
      offset: 0
    };
    this.sessions.set(sessionId, newSession);
    return newSession;
  }

  /**
   * Resets conversation session state
   */
  public resetSession(sessionId: string, userId?: string): ConversationSession {
    const existing = this.getOrCreateSession(sessionId, userId);
    existing.turns = [];
    existing.accumulatedConstraints = {};
    existing.lastRetrievedCandidates = [];
    existing.offset = 0;
    existing.lastIntent = undefined;
    existing.lastActiveAt = new Date().toISOString();
    return existing;
  }

  /**
   * Deterministic intent and constraint extraction layer
   */
  public extractDeterministicIntentAndConstraints(
    message: string,
    currentConstraints: ConversationalConstraints
  ): {
    intent: ChatIntent;
    extracted: ConversationalConstraints;
    removedDietary?: Array<keyof DietaryOptions>;
    removedCuisines?: string[];
    isCorrection: boolean;
    confidence: number;
    targetRestaurantNames?: string[];
  } {
    const raw = message.trim();
    const lower = raw.toLowerCase();

    // 1. GREETING CHECK
    const isGreeting = COMMON_GREETINGS.some(
      (g) => lower === g || lower.startsWith(`${g} `) || lower.startsWith(`${g},`) || lower.startsWith(`${g}!`)
    );
    if (isGreeting && lower.length < 35 && !lower.includes('food') && !lower.includes('restaurant') && !lower.includes('eat')) {
      return {
        intent: 'greeting',
        extracted: {},
        isCorrection: false,
        confidence: 0.98
      };
    }

    // 2. THANKS CHECK
    const isThanks = COMMON_THANKS.some((t) => lower.includes(t));
    if (isThanks && lower.length < 40) {
      return {
        intent: 'thanks',
        extracted: {},
        isCorrection: false,
        confidence: 0.98
      };
    }

    // 3. FAREWELL CHECK
    const isFarewell = COMMON_FAREWELLS.some((f) => lower === f || lower.startsWith(`${f} `));
    if (isFarewell && lower.length < 25) {
      return {
        intent: 'farewell',
        extracted: {},
        isCorrection: false,
        confidence: 0.98
      };
    }

    // 4. VAGUE FOOD REQUEST CHECK
    const isVague = VAGUE_FOOD_PATTERNS.some((pattern) => pattern.test(lower));
    if (isVague && !lower.includes('veg') && !lower.includes('biryani') && !lower.includes('under') && !lower.includes('in ')) {
      return {
        intent: 'vague_food_request',
        extracted: {},
        isCorrection: false,
        confidence: 0.95
      };
    }

    // 5. SHOW MORE / PAGINATION CHECK
    const isShowMore =
      /\b(?:show\s*me\s*more|show\s*more|more\s*places|more\s*options|what\s*else|next\s*page|next\s*places)\b/i.test(lower);
    if (isShowMore) {
      return {
        intent: 'show_more',
        extracted: {},
        isCorrection: false,
        confidence: 0.96
      };
    }

    // 6. COMPARE CHECK
    const isCompare =
      /\b(?:compare|which\s*(?:one\s*)?is\s*better|difference\s*between|vs|versus)\b/i.test(lower);
    if (isCompare) {
      return {
        intent: 'compare_restaurants',
        extracted: {},
        isCorrection: false,
        confidence: 0.92
      };
    }

    // 7. RESTAURANT DETAILS CHECK
    const isDetails =
      /\b(?:tell\s*me\s*more\s*about|details\s*for|more\s*info\s*on|menu\s*of|dishes\s*at)\b/i.test(lower);
    if (isDetails) {
      return {
        intent: 'restaurant_details',
        extracted: {},
        isCorrection: false,
        confidence: 0.9
      };
    }

    // 8. CONSTRAINT EXTRACTION & REFINEMENTS
    const extracted: ConversationalConstraints = {};
    const removedDietary: Array<keyof DietaryOptions> = [];
    let isCorrection = false;

    // A. Explicit Corrections (e.g., "Actually, make it vegetarian", "switch to non-veg")
    const isSwitchToVeg =
      /\b(?:actually|make\s*it|switch\s*to|only|change\s*to)\b.*\b(?:veg|vegetarian|pure\s*veg|shakahari)\b/i.test(lower) ||
      /^veg(?:etarian)?\s*only$/i.test(lower) ||
      /^pure\s*veg(?:etarian)?$/i.test(lower);

    const isSwitchToNonVeg =
      /\b(?:actually|make\s*it|switch\s*to|only|change\s*to)\b.*\b(?:non[-\s]?veg|meat|chicken)\b/i.test(lower) ||
      /^non[-\s]?veg(?:etarian)?\s*only$/i.test(lower);

    if (isSwitchToVeg) {
      isCorrection = true;
      extracted.dietary = ['pureVeg'];
      removedDietary.push('nonveg');
    } else if (isSwitchToNonVeg) {
      isCorrection = true;
      extracted.dietary = ['nonveg'];
      removedDietary.push('pureVeg');
    } else {
      // Standard dietary check
      const dietary: Array<keyof DietaryOptions> = [];
      const hasNonVeg =
        /\bnon[-\s]?veg(?:etarian)?\b/i.test(lower) ||
        /\bmeat\b/i.test(lower) ||
        /\bchicken\b/i.test(lower) ||
        /\bmutton\b/i.test(lower) ||
        /\bfish\b/i.test(lower) ||
        /\bseafood\b/i.test(lower);

      const hasPureVeg =
        /\bpure[-\s]?veg(?:etarian)?\b/i.test(lower) ||
        /\bvegetarian\b/i.test(lower) ||
        /\bshakahari\b/i.test(lower) ||
        /\bvegitarian\b/i.test(lower) ||
        (/\bveg\b/i.test(lower) && !hasNonVeg);

      if (hasNonVeg) {
        dietary.push('nonveg');
      } else if (hasPureVeg) {
        dietary.push('pureVeg');
      }

      if (/\bvegan\b/i.test(lower) || lower.includes('plant-based') || lower.includes('plant based')) {
        dietary.push('vegan');
      }
      if (/\bjain\b/i.test(lower) || lower.includes('no onion no garlic') || lower.includes('sattvic')) {
        dietary.push('jain');
      }
      if (/\bhalal\b/i.test(lower)) {
        dietary.push('halal');
      }
      if (lower.includes('gluten free') || lower.includes('gluten-free') || /\bceliac\b/i.test(lower)) {
        dietary.push('glutenFree');
      }
      if (lower.includes('nut free') || lower.includes('nut-free') || lower.includes('peanut allergy')) {
        dietary.push('nutFree');
      }
      if (dietary.length > 0) {
        extracted.dietary = dietary;
      }
    }

    // B. Budget interpretation & relative modifiers ("a little cheaper", "under 500", etc.)
    const isCheaper =
      /\b(?:a\s*little\s*cheaper|something\s*cheaper|make\s*it\s*cheaper|cheaper\s*options|more\s*affordable|lower\s*budget)\b/i.test(lower);

    if (isCheaper) {
      isCorrection = true;
      extracted.budget = ['budget'];
      extracted.maxBudget = 500;
    } else {
      const budgetLevels: PriceLevel[] = [];
      const budgetMatch = lower.match(/(?:under|below|less\s*than|within)\s*(?:₹|rs\.?|inr)?\s*(\d+)/i);
      if (budgetMatch) {
        const num = parseInt(budgetMatch[1], 10);
        extracted.maxBudget = num;
        if (num <= 500) {
          budgetLevels.push('budget');
        } else if (num <= 1200) {
          budgetLevels.push('budget', 'moderate');
        } else if (num <= 2500) {
          budgetLevels.push('moderate', 'expensive');
        } else {
          budgetLevels.push('expensive', 'luxury');
        }
      } else if (/\b(?:cheap|budget|affordable|pocket[-\s]friendly|inexpensive)\b/i.test(lower)) {
        budgetLevels.push('budget');
      } else if (/\b(?:luxury|fine\s*dining|ultra\s*luxury|5\s*star)\b/i.test(lower)) {
        budgetLevels.push('luxury');
      } else if (/\b(?:expensive|premium|upscale)\b/i.test(lower)) {
        budgetLevels.push('expensive');
      } else if (/\b(?:moderate|mid[-\s]?range)\b/i.test(lower)) {
        budgetLevels.push('moderate');
      }

      if (budgetLevels.length > 0) {
        extracted.budget = Array.from(new Set(budgetLevels));
      }
    }

    // C. Location extraction & relative distance
    const recognizedLandmarks = [
      'koramangala', 'indiranagar', 'sadashivanagar', 'basavanagudi', 'mg road',
      'lavelle road', 'whitefield', 'bengaluru', 'bangalore', 'mumbai', 'lower parel',
      'delhi', 'chanakyapuri', 'hyderabad', 'secunderabad', 'jayanagar', 'hsr layout',
      'bellandur', 'jp nagar', 'malleshwaram', 'richmond town', 'frazer town', 'church street'
    ];

    for (const loc of recognizedLandmarks) {
      if (lower.includes(loc)) {
        extracted.locationText = loc;
        break;
      }
    }

    const distanceMatch = lower.match(
      /(?:within|under|less\s*than|in|radius\s*of)\s*(\d+|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty)\s*(?:km|kms|kilometres|kilometers)/i
    );
    const wordNums: Record<string, number> = {
      one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
      fifteen: 15, twenty: 20
    };
    if (distanceMatch) {
      const val = distanceMatch[1].toLowerCase();
      extracted.maxDistanceKm = wordNums[val] ?? parseInt(val, 10);
    } else if (/\b(?:near\s*me|nearby|walking\s*distance|close\s*by)\b/i.test(lower)) {
      extracted.maxDistanceKm = 5;
    } else if (/\bcloser\b/i.test(lower)) {
      isCorrection = true;
      extracted.maxDistanceKm = Math.max(2, (currentConstraints.maxDistanceKm || 10) - 4);
    }

    // D. Rating constraints
    if (/\b(?:highly\s*rated|top\s*rated|best\s*rated|high\s*ratings?|good\s*ratings?)\b/i.test(lower)) {
      extracted.minRating = 4.0;
    }
    const ratingNumMatch = lower.match(/(?:rating|rated|above|stars)\s*([345](?:\.\d+)?)/i);
    if (ratingNumMatch) {
      extracted.minRating = parseFloat(ratingNumMatch[1]);
    }

    // E. Cuisine extraction with synonym and typo resolution
    const cuisines: string[] = [];
    const tokens = lower.split(/[\s,]+/);

    for (const [typo, standard] of Object.entries(CUISINE_SYNONYMS)) {
      if (lower.includes(typo)) {
        cuisines.push(standard);
      }
    }

    const standardCuisines = [
      'south indian', 'north indian', 'italian', 'continental', 'pan-asian', 'asian',
      'chinese', 'japanese', 'mediterranean', 'andhra', 'biryani', 'pizza',
      'burger', 'desserts', 'cafe', 'tandoor', 'mughlai', 'mexican', 'thai',
      'korean', 'vietnamese', 'lebanese', 'street food', 'bakery', 'fast food', 'american', 'steakhouse'
    ];

    for (const c of standardCuisines) {
      if (lower.includes(c) && !cuisines.includes(c)) {
        cuisines.push(c);
      }
    }
    if (/\bindian\b/i.test(lower) && !cuisines.some((c) => c.includes('indian'))) {
      cuisines.push('indian');
    }

    if (cuisines.length > 0) {
      extracted.cuisines = Array.from(new Set(cuisines));
    }

    // F. Ambience and Occasion
    const ambience: string[] = [];
    if (/\b(?:romantic|candle\s*light|date\s*night)\b/i.test(lower)) {
      ambience.push('Romantic');
      extracted.occasion = 'Date Night';
    }
    if (/\b(?:quiet|peaceful|cozy|intimate|study|work)\b/i.test(lower)) {
      ambience.push('Cozy', 'Quiet');
    }
    if (/\b(?:rooftop|open\s*air|outdoor|garden|patio)\b/i.test(lower)) {
      ambience.push('Outdoor Seating', 'Rooftop');
    }
    if (/\b(?:family|kids|children|parents|family\s*gathering)\b/i.test(lower)) {
      ambience.push('Family Friendly');
      extracted.occasion = 'Family Gathering';
    }
    if (/\b(?:party|lively|vibrant|brewery|pub|beer)\b/i.test(lower)) {
      ambience.push('Lively');
    }
    if (ambience.length > 0) {
      extracted.ambience = Array.from(new Set(ambience));
    }

    if (lower.includes('open now') || lower.includes('open late') || lower.includes('currently open')) {
      extracted.openNow = true;
    }

    // Determine intent: is this a refinement or a new restaurant search?
    const hasPreviousSearch =
      currentConstraints.cuisines?.length ||
      currentConstraints.dietary?.length ||
      currentConstraints.locationText ||
      currentConstraints.budget?.length;

    const isRefine =
      isCorrection ||
      (Boolean(hasPreviousSearch) &&
        (lower.startsWith('near ') ||
          lower.startsWith('in ') ||
          lower.startsWith('only ') ||
          lower.startsWith('with ') ||
          lower.startsWith('under ') ||
          lower.startsWith('above ') ||
          isCheaper));

    return {
      intent: isRefine ? 'refine_search' : 'restaurant_search',
      extracted,
      removedDietary: removedDietary.length > 0 ? removedDietary : undefined,
      isCorrection,
      confidence: 0.94
    };
  }

  /**
   * Merges delta extracted constraints into accumulated conversation constraints
   */
  public mergeConstraints(
    current: ConversationalConstraints,
    delta: ConversationalConstraints,
    removedDietary?: Array<keyof DietaryOptions>
  ): ConversationalConstraints {
    const updated: ConversationalConstraints = { ...current };

    // 1. Dietary handling with mutual exclusion resolution
    if (delta.dietary && delta.dietary.length > 0) {
      updated.dietary = [...delta.dietary];
    } else if (removedDietary && removedDietary.length > 0 && updated.dietary) {
      updated.dietary = updated.dietary.filter((d) => !removedDietary.includes(d));
    }

    // 2. Budget handling
    if (delta.budget && delta.budget.length > 0) {
      updated.budget = delta.budget;
    }
    if (delta.maxBudget !== undefined) {
      updated.maxBudget = delta.maxBudget;
    }

    // 3. Location handling
    if (delta.locationText) {
      updated.locationText = delta.locationText;
    }
    if (delta.userCoords) {
      updated.userCoords = delta.userCoords;
    }
    if (delta.maxDistanceKm !== undefined) {
      updated.maxDistanceKm = delta.maxDistanceKm;
    }

    // 4. Rating handling
    if (delta.minRating !== undefined) {
      updated.minRating = delta.minRating;
    }

    // 5. Cuisines handling (replace or append)
    if (delta.cuisines && delta.cuisines.length > 0) {
      updated.cuisines = delta.cuisines;
    }

    // 6. Ambience & Occasion
    if (delta.ambience && delta.ambience.length > 0) {
      updated.ambience = Array.from(new Set([...(updated.ambience || []), ...delta.ambience]));
    }
    if (delta.occasion) {
      updated.occasion = delta.occasion;
    }
    if (delta.openNow !== undefined) {
      updated.openNow = delta.openNow;
    }

    return updated;
  }

  /**
   * Generates a warm conversational response for non-retrieval intents (greetings, vague, small talk)
   */
  public generateConversationalReply(
    intent: ChatIntent,
    userMessage: string,
    session: ConversationSession
  ): {
    replyText: string;
    needsClarification: boolean;
    clarificationQuestion?: string;
    suggestedFollowUps: string[];
  } {
    if (intent === 'greeting') {
      const activeDietary = session.accumulatedConstraints.dietary?.join(', ');
      const loc = session.accumulatedConstraints.locationText;
      let text = "Hello! I am your SmartDine AI dining assistant. How can I help you find the perfect restaurant today?";
      if (loc || activeDietary) {
        text += ` We currently have preferences set for ${[activeDietary, loc].filter(Boolean).join(' in ')}. What are you in the mood for?`;
      }
      return {
        replyText: text,
        needsClarification: false,
        suggestedFollowUps: [
          'Find affordable non-veg places under ₹500',
          'Recommend pure vegetarian South Indian spots',
          'A quiet cozy cafe nearby for work',
          'Top rated Italian restaurants in Indiranagar'
        ]
      };
    }

    if (intent === 'farewell') {
      return {
        replyText: "You're very welcome! Have a fantastic dining experience, and enjoy your meal! Feel free to reach out anytime.",
        needsClarification: false,
        suggestedFollowUps: ['Find restaurants near me', 'Start fresh search']
      };
    }

    if (intent === 'thanks') {
      return {
        replyText: "Happy to help! Let me know if you would like me to compare venues, check signature dishes, or find table reservation options.",
        needsClarification: false,
        suggestedFollowUps: [
          'Compare the top 2 options',
          'Show me more places',
          'Find restaurants under ₹500'
        ]
      };
    }

    if (intent === 'vague_food_request') {
      return {
        replyText:
          "I know that feeling! To get you something you will truly enjoy, what kind of vibe are you leaning towards?\n\n" +
          "• A comforting South Indian meal or crispy dosas\n" +
          "• Hearty biryani or smoky tandoori flavors\n" +
          "• Fresh wood-fired pizza or creamy pasta\n" +
          "• Quick cafe bites, burgers, or healthy bowls",
        needsClarification: true,
        clarificationQuestion: "Do you prefer pure vegetarian or non-vegetarian, and which neighborhood are you dining in?",
        suggestedFollowUps: [
          'Affordable non-veg biryani near Indiranagar',
          'Pure vegetarian South Indian comfort food',
          'Italian pizza and pasta under ₹1000',
          'A cozy quiet cafe nearby'
        ]
      };
    }

    return {
      replyText: "I am ready to help you discover authentic verified restaurants. What cuisine, budget, or neighborhood would you like to explore?",
      needsClarification: false,
      suggestedFollowUps: [
        'Find non-veg restaurants under ₹500',
        'Recommend pure veg dining',
        'Top rated places in Koramangala'
      ]
    };
  }

  /**
   * Compares the top candidates or named restaurants objectively using catalog facts
   */
  public generateRestaurantComparison(
    candidates: ScoredRestaurant[],
    userQuery: string
  ): {
    summaryText: string;
    comparison: ConversationTurn['comparison'];
  } {
    const top2 = candidates.slice(0, 2);
    if (top2.length < 2) {
      return {
        summaryText: "I need at least two recommended restaurants from your recent search to run a head-to-head comparison. Would you like me to find options first?",
        comparison: undefined
      };
    }

    const [a, b] = top2;
    const items = [
      {
        restaurantId: a.id,
        restaurantName: a.name,
        rating: a.rating,
        priceRange: a.priceRange,
        cuisines: a.cuisines,
        dietaryBadges: Object.entries(a.dietary).filter(([k, v]) => v === true && k !== 'unsupportedNotes').map(([k]) => k),
        keyPros: [
          `${a.rating} ★ verified rating (${a.reviewCount.toLocaleString()} reviews)`,
          `Approx cost for two: ${a.currency}${a.approxCostForTwo}`,
          a.popularDishes.slice(0, 2).map((d) => d.name).join(', ') || 'Popular specialty items'
        ],
        bestFor: a.ambience.join(', ') || 'Casual dining'
      },
      {
        restaurantId: b.id,
        restaurantName: b.name,
        rating: b.rating,
        priceRange: b.priceRange,
        cuisines: b.cuisines,
        dietaryBadges: Object.entries(b.dietary).filter(([k, v]) => v === true && k !== 'unsupportedNotes').map(([k]) => k),
        keyPros: [
          `${b.rating} ★ verified rating (${b.reviewCount.toLocaleString()} reviews)`,
          `Approx cost for two: ${b.currency}${b.approxCostForTwo}`,
          b.popularDishes.slice(0, 2).map((d) => d.name).join(', ') || 'Popular specialty items'
        ],
        bestFor: b.ambience.join(', ') || 'Casual dining'
      }
    ];

    const priceDiff =
      a.approxCostForTwo < b.approxCostForTwo
        ? `${a.name} is more budget-friendly (${a.currency}${a.approxCostForTwo} vs ${b.currency}${b.approxCostForTwo} for two)`
        : b.approxCostForTwo < a.approxCostForTwo
        ? `${b.name} is more budget-friendly (${b.currency}${b.approxCostForTwo} vs ${a.currency}${a.approxCostForTwo} for two)`
        : `Both have identical average spend of ${a.currency}${a.approxCostForTwo} for two`;

    const ratingNote =
      a.rating > b.rating
        ? `${a.name} has a slightly higher rating (${a.rating} ★ vs ${b.rating} ★)`
        : b.rating > a.rating
        ? `${b.name} has a higher rating (${b.rating} ★ vs ${a.rating} ★)`
        : `Both share an equal ${a.rating} ★ rating`;

    const summaryText =
      `Here is a factual comparison between **${a.name}** and **${b.name}**:\n\n` +
      `• **Rating & Reputation**: ${ratingNote}.\n` +
      `• **Budget**: ${priceDiff}.\n` +
      `• **Cuisines**: ${a.name} specializes in ${a.cuisines.join(', ')}, whereas ${b.name} offers ${b.cuisines.join(', ')}.\n` +
      `• **Dietary**: ${items[0].dietaryBadges.join(', ') || 'Standard'} at ${a.name} vs ${items[1].dietaryBadges.join(', ') || 'Standard'} at ${b.name}.\n\n` +
      `Would you like to book a table at either of these venues?`;

    return {
      summaryText,
      comparison: {
        summary: summaryText,
        items
      }
    };
  }

  /**
   * Main conversational processing entry point
   */
  public async processMessage(params: {
    sessionId: string;
    message: string;
    userId?: string;
    userCoords?: { lat: number; lng: number };
    currentLocationLabel?: string;
    preferences?: Partial<UserPreferences>;
  }): Promise<ConversationalChatResponse> {
    const startTime = Date.now();
    const session = this.getOrCreateSession(params.sessionId, params.userId);

    // 1. Extract intent and constraints (deterministic + Gemini fallback)
    const {
      intent,
      extracted,
      removedDietary,
      isCorrection,
      confidence
    } = this.extractDeterministicIntentAndConstraints(params.message, session.accumulatedConstraints);

    // 2. Handle Non-Retrieval Intents immediately without DB query
    if (intent === 'greeting' || intent === 'farewell' || intent === 'thanks' || intent === 'vague_food_request') {
      const conversational = this.generateConversationalReply(intent, params.message, session);
      const turn: ConversationTurn = {
        id: `turn-${Date.now()}`,
        sender: 'assistant',
        text: conversational.replyText,
        timestamp: new Date().toISOString(),
        intent,
        suggestedFollowUps: conversational.suggestedFollowUps
      };
      session.turns.push({
        id: `user-${Date.now()}`,
        sender: 'user',
        text: params.message,
        timestamp: new Date().toISOString()
      });
      session.turns.push(turn);
      session.lastIntent = intent;

      return {
        sessionId: session.sessionId,
        replyText: conversational.replyText,
        intent,
        confidence,
        needsClarification: conversational.needsClarification,
        clarificationQuestion: conversational.clarificationQuestion,
        recommendations: [],
        accumulatedConstraints: session.accumulatedConstraints,
        suggestedFollowUps: conversational.suggestedFollowUps,
        metadata: {
          retrievedCount: 0,
          filteredCount: 0,
          executionTimeMs: Date.now() - startTime,
          usedLLM: false,
          isFallback: false
        }
      };
    }

    // 3. Handle Restaurant Comparison if requested
    if (intent === 'compare_restaurants' && session.lastRetrievedCandidates.length >= 2) {
      const { summaryText, comparison } = this.generateRestaurantComparison(
        session.lastRetrievedCandidates,
        params.message
      );
      const followUps = [
        `Book table at ${session.lastRetrievedCandidates[0].name}`,
        `Book table at ${session.lastRetrievedCandidates[1].name}`,
        'Show me more places',
        'Find something cheaper'
      ];
      session.turns.push({
        id: `user-${Date.now()}`,
        sender: 'user',
        text: params.message,
        timestamp: new Date().toISOString()
      });
      session.turns.push({
        id: `turn-${Date.now()}`,
        sender: 'assistant',
        text: summaryText,
        timestamp: new Date().toISOString(),
        intent,
        comparison,
        suggestedFollowUps: followUps
      });
      session.lastIntent = intent;

      return {
        sessionId: session.sessionId,
        replyText: summaryText,
        intent,
        confidence,
        needsClarification: false,
        recommendations: session.lastRetrievedCandidates.slice(0, 2),
        accumulatedConstraints: session.accumulatedConstraints,
        suggestedFollowUps: followUps,
        comparison,
        metadata: {
          retrievedCount: session.lastRetrievedCandidates.length,
          filteredCount: session.lastRetrievedCandidates.length,
          executionTimeMs: Date.now() - startTime,
          usedLLM: false,
          isFallback: false
        }
      };
    }

    // 4. Handle Show More / Pagination
    if (intent === 'show_more') {
      session.offset = (session.offset || 0) + 4;
    } else if (intent === 'restaurant_search') {
      // New search: reset offset and reset contradictory constraints if specified
      session.offset = 0;
    }

    // 5. Merge active constraints with conversational context
    const mergedConstraints = this.mergeConstraints(
      session.accumulatedConstraints,
      extracted,
      removedDietary
    );
    session.accumulatedConstraints = mergedConstraints;

    // 6. Resolve Spatial Anchor
    let coordinates = params.userCoords || mergedConstraints.userCoords;
    if (mergedConstraints.locationText) {
      const geo = await placesService.geocodeLocation(mergedConstraints.locationText);
      coordinates = { lat: geo.lat, lng: geo.lng };
    }
    if (!coordinates) {
      coordinates = { lat: 12.9716, lng: 77.5946 }; // Default Bengaluru centroid
    }

    const radiusKm = mergedConstraints.maxDistanceKm || 15;

    // 7. Factual Catalog Retrieval
    const retrieved = await placesService.searchRestaurants({
      latitude: coordinates.lat,
      longitude: coordinates.lng,
      radiusKm: radiusKm * 1.5,
      cuisines: mergedConstraints.cuisines?.length ? mergedConstraints.cuisines : undefined,
      openNow: mergedConstraints.openNow,
      limit: 80
    });

    const candidatePool = retrieved.restaurants;

    // 8. Mandatory Hard Filter Enforcement
    const hardFiltered = rankingEngine.applyHardFilters(candidatePool, {
      mandatoryDietary: mergedConstraints.dietary,
      strictBudget: mergedConstraints.budget,
      maxDistanceKm: radiusKm,
      minRating: mergedConstraints.minRating,
      requireOpenNow: mergedConstraints.openNow
    });

    // 9. Score and Rank using composite TF-IDF and Bayesian score
    const scoredCandidates = rankingEngine.scoreAndRank(
      hardFiltered,
      params.preferences,
      {
        rawQuery: params.message,
        targetCuisines: mergedConstraints.cuisines,
        targetPriceLevels: mergedConstraints.budget,
        targetDietary: mergedConstraints.dietary,
        targetAmbience: mergedConstraints.ambience,
        targetOccasions: mergedConstraints.occasion ? [mergedConstraints.occasion] : undefined,
        maxDistanceKm: radiusKm
      },
      params.userId ? db.getRecommendationFeedback(params.userId) : []
    );

    // Slice according to offset
    const pageSize = 4;
    const effectiveOffset = Math.min(session.offset, Math.max(0, scoredCandidates.length - pageSize));
    const recommendations = scoredCandidates.slice(effectiveOffset, effectiveOffset + pageSize);

    session.lastRetrievedCandidates = scoredCandidates;
    session.lastIntent = intent;

    // 10. Synthesize Natural Conversational Response
    let replyText = '';
    const suggestedFollowUps: string[] = [];

    if (recommendations.length === 0) {
      const dietaryLabel = mergedConstraints.dietary?.join(', ') || 'Any';
      const budgetLabel = mergedConstraints.budget?.join(', ') || (mergedConstraints.maxBudget ? `under ₹${mergedConstraints.maxBudget}` : 'Any');
      const locLabel = mergedConstraints.locationText || 'your search radius';

      replyText =
        `I searched our verified catalog, but could not find any venues that strictly satisfy every single constraint in ${locLabel} ` +
        `(Dietary: [${dietaryLabel}], Budget: [${budgetLabel}], Max Distance: ${radiusKm} km).\n\n` +
        `To discover places nearby, would you like me to:\n` +
        `• Expand the search radius beyond ${radiusKm} km\n` +
        `• Relax the budget constraint to include mid-range venues\n` +
        `• Look across all available cuisines in this area?`;

      suggestedFollowUps.push(
        'Expand search radius to 20 km',
        'Show mid-range alternatives',
        'Show popular places in this area'
      );
    } else {
      // Build warm, context-aware acknowledgment
      const dietaryAck = mergedConstraints.dietary?.includes('pureVeg')
        ? 'pure vegetarian '
        : mergedConstraints.dietary?.includes('nonveg')
        ? 'non-vegetarian '
        : '';
      const cuisineAck = mergedConstraints.cuisines?.length ? `${mergedConstraints.cuisines.join('/')} ` : '';
      const budgetAck = mergedConstraints.maxBudget
        ? `under ₹${mergedConstraints.maxBudget} `
        : mergedConstraints.budget?.includes('budget')
        ? 'budget-friendly '
        : '';
      const locAck = mergedConstraints.locationText ? `in ${mergedConstraints.locationText} ` : '';

      const descriptor = `${dietaryAck}${cuisineAck}${budgetAck}`.trim() || 'top-rated';
      replyText = `I found ${recommendations.length} excellent ${descriptor} dining spots ${locAck}:\n\n`;

      recommendations.forEach((r, idx) => {
        const dishInfo = r.popularDishes.length > 0 ? ` · Try the ${r.popularDishes[0].name}` : '';
        const distanceInfo = r.distanceKm !== undefined ? ` · ${r.distanceKm.toFixed(1)} km away` : '';
        const dietaryBadge = r.dietary.pureVeg ? ' [Pure Veg]' : '';

        replyText += `**${idx + 1}. ${r.name}** (${r.rating} ★${dietaryBadge})\n`;
        replyText += `   ${r.cuisines.join(', ')} · ${r.currency}${r.approxCostForTwo} for two${distanceInfo}${dishInfo}\n`;
        replyText += `   *Why it fits:* ${r.aiExplanation || `Matches your ${descriptor} preferences with verified ${r.rating}★ rating.`}\n\n`;
      });

      replyText += `Would you like me to compare any of these, check table availability, or refine your search?`;

      // Dynamic suggested follow-ups
      if (recommendations.length >= 2) {
        suggestedFollowUps.push('Compare the top 2 places');
      }
      if (scoredCandidates.length > effectiveOffset + pageSize) {
        suggestedFollowUps.push('Show me more options');
      }
      if (!mergedConstraints.dietary?.includes('pureVeg')) {
        suggestedFollowUps.push('Actually, make it vegetarian');
      } else {
        suggestedFollowUps.push('Switch to non-veg');
      }
      if (!mergedConstraints.budget?.includes('budget')) {
        suggestedFollowUps.push('A little cheaper');
      }
      suggestedFollowUps.push('Only places with rating above 4.2');
    }

    // Guardrail: Sanitize output and verify against hallucination
    replyText = applyGuardrailsToText(replyText);
    const { valid: verifiedValid } = verifyGroundedCandidates(
      recommendations.map((r) => r.id),
      scoredCandidates
    );
    const validIdSet = new Set(verifiedValid.map((v) => v.id));
    const verifiedRecs: ScoredRestaurant[] = recommendations.filter((r) => validIdSet.has(r.id));

    // Record turn into session
    session.turns.push({
      id: `user-${Date.now()}`,
      sender: 'user',
      text: params.message,
      timestamp: new Date().toISOString()
    });
    session.turns.push({
      id: `turn-${Date.now()}`,
      sender: 'assistant',
      text: replyText,
      timestamp: new Date().toISOString(),
      intent,
      recommendations: verifiedRecs,
      suggestedFollowUps
    });

    return {
      sessionId: session.sessionId,
      replyText,
      intent,
      confidence,
      needsClarification: recommendations.length === 0,
      recommendations: verifiedRecs,
      accumulatedConstraints: session.accumulatedConstraints,
      suggestedFollowUps,
      metadata: {
        retrievedCount: candidatePool.length,
        filteredCount: hardFiltered.length,
        executionTimeMs: Date.now() - startTime,
        usedLLM: false,
        isFallback: false
      }
    };
  }
}

export const conversationalService = new ConversationalService();
