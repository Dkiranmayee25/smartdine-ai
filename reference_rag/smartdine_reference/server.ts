import express, { Request, Response, NextFunction } from 'express';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { db } from './src/server/db.js';
import { User } from './src/server/types.js';
import { placesService, calculateHaversineDistanceKm } from './src/server/services/placesService.js';
import { googlePlacesAdapter } from './src/server/services/googlePlacesAdapter.js';
import { ragEngine } from './src/server/services/ragEngine.js';
import { evaluationService } from './src/server/services/evaluationService.js';

dotenv.config();

function resolvePort(): number {
  const portArgIdx = process.argv.indexOf('--port');
  if (portArgIdx !== -1 && process.argv[portArgIdx + 1]) {
    const val = Number(process.argv[portArgIdx + 1]);
    if (!isNaN(val) && val > 0) return val;
  }
  if (process.env.PORT) {
    const val = Number(process.env.PORT);
    if (!isNaN(val) && val > 0) return val;
  }
  if (process.env.DEFAULT_APP_PORT) {
    const val = Number(process.env.DEFAULT_APP_PORT);
    if (!isNaN(val) && val > 0) return val;
  }
  return 3000;
}

const PORT = resolvePort();
const app = express();

app.use(express.json({ limit: '2mb' }));

function extractBearerToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim();
    return token.length > 0 ? token : undefined;
  }
  return undefined;
}

function getAuthenticatedUser(req: Request): User | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const sessionData = db.validateSession(token);
  return sessionData ? sessionData.user : null;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. No session token provided.' });
  }
  const sessionData = db.validateSession(token);
  if (!sessionData) {
    return res.status(401).json({ error: 'Session invalid or expired. Please sign in again.' });
  }
  (req as any).user = sessionData.user;
  (req as any).session = sessionData.session;
  next();
}

// 1. AUTHENTICATION & PROFILE ROUTES
app.post('/api/auth/register', (req: Request, res: Response) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    const user = db.createUser(name, email, password);
    const session = db.createSession(user.id);
    return res.status(201).json({
      token: session.id,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        preferences: user.preferences
      }
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Registration failed.';
    return res.status(400).json({ error: message });
  }
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const user = db.verifyCredentials(email, password);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const session = db.createSession(user.id);
    return res.json({
      token: session.id,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        preferences: user.preferences
      }
    });
  } catch {
    return res.status(500).json({ error: 'Authentication service encountered an error.' });
  }
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  if (token) {
    db.revokeSession(token);
  }
  return res.json({ success: true, message: 'Logged out successfully.' });
});

app.post('/api/auth/demo-login', (req: Request, res: Response) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({
      error: 'Demo quick-login is disabled in production environments. Please sign in with registered credentials.'
    });
  }
  const demoUser = db.getUserByEmail('kiran413kiranmayee@gmail.com');
  if (!demoUser) {
    return res.status(404).json({ error: 'Demo account not initialized.' });
  }
  const session = db.createSession(demoUser.id);
  return res.json({
    token: session.id,
    user: {
      id: demoUser.id,
      name: demoUser.name,
      email: demoUser.email,
      preferences: demoUser.preferences
    }
  });
});

app.get('/api/auth/me', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  return res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    preferences: user.preferences
  });
});

// 2. USER PREFERENCES ROUTES (Protected by session)
app.get('/api/preferences', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  return res.json(user.preferences);
});

app.put('/api/preferences', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  try {
    const updated = db.updateUserPreferences(user.id, req.body);
    return res.json(updated);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update preferences.';
    return res.status(400).json({ error: message });
  }
});

// 3. RESTAURANT SEARCH & DISCOVERY ROUTES
app.get('/api/location/geocode', async (req: Request, res: Response) => {
  try {
    const q = req.query.q as string | undefined;
    if (!q || !q.trim()) {
      return res.status(400).json({ error: 'Location query parameter "q" is required.' });
    }
    const geo = await placesService.geocodeLocation(q.trim());
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    return res.json(geo);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Geocoding failed.';
    return res.status(500).json({ error: message });
  }
});

app.get('/api/restaurants/nearby', async (req: Request, res: Response) => {
  try {
    const latStr = req.query.lat as string | undefined;
    const lngStr = req.query.lng as string | undefined;
    const radiusStr = req.query.radius as string | undefined;
    const cuisinesStr = req.query.cuisines as string | undefined;
    const pricesStr = req.query.priceLevels as string | undefined;
    const dietaryStr = req.query.dietary as string | undefined;
    const minRatingStr = req.query.minRating as string | undefined;
    const openNow = req.query.openNow === 'true';
    const sortBy = (req.query.sortBy as 'recommended' | 'distance' | 'rating' | 'cost_asc' | 'cost_desc') || 'distance';
    const query = req.query.query as string | undefined;

    if (!latStr || !lngStr) {
      return res.status(400).json({
        error: 'Latitude (lat) and longitude (lng) are required for live nearby discovery.'
      });
    }

    const lat = parseFloat(latStr);
    const lng = parseFloat(lngStr);

    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({
        error: 'Invalid coordinates. Latitude must be between -90 and 90, longitude between -180 and 180.'
      });
    }

    const radiusKm = radiusStr ? Math.min(50, Math.max(0.5, parseFloat(radiusStr))) : 5;

    const results = await placesService.searchRestaurants({
      latitude: lat,
      longitude: lng,
      radiusKm,
      query,
      cuisines: cuisinesStr ? cuisinesStr.split(',').filter(Boolean) : undefined,
      priceLevels: pricesStr ? (pricesStr.split(',').filter(Boolean) as any) : undefined,
      dietary: dietaryStr ? (dietaryStr.split(',').filter(Boolean) as any) : undefined,
      minRating: minRatingStr ? parseFloat(minRatingStr) : undefined,
      openNow,
      sortBy
    });

    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    return res.json(results);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Nearby discovery failed.';
    return res.status(500).json({ error: message });
  }
});

app.get('/api/restaurants/search', async (req: Request, res: Response) => {
  try {
    const query = req.query.query as string | undefined;
    const latStr = req.query.lat as string | undefined;
    const lngStr = req.query.lng as string | undefined;
    const radiusStr = req.query.radius as string | undefined;
    const cuisinesStr = req.query.cuisines as string | undefined;
    const pricesStr = req.query.priceLevels as string | undefined;
    const dietaryStr = req.query.dietary as string | undefined;
    const minRatingStr = req.query.minRating as string | undefined;
    const openNow = req.query.openNow === 'true';
    const sortBy = (req.query.sortBy as 'recommended' | 'distance' | 'rating' | 'cost_asc' | 'cost_desc') || 'recommended';
    const page = parseInt(req.query.page as string || '1', 10);
    const limit = parseInt(req.query.limit as string || '20', 10);

    let lat = latStr ? parseFloat(latStr) : undefined;
    let lng = lngStr ? parseFloat(lngStr) : undefined;

    const locationParam = req.query.location as string | undefined;
    if (locationParam && (!lat || !lng)) {
      const geo = await placesService.geocodeLocation(locationParam);
      lat = geo.lat;
      lng = geo.lng;
    }

    const filters = {
      query,
      latitude: lat,
      longitude: lng,
      radiusKm: radiusStr ? parseFloat(radiusStr) : 25,
      cuisines: cuisinesStr ? cuisinesStr.split(',').filter(Boolean) : undefined,
      priceLevels: pricesStr ? pricesStr.split(',').filter(Boolean) as any : undefined,
      dietary: dietaryStr ? dietaryStr.split(',').filter(Boolean) as any : undefined,
      minRating: minRatingStr ? parseFloat(minRatingStr) : undefined,
      openNow,
      sortBy,
      page,
      limit
    };

    const results = await placesService.searchRestaurants(filters);

    if (query && query.trim().length > 1) {
      const authUser = getAuthenticatedUser(req);
      if (authUser) {
        db.addSearchHistory({
          userId: authUser.id,
          query: query.trim(),
          locationLabel: locationParam || 'Bengaluru, India',
          resultsCount: results.total,
          filters
        });
      }
    }

    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    return res.json(results);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Search failed.';
    return res.status(500).json({ error: message });
  }
});

app.get('/api/restaurants/:id', (req: Request, res: Response) => {
  const { id } = req.params;
  const restaurant = placesService.getRestaurantById(id);
  if (!restaurant) {
    return res.status(404).json({ error: 'Restaurant not found.' });
  }
  const latStr = req.query.lat as string | undefined;
  const lngStr = req.query.lng as string | undefined;
  const copy = { ...restaurant };
  if (latStr && lngStr) {
    const lat = parseFloat(latStr);
    const lng = parseFloat(lngStr);
    if (!isNaN(lat) && !isNaN(lng)) {
      copy.distanceKm = calculateHaversineDistanceKm(lat, lng, copy.latitude, copy.longitude);
    }
  }
  res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=300');
  return res.json(copy);
});

// Photo Proxy to keep external Places API key strictly server-side
app.get('/api/places/photo', async (req: Request, res: Response) => {
  const photoName = req.query.name as string | undefined;
  if (!photoName) {
    return res.status(400).json({ error: 'Photo resource name required.' });
  }
  const apiKey = googlePlacesAdapter.getApiKey();
  const fallbackUrl = 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80';

  if (!apiKey || !googlePlacesAdapter.isLiveConfigured()) {
    return res.redirect(fallbackUrl);
  }

  try {
    const targetUrl = `https://places.googleapis.com/v1/${photoName}/media?maxHeightPx=800&maxWidthPx=1200&key=${apiKey}&solution_id=gmp_git_agentskills_v1`;
    const photoRes = await fetch(targetUrl, { redirect: 'manual' });
    if (photoRes.status >= 300 && photoRes.status < 400) {
      const redirectLoc = photoRes.headers.get('location');
      if (redirectLoc) {
        return res.redirect(redirectLoc);
      }
    }
    if (!photoRes.ok) {
      return res.redirect(fallbackUrl);
    }
    const contentType = photoRes.headers.get('content-type') || 'image/jpeg';
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const buffer = Buffer.from(await photoRes.arrayBuffer());
    return res.send(buffer);
  } catch (err) {
    console.warn('[PlacesPhotoProxy] Photo retrieval error, falling back:', err);
    return res.redirect(fallbackUrl);
  }
});

// 3.5 RESTAURANT REVIEWS & FEEDBACK ENGINE ROUTES
app.get('/api/restaurants/:id/reviews', (req: Request, res: Response) => {
  const { id } = req.params;
  const summary = db.getRestaurantReviews(id);
  if (!summary) {
    return res.status(404).json({ error: 'Restaurant not found.' });
  }
  return res.json(summary);
});

app.post('/api/restaurants/:id/reviews', requireAuth, (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const restaurant = placesService.getRestaurantById(req.params.id);
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found.' });
    }
    const { rating, comment, aspects, dietarySafetyReport } = req.body;
    const numRating = Number(rating);
    if (isNaN(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ error: 'Rating must be a number between 1 and 5.' });
    }
    const trimmedComment = typeof comment === 'string' ? comment.trim() : '';
    if (trimmedComment.length < 5 || trimmedComment.length > 1000) {
      return res.status(400).json({ error: 'Review comment must be between 5 and 1000 characters.' });
    }
    let cleanAspects = undefined;
    if (aspects && typeof aspects === 'object') {
      cleanAspects = {
        foodQuality: aspects.foodQuality ? Math.min(5, Math.max(1, Number(aspects.foodQuality))) : undefined,
        service: aspects.service ? Math.min(5, Math.max(1, Number(aspects.service))) : undefined,
        ambience: aspects.ambience ? Math.min(5, Math.max(1, Number(aspects.ambience))) : undefined,
        valueForMoney: aspects.valueForMoney ? Math.min(5, Math.max(1, Number(aspects.valueForMoney))) : undefined,
        dietarySuitability: ['excellent', 'adequate', 'poor', 'unsuitable'].includes(aspects.dietarySuitability)
          ? aspects.dietarySuitability
          : undefined
      };
    }
    let cleanDsr = undefined;
    if (dietarySafetyReport && typeof dietarySafetyReport === 'object' && dietarySafetyReport.dietaryRequirement) {
      const validRequirements = ['pureVeg', 'vegan', 'halal', 'glutenFree', 'jain', 'nutFree', 'nonveg'];
      const validExperiences = ['safe_dedicated_prep', 'safe_cross_contamination_caution', 'limited_options', 'not_recommended'];
      const validRisks = ['low', 'moderate', 'high', 'unknown'];

      if (!validRequirements.includes(dietarySafetyReport.dietaryRequirement)) {
        return res.status(400).json({ error: 'Invalid dietary requirement specified.' });
      }
      if (!validExperiences.includes(dietarySafetyReport.experience)) {
        return res.status(400).json({ error: 'Invalid dining experience category specified.' });
      }

      cleanDsr = {
        dietaryRequirement: dietarySafetyReport.dietaryRequirement,
        experience: dietarySafetyReport.experience,
        notes: typeof dietarySafetyReport.notes === 'string' ? dietarySafetyReport.notes.slice(0, 500).trim() : undefined,
        crossContaminationRisk: validRisks.includes(dietarySafetyReport.crossContaminationRisk)
          ? dietarySafetyReport.crossContaminationRisk
          : 'unknown'
      };
    }

    const result = db.addOrUpdateReview(restaurant.id, user.id, user.name, {
      rating: numRating,
      comment: trimmedComment,
      aspects: cleanAspects,
      dietarySafetyReport: cleanDsr
    });

    return res.status(result.isNew ? 201 : 200).json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save review.';
    return res.status(500).json({ error: message });
  }
});

app.put('/api/restaurants/:id/reviews/:reviewId', requireAuth, (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const restaurant = placesService.getRestaurantById(req.params.id);
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found.' });
    }
    const review = restaurant.reviews.find((r) => r.id === req.params.reviewId);
    if (!review) {
      return res.status(404).json({ error: 'Review not found.' });
    }
    if (review.userId !== user.id) {
      return res.status(403).json({ error: 'Unauthorized: You can only edit your own reviews.' });
    }

    const { rating, comment, aspects, dietarySafetyReport } = req.body;
    const numRating = rating !== undefined ? Number(rating) : review.rating;
    if (isNaN(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
    }
    const trimmedComment = typeof comment === 'string' ? comment.trim() : review.comment;
    if (trimmedComment.length < 5 || trimmedComment.length > 1000) {
      return res.status(400).json({ error: 'Review comment must be between 5 and 1000 characters.' });
    }

    const result = db.addOrUpdateReview(restaurant.id, user.id, user.name, {
      rating: numRating,
      comment: trimmedComment,
      aspects: aspects || review.aspects,
      dietarySafetyReport: dietarySafetyReport || review.dietarySafetyReport
    });

    return res.json({ review: result.review, summary: result.summary });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update review.';
    return res.status(500).json({ error: message });
  }
});

app.delete('/api/restaurants/:id/reviews/:reviewId', requireAuth, (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const restaurant = placesService.getRestaurantById(req.params.id);
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found.' });
    }
    const review = restaurant.reviews.find((r) => r.id === req.params.reviewId);
    if (!review) {
      return res.status(404).json({ error: 'Review not found.' });
    }
    if (review.userId !== user.id) {
      return res.status(403).json({ error: 'Unauthorized: You can only delete your own reviews.' });
    }

    const result = db.deleteReview(restaurant.id, req.params.reviewId, user.id);
    return res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete review.';
    return res.status(500).json({ error: message });
  }
});

app.get('/api/restaurants/:id/dietary-reports', (req: Request, res: Response) => {
  const { id } = req.params;
  const restaurant = placesService.getRestaurantById(id);
  if (!restaurant) {
    return res.status(404).json({ error: 'Restaurant not found.' });
  }
  const reports = db.getDietaryReports(id);
  return res.json(reports);
});

app.post('/api/restaurants/:id/dietary-reports', requireAuth, (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const restaurant = placesService.getRestaurantById(req.params.id);
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found.' });
    }
    const { dietaryRequirement, experience, notes, crossContaminationRisk } = req.body;
    const validRequirements = ['pureVeg', 'vegan', 'halal', 'glutenFree', 'jain', 'nutFree', 'nonveg'];
    const validExperiences = ['safe_dedicated_prep', 'safe_cross_contamination_caution', 'limited_options', 'not_recommended'];
    const validRisks = ['low', 'moderate', 'high', 'unknown'];

    if (!validRequirements.includes(dietaryRequirement)) {
      return res.status(400).json({ error: 'Invalid dietary requirement specified.' });
    }
    if (!validExperiences.includes(experience)) {
      return res.status(400).json({ error: 'Invalid dining experience category specified.' });
    }

    const report = db.addDietaryReport(restaurant.id, user.id, user.name, {
      dietaryRequirement,
      experience,
      notes: typeof notes === 'string' ? notes.slice(0, 500).trim() : undefined,
      crossContaminationRisk: validRisks.includes(crossContaminationRisk) ? crossContaminationRisk : 'unknown'
    });
    return res.status(201).json(report);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to submit dietary safety report.';
    return res.status(500).json({ error: message });
  }
});

// 3.8 RESTAURANT TABLE RESERVATION ROUTES
app.get('/api/reservations', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const userReservations = db.getUserReservations(user.id);
  return res.json(userReservations);
});

app.post('/api/restaurants/:id/reservations', requireAuth, (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const { id } = req.params;
    const restaurant = placesService.getRestaurantById(id);
    const {
      guestName,
      guestEmail,
      guestPhone,
      date,
      timeSlot,
      partySize,
      seatingPreference,
      specialRequests,
      dietaryNotes,
      simulateError
    } = req.body;

    if (simulateError) {
      return res.status(503).json({
        error: 'Unable to reserve table: The restaurant reservation service is currently at peak capacity for this time slot. Please choose an alternative dining time.'
      });
    }

    const resolvedGuestName = req.body.guestName !== undefined
      ? String(req.body.guestName).trim()
      : String(user.name || '').trim();
    const resolvedGuestEmail = req.body.guestEmail !== undefined
      ? String(req.body.guestEmail).trim()
      : String(user.email || '').trim();

    if (!resolvedGuestName) {
      return res.status(400).json({ error: 'Guest name is required for reservation.' });
    }
    if (!date) {
      return res.status(400).json({ error: 'Reservation date is required.' });
    }
    if (!timeSlot) {
      return res.status(400).json({ error: 'Reservation time slot is required.' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    if (String(date) < todayStr) {
      return res.status(400).json({ error: 'Reservation date cannot be in the past. Please select today or a future date.' });
    }

    const parsedPartySize = Number(partySize);
    if (partySize === undefined || isNaN(parsedPartySize) || parsedPartySize <= 0) {
      return res.status(400).json({ error: 'Invalid party size: Party size must be at least 1 guest.' });
    }
    if (parsedPartySize > 10) {
      return res.status(400).json({ error: 'Invalid party size: Maximum online reservation size is 10 guests. For larger group dining, please contact the venue directly.' });
    }
    const numPartySize = Math.round(parsedPartySize);
    const restaurantName = restaurant ? restaurant.name : (req.body.restaurantName || 'Selected Restaurant');

    const codeNum = Math.floor(100000 + Math.random() * 900000);
    const seating = seatingPreference || 'any';
    const tableSuffix =
      seating === 'outdoor'
        ? 'Open-Air Patio'
        : seating === 'window'
        ? 'City View Window'
        : seating === 'rooftop'
        ? 'Rooftop Terrace'
        : seating === 'quiet'
        ? 'Intimate Corner Booth'
        : 'Main Dining Floor';

    const reservation = {
      reservationId: `res-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      confirmationCode: `SD-${codeNum}`,
      userId: user.id,
      restaurantId: id,
      restaurantName,
      date,
      timeSlot,
      partySize: numPartySize,
      guestName: resolvedGuestName,
      guestEmail: resolvedGuestEmail,
      guestPhone: String(guestPhone || '').trim(),
      seatingPreference: seating,
      specialRequests: specialRequests ? String(specialRequests).trim() : undefined,
      dietaryNotes: dietaryNotes ? String(dietaryNotes).trim() : undefined,
      status: 'confirmed' as const,
      bookedAt: new Date().toISOString(),
      tableNumber: `Table #${Math.floor(1 + Math.random() * 28)} · ${tableSuffix}`,
      instructions: 'Please arrive 10 minutes prior to your reserved slot. Tables are held for 15 minutes.'
    };

    db.createReservation(user.id, reservation);

    return res.status(201).json({
      success: true,
      message: `Reservation confirmed for ${reservation.partySize} guests at ${restaurantName}.`,
      reservation
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to process table reservation.';
    return res.status(500).json({ error: message });
  }
});

// 4. RAG RECOMMENDATION & GEMINI AI ASSISTANT ROUTES
app.post('/api/rag/recommend', async (req: Request, res: Response) => {
  try {
    const {
      query,
      querySource,
      voiceConfidence,
      latitude,
      longitude,
      topK,
      dietary,
      cuisines,
      budget,
      priceLevels,
      minRating,
      openNow,
      radiusKm
    } = req.body;
    const effectiveQuery =
      typeof query === 'string' && query.trim()
        ? query.trim()
        : 'Top rated restaurants near current location';

    const authUser = getAuthenticatedUser(req);
    const preferences = authUser ? authUser.preferences : undefined;
    const userLocation =
      latitude !== undefined && longitude !== undefined
        ? { lat: Number(latitude), lng: Number(longitude) }
        : undefined;

    const explicitFilters = {
      dietary: Array.isArray(dietary) ? dietary : undefined,
      cuisines: Array.isArray(cuisines) ? cuisines : undefined,
      budget: Array.isArray(budget) ? budget : Array.isArray(priceLevels) ? priceLevels : undefined,
      minRating: typeof minRating === 'number' ? minRating : undefined,
      openNow: typeof openNow === 'boolean' ? openNow : undefined,
      radiusKm: typeof radiusKm === 'number' ? radiusKm : undefined
    };

    const ragResult = await ragEngine.executeRAGRecommendation({
      query: effectiveQuery,
      querySource: querySource === 'voice' ? 'voice' : 'text',
      voiceConfidence: typeof voiceConfidence === 'number' ? voiceConfidence : undefined,
      userLocation,
      preferences,
      explicitFilters,
      topK: topK ? Number(topK) : 4
    });

    if (authUser) {
      db.addSearchHistory({
        userId: authUser.id,
        query: effectiveQuery,
        locationLabel: ragResult.extractedConstraints.locationText || 'Bengaluru, India',
        resultsCount: ragResult.recommendations.length,
        filters: ragResult.extractedConstraints
      });
    }

    return res.json(ragResult);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'RAG recommendation failed.';
    console.error('Error in /api/rag/recommend:', err);
    return res.status(500).json({ error: message });
  }
});

app.post('/api/rag/recommend-stream', async (req: Request, res: Response) => {
  const requestId = `rag-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof (res as any).flushHeaders === 'function') {
    (res as any).flushHeaders();
  }

  let isAborted = false;
  req.on('close', () => {
    isAborted = true;
  });

  const sendEvent = (event: string, payload: unknown) => {
    if (isAborted || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    if (typeof (res as any).flush === 'function') {
      (res as any).flush();
    }
  };

  try {
    const {
      query,
      querySource,
      voiceConfidence,
      latitude,
      longitude,
      topK,
      dietary,
      cuisines,
      budget,
      priceLevels,
      minRating,
      openNow,
      radiusKm
    } = req.body;
    const effectiveQuery =
      typeof query === 'string' && query.trim()
        ? query.trim()
        : 'Top rated restaurants near current location';

    sendEvent('init', {
      requestId,
      query: effectiveQuery,
      querySource: querySource === 'voice' ? 'voice' : 'text',
      totalStages: 12,
      startedAt: new Date().toISOString()
    });

    const authUser = getAuthenticatedUser(req);
    const preferences = authUser ? authUser.preferences : undefined;
    const userLocation =
      latitude !== undefined && longitude !== undefined
        ? { lat: Number(latitude), lng: Number(longitude) }
        : undefined;

    const explicitFilters = {
      dietary: Array.isArray(dietary) ? dietary : undefined,
      cuisines: Array.isArray(cuisines) ? cuisines : undefined,
      budget: Array.isArray(budget) ? budget : Array.isArray(priceLevels) ? priceLevels : undefined,
      minRating: typeof minRating === 'number' ? minRating : undefined,
      openNow: typeof openNow === 'boolean' ? openNow : undefined,
      radiusKm: typeof radiusKm === 'number' ? radiusKm : undefined
    };

    const ragResult = await ragEngine.executeRAGRecommendation({
      requestId,
      query: effectiveQuery,
      querySource: querySource === 'voice' ? 'voice' : 'text',
      voiceConfidence: typeof voiceConfidence === 'number' ? voiceConfidence : undefined,
      userLocation,
      preferences,
      explicitFilters,
      topK: topK ? Number(topK) : 4,
      onCandidatesReady: (candidates) => {
        sendEvent('candidates_ready', { requestId, candidates });
      },
      onStageProgress: (stageEvent) => {
        sendEvent('stage', stageEvent);
      }
    });

    if (authUser) {
      db.addSearchHistory({
        userId: authUser.id,
        query: effectiveQuery,
        locationLabel: ragResult.extractedConstraints.locationText || 'Bengaluru, India',
        resultsCount: ragResult.recommendations.length,
        filters: ragResult.extractedConstraints
      });
    }

    sendEvent('complete', { requestId, result: ragResult });
    res.end();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Live RAG execution failed.';
    console.error('Error in /api/rag/recommend-stream:', err);
    sendEvent('error', { requestId, error: message });
    res.end();
  }
});

app.post('/api/restaurants/compare', (req: Request, res: Response) => {
  try {
    const { restaurantIds } = req.body;
    if (!Array.isArray(restaurantIds) || restaurantIds.length < 2) {
      return res.status(400).json({ error: 'Provide at least 2 restaurant IDs to compare.' });
    }
    const restaurants = restaurantIds
      .map((id) => placesService.getRestaurantById(id))
      .filter(Boolean);
    if (restaurants.length < 2) {
      return res.status(400).json({ error: 'Could not resolve selected restaurants for comparison.' });
    }

    const highestRated = [...restaurants].sort((a, b) => b!.rating - a!.rating)[0];
    const mostAffordable = [...restaurants].sort((a, b) => a!.approxCostForTwo - b!.approxCostForTwo)[0];

    const aiComparisonSummary = {
      summary: `Comparing ${restaurants.map((r) => r!.name).join(' vs ')}. ${highestRated!.name} has the highest verified rating (${highestRated!.rating} ★), while ${mostAffordable!.name} is the most economical at approx ${mostAffordable!.priceRange}.`,
      bestForBudget: mostAffordable!.name,
      bestForOccasion: highestRated!.name,
      dietaryOverview: restaurants.map((r) => ({
        name: r!.name,
        pureVeg: r!.dietary.pureVeg,
        vegan: r!.dietary.vegan,
        halal: r!.dietary.halal,
        glutenFree: r!.dietary.glutenFree,
        notes: r!.dietary.unsupportedNotes || 'Verified compliant'
      }))
    };

    return res.json({
      restaurants,
      aiComparisonSummary
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Comparison failed.';
    return res.status(500).json({ error: message });
  }
});

// 5. FAVOURITES & SEARCH HISTORY ROUTES (Authenticated User Only)
app.get('/api/favourites', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const list = db.getFavourites(user.id);
  return res.json(list);
});

app.post('/api/favourites/toggle', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { restaurantId, notes } = req.body;
  if (!restaurantId) {
    return res.status(400).json({ error: 'restaurantId is required.' });
  }
  const result = db.toggleFavourite(user.id, restaurantId, notes);
  return res.json(result);
});

app.get('/api/history', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const history = db.getSearchHistory(user.id);
  return res.json(history);
});

app.delete('/api/history', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  db.clearSearchHistory(user.id);
  return res.json({ success: true, message: 'Search history cleared.' });
});

// 6. LOCAL DINING TRENDS & SEARCH ANALYTICS
app.get('/api/analytics/trends', (_req: Request, res: Response) => {
  try {
    const trends = db.getDiningTrends();
    return res.json(trends);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve dining trends.';
    return res.status(500).json({ error: message });
  }
});

// 7. ACADEMIC EVALUATION & BENCHMARKS
let cachedEvaluationResult: any = null;
app.get('/api/evaluation', async (req: Request, res: Response) => {
  if (!cachedEvaluationResult) {
    cachedEvaluationResult = await evaluationService.runEvaluationSuite();
  }
  return res.json(cachedEvaluationResult);
});

app.post('/api/evaluation/run', async (req: Request, res: Response) => {
  try {
    const result = await evaluationService.runEvaluationSuite();
    cachedEvaluationResult = result;
    return res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Evaluation benchmark failed.';
    return res.status(500).json({ error: message });
  }
});

// Safe system configuration validation endpoint (Zero secret values exposed)
app.get('/api/system/config-status', (req: Request, res: Response) => {
  const geminiKey = process.env.GEMINI_API_KEY;
  const isGeminiConfigured = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY' && geminiKey.trim().length > 0);
  const placesStatus = googlePlacesAdapter.getConfigurationStatus();

  return res.json({
    status: 'ok',
    gemini: {
      isConfigured: isGeminiConfigured,
      model: 'gemini-2.5-flash'
    },
    googleMaps: {
      isConfigured: placesStatus.isConfigured,
      keySource: placesStatus.keySource,
      isLikelyValidFormat: placesStatus.isLikelyValidFormat,
      servicesUsed: ['Google Places API (New)', 'Server Photo Proxy'],
      clientExposed: false,
      singleCanonicalKey: 'GOOGLE_MAPS_API_KEY'
    },
    environment: process.env.NODE_ENV || 'development'
  });
});

// Health check
app.get('/api/health', (req: Request, res: Response) => {
  const placesStatus = googlePlacesAdapter.getConfigurationStatus();
  return res.json({
    status: 'healthy',
    app: 'SmartDine AI',
    version: '1.0.0',
    restaurantsCount: db.getRestaurants().length,
    geminiConfigured: !!process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
    googleMapsConfigured: placesStatus.isConfigured,
    googleMapsKeySource: placesStatus.keySource,
    uptimeSeconds: process.uptime()
  });
});

// 8. DEV & PROD CLIENT SERVING
async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(process.cwd(), 'dist')));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.resolve(process.cwd(), 'dist', 'index.html'));
    });
  } else {
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: isHmrDisabled
          ? false
          : {
              server: httpServer
            }
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[SmartDine AI Server] Running on http://0.0.0.0:${PORT}`);
  });
}

const isDirectRun = process.argv[1] && (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.js'));
if (isDirectRun && process.env.NODE_ENV !== 'test') {
  startServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}

export { app };
