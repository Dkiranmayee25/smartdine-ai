import express, { Request, Response, NextFunction } from 'express';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { db, validatePasswordStrength } from './src/server/db.js';
import { mailer } from './src/server/services/mailer.js';
import { User, Restaurant, StaffRole, StaffPermission, RestaurantTable, BookingSettings, RestaurantOffer, Dish, StructuredOpeningHours, StaffInvite } from './src/server/types.js';
import { requireRestaurantAccess } from './src/server/auth/permissions.js';
import { checkContentSafety } from './src/server/validation.js';
import { placesService, calculateHaversineDistanceKm } from './src/server/services/placesService.js';
import { googlePlacesAdapter } from './src/server/services/googlePlacesAdapter.js';
import { ragEngine } from './src/server/services/ragEngine.js';
import { evaluationService } from './src/server/services/evaluationService.js';
import { conversationalService } from './src/server/services/conversationalService.js';
import {
  isCallerAdminDebug,
  sanitizeRestaurant,
  sanitizeRestaurants,
  sanitizeRAGResult,
  sanitizeChatResponse,
  mapStageEventToUserProgress,
  toFriendlyErrorMessage
} from './src/server/utils/publicView.js';
import { contextNotificationService } from './src/server/services/contextNotificationService.js';
import { realtimeService } from './src/server/services/realtimeService.js';
import { pushService } from './src/server/services/pushService.js';
import { notify } from './src/server/services/notificationDeliveryService.js';
import { notificationScheduler } from './src/server/services/notificationSchedulerService.js';
import { mealSchedulerService } from './src/server/services/mealSchedulerService.js';
import { weatherService } from './src/server/services/weatherService.js';
import { dishService } from './src/server/services/dishService.js';
import { groupPlanService } from './src/server/services/groupPlanService.js';
import { liveGroupMapService } from './src/server/services/liveGroupMapService.js';
import { splitBillService } from './src/server/services/splitBillService.js';
import { streakAndBadgeService } from './src/server/services/streakAndBadgeService.js';
import { wrappedService } from './src/server/services/wrappedService.js';
import { liveDiscoveryService } from './src/server/services/liveDiscoveryService.js';
import { liveWarmupWorker } from './src/server/services/liveWarmupWorker.js';

dotenv.config();

// Initialize dishes from database catalog
dishService.initialize(db.getRestaurants());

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

// Security Headers
app.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: https: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' https:; frame-ancestors 'none';"
  );
  next();
});

app.use(express.json({ limit: '2mb' }));

// Helper: parse raw cookie header into object
function parseCookies(req: Request): Record<string, string> {
  const list: Record<string, string> = {};
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return list;

  for (const item of cookieHeader.split(';')) {
    const parts = item.split('=');
    const key = parts[0]?.trim();
    if (key) {
      list[key] = decodeURIComponent(parts.slice(1).join('=').trim());
    }
  }
  return list;
}

// Helper: extracts token from Authorization header (Bearer) or httpOnly cookie
function extractAuthToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim();
    if (token.length > 0) return token;
  }
  const cookies = parseCookies(req);
  if (cookies.smartdine_session && cookies.smartdine_session.trim().length > 0) {
    return cookies.smartdine_session.trim();
  }
  return undefined;
}

function setSessionCookies(res: Response, token: string, rememberMe = false, existingCsrf?: string): string {
  const isProd = process.env.NODE_ENV === 'production';
  const maxAgeMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 30 * 60 * 1000;
  const expires = new Date(Date.now() + maxAgeMs);

  const sessionCookie = `smartdine_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Expires=${expires.toUTCString()}${isProd ? '; Secure' : ''}`;
  
  const csrfToken = (existingCsrf && existingCsrf.startsWith('csrf_')) ? existingCsrf : `csrf_${crypto.randomBytes(16).toString('hex')}`;
  const csrfCookie = `smartdine_csrf=${encodeURIComponent(csrfToken)}; Path=/; SameSite=Lax; Expires=${expires.toUTCString()}${isProd ? '; Secure' : ''}`;

  res.setHeader('Set-Cookie', [sessionCookie, csrfCookie]);
  return csrfToken;
}

function clearSessionCookies(res: Response) {
  const isProd = process.env.NODE_ENV === 'production';
  res.setHeader('Set-Cookie', [
    `smartdine_session=; Path=/; HttpOnly; SameSite=Lax; Expires=Thu, 01 Jan 1970 00:00:00 GMT${isProd ? '; Secure' : ''}`,
    `smartdine_csrf=; Path=/; SameSite=Lax; Expires=Thu, 01 Jan 1970 00:00:00 GMT${isProd ? '; Secure' : ''}`
  ]);
}

function csrfProtection(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }
  // Exemption for Bearer token requests (used in tests and external API callers)
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return next();
  }

  // Exempt auth-establishment and public unauthenticated endpoints from requiring pre-existing CSRF tokens:
  // When logging in, registering, or requesting password resets, the user is creating a session.
  // Stale or expired cookies from a previous session must never lock the user out.
  const publicAuthPaths = [
    '/api/auth/login',
    '/api/auth/register',
    '/api/auth/demo-login',
    '/api/auth/forgot-password',
    '/api/auth/reset-password',
    '/api/auth/oauth/google/callback'
  ];
  if (publicAuthPaths.includes(req.path)) {
    return next();
  }

  const cookies = parseCookies(req);
  if (cookies.smartdine_session) {
    // If the session in the cookie is expired, revoked, or non-existent in the database,
    // do not trigger a CSRF block. Allow the request to proceed to requireAuth or downstream
    // handlers so a proper 401 Session Expired can be returned and cleaned up.
    const sessionData = db.validateSession(cookies.smartdine_session);
    if (!sessionData) {
      return next();
    }

    const csrfCookie = cookies.smartdine_csrf;
    const clientCsrf =
      (req.headers['x-csrf-token'] as string) ||
      (req.headers['x-smartdine-csrf'] as string) ||
      (req.body && req.body._csrf);
    if (!csrfCookie || !clientCsrf || csrfCookie !== clientCsrf) {
      return res.status(403).json({ error: 'CSRF token verification failed. Please refresh and try again.' });
    }
  }
  next();
}

app.use(csrfProtection);

function sanitizeInput(text?: string | null): string {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

// Global optional authentication middleware: populates req.user if valid bearer token or cookie present
app.use((req: Request, res: Response, next: NextFunction) => {
  const token = extractAuthToken(req);
  if (token) {
    const sessionData = db.validateSession(token);
    if (sessionData && sessionData.user.status !== 'suspended') {
      (req as any).user = sessionData.user;
      (req as any).session = sessionData.session;
    }
  }
  next();
});

function getAuthenticatedUser(req: Request): User | null {
  if ((req as any).user) {
    return (req as any).user;
  }
  const token = extractAuthToken(req);
  if (!token) return null;
  const sessionData = db.validateSession(token);
  return sessionData ? sessionData.user : null;
}

// In-memory rate limiters for security
interface RateLimitRecord {
  count: number;
  resetAt: number;
}
const loginRateLimitMap = new Map<string, RateLimitRecord>();
const adminRateLimitMap = new Map<string, RateLimitRecord>();
const authRateLimitMap = new Map<string, RateLimitRecord>();
const passwordResetRateLimitMap = new Map<string, RateLimitRecord>();

function createRateLimiter(limitMap: Map<string, RateLimitRecord>, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    let record = limitMap.get(ip);
    if (!record || record.resetAt <= now) {
      record = { count: 1, resetAt: now + windowMs };
      limitMap.set(ip, record);
      return next();
    }
    if (record.count >= maxRequests) {
      return res.status(429).json({
        error: `Too many requests. Please try again after ${Math.ceil((record.resetAt - now) / 1000)} seconds.`
      });
    }
    record.count++;
    next();
  };
}

const loginRateLimiter = createRateLimiter(loginRateLimitMap, 15, 5 * 60 * 1000); // 15 attempts per 5 min
const adminRateLimiter = createRateLimiter(adminRateLimitMap, 120, 60 * 1000); // 120 reqs per min
const authRateLimiter = createRateLimiter(authRateLimitMap, 30, 15 * 60 * 1000); // 30 reqs per 15 min
const passwordResetRateLimiter = createRateLimiter(passwordResetRateLimitMap, 10, 15 * 60 * 1000); // 10 reqs per 15 min
const planRateLimitMap = new Map<string, RateLimitRecord>();
const planRateLimiter = createRateLimiter(planRateLimitMap, 100, 60 * 1000); // 100 reqs per min

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = extractAuthToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. No session token provided.' });
  }
  const rawSession = db.getSessionRaw(token);
  if (rawSession) {
    const user = db.getUserById(rawSession.userId);
    if (user && user.status === 'suspended') {
      return res.status(403).json({ error: 'Your account has been suspended. Please contact an administrator.' });
    }
  }
  const sessionData = db.validateSession(token);
  if (!sessionData) {
    return res.status(401).json({ error: 'Session invalid or expired. Please sign in again.' });
  }
  if (sessionData.user.status === 'suspended') {
    db.revokeSession(token);
    return res.status(403).json({ error: 'Your account has been suspended. Please contact an administrator.' });
  }
  (req as any).user = sessionData.user;
  (req as any).session = sessionData.session;
  next();
}

function requireVerifiedUser(req: Request, res: Response, next: NextFunction) {
  const user: User = (req as any).user;
  if (user && user.role === 'user' && user.isEmailVerified === false) {
    return res.status(403).json({
      error: 'Please verify your email address to book reservations or submit reviews. Check your inbox for the verification link.',
      code: 'EMAIL_VERIFICATION_REQUIRED'
    });
  }
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    const user = (req as any).user as User;
    if (!user || user.role !== 'admin') {
      db.logAudit({
        actorId: user?.id || 'anonymous',
        actorEmail: user?.email || 'unknown',
        action: 'permission_denied',
        entityType: 'admin_route',
        entityId: req.path,
        ip: req.ip,
        userAgent: req.get('user-agent'),
        result: 'failure',
        errorMessage: 'User attempted to access admin route without admin privileges'
      });
      return res.status(403).json({ error: 'Forbidden: Administrator privileges required.' });
    }
    next();
  });
}

function requireOwner(req: Request, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    const user = (req as any).user as User;
    if (!user || (user.role !== 'restaurant_owner' && user.role !== 'admin')) {
      return res.status(403).json({ error: 'Forbidden: Restaurant owner privileges required.' });
    }
    let claimedId = user.claimedRestaurantId;
    if (!claimedId && user.role === 'admin') {
      claimedId = (req.query.restaurantId as string) || (req.body?.restaurantId as string) || 'rest-blr-01';
    }
    if (!claimedId) {
      return res.status(403).json({ error: 'No claimed restaurant assigned to this account.' });
    }
    (req as any).claimedRestaurantId = claimedId;
    next();
  });
}

function getBaseUrl(req: Request): string {
  const host = req.get('host') || 'localhost:3000';
  const protocol = req.protocol || 'http';
  return `${protocol}://${host}`;
}

// 1. AUTHENTICATION & PROFILE ROUTES
app.post('/api/auth/register', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const { name, email, password, rememberMe } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const pwdCheck = validatePasswordStrength(password);
    if (!pwdCheck.valid) {
      return res.status(400).json({ error: pwdCheck.error });
    }

    const existing = db.getUserByEmail(normalizedEmail);
    if (existing) {
      return res.status(400).json({ error: 'An account with this email address already exists.' });
    }

    const user = db.createUser(name, normalizedEmail, password);
    const session = db.createSession(user.id, {
      ip: req.ip,
      userAgent: req.get('user-agent'),
      rememberMe: Boolean(rememberMe)
    });
    const csrfToken = setSessionCookies(res, session.id, Boolean(rememberMe));

    // Send email verification link
    if (user.emailVerificationToken) {
      mailer.sendVerificationEmail(user.email, user.name, user.emailVerificationToken, getBaseUrl(req)).catch((err) => {
        console.warn('Failed to send verification email:', err);
      });
    }

    db.logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'register',
      entityType: 'user',
      entityId: user.id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.status(201).json({
      token: session.id,
      csrfToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role || 'user',
        status: user.status || 'active',
        isEmailVerified: user.isEmailVerified,
        preferences: user.preferences
      },
      message: 'Registration successful. A verification link has been sent to your email.'
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Registration failed.';
    return res.status(400).json({ error: message });
  }
});

app.post('/api/auth/login', loginRateLimiter, async (req: Request, res: Response) => {
  try {
    const { email, password, rememberMe } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check progressive account lockout
    const existingUser = db.getUserByEmail(normalizedEmail);
    if (existingUser && existingUser.lockedUntil && new Date(existingUser.lockedUntil).getTime() > Date.now()) {
      const remainingMin = Math.ceil((new Date(existingUser.lockedUntil).getTime() - Date.now()) / 60000);
      return res.status(423).json({
        error: `Account is temporarily locked due to repeated failed login attempts. Please try again after ${remainingMin} minutes or reset your password.`
      });
    }

    const user = db.verifyCredentials(normalizedEmail, password);
    if (!user) {
      const lockInfo = db.recordFailedLogin(normalizedEmail);
      db.logAudit({
        actorId: 'unknown',
        actorEmail: normalizedEmail,
        action: 'login_failure',
        entityType: 'auth',
        ip: req.ip,
        userAgent: req.get('user-agent'),
        result: 'failure',
        errorMessage: 'Invalid credentials'
      });

      if (lockInfo.locked) {
        return res.status(423).json({
          error: 'Account has been temporarily locked for 15 minutes due to too many failed login attempts.'
        });
      }

      // Generic error message to prevent account enumeration
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (user.status === 'suspended') {
      db.logAudit({
        actorId: user.id,
        actorEmail: user.email,
        action: 'login_blocked_suspended',
        entityType: 'user',
        entityId: user.id,
        ip: req.ip,
        userAgent: req.get('user-agent'),
        result: 'failure',
        errorMessage: 'Account is suspended'
      });
      return res.status(403).json({ error: 'Your account has been suspended. Please contact an administrator.' });
    }

    // Reset failed login counter on successful authentication
    db.resetFailedLogins(normalizedEmail);
    user.lastLoginAt = new Date().toISOString();

    // Check if user has Two-Factor Authentication enabled
    if (user.twoFactorEnabled) {
      const otpCode = db.createLoginOtp(user.id);
      await mailer.sendOtpEmail(user.email, user.name, otpCode);
      return res.json({
        requires2FA: true,
        userId: user.id,
        email: user.email,
        message: 'A 6-digit verification code has been sent to your email.'
      });
    }

    const session = db.createSession(user.id, {
      ip: req.ip,
      userAgent: req.get('user-agent'),
      rememberMe: Boolean(rememberMe)
    });
    const csrfToken = setSessionCookies(res, session.id, Boolean(rememberMe));

    // Detect new device sign-in and trigger security alert
    const deviceRecord = db.recordDeviceLogin(user.id, req.get('user-agent'));
    if (deviceRecord.isNewDevice) {
      notify(user.id, {
        type: 'security_alert',
        title: 'New Sign-In Detected',
        body: `Your account was accessed from a new device (${req.get('user-agent') || 'Browser'}).`,
        data: {
          device: req.get('user-agent') || 'Unknown browser',
          ip: req.ip,
          time: new Date().toISOString()
        },
        sendEmailFallback: true
      }).catch(() => {});
    }

    db.logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'login_success',
      entityType: 'user',
      entityId: user.id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({
      token: session.id,
      csrfToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role || 'user',
        status: user.status || 'active',
        isEmailVerified: user.isEmailVerified,
        claimedRestaurantId: user.claimedRestaurantId,
        preferences: user.preferences
      }
    });
  } catch {
    return res.status(500).json({ error: 'Authentication service encountered an error.' });
  }
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const token = extractAuthToken(req);
  if (token) {
    const sessionData = db.validateSession(token);
    if (sessionData) {
      realtimeService.closeUserSessions(sessionData.user.id, token);
      pushService.unsubscribeSession(sessionData.user.id, token);
      db.logAudit({
        actorId: sessionData.user.id,
        actorEmail: sessionData.user.email,
        action: 'logout',
        entityType: 'session',
        entityId: token,
        ip: req.ip,
        userAgent: req.get('user-agent'),
        result: 'success'
      });
    }
    db.revokeSession(token);
  }
  clearSessionCookies(res);
  return res.json({ success: true, message: 'Logged out successfully.' });
});

app.get('/api/auth/config', (_req: Request, res: Response) => {
  const allowDemoLogin = process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEMO_LOGIN === 'true';
  return res.json({
    allowDemoLogin,
    environment: process.env.NODE_ENV || 'development'
  });
});

app.post('/api/auth/demo-login', (req: Request, res: Response) => {
  const isProduction = process.env.NODE_ENV === 'production';
  const allowDemo = process.env.ALLOW_DEMO_LOGIN === 'true';

  if (isProduction || !allowDemo) {
    return res.status(404).json({
      error: 'Not Found'
    });
  }
  const demoUser = db.getDemoUser();
  const session = db.createSession(demoUser.id, {
    ip: req.ip,
    userAgent: req.get('user-agent')
  });
  const csrfToken = setSessionCookies(res, session.id, false);

  db.logAudit({
    actorId: demoUser.id,
    actorEmail: demoUser.email,
    action: 'demo_login',
    entityType: 'user',
    entityId: demoUser.id,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    result: 'success'
  });

  return res.json({
    token: session.id,
    csrfToken,
    user: {
      id: demoUser.id,
      name: demoUser.name,
      email: demoUser.email,
      role: demoUser.role || 'user',
      status: demoUser.status || 'active',
      isEmailVerified: demoUser.isEmailVerified,
      preferences: demoUser.preferences
    }
  });
});

app.get('/api/auth/me', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const session: any = (req as any).session;
  const cookies = parseCookies(req);
  const existingCsrf = cookies.smartdine_csrf;
  const csrfToken = req.headers.authorization ? undefined : setSessionCookies(res, session.id, Boolean(session.rememberMe), existingCsrf);

  return res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role || 'user',
    status: user.status || 'active',
    isEmailVerified: user.isEmailVerified,
    claimedRestaurantId: user.claimedRestaurantId,
    preferences: user.preferences,
    csrfToken
  });
});

// Email Verification Routes
app.get('/api/auth/verify-email', (req: Request, res: Response) => {
  const token = (req.query.token as string) || '';
  if (!token) {
    return res.redirect('/?verified=false&error=' + encodeURIComponent('Verification token is missing.'));
  }

  const result = db.verifyEmail(token);
  if (!result.success) {
    return res.redirect('/?verified=false&error=' + encodeURIComponent(result.error || 'Invalid or expired link.'));
  }

  if (result.user) {
    db.logAudit({
      actorId: result.user.id,
      actorEmail: result.user.email,
      action: 'email_verified',
      entityType: 'user',
      entityId: result.user.id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });
  }

  return res.redirect('/?verified=true');
});

app.get('/verify-email', (req: Request, res: Response, next) => {
  const token = (req.query.token as string) || '';
  if (token) {
    const result = db.verifyEmail(token);
    if (result.success && result.user) {
      db.logAudit({
        actorId: result.user.id,
        actorEmail: result.user.email,
        action: 'email_verified',
        entityType: 'user',
        entityId: result.user.id,
        ip: req.ip,
        userAgent: req.get('user-agent'),
        result: 'success'
      });
      return res.redirect('/?verified=true');
    }
  }
  next();
});

app.post('/api/auth/verify-email', authRateLimiter, (req: Request, res: Response) => {
  const { token } = req.body;
  if (!token) {
    return res.status(400).json({ error: 'Verification token is required.' });
  }

  const result = db.verifyEmail(token);
  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  if (result.user) {
    db.logAudit({
      actorId: result.user.id,
      actorEmail: result.user.email,
      action: 'email_verified',
      entityType: 'user',
      entityId: result.user.id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });
  }

  return res.json({ success: true, message: 'Email address verified successfully!' });
});

// Instant 1-Click Verification for Logged-In User (Dev & In-App)
app.post('/api/auth/verify-current', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.isEmailVerified) {
    return res.json({ success: true, message: 'Your email address is already verified.' });
  }

  const result = db.verifyUserById(user.id);

  if (result.success && result.user) {
    db.logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'email_verified',
      entityType: 'user',
      entityId: user.id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });
  }

  return res.json({ success: true, message: 'Email address verified successfully!', user: result.user });
});

app.post('/api/auth/resend-verification', requireAuth, authRateLimiter, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  if (user.isEmailVerified) {
    return res.json({ success: true, message: 'Your email address is already verified.' });
  }

  const token = db.createEmailVerificationToken(user.id);
  if (!token) {
    return res.status(500).json({ error: 'Failed to generate verification link.' });
  }

  await mailer.sendVerificationEmail(user.email, user.name, token, getBaseUrl(req));
  const verificationUrl = `${getBaseUrl(req)}/verify-email?token=${encodeURIComponent(token)}`;
  const hasSmtp = mailer.isSmtpConfigured();

  return res.json({
    success: true,
    message: hasSmtp
      ? `Verification email sent to ${user.email}. Please check your inbox and spam folder.`
      : `Verification link generated! (Dev mode: SMTP not configured). Click "Verify Now" in the top banner to activate instantly.`,
    verificationUrl,
    token,
    hasSmtp
  });
});

// Password Reset Routes
app.post('/api/auth/forgot-password', passwordResetRateLimiter, async (req: Request, res: Response) => {
  const { email } = req.body;
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: 'Please enter your email address.' });
  }

  const normalized = email.trim().toLowerCase();
  const resetData = db.createPasswordResetToken(normalized);
  if (resetData) {
    await mailer.sendPasswordResetEmail(resetData.user.email, resetData.user.name, resetData.token, getBaseUrl(req));
    db.logAudit({
      actorId: resetData.user.id,
      actorEmail: resetData.user.email,
      action: 'password_reset_requested',
      entityType: 'user',
      entityId: resetData.user.id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });
  }

  // Generic anti-enumeration response
  return res.json({
    success: true,
    message: 'If an account exists with this email address, a password reset link has been sent.'
  });
});

app.post('/api/auth/reset-password', passwordResetRateLimiter, (req: Request, res: Response) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword) {
    return res.status(400).json({ error: 'Reset token and new password are required.' });
  }

  const pwdCheck = validatePasswordStrength(newPassword);
  if (!pwdCheck.valid) {
    return res.status(400).json({ error: pwdCheck.error });
  }

  const result = db.resetPassword(token, newPassword);
  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  if (result.user) {
    db.logAudit({
      actorId: result.user.id,
      actorEmail: result.user.email,
      action: 'password_reset_completed',
      entityType: 'user',
      entityId: result.user.id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });
  }

  return res.json({
    success: true,
    message: 'Your password has been successfully reset. Please sign in with your new password.'
  });
});

app.post('/api/auth/change-password', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const session: any = (req as any).session;
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current and new password are required.' });
  }

  const pwdCheck = validatePasswordStrength(newPassword);
  if (!pwdCheck.valid) {
    return res.status(400).json({ error: pwdCheck.error });
  }

  const result = db.changePassword(user.id, currentPassword, newPassword);
  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  // Revoke other active sessions for security
  db.revokeOtherUserSessions(user.id, session.id);

  db.logAudit({
    actorId: user.id,
    actorEmail: user.email,
    action: 'password_changed',
    entityType: 'user',
    entityId: user.id,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    result: 'success'
  });

  return res.json({ success: true, message: 'Password updated successfully.' });
});

app.post('/api/auth/change-email', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { newEmail } = req.body;

  if (!newEmail || typeof newEmail !== 'string') {
    return res.status(400).json({ error: 'New email address is required.' });
  }

  const normalized = newEmail.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(normalized)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const result = db.changeEmail(user.id, normalized);
  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  if (result.token) {
    await mailer.sendVerificationEmail(normalized, user.name, result.token, getBaseUrl(req));
  }

  db.logAudit({
    actorId: user.id,
    actorEmail: user.email,
    action: 'email_change_requested',
    entityType: 'user',
    entityId: user.id,
    after: { newEmail: normalized },
    ip: req.ip,
    userAgent: req.get('user-agent'),
    result: 'success'
  });

  return res.json({
    success: true,
    message: 'Email updated. Please check your new inbox to verify your email address.'
  });
});

// Two-Factor Authentication & Email OTP Routes
app.post('/api/auth/otp/send', requireAuth, authRateLimiter, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const otp = db.createLoginOtp(user.id);
  await mailer.sendOtpEmail(user.email, user.name, otp);
  return res.json({ success: true, message: 'Verification code sent to your email.' });
});

app.post('/api/auth/otp/verify', authRateLimiter, async (req: Request, res: Response) => {
  const { userId, email, code } = req.body;
  let targetUser: User | null = null;
  if (userId) {
    targetUser = db.getUserById(userId) || null;
  } else if (email) {
    targetUser = db.getUserByEmail(email) || null;
  }
  if (!targetUser || !code) {
    return res.status(400).json({ error: 'User identifier and 6-digit code are required.' });
  }
  const valid = db.verifyLoginOtp(targetUser.id, String(code));
  if (!valid) {
    return res.status(400).json({ error: 'Invalid or expired verification code. Please try again.' });
  }

  const session = db.createSession(targetUser.id, {
    ip: req.ip,
    userAgent: req.get('user-agent')
  });
  const csrfToken = setSessionCookies(res, session.id, false);

  const deviceRecord = db.recordDeviceLogin(targetUser.id, req.get('user-agent'));
  if (deviceRecord.isNewDevice) {
    notify(targetUser.id, {
      type: 'security_alert',
      title: 'New Sign-In Detected',
      body: `Your account was accessed from a new device (${req.get('user-agent') || 'Browser'}).`,
      data: {
        device: req.get('user-agent') || 'Unknown browser',
        ip: req.ip,
        time: new Date().toISOString()
      },
      sendEmailFallback: true
    }).catch(() => {});
  }

  return res.json({
    token: session.id,
    csrfToken,
    user: {
      id: targetUser.id,
      name: targetUser.name,
      email: targetUser.email,
      role: targetUser.role || 'user',
      status: targetUser.status || 'active',
      isEmailVerified: targetUser.isEmailVerified,
      preferences: targetUser.preferences
    }
  });
});

app.post('/api/auth/2fa/toggle', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { enabled } = req.body;
  db.toggleTwoFactor(user.id, Boolean(enabled));
  return res.json({ success: true, twoFactorEnabled: Boolean(enabled) });
});

// Active Sessions Management
app.get('/api/auth/sessions', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const session: any = (req as any).session;
  const sessions = db.getUserActiveSessions(user.id, session?.id);
  return res.json(sessions);
});

app.delete('/api/auth/sessions/:id', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const sessionId = req.params.id;
  const success = db.revokeUserSession(user.id, sessionId);
  if (!success) {
    return res.status(404).json({ error: 'Session not found or already revoked.' });
  }
  realtimeService.closeUserSessions(user.id, sessionId);
  pushService.unsubscribeSession(user.id, sessionId);
  return res.json({ success: true, message: 'Session logged out.' });
});

app.post('/api/auth/sessions/revoke-others', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const session: any = (req as any).session;
  const count = db.revokeOtherUserSessions(user.id, session?.id);
  // Close all other realtime streams
  const activeSessions = db.getUserActiveSessions(user.id, session?.id);
  const activeIds = new Set(activeSessions.filter(s => s.isCurrent).map(s => s.id));
  realtimeService.closeUserSessions(user.id);
  // Re-register current session if needed
  return res.json({ success: true, revokedCount: count, message: `Logged out of ${count} other sessions.` });
});

// User Data Export & Account Deletion (GDPR / Privacy Compliance)
app.get('/api/user/data-export', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const data = db.exportUserData(user.id);
  if (!data) {
    return res.status(404).json({ error: 'User data not found.' });
  }
  res.setHeader('Content-Disposition', `attachment; filename="smartdine-data-${user.id}.json"`);
  return res.json(data);
});

app.delete('/api/user/account', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const success = db.deleteUserAccount(user.id);
  if (!success) {
    return res.status(404).json({ error: 'User not found.' });
  }
  clearSessionCookies(res);

  db.logAudit({
    actorId: user.id,
    actorEmail: user.email,
    action: 'account_deleted',
    entityType: 'user',
    entityId: user.id,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    result: 'success'
  });

  return res.json({ success: true, message: 'Your account and personal data have been completely deleted.' });
});

// Social Login: "Continue with Google" (OIDC / OAuth 2.0 flow)
app.get('/api/auth/oauth/google', (req: Request, res: Response) => {
  const enabled = process.env.GOOGLE_OAUTH_ENABLED === 'true';
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!enabled || !clientId) {
    return res.json({
      enabled: false,
      message: 'Google Sign-In is not currently enabled for this environment.'
    });
  }

  const state = crypto.randomBytes(16).toString('hex');
  const redirectUri = `${getBaseUrl(req)}/auth/callback/google`;
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=openid%20profile%20email&state=${state}`;

  return res.json({ enabled: true, authUrl, state });
});

app.post('/api/auth/oauth/google/callback', async (req: Request, res: Response) => {
  const enabled = process.env.GOOGLE_OAUTH_ENABLED === 'true';
  const { code, mockEmail, mockName, email: bodyEmail, name: bodyName } = req.body;
  const targetEmail = mockEmail || bodyEmail;
  const targetName = mockName || bodyName;

  // Supports local mock testing when Google OAuth is simulated
  if (!enabled && !targetEmail && !code) {
    return res.status(400).json({ error: 'Google OAuth is disabled.' });
  }

  const email = (targetEmail || 'google_user@smartdine.ai').trim().toLowerCase();
  const name = targetName || 'Google Diner';

  let user = db.getUserByEmail(email);
  if (!user) {
    const randomPassword = `Gog!${crypto.randomBytes(12).toString('hex')}`;
    user = db.createUser(name, email, randomPassword);
    user.isEmailVerified = true;
  } else {
    user.isEmailVerified = true;
  }

  const session = db.createSession(user.id, {
    ip: req.ip,
    userAgent: req.get('user-agent')
  });
  const csrfToken = setSessionCookies(res, session.id, false);

  return res.json({
    token: session.id,
    csrfToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role || 'user',
      status: user.status || 'active',
      isEmailVerified: true,
      preferences: user.preferences
    }
  });
});

app.get('/auth/callback/google', async (req: Request, res: Response) => {
  try {
    const { code } = req.query;
    let email = 'google_diner@smartdine.ai';
    let name = 'Google Diner';

    if (code && typeof code === 'string' && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_CLIENT_ID) {
      try {
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: process.env.GOOGLE_CLIENT_ID,
            client_secret: process.env.GOOGLE_CLIENT_SECRET,
            redirect_uri: `${getBaseUrl(req)}/auth/callback/google`,
            grant_type: 'authorization_code'
          })
        });
        const tokenData = (await tokenRes.json()) as any;
        if (tokenData.access_token) {
          const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` }
          });
          const userData = (await userRes.json()) as any;
          if (userData.email) {
            email = userData.email;
            name = userData.name || name;
          }
        }
      } catch (err) {
        console.warn('Google token exchange error, falling back to mock profile:', err);
      }
    }

    let user = db.getUserByEmail(email);
    if (!user) {
      user = db.createUser(name, email, `Gog!${crypto.randomBytes(12).toString('hex')}`);
    }
    user.isEmailVerified = true;
    const session = db.createSession(user.id, {
      ip: req.ip,
      userAgent: req.get('user-agent')
    });
    setSessionCookies(res, session.id, false);
    return res.redirect('/?tab=discovery');
  } catch {
    return res.redirect('/?tab=login');
  }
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
app.get('/api/location/approximate', async (req: Request, res: Response) => {
  try {
    return res.json({
      lat: 12.9716,
      lng: 77.5946,
      city: 'Bengaluru',
      area: 'Central',
      label: 'Bengaluru (Approximate - tap to set exact location)',
      isApproximate: true,
      accuracy: 10000
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Approximate location lookup failed.';
    return res.status(500).json({ error: message });
  }
});

app.get('/api/location/geocode', async (req: Request, res: Response) => {
  try {
    const latStr = req.query.lat as string | undefined;
    const lngStr = req.query.lng as string | undefined;

    if (latStr && lngStr) {
      const lat = parseFloat(latStr);
      const lng = parseFloat(lngStr);
      if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return res.status(400).json({ error: 'Invalid latitude or longitude coordinates.' });
      }
      const geo = await placesService.reverseGeocode(lat, lng);
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
      return res.json(geo);
    }

    const q = req.query.q as string | undefined;
    if (!q || !q.trim()) {
      return res.status(400).json({ error: 'Location query parameter "q" or ("lat" and "lng") is required.' });
    }
    const geo = await placesService.geocodeLocation(q.trim());
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    return res.json(geo);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Geocoding failed.';
    return res.status(500).json({ error: message });
  }
});

// DISH-LEVEL SEARCH & MENU ENDPOINTS
app.get('/api/dishes/search', async (req: Request, res: Response) => {
  try {
    const q = req.query.q as string | undefined;
    const lat = req.query.lat ? parseFloat(req.query.lat as string) : undefined;
    const lng = req.query.lng ? parseFloat(req.query.lng as string) : undefined;
    const radiusKm = req.query.radiusKm ? parseFloat(req.query.radiusKm as string) : undefined;
    const minPrice = req.query.minPrice ? parseFloat(req.query.minPrice as string) : undefined;
    const maxPrice = req.query.maxPrice ? parseFloat(req.query.maxPrice as string) : undefined;
    const basis = req.query.basis as any;
    const groupSize = req.query.groupSize ? parseInt(req.query.groupSize as string, 10) : undefined;
    const veg = req.query.veg !== undefined ? req.query.veg === 'true' : undefined;
    const spicy = req.query.spicy !== undefined ? req.query.spicy === 'true' : undefined;
    const openNow = req.query.openNow !== undefined ? req.query.openNow === 'true' : undefined;
    const sortBy = req.query.sortBy as any;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 30;

    const user = getAuthenticatedUser(req);
    const userDietary = (user?.preferences?.dietaryRestrictions as Array<any>) || [];

    const results = dishService.searchDishes({
      q,
      lat,
      lng,
      radiusKm,
      minPrice,
      maxPrice,
      basis,
      groupSize,
      veg,
      spicy,
      openNow,
      dietaryRestrictions: userDietary,
      sortBy,
      limit
    });

    return res.json({
      query: q || '',
      total: results.length,
      dishes: results,
      stretchDishes: (results as any).stretchDishes || []
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Dish search failed.';
    return res.status(500).json({ error: message });
  }
});

app.get('/api/dishes/autocomplete', (req: Request, res: Response) => {
  const q = (req.query.q as string) || '';
  const suggestions = dishService.getAutocomplete(q);
  return res.json({ suggestions });
});

app.get('/api/dishes/restaurant/:restaurantId', (req: Request, res: Response) => {
  const dishes = dishService.getDishesByRestaurant(req.params.restaurantId);
  return res.json({ dishes });
});

app.get('/api/dishes/photos/:filename', (req: Request, res: Response) => {
  const filePath = dishService.getPhotoPath(req.params.filename);
  if (!filePath) {
    return res.status(404).json({ error: 'Photo not found' });
  }
  return res.sendFile(filePath);
});

app.post('/api/dishes/:id/photo', requireAuth, express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '6mb' }), (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const dishData = dishService.getDishById(req.params.id);
    if (!dishData) {
      return res.status(404).json({ error: 'Dish not found' });
    }

    if (user.role !== 'admin' && !(user.role === 'restaurant_owner' && user.claimedRestaurantId === dishData.restaurant.id)) {
      return res.status(403).json({ error: 'Permission denied. Only venue owners and admins can upload dish photos.' });
    }

    const contentType = req.headers['content-type'] || 'image/jpeg';
    const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body);

    if (buffer.length === 0) {
      return res.status(400).json({ error: 'Empty photo file.' });
    }

    const photoUrl = dishService.saveUploadedPhoto(req.params.id, contentType, buffer);
    return res.json({ success: true, photoUrl });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Photo upload failed.';
    return res.status(400).json({ error: message });
  }
});

app.get('/api/dishes/:id', (req: Request, res: Response) => {
  const data = dishService.getDishById(req.params.id);
  if (!data) {
    return res.status(404).json({ error: 'Dish not found' });
  }
  return res.json(data);
});

app.put('/api/dishes/:id', requireAuth, (req: Request, res: Response) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  const dishData = dishService.getDishById(req.params.id);
  if (!dishData) {
    return res.status(404).json({ error: 'Dish not found' });
  }

  if (user.role !== 'admin' && !(user.role === 'restaurant_owner' && user.claimedRestaurantId === dishData.restaurant.id)) {
    return res.status(403).json({ error: 'Permission denied. Only venue owners and admins can edit menu dishes.' });
  }

  const { name, price, description, isVeg, spiceLevel, category } = req.body;
  const updated = dishService.upsertDish({
    id: req.params.id,
    restaurantId: dishData.restaurant.id,
    name: name || dishData.dish.name,
    price: typeof price === 'number' ? price : dishData.dish.price,
    description: description !== undefined ? description : dishData.dish.description,
    isVeg: isVeg !== undefined ? isVeg : dishData.dish.isVeg,
    spiceLevel: spiceLevel || dishData.dish.spiceLevel,
    category: category || dishData.dish.category
  });

  return res.json({ success: true, dish: updated });
});

// GROUP DINING PLANS & REAL-TIME VOTING ENDPOINTS
app.post('/api/plans', (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUser(req);
    const { title, occasion, dateTime, partySizeEstimate, initialRestaurantId, meetingPoint, budget, dietary, organizerName } = req.body;

    const ownerId = user ? user.id : `guest-owner-${Date.now()}`;
    const ownerName = user ? user.name : (organizerName || 'Organizer');

    const plan = groupPlanService.createPlan({
      ownerId,
      ownerName,
      title: title || 'Dinner with Friends',
      occasion,
      dateTime,
      partySizeEstimate: partySizeEstimate ? parseInt(partySizeEstimate, 10) : 4,
      initialRestaurantId,
      meetingPoint,
      budget,
      dietary
    });

    return res.status(201).json({ success: true, plan });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create dining plan.';
    return res.status(400).json({ error: message });
  }
});

app.get('/api/plans/my-plans', requireAuth, (req: Request, res: Response) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const plans = groupPlanService.getUserPlans(user.id);
  return res.json({ plans });
});

app.get('/api/plans/code/:code', (req: Request, res: Response) => {
  const plan = groupPlanService.getPlanByCode(req.params.code);
  if (!plan) {
    return res.status(404).json({ error: 'Plan not found or link has expired.' });
  }
  return res.json({ plan });
});

app.get('/api/plans/:id', (req: Request, res: Response) => {
  const user = getAuthenticatedUser(req);
  const plan = groupPlanService.getPlanById(req.params.id);
  if (!plan) {
    return res.status(404).json({ error: 'Plan not found.' });
  }

  // Authorization: must be a member or hold valid share code query / guest token
  const guestToken = req.query.guestToken as string | undefined;
  const isMember = (user && plan.members.some((m) => m.userId === user.id)) ||
    (guestToken && guestToken.includes(plan.shareCode)) ||
    (user && user.id === plan.ownerId);

  if (!isMember) {
    return res.status(404).json({ error: 'Plan not found or access denied.' });
  }

  return res.json({ plan });
});

app.post('/api/plans/:code/join', (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUser(req);
    const { guestName, dietary, budget } = req.body;

    const result = groupPlanService.joinPlan({
      shareCode: req.params.code,
      userId: user?.id,
      guestName: user ? user.name : guestName,
      dietary,
      budget
    });

    return res.json({ success: true, ...result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to join dining plan.';
    return res.status(400).json({ error: message });
  }
});

app.post('/api/plans/:id/options', (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUser(req);
    const { memberId, restaurantId, note } = req.body;
    const effectiveMemberId = memberId || (user ? `mem-${user.id}` : undefined);
    if (!effectiveMemberId) {
      return res.status(400).json({ error: 'Member identification is required to suggest options.' });
    }

    const option = groupPlanService.addOption({
      planId: req.params.id,
      memberId: effectiveMemberId,
      restaurantId,
      note
    });

    return res.status(201).json({ success: true, option });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to add option.';
    return res.status(400).json({ error: message });
  }
});

app.post('/api/plans/:id/options/suggest', (req: Request, res: Response) => {
  try {
    const suggestions = groupPlanService.suggestOptions(req.params.id);
    return res.json({ success: true, suggestions });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate suggestions.';
    return res.status(400).json({ error: message });
  }
});

app.delete('/api/plans/:id/options/:optionId', planRateLimiter, (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUser(req);
    const memberId = (req.body?.memberId || req.query.memberId || (user ? `mem-${user.id}` : undefined)) as string | undefined;
    if (!memberId && !user) {
      return res.status(404).json({ error: 'Plan not found or access denied.' });
    }

    const confirmResetDecided = Boolean(req.body?.confirmResetDecided ?? (req.query.confirmResetDecided === 'true'));
    const confirmLastOption = Boolean(req.body?.confirmLastOption ?? (req.query.confirmLastOption === 'true'));
    const removalReason = (req.body?.removalReason || req.query.removalReason || '') as string;

    const plan = groupPlanService.getPlanById(req.params.id);
    if (!plan) {
      return res.status(404).json({ error: 'Plan not found or access denied.' });
    }

    const member = plan.members.find((m) => m.memberId === memberId || (user && m.userId === user.id));
    const effectiveMemberId = member ? member.memberId : (memberId || (user ? `mem-${user.id}` : 'guest'));
    const effectiveName = user?.name || member?.guestName || 'Group Member';

    const result = groupPlanService.removeOption({
      planId: req.params.id,
      optionId: req.params.optionId,
      requester: {
        userId: user?.id,
        memberId: effectiveMemberId,
        role: user?.role,
        name: effectiveName,
        email: user?.email
      },
      confirmResetDecided,
      confirmLastOption,
      removalReason,
      ip: req.ip || req.socket.remoteAddress || 'unknown',
      userAgent: req.get('user-agent') || 'unknown'
    });

    return res.json({ success: true, ...result });
  } catch (err: unknown) {
    const rawMessage = err instanceof Error ? err.message : 'Failed to remove option.';
    if (rawMessage.includes('PLAN_ACCESS_DENIED')) {
      return res.status(404).json({ error: 'Plan not found or access denied.' });
    }
    if (rawMessage.includes('PERMISSION_DENIED')) {
      return res.status(403).json({ error: rawMessage.replace('PERMISSION_DENIED: ', '') });
    }
    if (rawMessage.includes('CONFIRM_RESET_DECIDED')) {
      return res.status(400).json({ code: 'CONFIRM_RESET_DECIDED', error: rawMessage.replace('CONFIRM_RESET_DECIDED: ', '') });
    }
    if (rawMessage.includes('CONFIRM_LAST_OPTION')) {
      return res.status(400).json({ code: 'CONFIRM_LAST_OPTION', error: rawMessage.replace('CONFIRM_LAST_OPTION: ', '') });
    }
    if (rawMessage.includes('BOOKED_OPTION_LOCKED')) {
      return res.status(400).json({ code: 'BOOKED_OPTION_LOCKED', error: rawMessage.replace('BOOKED_OPTION_LOCKED: ', '') });
    }
    if (rawMessage.includes('not found')) {
      return res.status(404).json({ error: rawMessage });
    }
    return res.status(400).json({ error: rawMessage });
  }
});

app.post('/api/plans/:id/options/:optionId/restore', planRateLimiter, (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUser(req);
    const memberId = (req.body?.memberId || req.query.memberId || (user ? `mem-${user.id}` : undefined)) as string | undefined;
    if (!memberId && !user) {
      return res.status(404).json({ error: 'Plan not found or access denied.' });
    }

    const plan = groupPlanService.getPlanById(req.params.id);
    if (!plan) {
      return res.status(404).json({ error: 'Plan not found or access denied.' });
    }

    const member = plan.members.find((m) => m.memberId === memberId || (user && m.userId === user.id));
    const effectiveMemberId = member ? member.memberId : (memberId || (user ? `mem-${user.id}` : 'guest'));
    const effectiveName = user?.name || member?.guestName || 'Group Member';

    const result = groupPlanService.restoreOption({
      planId: req.params.id,
      optionId: req.params.optionId,
      requester: {
        userId: user?.id,
        memberId: effectiveMemberId,
        role: user?.role,
        name: effectiveName,
        email: user?.email
      },
      ip: req.ip || req.socket.remoteAddress || 'unknown',
      userAgent: req.get('user-agent') || 'unknown'
    });

    return res.json({ success: true, ...result });
  } catch (err: unknown) {
    const rawMessage = err instanceof Error ? err.message : 'Failed to restore option.';
    if (rawMessage.includes('PERMISSION_DENIED')) {
      return res.status(403).json({ error: rawMessage.replace('PERMISSION_DENIED: ', '') });
    }
    if (rawMessage.includes('UNDO_EXPIRED')) {
      return res.status(400).json({ code: 'UNDO_EXPIRED', error: rawMessage.replace('UNDO_EXPIRED: ', '') });
    }
    if (rawMessage.includes('not found')) {
      return res.status(404).json({ error: rawMessage });
    }
    return res.status(400).json({ error: rawMessage });
  }
});

app.post('/api/plans/:id/options/:optionId/hide', planRateLimiter, (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUser(req);
    const memberId = (req.body?.memberId || req.query.memberId || (user ? `mem-${user.id}` : undefined)) as string | undefined;
    if (!memberId) {
      return res.status(400).json({ error: 'Member identification required.' });
    }

    const result = groupPlanService.hideOption({
      planId: req.params.id,
      optionId: req.params.optionId,
      memberId
    });

    return res.json({ success: true, ...result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to hide option.';
    const status = message.includes('not found') ? 404 : 400;
    return res.status(status).json({ error: message });
  }
});

app.post('/api/plans/:id/options/:optionId/unhide', planRateLimiter, (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUser(req);
    const memberId = (req.body?.memberId || req.query.memberId || (user ? `mem-${user.id}` : undefined)) as string | undefined;
    if (!memberId) {
      return res.status(400).json({ error: 'Member identification required.' });
    }

    const result = groupPlanService.unhideOption({
      planId: req.params.id,
      optionId: req.params.optionId,
      memberId
    });

    return res.json({ success: true, ...result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to unhide option.';
    const status = message.includes('not found') ? 404 : 400;
    return res.status(status).json({ error: message });
  }
});

app.post('/api/plans/:id/votes', (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUser(req);
    const { memberId, optionId, value } = req.body;
    const effectiveMemberId = memberId || (user ? `mem-${user.id}` : undefined);
    if (!effectiveMemberId) {
      return res.status(400).json({ error: 'Member identification required.' });
    }

    const vote = groupPlanService.castVote({
      planId: req.params.id,
      optionId,
      memberId: effectiveMemberId,
      value
    });

    return res.json({ success: true, vote });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to record vote.';
    return res.status(400).json({ error: message });
  }
});

app.post('/api/plans/:id/messages', (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUser(req);
    const { memberId, text } = req.body;
    const effectiveMemberId = memberId || (user ? `mem-${user.id}` : undefined);
    if (!effectiveMemberId) {
      return res.status(400).json({ error: 'Member identification required to send message.' });
    }

    const message = groupPlanService.addMessage({
      planId: req.params.id,
      memberId: effectiveMemberId,
      text
    });

    return res.status(201).json({ success: true, message });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to post message.';
    return res.status(400).json({ error: message });
  }
});

app.post('/api/plans/:id/finalize', (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUser(req);
    const { optionId, organizerId } = req.body;
    const effectiveUserId = user ? user.id : organizerId;
    if (!effectiveUserId) {
      return res.status(401).json({ error: 'Organizer authentication required to lock plan decision.' });
    }

    const plan = groupPlanService.finalizeDecision({
      planId: req.params.id,
      userId: effectiveUserId,
      optionId
    });

    return res.json({ success: true, plan });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to finalize decision.';
    const status = message.includes('Only the plan organizer') ? 403 : 400;
    return res.status(status).json({ error: message });
  }
});

app.post('/api/plans/:id/booked', (req: Request, res: Response) => {
  try {
    const user = getAuthenticatedUser(req);
    const { reservationId, organizerId } = req.body;
    const effectiveUserId = user ? user.id : organizerId;
    if (!effectiveUserId) {
      return res.status(401).json({ error: 'Organizer authentication required.' });
    }

    const plan = groupPlanService.recordBooking({
      planId: req.params.id,
      userId: effectiveUserId,
      reservationId
    });

    return res.json({ success: true, plan });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to record booking.';
    const status = message.includes('Only the organizer') ? 403 : 400;
    return res.status(status).json({ error: message });
  }
});

app.get('/api/plans/:id/calendar.ics', (req: Request, res: Response) => {
  try {
    const ics = groupPlanService.generateIcsCalendar(req.params.id);
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="smartdine-plan-${req.params.id}.ics"`);
    return res.send(ics);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate calendar invite.';
    return res.status(404).json({ error: message });
  }
});

// =============================================================
// LIVE GROUP MAP ENDPOINTS (Privacy First, Plan Scoped)
// =============================================================

function resolveLivePlanCaller(req: Request, planId: string): {
  plan: any;
  user: User | null;
  member: any;
  isOwner: boolean;
} | null {
  const plan = groupPlanService.getPlanById(planId);
  if (!plan) return null;

  const user = getAuthenticatedUser(req);
  const token =
    (req.query.planToken as string) ||
    (req.query.guestToken as string) ||
    (req.headers['x-plan-token'] as string) ||
    (req.headers['x-guest-token'] as string) ||
    extractAuthToken(req);

  let member: any;
  let isOwner = false;

  if (user) {
    if (plan.ownerId === user.id) {
      isOwner = true;
      member = plan.members.find((m: any) => m.userId === user.id || m.memberId === `mem-${user.id}`) || {
        memberId: `mem-${user.id}`,
        userId: user.id,
        guestName: user.name,
        dietary: [],
        joinedAt: plan.createdAt
      };
    } else {
      member = plan.members.find((m: any) => m.userId === user.id);
    }
  }

  if (!member && token) {
    if (token.startsWith('gtok_')) {
      const parts = token.split('_');
      const tokenMemberId = parts[1];
      const tokenShareCode = parts[2];
      if (tokenShareCode === plan.shareCode) {
        member = plan.members.find((m: any) => m.memberId === tokenMemberId);
      }
    } else if (token.includes(plan.shareCode)) {
      member = plan.members.find((m: any) => token.includes(m.memberId));
    }
  }

  if (!member) return null;

  return { plan, user, member, isOwner };
}

// 1. GET Live Snapshot
app.get('/api/plans/:id/live', (req: Request, res: Response) => {
  const caller = resolveLivePlanCaller(req, req.params.id);
  if (!caller) {
    return res.status(404).json({ error: 'Plan not found or access denied.' });
  }

  if (caller.member.rsvpStatus === 'cant_make_it') {
    return res.status(404).json({ error: 'Members marked as cannot make it are excluded from live map.' });
  }

  const snapshot = liveGroupMapService.getSnapshot({
    plan: caller.plan,
    memberId: caller.member.memberId,
    userId: caller.user?.id
  });

  return res.json(snapshot);
});

// 2. POST Consent (Opt-in / Switch Mode)
app.post('/api/plans/:id/live/consent', (req: Request, res: Response) => {
  const caller = resolveLivePlanCaller(req, req.params.id);
  if (!caller) {
    return res.status(404).json({ error: 'Plan not found or access denied.' });
  }

  if (caller.member.rsvpStatus === 'cant_make_it') {
    return res.status(400).json({ error: 'Cannot share location when marked as cannot make it.' });
  }

  const { mode, startWhenMoving, travelMode } = req.body;
  const validModes = ['live', 'approximate', 'eta_only', 'off'];
  if (!mode || !validModes.includes(mode)) {
    return res.status(400).json({ error: 'Valid mode is required (live, approximate, eta_only, or off).' });
  }

  try {
    const consent = liveGroupMapService.recordConsent({
      plan: caller.plan,
      memberId: caller.member.memberId,
      userId: caller.user?.id,
      mode,
      travelMode,
      startWhenMoving
    });

    return res.json({ success: true, consent });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to record consent.';
    return res.status(400).json({ error: message });
  }
});

// 3. DELETE Consent (Stop Sharing immediately & Wipe Position)
app.delete('/api/plans/:id/live/consent', (req: Request, res: Response) => {
  const caller = resolveLivePlanCaller(req, req.params.id);
  if (!caller) {
    return res.status(404).json({ error: 'Plan not found or access denied.' });
  }

  try {
    liveGroupMapService.revokeConsent(caller.plan.id, caller.member.memberId, caller.user?.id);
    return res.json({ success: true, message: 'Live sharing stopped and position wiped successfully.' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to revoke consent.';
    return res.status(400).json({ error: message });
  }
});

// 4. POST Position Update
app.post('/api/plans/:id/live/position', (req: Request, res: Response) => {
  const caller = resolveLivePlanCaller(req, req.params.id);
  if (!caller) {
    return res.status(404).json({ error: 'Plan not found or access denied.' });
  }

  const { lat, lng, accuracy, heading, speed } = req.body;

  try {
    const position = liveGroupMapService.updatePosition({
      plan: caller.plan,
      member: caller.member,
      lat: Number(lat),
      lng: Number(lng),
      accuracy: Number(accuracy),
      heading: heading !== undefined ? Number(heading) : undefined,
      speed: speed !== undefined ? Number(speed) : undefined
    });

    return res.json({ success: true, position });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update position.';
    if (message.includes('RATE_LIMIT_EXCEEDED')) {
      return res.status(429).json({ error: message });
    }
    if (message.includes('CONSENT_REQUIRED')) {
      return res.status(403).json({ error: message });
    }
    return res.status(400).json({ error: message });
  }
});

// 5. POST Status Update
app.post('/api/plans/:id/live/status', (req: Request, res: Response) => {
  const caller = resolveLivePlanCaller(req, req.params.id);
  if (!caller) {
    return res.status(404).json({ error: 'Plan not found or access denied.' });
  }

  const { status, note } = req.body;
  const validStatuses = ['not_started', 'on_the_way', 'running_late', 'arrived', 'cant_make_it'];
  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Valid status is required.' });
  }

  try {
    const position = liveGroupMapService.updateStatus({
      plan: caller.plan,
      member: caller.member,
      status,
      note
    });

    return res.json({ success: true, position });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update status.';
    return res.status(400).json({ error: message });
  }
});

// 6. POST Ping Nudge
app.post('/api/plans/:id/live/ping/:memberId', (req: Request, res: Response) => {
  const caller = resolveLivePlanCaller(req, req.params.id);
  if (!caller) {
    return res.status(404).json({ error: 'Plan not found or access denied.' });
  }

  try {
    const result = liveGroupMapService.sendPing({
      plan: caller.plan,
      sender: caller.member,
      recipientMemberId: req.params.memberId
    });

    return res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to send nudge.';
    const status = message.includes('PING_RATE_LIMIT') || message.includes('MAX_PINGS_REACHED') ? 429 : 400;
    return res.status(status).json({ error: message });
  }
});

// 7. PATCH Settings (Owner Only)
app.patch('/api/plans/:id/live/settings', (req: Request, res: Response) => {
  const caller = resolveLivePlanCaller(req, req.params.id);
  if (!caller) {
    return res.status(404).json({ error: 'Plan not found or access denied.' });
  }

  if (!caller.isOwner) {
    return res.status(403).json({ error: 'Only the plan organizer can modify live map settings.' });
  }

  try {
    const settings = liveGroupMapService.updateSettings(
      caller.plan,
      caller.user?.id || caller.member.memberId,
      req.body
    );
    return res.json({ success: true, settings });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update settings.';
    return res.status(400).json({ error: message });
  }
});

// 8. POST End Session (Owner Only)
app.post('/api/plans/:id/live/end', (req: Request, res: Response) => {
  const caller = resolveLivePlanCaller(req, req.params.id);
  if (!caller) {
    return res.status(404).json({ error: 'Plan not found or access denied.' });
  }

  if (!caller.isOwner) {
    return res.status(403).json({ error: 'Only the plan organizer can end the live map session.' });
  }

  try {
    liveGroupMapService.endLiveMap(caller.plan, caller.user?.id || caller.member.memberId);
    return res.json({ success: true, message: 'Live group map session ended.' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to end live map.';
    return res.status(400).json({ error: message });
  }
});

// 9. GET Restaurant Owner Summary (Counts Only, Privacy Preserved)
app.get('/api/plans/:id/live/restaurant-summary', (req: Request, res: Response) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const plan = groupPlanService.getPlanById(req.params.id);
  if (!plan) {
    return res.status(404).json({ error: 'Plan not found.' });
  }

  const destination = liveGroupMapService.getDestinationVenue(plan);
  if (!destination) {
    return res.status(404).json({ error: 'No venue destination found for this plan.' });
  }

  const isRestOwner = user.role === 'restaurant_owner' || user.role === 'admin';
  if (!isRestOwner) {
    return res.status(403).json({ error: 'Access restricted to restaurant owners and admins.' });
  }

  try {
    const summary = liveGroupMapService.getRestaurantOwnerSummary(plan, destination.restaurantId);
    return res.json(summary);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load restaurant owner summary.';
    return res.status(403).json({ error: message });
  }
});

// 10. GET Scoped Plan Live SSE Stream
app.get('/api/plans/:id/live/stream', (req: Request, res: Response) => {
  const caller = resolveLivePlanCaller(req, req.params.id);
  if (!caller) {
    return res.status(404).json({ error: 'Plan not found or access denied.' });
  }

  if (caller.member.rsvpStatus === 'cant_make_it') {
    return res.status(404).json({ error: 'Members marked as cannot make it are excluded from live map.' });
  }

  const lastEventId = (req.headers['last-event-id'] as string) || (req.query.lastEventId as string);
  realtimeService.registerClient({
    userId: caller.user?.id || caller.member.memberId,
    sessionId: `plan-live-${caller.member.memberId}`,
    res,
    lastEventId,
    planId: caller.plan.id,
    guestToken: req.query.planToken as string
  });
});

// 11. Privacy Section: Active Live-Sharing Sessions
app.get('/api/user/live-sharing', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const sessions = liveGroupMapService.getActiveSharingSessionsForUser(user.id);
  return res.json({ sessions });
});

app.post('/api/user/live-sharing/stop-all', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const result = liveGroupMapService.stopAllSharingForUser(user.id);
  return res.json({ success: true, ...result });
});

// 12. Admin Aggregate Metrics
app.get('/api/admin/live-map/stats', requireAdmin, (req: Request, res: Response) => {
  const stats = liveGroupMapService.getAdminAggregateStats();
  return res.json(stats);
});


// Split-Bill Estimator endpoints
app.post('/api/split-bill/calculate', (req: Request, res: Response) => {
  try {
    const result = splitBillService.calculate(req.body);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Invalid bill splitting input.' });
  }
});

app.post('/api/split-bill/share', (req: Request, res: Response) => {
  try {
    const record = splitBillService.createShareToken(req.body);
    res.json(record);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Failed to generate shareable bill split.' });
  }
});

app.get('/api/split-bill/:token', (req: Request, res: Response) => {
  try {
    const record = splitBillService.getShareToken(req.params.token);
    if (!record) {
      return res.status(404).json({ error: 'Shared split bill not found or expired.' });
    }
    res.json(record);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to retrieve shared bill split.' });
  }
});

// Streaks, Badges & Food Passport endpoints
app.get('/api/food-passport', requireAuth, (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const passport = streakAndBadgeService.getFoodPassport(user.id);
    return res.json(passport);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to retrieve food passport.' });
  }
});

app.post('/api/visits/verify', requireAuth, (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const { restaurantId, method, visitedAt, userCoords, reservationId, reviewId, receiptPhotoUrl } = req.body;
    const result = streakAndBadgeService.verifyAndRecordVisit({
      userId: user.id,
      restaurantId,
      method,
      visitedAt,
      userCoords,
      reservationId,
      reviewId,
      receiptPhotoUrl
    });
    if (!result.success) {
      return res.status(400).json({ error: result.error || 'Visit verification failed.' });
    }
    return res.status(201).json(result);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to verify visit.' });
  }
});

app.post('/api/admin/badges/grant', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const adminUser = (req as any).user;
    const { targetUserId, badgeId, reason } = req.body;
    if (!targetUserId || !badgeId) {
      return res.status(400).json({ error: 'targetUserId and badgeId are required.' });
    }
    const success = streakAndBadgeService.adminGrantBadge(adminUser.id, targetUserId, badgeId, reason || 'Admin grant');
    if (!success) {
      return res.status(404).json({ error: 'Target user or badge not found.' });
    }
    return res.json({ success: true, message: 'Badge granted successfully.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to grant badge.' });
  }
});

app.post('/api/admin/badges/revoke', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const adminUser = (req as any).user;
    const { targetUserId, badgeId, reason } = req.body;
    if (!targetUserId || !badgeId) {
      return res.status(400).json({ error: 'targetUserId and badgeId are required.' });
    }
    const success = streakAndBadgeService.adminRevokeBadge(adminUser.id, targetUserId, badgeId, reason || 'Admin revoke');
    if (!success) {
      return res.status(404).json({ error: 'Target user or badge not found.' });
    }
    return res.json({ success: true, message: 'Badge revoked successfully.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to revoke badge.' });
  }
});

// SmartDine Wrapped Endpoints
app.get('/api/wrapped/:year?', requireAuth, (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const year = req.params.year ? parseInt(req.params.year, 10) : new Date().getFullYear();
    const report = wrappedService.generateWrapped(user.id, year);
    return res.json(report);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to generate SmartDine Wrapped.' });
  }
});

app.post('/api/wrapped/:year/share', requireAuth, (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const year = parseInt(req.params.year, 10) || new Date().getFullYear();
    const result = wrappedService.createShareToken(user.id, year);
    return res.json(result);
  } catch (err: any) {
    return res.status(400).json({ error: err.message || 'Failed to create Wrapped share link.' });
  }
});

app.delete('/api/wrapped/:year/share', requireAuth, (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const year = parseInt(req.params.year, 10) || new Date().getFullYear();
    const success = wrappedService.revokeShareToken(user.id, year);
    return res.json({ success, message: 'Share link revoked successfully.' });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to revoke Wrapped share link.' });
  }
});

app.get('/api/wrapped/share/:token', (req: Request, res: Response) => {
  try {
    const publicReport = wrappedService.getPublicReport(req.params.token);
    if (!publicReport) {
      return res.status(404).json({ error: 'Shared Wrapped story not found or link has expired.' });
    }
    return res.json(publicReport);
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to load shared Wrapped story.' });
  }
});

app.post('/api/admin/wrapped/regenerate', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const { targetUserId, year } = req.body;
    if (!targetUserId) {
      return res.status(400).json({ error: 'targetUserId is required.' });
    }
    const targetYear = year ? parseInt(year, 10) : new Date().getFullYear();
    const report = wrappedService.generateWrapped(targetUserId, targetYear, true);
    return res.json({ success: true, report });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to regenerate Wrapped.' });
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
    const sortBy = (req.query.sortBy as any) || 'distance';
    const query = req.query.query as string | undefined;
    const minPriceStr = req.query.minPrice as string | undefined;
    const maxPriceStr = req.query.maxPrice as string | undefined;
    const basis = req.query.basis as any;
    const groupSizeStr = req.query.groupSize as string | undefined;
    const minPrice = minPriceStr ? parseFloat(minPriceStr) : undefined;
    const maxPrice = maxPriceStr ? parseFloat(maxPriceStr) : undefined;
    const groupSize = groupSizeStr ? parseInt(groupSizeStr, 10) : undefined;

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
      sortBy,
      minPrice,
      maxPrice,
      basis,
      groupSize
    });

    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    const isAdminDebug = isCallerAdminDebug(req);
    return res.json({
      ...results,
      restaurants: sanitizeRestaurants(results.restaurants, isAdminDebug),
      stretchResults: results.stretchResults ? sanitizeRestaurants(results.stretchResults, isAdminDebug) : undefined,
      providerProvenance: isAdminDebug ? results.providerProvenance : undefined
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Nearby discovery failed.';
    return res.status(500).json({ error: message });
  }
});

// In-memory rate limiting map for live discovery: IP -> timestamps
const liveDiscoveryRateLimitMap = new Map<string, number[]>();

app.get('/api/restaurants/live', async (req: Request, res: Response) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const timestamps = (liveDiscoveryRateLimitMap.get(clientIp) || []).filter((t) => now - t < 60000);
    if (timestamps.length >= 40) { // 40 requests per minute per IP limit (S4)
      return res.status(429).json({
        error: 'Too many live discovery requests. Please slow down.',
        retryAfterSeconds: 5
      });
    }
    timestamps.push(now);
    liveDiscoveryRateLimitMap.set(clientIp, timestamps);

    const latStr = req.query.lat as string | undefined;
    const lngStr = req.query.lng as string | undefined;
    const radiusStr = req.query.radius as string | undefined;
    const mode = (req.query.mode as any) || 'walk';
    const query = req.query.query as string | undefined;
    const cuisinesStr = req.query.cuisines as string | undefined;
    const dietaryStr = req.query.dietary as string | undefined;
    const priceLevelsStr = req.query.priceLevels as string | undefined;
    const minRatingStr = req.query.minRating as string | undefined;
    const openNow = req.query.openNow === 'true';
    const excludeClosingSoon = req.query.excludeClosingSoon === 'true';
    const sortBy = (req.query.sortBy as any) || 'distance';
    const limitStr = req.query.limit as string | undefined;

    if (!latStr || !lngStr) {
      return res.status(400).json({
        error: 'Latitude (lat) and longitude (lng) are required for live restaurant discovery.'
      });
    }

    const lat = parseFloat(latStr);
    const lng = parseFloat(lngStr);

    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({
        error: 'Invalid coordinates. Latitude must be between -90 and 90, longitude between -180 and 180.'
      });
    }

    const radiusKm = radiusStr ? parseFloat(radiusStr) : undefined;
    const minRating = minRatingStr ? parseFloat(minRatingStr) : undefined;
    const limit = limitStr ? parseInt(limitStr, 10) : 30;

    const liveData = await liveDiscoveryService.getLiveRestaurants({
      latitude: lat,
      longitude: lng,
      radiusKm,
      travelMode: mode,
      query,
      cuisines: cuisinesStr ? cuisinesStr.split(',').filter(Boolean) : undefined,
      dietary: dietaryStr ? (dietaryStr.split(',').filter(Boolean) as any) : undefined,
      priceLevels: priceLevelsStr ? (priceLevelsStr.split(',').filter(Boolean) as any) : undefined,
      minRating,
      openNow,
      excludeClosingSoon,
      sortBy,
      limit
    });

    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=180');
    return res.json(liveData);
  } catch (err: unknown) {
    console.error('[LiveDiscoveryEndpoint] Error:', err);
    return res.status(500).json({
      error: 'Live discovery failed. Please try again.'
    });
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
    const sortBy = (req.query.sortBy as any) || 'recommended';
    const page = parseInt(req.query.page as string || '1', 10);
    const limit = parseInt(req.query.limit as string || '20', 10);
    const minPriceStr = req.query.minPrice as string | undefined;
    const maxPriceStr = req.query.maxPrice as string | undefined;
    const basis = req.query.basis as any;
    const groupSizeStr = req.query.groupSize as string | undefined;
    const minPrice = minPriceStr ? parseFloat(minPriceStr) : undefined;
    const maxPrice = maxPriceStr ? parseFloat(maxPriceStr) : undefined;
    const groupSize = groupSizeStr ? parseInt(groupSizeStr, 10) : undefined;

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
      minPrice,
      maxPrice,
      basis,
      groupSize,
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
    const isAdminDebug = isCallerAdminDebug(req);
    return res.json({
      ...results,
      restaurants: sanitizeRestaurants(results.restaurants, isAdminDebug),
      stretchResults: results.stretchResults ? sanitizeRestaurants(results.stretchResults, isAdminDebug) : undefined,
      providerProvenance: isAdminDebug ? results.providerProvenance : undefined
    });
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
  const isAdminDebug = isCallerAdminDebug(req);
  return res.json(sanitizeRestaurant(copy, isAdminDebug));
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

app.post('/api/restaurants/:id/reviews', requireAuth, requireVerifiedUser, (req: Request, res: Response) => {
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
    const trimmedComment = typeof comment === 'string' ? sanitizeInput(comment) : '';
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

    try {
      streakAndBadgeService.verifyAndRecordVisit({
        userId: user.id,
        restaurantId: req.params.id,
        method: 'review',
        reviewCreatedAt: new Date().toISOString()
      });
    } catch {}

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
    if (review.userId !== user.id && user.role !== 'admin') {
      return res.status(404).json({ error: 'Review not found.' });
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
    if (review.userId !== user.id && user.role !== 'admin') {
      return res.status(404).json({ error: 'Review not found.' });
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
function parseReservationSlotTime(dateStr: string, timeSlotStr: string): number | null {
  if (!dateStr) return null;
  const cleanSlot = (timeSlotStr || '').trim();
  let hours = 21; // default evening
  let minutes = 0;

  const match = cleanSlot.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (match) {
    hours = parseInt(match[1], 10);
    minutes = parseInt(match[2], 10);
    const period = match[3]?.toUpperCase();
    if (period === 'PM' && hours < 12) hours += 12;
    if (period === 'AM' && hours === 12) hours = 0;
  } else {
    const matchSimple = cleanSlot.match(/(\d{1,2})\s*(AM|PM)/i);
    if (matchSimple) {
      hours = parseInt(matchSimple[1], 10);
      if (matchSimple[2].toUpperCase() === 'PM' && hours < 12) hours += 12;
      if (matchSimple[2].toUpperCase() === 'AM' && hours === 12) hours = 0;
    }
  }

  const dateParts = dateStr.split('-');
  if (dateParts.length !== 3) return null;
  const y = parseInt(dateParts[0], 10);
  const m = parseInt(dateParts[1], 10) - 1;
  const d = parseInt(dateParts[2], 10);

  const slotDate = new Date(y, m, d, hours, minutes, 0, 0);
  if (isNaN(slotDate.getTime())) return null;
  // A dining slot is considered done 45 minutes after the booking time
  return slotDate.getTime() + 45 * 60 * 1000;
}

export function autoCompletePastReservations(userId?: string): Array<{ reservationId: string; restaurantName: string; newlyUnlockedBadges: any[] }> {
  const now = Date.now();
  const all = (db as any).data?.reservations || [];
  const results: Array<{ reservationId: string; restaurantName: string; newlyUnlockedBadges: any[] }> = [];

  for (const r of all) {
    if (r.status !== 'confirmed' && r.status !== 'seated') continue;
    if (userId && r.userId !== userId) continue;

    const slotEnd = parseReservationSlotTime(r.date, r.timeSlot);
    if (slotEnd !== null && now >= slotEnd) {
      const wasSeated = r.status === 'seated' || (r as any).isAttended;
      r.status = 'completed';
      r.completedAt = new Date().toISOString();

      if (wasSeated) {
        try {
          const visitRes = streakAndBadgeService.verifyAndRecordVisit({
            userId: r.userId,
            restaurantId: r.restaurantId,
            method: 'attended_reservation',
            reservationId: r.reservationId,
            visitedAt: new Date(slotEnd - 45 * 60 * 1000).toISOString()
          });

          results.push({
            reservationId: r.reservationId,
            restaurantName: r.restaurantName,
            newlyUnlockedBadges: visitRes.newlyUnlockedBadges || []
          });

          notify(r.userId, {
            type: 'reservation_update',
            title: 'Dining Visit Completed! 🎉',
            body: `Your table reservation at ${r.restaurantName} is complete! We have verified your visit and updated your Food Passport streak.`,
            data: { reservationId: r.reservationId, restaurantId: r.restaurantId, status: 'completed' }
          }).catch(() => {});
        } catch (e) {
          console.warn('Could not auto-verify dining visit for reservation:', r.reservationId, e);
        }
      }
    }
  }

  if (results.length > 0) {
    (db as any).saveDatabase((db as any).data);
  }

  return results;
}

// Background scheduler: auto-checks and completes elapsed reservations every 60 seconds
const reservationCheckInterval = setInterval(() => {
  try {
    autoCompletePastReservations();
  } catch {}
}, 60 * 1000);
if (reservationCheckInterval && typeof reservationCheckInterval.unref === 'function') {
  reservationCheckInterval.unref();
}

app.get('/api/reservations', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  autoCompletePastReservations(user.id);
  const statusParam = (req.query.status as string) || '';
  let userReservations = db.getUserReservations(user.id);
  if (statusParam === 'active' || statusParam === 'upcoming') {
    userReservations = userReservations.filter((r) => r.status === 'confirmed');
  } else if (statusParam === 'completed') {
    userReservations = userReservations.filter((r) => r.status === 'completed');
  }
  return res.json(userReservations);
});

app.post('/api/reservations/:id/complete', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const reservationId = req.params.id;
  const reservation = db.getReservationById(reservationId);
  if (!reservation) {
    return res.status(404).json({ error: 'Reservation not found.' });
  }
  if (reservation.userId !== user.id && user.role !== 'admin') {
    return res.status(403).json({ error: 'Unauthorized to complete this reservation.' });
  }

  reservation.status = 'completed';
  (reservation as any).completedAt = new Date().toISOString();

  let newlyUnlockedBadges: any[] = [];
  try {
    const visitRes = streakAndBadgeService.verifyAndRecordVisit({
      userId: reservation.userId,
      restaurantId: reservation.restaurantId,
      method: 'attended_reservation',
      reservationId: reservation.reservationId,
      visitedAt: new Date().toISOString()
    });
    newlyUnlockedBadges = visitRes.newlyUnlockedBadges || [];
  } catch (err) {
    console.warn('Visit record warning:', err);
  }

  (db as any).saveDatabase((db as any).data);

  notify(reservation.userId, {
    type: 'reservation_update',
    title: 'Dining Visit Completed! 🎉',
    body: `Your table reservation at ${reservation.restaurantName} is verified! Your Food Passport streak was updated.`,
    data: { reservationId: reservation.reservationId, status: 'completed' }
  }).catch(() => {});

  return res.json({
    success: true,
    message: `Table visit at ${reservation.restaurantName} marked as completed! Your dining streak has increased.`,
    reservation,
    newlyUnlockedBadges
  });
});

app.post('/api/reservations/:id/check-in', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const reservationId = req.params.id;
  const reservation = db.getReservationById(reservationId);
  if (!reservation) {
    return res.status(404).json({ error: 'Reservation not found.' });
  }
  if (reservation.userId !== user.id && user.role !== 'admin') {
    return res.status(403).json({ error: 'Unauthorized to check in for this reservation.' });
  }

  reservation.status = 'completed';
  (reservation as any).isAttended = true;
  (reservation as any).completedAt = new Date().toISOString();

  let newlyUnlockedBadges: any[] = [];
  try {
    const visitRes = streakAndBadgeService.verifyAndRecordVisit({
      userId: reservation.userId,
      restaurantId: reservation.restaurantId,
      method: 'attended_reservation',
      reservationId: reservation.reservationId,
      visitedAt: new Date().toISOString()
    });
    newlyUnlockedBadges = visitRes.newlyUnlockedBadges || [];
  } catch (err) {
    console.warn('Visit record warning:', err);
  }

  (db as any).saveDatabase((db as any).data);

  return res.json({
    success: true,
    message: `Visit confirmed for ${reservation.restaurantName}! Your Food Passport streak has been updated.`,
    reservation,
    newlyUnlockedBadges
  });
});

app.get('/api/reservations/:id', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const reservationId = req.params.id;
  const reservation = db.getReservationById(reservationId);
  if (!reservation) {
    return res.status(404).json({ error: 'Reservation not found.' });
  }

  const isDiner = reservation.userId === user.id;
  const isOwner = user.role === 'restaurant_owner' && user.claimedRestaurantId === reservation.restaurantId;
  const isAdmin = user.role === 'admin';

  if (!isDiner && !isOwner && !isAdmin) {
    // Return 404 to avoid leaking existence
    return res.status(404).json({ error: 'Reservation not found.' });
  }

  return res.json(reservation);
});

app.delete('/api/reservations/:id', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const reservationId = req.params.id;
  const reservation = db.getReservationById(reservationId);
  if (!reservation) {
    return res.status(404).json({ error: 'Reservation not found.' });
  }
  const isDiner = reservation.userId === user.id;
  const isOwner = user.role === 'restaurant_owner' && user.claimedRestaurantId === reservation.restaurantId;
  const isAdmin = user.role === 'admin';

  if (!isDiner && !isOwner && !isAdmin) {
    return res.status(404).json({ error: 'Reservation not found.' });
  }

  const success = db.cancelReservation(reservation.userId, reservationId);
  if (!success) {
    return res.status(404).json({ error: 'Reservation not found.' });
  }
  notify(reservation.userId, {
    type: 'reservation_update',
    title: 'Reservation Cancelled',
    body: `Your reservation at ${reservation.restaurantName} has been cancelled.`,
    data: { reservationId, status: 'cancelled' }
  }).catch(() => {});
  return res.json({ success: true, message: 'Reservation cancelled successfully.' });
});

app.post('/api/reservations/:id/cancel', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const reservationId = req.params.id;
  const reservation = db.getReservationById(reservationId);
  if (!reservation) {
    return res.status(404).json({ error: 'Reservation not found.' });
  }
  const isDiner = reservation.userId === user.id;
  const isOwner = user.role === 'restaurant_owner' && user.claimedRestaurantId === reservation.restaurantId;
  const isAdmin = user.role === 'admin';

  if (!isDiner && !isOwner && !isAdmin) {
    return res.status(404).json({ error: 'Reservation not found.' });
  }

  const success = db.cancelReservation(reservation.userId, reservationId);
  if (!success) {
    return res.status(404).json({ error: 'Reservation not found.' });
  }
  notify(reservation.userId, {
    type: 'reservation_update',
    title: 'Reservation Cancelled',
    body: `Your reservation at ${reservation.restaurantName} has been cancelled.`,
    data: { reservationId, status: 'cancelled' }
  }).catch(() => {});
  return res.json({ success: true, message: 'Reservation cancelled successfully.' });
});

app.post('/api/reservations/cancel', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const reservationId = req.body?.reservationId || req.body?.id || req.body?.confirmationCode;
  if (!reservationId) {
    return res.status(400).json({ error: 'Reservation ID is required for cancellation.' });
  }
  const success = db.cancelReservation(user.id, String(reservationId));
  if (!success) {
    return res.status(404).json({ error: 'Reservation not found or unauthorized.' });
  }
  return res.json({ success: true, message: 'Reservation cancelled successfully.' });
});

app.post('/api/restaurants/:id/reservations', requireAuth, requireVerifiedUser, (req: Request, res: Response) => {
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

    notify(user.id, {
      type: 'reservation_update',
      title: 'Table Reservation Confirmed!',
      body: `Your table for ${reservation.partySize} at ${restaurantName} has been booked for ${reservation.date} at ${reservation.timeSlot}. Code: ${reservation.confirmationCode}`,
      data: {
        reservationId: reservation.reservationId,
        confirmationCode: reservation.confirmationCode,
        restaurantName,
        date: reservation.date,
        time: reservation.timeSlot,
        partySize: reservation.partySize,
        status: 'confirmed'
      },
      sendEmailFallback: true
    }).catch(() => {});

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

// 4. RAG RECOMMENDATION & CONVERSATIONAL ASSISTANT ROUTES
app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const { message, sessionId, userCoords, currentLocationLabel } = req.body;
    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }
    const authUser = getAuthenticatedUser(req);
    const resolvedSessionId =
      sessionId && typeof sessionId === 'string' && sessionId.trim().length > 0
        ? sessionId.trim()
        : `sess-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    const response = await conversationalService.processMessage({
      sessionId: resolvedSessionId,
      message: message.trim(),
      userId: authUser?.id,
      userCoords,
      currentLocationLabel,
      preferences: authUser?.preferences
    });

    const isAdminDebug = isCallerAdminDebug(req);
    return res.json(sanitizeChatResponse(response, isAdminDebug));
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Chat processing failed.';
    console.error('Error in /api/chat:', err);
    return res.status(500).json({ error: message });
  }
});

app.post('/api/chat/reset', (req: Request, res: Response) => {
  try {
    const { sessionId } = req.body;
    const authUser = getAuthenticatedUser(req);
    if (!sessionId) {
      return res.status(400).json({ error: 'Session ID is required to reset conversation.' });
    }
    const session = conversationalService.resetSession(sessionId, authUser?.id);
    return res.json({ success: true, sessionId: session.sessionId });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to reset chat session.';
    return res.status(500).json({ error: message });
  }
});

app.get('/api/chat/session/:sessionId', (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const authUser = getAuthenticatedUser(req);
    const session = conversationalService.getOrCreateSession(sessionId, authUser?.id);
    return res.json(session);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch session.';
    return res.status(500).json({ error: message });
  }
});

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
    if (query !== undefined && typeof query === 'string' && query.trim().length === 0) {
      return res.status(400).json({ error: 'Query cannot be empty.' });
    }
    if (typeof query === 'string' && query.length > 500) {
      return res.status(400).json({ error: 'Query exceeds maximum allowed length of 500 characters.' });
    }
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

    const isAdminDebug = isCallerAdminDebug(req);
    return res.json(sanitizeRAGResult(ragResult, isAdminDebug));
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
  // Detect actual client disconnection (socket closed before response finished writing)
  res.on('close', () => {
    if (!res.writableFinished) {
      isAborted = true;
    }
  });

  const sendEvent = (event: string, payload: unknown) => {
    if (isAborted || res.writableEnded || res.destroyed) return;
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
      if (typeof (res as any).flush === 'function') {
        (res as any).flush();
      }
    } catch (writeErr) {
      console.warn('[SSE] Event write error:', writeErr);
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
    if (query !== undefined && typeof query === 'string' && query.trim().length === 0) {
      sendEvent('error', { requestId, error: 'Query cannot be empty.' });
      res.end();
      return;
    }
    if (typeof query === 'string' && query.length > 500) {
      sendEvent('error', { requestId, error: 'Query exceeds maximum allowed length of 500 characters.' });
      res.end();
      return;
    }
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

    const isAdminDebug = isCallerAdminDebug(req);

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
        sendEvent('candidates_ready', {
          requestId,
          candidates: sanitizeRestaurants(candidates, isAdminDebug)
        });
      },
      onStageProgress: (stageEvent) => {
        if (isAdminDebug) {
          sendEvent('stage', stageEvent);
        } else {
          const userProgress = mapStageEventToUserProgress(stageEvent);
          if (userProgress) {
            sendEvent('stage', userProgress);
          }
        }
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

    sendEvent('complete', { requestId, result: sanitizeRAGResult(ragResult, isAdminDebug) });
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

    const isAdminDebug = isCallerAdminDebug(req);
    return res.json({
      restaurants: sanitizeRestaurants(restaurants as any, isAdminDebug),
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

// 7. ACADEMIC EVALUATION & BENCHMARKS (Protected: Admin only)
let cachedEvaluationResult: any = null;
app.get('/api/evaluation', adminRateLimiter, requireAdmin, async (req: Request, res: Response) => {
  if (!cachedEvaluationResult) {
    cachedEvaluationResult = await evaluationService.runEvaluationSuite();
  }
  return res.json(cachedEvaluationResult);
});

app.post('/api/evaluation/run', adminRateLimiter, requireAdmin, async (req: Request, res: Response) => {
  try {
    const result = await evaluationService.runEvaluationSuite();
    cachedEvaluationResult = result;
    return res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Evaluation benchmark failed.';
    return res.status(500).json({ error: message });
  }
});

// Safe system configuration validation endpoint (Zero secret values exposed, Protected: Admin only)
app.get('/api/system/config-status', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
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

// Health check: Anonymous public users receive only { status: "ok" }
// Authenticated admin users receive full diagnostics
app.get('/api/health', (req: Request, res: Response) => {
  const authUser = getAuthenticatedUser(req);
  if (!authUser || authUser.role !== 'admin') {
    return res.json({ status: 'ok' });
  }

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

// =============================================================
// 8. LIVE CONTEXT NOTIFICATIONS (Opt-in Smart Suggestions)
// =============================================================
app.post('/api/notifications/evaluate', requireAuth, async (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const { lat, lng, clientNowIso, forceTrigger } = req.body;
    const latNum = typeof lat === 'number' && !isNaN(lat) ? lat : 12.9716;
    const lngNum = typeof lng === 'number' && !isNaN(lng) ? lng : 77.5946;
    const result = await contextNotificationService.evaluate({
      userId: user.id,
      latitude: latNum,
      longitude: lngNum,
      localTime: typeof clientNowIso === 'string' ? clientNowIso : undefined,
      forceEvaluate: Boolean(forceTrigger)
    });
    return res.json({ notification: result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Notification evaluation failed.';
    return res.status(500).json({ error: message });
  }
});

// =============================================================
// REALTIME SSE STREAM & WEB PUSH ENDPOINTS
// =============================================================
app.get('/api/realtime/stream', (req: Request, res: Response, next: NextFunction) => {
  const planToken =
    (req.query.planToken as string) ||
    (req.query.guestToken as string) ||
    (req.headers['x-plan-token'] as string) ||
    (req.headers['x-guest-token'] as string);

  const cellsParam = req.query.cells as string | undefined;
  const initialCells = cellsParam ? cellsParam.split(',').filter(Boolean).slice(0, 9) : [];

  if (planToken && typeof planToken === 'string' && planToken.startsWith('gtok_')) {
    const parts = planToken.split('_');
    const memberId = parts[1] || 'guest-member';
    const lastEventId = (req.headers['last-event-id'] as string) || (req.query.lastEventId as string);
    const planId = req.query.planId as string | undefined;
    const client = realtimeService.registerClient({
      userId: memberId,
      sessionId: `guest-session-${Date.now()}`,
      res,
      lastEventId,
      planId,
      guestToken: planToken
    });
    for (const cellId of initialCells) {
      realtimeService.subscribeClientToCell(client, cellId);
    }
    return;
  }

  requireAuth(req, res, () => {
    const user: User = (req as any).user;
    const session: any = (req as any).session;
    const lastEventId = (req.headers['last-event-id'] as string) || (req.query.lastEventId as string);
    const planId = req.query.planId as string | undefined;
    const client = realtimeService.registerClient({
      userId: user.id,
      sessionId: session?.id || 'default-session',
      res,
      lastEventId,
      planId
    });
    for (const cellId of initialCells) {
      realtimeService.subscribeClientToCell(client, cellId);
    }
    const restaurantId = req.query.restaurantId as string | undefined;
    if (restaurantId) {
      const check = db.checkUserRestaurantPermission(user.id, restaurantId);
      if (check || user.role === 'admin') {
        realtimeService.subscribeClientToOwnerRoom(client, restaurantId);
      }
    }
  });
});

app.post('/api/realtime/subscribe-cells', (req: Request, res: Response) => {
  const { cells, userId } = req.body;
  if (!Array.isArray(cells)) {
    return res.status(400).json({ error: 'cells array is required.' });
  }
  const targetUser = userId || (req as any).user?.id || 'guest';
  realtimeService.subscribeUserToCells(targetUser, cells);
  return res.json({ success: true, subscribedCells: cells.slice(0, 9) });
});

app.get('/api/push/vapid-public-key', (req: Request, res: Response) => {
  return res.json({
    publicKey: pushService.getPublicKey(),
    enabled: pushService.isAvailable()
  });
});

app.post('/api/push/subscribe', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const session: any = (req as any).session;
  const { subscription } = req.body;
  if (!subscription || !subscription.endpoint || !subscription.keys) {
    return res.status(400).json({ error: 'Valid push subscription object is required.' });
  }
  const record = pushService.subscribe(user.id, session?.id || 'default-session', subscription, req.get('user-agent'));
  return res.json({ success: true, subscriptionId: record.id });
});

app.post('/api/push/unsubscribe', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { endpoint } = req.body;
  if (!endpoint) {
    return res.status(400).json({ error: 'Subscription endpoint is required.' });
  }
  const success = pushService.unsubscribe(user.id, endpoint);
  return res.json({ success });
});

app.post('/api/push/test', requireAuth, async (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const notif = await notify(user.id, {
    type: 'system',
    title: 'SmartDine Real-Time Test',
    body: 'Your live notification channel is fully connected via SSE and Web Push!',
    data: {
      test: true,
      timestamp: new Date().toISOString()
    }
  });
  return res.json({ success: true, notification: notif });
});

app.get('/api/notifications', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { page, limit, unreadOnly, paginated } = req.query;
  if (paginated === 'true') {
    const p = page ? Number(page) : 1;
    const l = limit ? Number(limit) : 20;
    const data = db.getAppNotifications(user.id, { page: p, limit: l, unreadOnly: unreadOnly === 'true' });
    return res.json(data);
  }
  const list = db.getUserNotifications(user.id);
  return res.json(list);
});

app.get('/api/notifications/unread-count', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const unreadCount = db.getUnreadNotificationCount(user.id);
  return res.json({ unreadCount });
});

app.post('/api/notifications/:id/read', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const ok = db.markNotificationRead(user.id, req.params.id);
  if (!ok) {
    return res.status(404).json({ error: 'Notification not found.' });
  }
  realtimeService.sendToUser(user.id, 'notification.read', { id: req.params.id });
  return res.json({ success: true });
});

app.post('/api/notifications/read-all', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const count = db.markAllNotificationsRead(user.id);
  realtimeService.sendToUser(user.id, 'notification.read_all', { count, timestamp: new Date().toISOString() });
  return res.json({ success: true, count });
});

app.post('/api/notifications/:id/dismiss', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const ok = db.dismissNotification(user.id, req.params.id);
  if (!ok) {
    return res.status(404).json({ error: 'Notification not found.' });
  }
  realtimeService.sendToUser(user.id, 'notification.dismissed', { id: req.params.id });
  return res.json({ success: true });
});

app.post('/api/notifications/:id/feedback', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { action, dish, dishName, restaurantId, cuisine } = req.body;
  const validActions = [
    'interested',
    'not_interested_dish',
    'not_interested_restaurant',
    'not_interested_cuisine',
    'dismissed',
    'opened',
    'booked'
  ];
  const feedbackType = validActions.includes(action) ? action : 'dismissed';

  const userNotifs = db.getUserNotifications(user.id);
  const targetNotif = userNotifs.find((n) => n.id === req.params.id);

  db.saveNotificationFeedback({
    id: `fb-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    userId: user.id,
    notificationId: req.params.id,
    feedbackType: feedbackType as any,
    dish: dish || dishName || targetNotif?.predictedCraving?.dish,
    restaurantId: restaurantId || targetNotif?.restaurant?.id,
    cuisine: cuisine || targetNotif?.predictedCraving?.cuisine,
    slot: targetNotif?.mealSlot,
    timestamp: new Date().toISOString()
  });

  // If 3 consecutive dismissals, pause that meal slot for 7 days
  if (['dismissed', 'not_interested_dish', 'not_interested_restaurant'].includes(feedbackType)) {
    const consecutive = db.getConsecutiveDismissals(user.id);
    if (consecutive >= 3 && targetNotif?.mealSlot) {
      db.pauseMealSlot(user.id, targetNotif.mealSlot, 7);
    }
  }

  return res.json({ success: true });
});

// Update user coarse location & timezone from client
app.post('/api/notifications/location', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { latitude, longitude, timezone } = req.body;

  if (typeof latitude === 'number' && typeof longitude === 'number' && !isNaN(latitude) && !isNaN(longitude)) {
    db.recordUserLocation(user.id, latitude, longitude);
  }

  if (timezone && typeof timezone === 'string') {
    db.updateUserPreferences(user.id, { timezone });
  }

  return res.json({ success: true });
});

// Delete user location data ("Delete my location data")
app.delete('/api/notifications/location', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  db.deleteUserLocation(user.id);
  return res.json({ success: true, message: 'Your location data has been deleted.' });
});

// Save user Home & Work places
app.post('/api/notifications/saved-places', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const { home, work } = req.body;

  const currentSaved = user.preferences?.savedLocations || {};
  const updatedSaved = {
    ...currentSaved,
    ...(home !== undefined ? { home } : {}),
    ...(work !== undefined ? { work } : {})
  };

  db.updateUserPreferences(user.id, { savedLocations: updatedSaved });
  return res.json({ success: true, savedLocations: updatedSaved });
});

// Test Preview notification endpoint (Allows picking slot + weather to preview / test dispatch)
app.post('/api/notifications/test-preview', requireAuth, async (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const { slot, weatherCondition, temperature, isRaining, sendToMe, lat, lng } = req.body;
    const settings = db.getSettings();

    // Mock weather if specified in preview test
    let previousMock = (weatherService as any).mockWeather;
    if (weatherCondition || temperature !== undefined || isRaining !== undefined) {
      weatherService.setMockWeather({
        temperature: typeof temperature === 'number' ? temperature : 24,
        apparentTemperature: typeof temperature === 'number' ? temperature : 24,
        precipitation: isRaining ? 1.5 : 0,
        precipitationProbability: isRaining ? 85 : 10,
        weatherCode: isRaining ? 61 : 0,
        humidity: 50,
        isRaining: Boolean(isRaining),
        rainExpectedSoon: false,
        condition: weatherCondition || (isRaining ? 'rain' : 'clear'),
        summary: isRaining ? 'Rainy day' : `${temperature || 24}°C clear`,
        cachedAt: Date.now()
      });
    }

    try {
      const targetSlot = slot || 'lunch';
      const userLat = typeof lat === 'number' ? lat : (user.preferences?.lastKnownLocation?.latitude || 12.9716);
      const userLng = typeof lng === 'number' ? lng : (user.preferences?.lastKnownLocation?.longitude || 77.5946);
      const notification = await mealSchedulerService.evaluateUserForCurrentSlot(
        user,
        settings,
        {
          overrideSlot: targetSlot,
          overrideLat: userLat,
          overrideLng: userLng,
          forceSend: true
        }
      );

      return res.json({
        success: true,
        notification
      });
    } finally {
      weatherService.setMockWeather(previousMock);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to generate preview.';
    return res.status(500).json({ error: msg });
  }
});

// Latest top picks list ("Picks for you right now")
app.get('/api/notifications/picks', requireAuth, (req: Request, res: Response) => {
  const user: User = (req as any).user;
  const userNotifs = db.getUserNotifications(user.id);
  const latestMealNotif = userNotifs.find((n) => n.mealSlot && (n.topPicks || n.restaurant));

  if (!latestMealNotif) {
    return res.json({ picks: [] });
  }

  const picks = latestMealNotif.topPicks && latestMealNotif.topPicks.length > 0
    ? latestMealNotif.topPicks
    : [latestMealNotif.restaurant];

  return res.json({
    mealSlot: latestMealNotif.mealSlot,
    weatherSummary: latestMealNotif.weatherSummary,
    picks
  });
});

// =============================================================
// 9. ADMIN PANEL ROUTES (/api/admin/*)
// =============================================================

// Overview statistics
app.get('/api/admin/overview', adminRateLimiter, requireAdmin, (_req: Request, res: Response) => {
  try {
    const stats = db.getAdminOverviewStats();
    return res.json(stats);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve admin overview stats.';
    return res.status(500).json({ error: message });
  }
});

// Restaurants Management
app.get('/api/admin/restaurants', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const search = (req.query.search as string || '').toLowerCase().trim();
    const status = req.query.status as string || 'all'; // 'all' | 'active' | 'archived'
    const cuisine = (req.query.cuisine as string || '').toLowerCase().trim();
    const page = Math.max(1, parseInt(req.query.page as string || '1', 10));
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit as string || '20', 10)));

    let list = db.getRestaurants();

    if (status === 'active') {
      list = list.filter((r) => !r.isArchived);
    } else if (status === 'archived') {
      list = list.filter((r) => r.isArchived);
    }

    if (search) {
      list = list.filter((r) =>
        r.name.toLowerCase().includes(search) ||
        r.neighborhood.toLowerCase().includes(search) ||
        r.address.toLowerCase().includes(search) ||
        r.id.toLowerCase().includes(search)
      );
    }

    if (cuisine) {
      list = list.filter((r) => r.cuisines.some((c) => c.toLowerCase().includes(cuisine)));
    }

    const total = list.length;
    const paginated = list.slice((page - 1) * limit, page * limit);
    return res.json({ restaurants: paginated, total, page, limit });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to list restaurants.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/admin/restaurants', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const restaurantData = req.body;
    if (!restaurantData.name || !restaurantData.name.trim()) {
      return res.status(400).json({ error: 'Restaurant name is required.' });
    }

    const created = db.createRestaurant(restaurantData);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'create_restaurant',
      entityType: 'restaurant',
      entityId: created.id,
      after: created as unknown as Record<string, unknown>,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.status(201).json({ success: true, restaurant: created });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create restaurant.';
    return res.status(500).json({ error: message });
  }
});

app.put('/api/admin/restaurants/:id', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { id } = req.params;
    const existing = db.getRestaurantById(id);
    if (!existing) {
      return res.status(404).json({ error: `Restaurant '${id}' not found.` });
    }

    const before = { ...existing };
    const updated = db.updateRestaurant(id, req.body);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'update_restaurant',
      entityType: 'restaurant',
      entityId: id,
      before: before as unknown as Record<string, unknown>,
      after: updated as unknown as Record<string, unknown>,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true, restaurant: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update restaurant.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/admin/restaurants/:id/archive', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { id } = req.params;
    const archived = db.archiveRestaurant(id);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'archive_restaurant',
      entityType: 'restaurant',
      entityId: id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true, restaurant: archived });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to archive restaurant.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/admin/restaurants/:id/restore', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { id } = req.params;
    const restored = db.restoreRestaurant(id);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'restore_restaurant',
      entityType: 'restaurant',
      entityId: id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true, restaurant: restored });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to restore restaurant.';
    return res.status(500).json({ error: message });
  }
});

app.delete('/api/admin/restaurants/:id/permanent', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { id } = req.params;
    const existing = db.getRestaurantById(id);
    if (!existing) {
      return res.status(404).json({ error: `Restaurant '${id}' not found.` });
    }

    const success = db.deleteRestaurantPermanently(id);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'delete_restaurant_permanent',
      entityType: 'restaurant',
      entityId: id,
      before: existing as unknown as Record<string, unknown>,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: success ? 'success' : 'failure'
    });

    return res.json({ success });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to permanently delete restaurant.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/admin/restaurants/merge', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { primaryId, duplicateId } = req.body;
    if (!primaryId || !duplicateId) {
      return res.status(400).json({ error: 'Both primaryId and duplicateId are required.' });
    }
    if (primaryId === duplicateId) {
      return res.status(400).json({ error: 'Cannot merge a restaurant into itself.' });
    }

    const primary = db.getRestaurantById(primaryId);
    const duplicate = db.getRestaurantById(duplicateId);
    if (!primary) return res.status(404).json({ error: `Primary restaurant '${primaryId}' not found.` });
    if (!duplicate) return res.status(404).json({ error: `Duplicate restaurant '${duplicateId}' not found.` });

    // Move duplicate reviews to primary if not already there
    if (duplicate.reviews && duplicate.reviews.length > 0) {
      if (!primary.reviews) primary.reviews = [];
      for (const rev of duplicate.reviews) {
        if (!primary.reviews.some((r) => r.id === rev.id)) {
          primary.reviews.push({ ...rev });
        }
      }
      primary.reviewCount = primary.reviews.length;
    }

    // Merge popular dishes
    const existingDishNames = new Set((primary.popularDishes || []).map((d) => d.name));
    for (const dishItem of duplicate.popularDishes || []) {
      if (!existingDishNames.has(dishItem.name)) {
        if (!primary.popularDishes) primary.popularDishes = [];
        primary.popularDishes.push(dishItem);
        existingDishNames.add(dishItem.name);
      }
    }

    // Archive the duplicate
    db.archiveRestaurant(duplicateId);
    db.updateRestaurant(primaryId, primary);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'merge_restaurants',
      entityType: 'restaurant',
      entityId: primaryId,
      before: { duplicateId, duplicateName: duplicate.name },
      after: { primaryId, primaryName: primary.name },
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true, primaryRestaurant: primary });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to merge restaurants.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/admin/restaurants/import-csv', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { csvData } = req.body;
    if (!csvData || typeof csvData !== 'string') {
      return res.status(400).json({ error: 'csvData text is required.' });
    }

    const lines = csvData.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return res.status(400).json({ error: 'CSV must contain at least a header row and one data row.' });
    }

    const parseCsvLine = (line: string): string[] => {
      const result: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (c === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += c;
        }
      }
      result.push(current.trim());
      return result;
    };

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    let importedCount = 0;
    const errors: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) continue;
      const values = parseCsvLine(line);
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = values[idx] || '';
      });

      const name = row['name'] || row['restaurantname'];
      if (!name) {
        errors.push(`Row ${i}: Missing restaurant name`);
        continue;
      }

      const cuisines = (row['cuisines'] || row['cuisine'] || 'Continental')
        .split(';')
        .map((c) => c.trim())
        .filter(Boolean);
      const neighborhood = row['neighborhood'] || row['area'] || 'Bengaluru';
      const address = row['address'] || `${neighborhood}, Bengaluru`;
      const priceRange = row['pricerange'] || '₹ 800 for two';
      const approxCost = parseFloat(row['approxcostfortwo'] || row['cost'] || '800') || 800;
      const rating = parseFloat(row['rating'] || '4.0') || 4.0;
      const lat = parseFloat(row['latitude'] || row['lat'] || '12.9716') || 12.9716;
      const lng = parseFloat(row['longitude'] || row['lng'] || '77.5946') || 77.5946;
      const popularDishes = (row['populardishes'] || '')
        .split(';')
        .map((d) => d.trim())
        .filter(Boolean);

      const pureVeg = row['pureveg'] === 'true' || row['isveg'] === 'true';

      const popularMenuItems = popularDishes.map((dishNameStr, idx) => ({
        id: `csv-dish-${i}-${idx + 1}`,
        name: dishNameStr,
        category: 'main' as const,
        price: Math.round(approxCost / 2),
        currency: '₹',
        description: `Signature item: ${dishNameStr}`,
        dietary: (pureVeg ? ['veg'] : ['non-veg']) as Array<'veg' | 'non-veg'>,
        isPopular: true
      }));

      try {
        db.createRestaurant({
          name,
          cuisines,
          neighborhood,
          address,
          priceRange,
          approxCostForTwo: approxCost,
          rating,
          latitude: lat,
          longitude: lng,
          popularDishes: popularMenuItems,
          dietary: {
            pureVeg,
            vegan: false,
            halal: false,
            glutenFree: false,
            jain: false,
            nutFree: false,
            nonveg: !pureVeg
          }
        });
        importedCount++;
      } catch (err) {
        errors.push(`Row ${i}: ${err instanceof Error ? err.message : 'Unknown creation error'}`);
      }
    }

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'import_restaurants_csv',
      entityType: 'restaurant',
      after: { importedCount, errorCount: errors.length },
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true, importedCount, errors });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to import CSV.';
    return res.status(500).json({ error: message });
  }
});

// Users Management
app.get('/api/admin/users', adminRateLimiter, requireAdmin, (_req: Request, res: Response) => {
  try {
    const users = db.getAllUsers();
    return res.json(users);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to list users.';
    return res.status(500).json({ error: message });
  }
});

app.put('/api/admin/users/:id/role', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { id } = req.params;
    const { role } = req.body;

    if (role !== 'user' && role !== 'admin') {
      return res.status(400).json({ error: "Role must be 'user' or 'admin'." });
    }

    if (actor.id === id && role !== 'admin') {
      return res.status(400).json({ error: 'You cannot remove your own administrator privileges.' });
    }

    const updated = db.updateUserRole(id, role);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'update_user_role',
      entityType: 'user',
      entityId: id,
      after: { role },
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true, user: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update user role.';
    return res.status(400).json({ error: message });
  }
});

app.put('/api/admin/users/:id/status', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { id } = req.params;
    const { status } = req.body;

    if (status !== 'active' && status !== 'suspended') {
      return res.status(400).json({ error: "Status must be 'active' or 'suspended'." });
    }

    if (actor.id === id && status === 'suspended') {
      return res.status(400).json({ error: 'You cannot suspend your own account.' });
    }

    const updated = db.updateUserStatus(id, status);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'update_user_status',
      entityType: 'user',
      entityId: id,
      after: { status },
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true, user: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update user status.';
    return res.status(400).json({ error: message });
  }
});

app.post('/api/admin/users/:id/revoke-sessions', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { id } = req.params;
    db.revokeAllUserSessions(id);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'revoke_user_sessions',
      entityType: 'user',
      entityId: id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true, message: 'All user sessions revoked successfully.' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to revoke user sessions.';
    return res.status(500).json({ error: message });
  }
});

app.delete('/api/admin/users/:id', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { id } = req.params;

    if (actor.id === id) {
      return res.status(400).json({ error: 'You cannot delete your own administrator account.' });
    }

    const success = db.deleteUser(id);
    if (!success) {
      return res.status(404).json({ error: `User '${id}' not found.` });
    }

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'delete_user',
      entityType: 'user',
      entityId: id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete user.';
    return res.status(400).json({ error: message });
  }
});

// Reviews and Dietary Reports Management
app.get('/api/admin/reviews', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const minRating = req.query.minRating ? parseFloat(req.query.minRating as string) : undefined;
    const maxRating = req.query.maxRating ? parseFloat(req.query.maxRating as string) : undefined;
    const search = req.query.search as string | undefined;
    const flaggedOnly = req.query.flaggedOnly === 'true';
    const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;

    const result = db.getAllReviews({ minRating, maxRating, search, flaggedOnly, page, limit });
    return res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to list reviews.';
    return res.status(500).json({ error: message });
  }
});

app.delete('/api/admin/reviews/:restaurantId/:reviewId', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { restaurantId, reviewId } = req.params;
    const success = db.deleteReviewAdmin(restaurantId, reviewId);
    if (!success) {
      return res.status(404).json({ error: 'Review not found.' });
    }

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'delete_review',
      entityType: 'review',
      entityId: reviewId,
      before: { restaurantId },
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete review.';
    return res.status(500).json({ error: message });
  }
});

app.delete('/api/admin/reviews/:id', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const reviewId = req.params.id;
    let restaurantId = req.query.restaurantId as string | undefined;

    if (!restaurantId) {
      for (const r of db.getRestaurants()) {
        if (r.reviews && r.reviews.some((rev) => rev.id === reviewId)) {
          restaurantId = r.id;
          break;
        }
      }
    }

    if (!restaurantId) {
      return res.status(404).json({ error: `Review '${reviewId}' not found.` });
    }

    const success = db.deleteReviewAdmin(restaurantId, reviewId);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'delete_review',
      entityType: 'review',
      entityId: reviewId,
      before: { restaurantId },
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: success ? 'success' : 'failure'
    });

    return res.json({ success });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete review.';
    return res.status(500).json({ error: message });
  }
});

app.get('/api/admin/dietary-reports', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const requirement = req.query.requirement as string | undefined;
    const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;
    const result = db.getAllDietaryReports({ requirement, page, limit });
    return res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to list dietary reports.';
    return res.status(500).json({ error: message });
  }
});

app.delete('/api/admin/dietary-reports/:id', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { id } = req.params;
    const success = db.deleteDietaryReport(id);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'delete_dietary_report',
      entityType: 'dietary_report',
      entityId: id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: success ? 'success' : 'failure'
    });

    return res.json({ success });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete dietary report.';
    return res.status(500).json({ error: message });
  }
});

// Reservations Management
app.get('/api/admin/reservations', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const status = req.query.status as string | undefined;
    const restaurantId = req.query.restaurantId as string | undefined;
    const date = req.query.date as string | undefined;
    const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;

    const result = db.getAllReservations({ status, restaurantId, date, page, limit });
    return res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to list reservations.';
    return res.status(500).json({ error: message });
  }
});

app.put('/api/admin/reservations/:id/status', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { id } = req.params;
    const { status, adminNotes } = req.body;

    const validStatuses = ['confirmed', 'cancelled', 'completed', 'no_show'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: `Invalid reservation status '${status}'.` });
    }

    const updated = db.updateReservationStatus(id, status, adminNotes);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'update_reservation_status',
      entityType: 'reservation',
      entityId: id,
      after: { status, adminNotes },
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true, reservation: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update reservation status.';
    return res.status(500).json({ error: message });
  }
});

// Settings Management
app.get('/api/admin/settings', adminRateLimiter, requireAdmin, (_req: Request, res: Response) => {
  try {
    const settings = db.getSettings();
    return res.json(settings);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve settings.';
    return res.status(500).json({ error: message });
  }
});

app.put('/api/admin/settings', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const before = { ...db.getSettings() };
    const updated = db.updateSettings(req.body, actor.id);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'update_settings',
      entityType: 'settings',
      entityId: 'global',
      before: before as unknown as Record<string, unknown>,
      after: updated as unknown as Record<string, unknown>,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true, settings: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update settings.';
    return res.status(500).json({ error: message });
  }
});

// Admin Live Discovery Telemetry & Cost / Cache Controls (A1)
app.get('/api/admin/live-discovery/metrics', adminRateLimiter, requireAdmin, (_req: Request, res: Response) => {
  try {
    const metrics = liveDiscoveryService.getAdminMetrics();
    return res.json(metrics);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve live discovery metrics.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/admin/live-discovery/purge-cache', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    liveDiscoveryService.purgeCache();

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'purge_cache',
      entityType: 'cache',
      entityId: 'live_discovery',
      before: {},
      after: { purgedAt: new Date().toISOString() },
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true, message: 'Live discovery cache purged successfully.' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to purge cache.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/admin/live-discovery/toggle-catalogue-mode', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const { enabled } = req.body;
    liveDiscoveryService.setForceCatalogueMode(Boolean(enabled));
    return res.json({ success: true, forceCatalogueOnly: Boolean(enabled) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to toggle catalogue mode.';
    return res.status(500).json({ error: message });
  }
});

// Admin Notification Performance & Meal-Slot Analytics
app.get('/api/admin/notifications/stats', adminRateLimiter, requireAdmin, (_req: Request, res: Response) => {
  try {
    const analytics = db.getMealSlotAnalytics();
    return res.json(analytics);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve notification analytics.';
    return res.status(500).json({ error: message });
  }
});

// Admin "Preview as User" simulator (simulates without real send)
app.post('/api/admin/notifications/preview-simulator', adminRateLimiter, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { userId, targetSlot, lat, lng, time, weatherCondition, temperature, isRaining } = req.body;
    const targetUserId = userId || db.getAllUsers()[0]?.id;
    const targetUser = targetUserId ? db.getUserById(targetUserId) : null;
    if (!targetUser) {
      return res.status(404).json({ error: 'Target user not found.' });
    }

    const settings = db.getSettings();
    const effectiveLat = typeof lat === 'number' ? lat : 12.9716;
    const effectiveLng = typeof lng === 'number' ? lng : 77.5946;

    // Temporary mock weather if specified
    const prevMock = (weatherService as any).mockWeather;
    if (weatherCondition || temperature !== undefined || isRaining !== undefined) {
      weatherService.setMockWeather({
        temperature: typeof temperature === 'number' ? temperature : 24,
        apparentTemperature: typeof temperature === 'number' ? temperature : 24,
        precipitation: isRaining ? 1.5 : 0,
        precipitationProbability: isRaining ? 85 : 10,
        weatherCode: isRaining ? 61 : 0,
        humidity: 50,
        isRaining: Boolean(isRaining),
        rainExpectedSoon: false,
        condition: weatherCondition || (isRaining ? 'rain' : 'clear'),
        summary: isRaining ? 'Rain & drizzle' : `${temperature || 24}°C clear`,
        cachedAt: Date.now()
      });
    }

    try {
      const simulatedDate = time ? new Date(time) : new Date();
      const localInfo = mealSchedulerService.getUserLocalDateTime(targetUser.preferences?.timezone || 'Asia/Kolkata', simulatedDate);
      const slot = targetSlot || mealSchedulerService.resolveActiveMealSlot(targetUser, localInfo.decimalHour, localInfo.isWeekend, settings) || 'lunch';

      const weather = await weatherService.getWeather(effectiveLat, effectiveLng);
      const weatherMood = weatherService.mapWeatherToFoodMood(weather, localInfo.hour, localInfo.isWeekend);

      const candidates = await mealSchedulerService.findAndRankCandidates({
        user: targetUser,
        lat: effectiveLat,
        lng: effectiveLng,
        radiusKm: targetUser.preferences?.notificationRadiusKm || 2.0,
        slot,
        weather,
        weatherMood
      });

      if (candidates.length === 0) {
        return res.json({
          success: true,
          matched: false,
          reason: 'No open restaurants satisfying dietary bounds within search radius.',
          slot,
          weather
        });
      }

      const topPick = candidates[0];
      const copy = mealSchedulerService.generateZomatoCopy({
        user: targetUser,
        slot,
        topPick,
        weather,
        weatherMood,
        isWeekend: localInfo.isWeekend,
        dayOfWeek: localInfo.dayOfWeek,
        isWeatherAlert: false
      });

      return res.json({
        success: true,
        matched: true,
        targetUser: { id: targetUser.id, name: targetUser.name, email: targetUser.email },
        slot,
        localTime: localInfo.timeStr,
        date: localInfo.dateStr,
        weather,
        weatherMood,
        generatedTitle: copy.title,
        generatedBody: copy.body,
        topPick: {
          id: topPick.restaurant.id,
          name: topPick.restaurant.name,
          rating: topPick.restaurant.rating,
          distanceKm: topPick.distanceKm,
          matchedDish: topPick.matchedDish,
          score: topPick.score
        },
        candidateCount: candidates.length,
        topCandidates: candidates.slice(0, 5).map((c) => ({
          name: c.restaurant.name,
          rating: c.restaurant.rating,
          distanceKm: c.distanceKm,
          matchedDish: c.matchedDish,
          score: c.score
        }))
      });
    } finally {
      weatherService.setMockWeather(prevMock);
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Simulation failed.';
    return res.status(500).json({ error: message });
  }
});

// Audit Logs
app.get('/api/admin/audit-logs', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actorEmail = req.query.actorEmail as string | undefined;
    const action = req.query.action as string | undefined;
    const entityType = req.query.entityType as string | undefined;
    const startDate = req.query.startDate as string | undefined;
    const endDate = req.query.endDate as string | undefined;
    const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;

    const result = db.getAuditLogs({ actorEmail, action, entityType, startDate, endDate, page, limit });
    return res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve audit logs.';
    return res.status(500).json({ error: message });
  }
});

app.get('/api/admin/audit-logs/export', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actorEmail = req.query.actorEmail as string | undefined;
    const action = req.query.action as string | undefined;
    const entityType = req.query.entityType as string | undefined;
    const startDate = req.query.startDate as string | undefined;
    const endDate = req.query.endDate as string | undefined;

    const csv = db.exportAuditLogsCsv({ actorEmail, action, entityType, startDate, endDate });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="smartdine-audit-logs.csv"');
    return res.send(csv);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to export audit logs.';
    return res.status(500).json({ error: message });
  }
});

// Backup
app.post('/api/admin/backup', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const backupFileName = db.createBackup();

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'trigger_backup',
      entityType: 'database',
      entityId: backupFileName,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true, backupFile: backupFileName, timestamp: new Date().toISOString() });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create backup.';
    return res.status(500).json({ error: message });
  }
});

// -------------------------------------------------------------
// 7. RESTAURANT CLAIMING & OWNER MANAGEMENT
// -------------------------------------------------------------

// Submit claim for a restaurant
app.post('/api/restaurants/:id/claim', requireAuth, (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const restaurantId = req.params.id;
    const { proofDetails } = req.body;
    const claim = db.submitRestaurantClaim(user.id, restaurantId, proofDetails);
    return res.status(201).json({ success: true, claim });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to submit claim.';
    return res.status(400).json({ error: message });
  }
});

// Check claim status for a restaurant
app.get('/api/restaurants/:id/claim', requireAuth, (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const restaurantId = req.params.id;
    const claims = db.getRestaurantClaims({ restaurantId });
    const userClaim = claims.find((c) => c.userId === user.id);
    const approvedClaim = claims.find((c) => c.status === 'approved');
    return res.json({
      isClaimed: Boolean(approvedClaim),
      approvedOwnerName: approvedClaim ? approvedClaim.userName : null,
      userClaimStatus: userClaim ? userClaim.status : 'unclaimed',
      userClaim: userClaim || null
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to get claim status.';
    return res.status(500).json({ error: message });
  }
});

// Admin claims moderation
app.get('/api/admin/claims', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const status = req.query.status as string | undefined;
    const claims = db.getRestaurantClaims({ status });
    return res.json(claims);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to list claims.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/admin/claims/:id/approve', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const approved = db.approveRestaurantClaim(req.params.id, actor.id);
    return res.json({ success: true, claim: approved });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to approve claim.';
    return res.status(400).json({ error: message });
  }
});

app.post('/api/admin/claims/:id/reject', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor: User = (req as any).user;
    const { reviewNotes } = req.body;
    const rejected = db.rejectRestaurantClaim(req.params.id, actor.id, reviewNotes);
    return res.json({ success: true, claim: rejected });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to reject claim.';
    return res.status(400).json({ error: message });
  }
});

// Owner endpoints
app.get('/api/owner/restaurant', requireOwner, (req: Request, res: Response) => {
  try {
    const claimedId = (req as any).claimedRestaurantId as string;
    const restaurant = db.getRestaurantById(claimedId);
    if (!restaurant) {
      return res.status(404).json({ error: 'Claimed restaurant not found.' });
    }
    const claim = db.getClaimByRestaurantId(claimedId);
    return res.json({ restaurant, claim });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load restaurant profile.';
    return res.status(500).json({ error: message });
  }
});

app.put('/api/owner/restaurant', requireOwner, (req: Request, res: Response) => {
  try {
    const claimedId = (req as any).claimedRestaurantId as string;
    const { name, tagline, description, address, phone, website, openingHours, popularDishes, photos } = req.body;
    const updated = db.updateClaimedRestaurant(claimedId, {
      name,
      tagline,
      description,
      address,
      phone,
      website,
      openingHours,
      popularDishes,
      photos
    });
    return res.json({ success: true, restaurant: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update restaurant.';
    return res.status(400).json({ error: message });
  }
});

app.get('/api/owner/reservations', requireOwner, (req: Request, res: Response) => {
  try {
    const claimedId = (req as any).claimedRestaurantId as string;
    const status = req.query.status as string | undefined;
    const date = req.query.date as string | undefined;
    const reservations = db.getOwnerReservations(claimedId, { status, date });
    return res.json(reservations);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load reservations.';
    return res.status(500).json({ error: message });
  }
});

app.put('/api/owner/reservations/:id/status', requireOwner, (req: Request, res: Response) => {
  try {
    const claimedId = (req as any).claimedRestaurantId as string;
    const reservationId = req.params.id;
    const { status, notes } = req.body;
    const valid = ['confirmed', 'cancelled', 'seated', 'completed', 'no_show'];
    if (!valid.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${valid.join(', ')}` });
    }
    const reservation = db.updateOwnerReservationStatus(claimedId, reservationId, status, notes);
    return res.json({ success: true, reservation });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update reservation status.';
    if (message.includes('not found')) {
      return res.status(404).json({ error: message });
    }
    return res.status(400).json({ error: message });
  }
});

app.post('/api/owner/reviews/:id/reply', requireOwner, (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const claimedId = (req as any).claimedRestaurantId as string;
    const reviewId = req.params.id;
    const { text } = req.body;
    if (!text || typeof text !== 'string' || text.trim().length < 3) {
      return res.status(400).json({ error: 'Reply text must be at least 3 characters.' });
    }
    const result = db.addReviewOwnerReply(claimedId, reviewId, user.id, user.name, text.trim());
    return res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to reply to review.';
    if (message.includes('not found')) {
      return res.status(404).json({ error: message });
    }
    return res.status(400).json({ error: message });
  }
});

app.get('/api/owner/analytics', requireOwner, (req: Request, res: Response) => {
  try {
    const claimedId = (req as any).claimedRestaurantId as string;
    const analytics = db.getOwnerAnalytics(claimedId);
    return res.json(analytics);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load owner analytics.';
    return res.status(500).json({ error: message });
  }
});

// =============================================================
// COMPREHENSIVE RESTAURANT OWNER DASHBOARD API (O1-O4, D1-D3, etc.)
// =============================================================

// List all restaurants managed by the authenticated user
app.get('/api/owner/restaurants', requireAuth, (req: Request, res: Response) => {
  try {
    const user = (req as any).user as User;
    if (user.role !== 'restaurant_owner' && user.role !== 'admin') {
      return res.status(403).json({ error: 'Restaurant owner or administrator privileges required.' });
    }
    const venues = db.getUserManagedRestaurants(user.id);
    return res.json(venues);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve managed restaurants.';
    return res.status(500).json({ error: message });
  }
});

// Get detailed restaurant view for owner dashboard
app.get('/api/owner/restaurants/:restaurantId', requireRestaurantAccess(), (req: Request, res: Response) => {
  try {
    const restaurant = (req as any).restaurant as Restaurant;
    const staffRole = (req as any).staffRole as StaffRole;
    const bookingSettings = db.getBookingSettings(restaurant.id);
    const tables = db.getRestaurantTables(restaurant.id);
    return res.json({
      restaurant,
      role: staffRole,
      bookingSettings,
      tableCount: tables.length,
      capacityTotal: tables.reduce((acc, t) => acc + (t.capacity || 2), 0)
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load restaurant details.';
    return res.status(500).json({ error: message });
  }
});

// Update restaurant profile (tagline, address, phone, cuisines, photos)
app.put('/api/owner/restaurants/:restaurantId', requireRestaurantAccess('manage_profile'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const { name, tagline, description, address, phone, website, openingHours, popularDishes, photos, cuisines, dietaryTags, priceLevel, location } = req.body;

    // Content safety check (O4)
    if (tagline) {
      const safeCheck = checkContentSafety(tagline);
      if (!safeCheck.safe) {
        return res.status(400).json({ error: safeCheck.reason || 'Tagline contains prohibited content.' });
      }
    }
    if (description) {
      const safeCheck = checkContentSafety(description);
      if (!safeCheck.safe) {
        return res.status(400).json({ error: safeCheck.reason || 'Description contains prohibited content.' });
      }
    }

    const updated = db.updateClaimedRestaurant(restaurantId, {
      name,
      tagline,
      description,
      address,
      phone,
      website,
      openingHours,
      popularDishes,
      photos,
      cuisines,
      dietaryTags,
      priceLevel,
      location
    });

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'update_restaurant_profile',
      entityType: 'restaurant',
      entityId: restaurantId,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    realtimeService.broadcastToOwnerRoom(restaurantId, 'profile_updated', { restaurant: updated });
    return res.json({ success: true, restaurant: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update restaurant profile.';
    return res.status(400).json({ error: message });
  }
});

// Update structured weekly hours & temporary closures
app.put('/api/owner/restaurants/:restaurantId/hours', requireRestaurantAccess('manage_hours'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const structuredHours = req.body.structuredHours || (req.body.days ? req.body : undefined);
    if (!structuredHours) {
      return res.status(400).json({ error: 'Missing structuredHours in request body.' });
    }

    const updated = db.updateRestaurantStructuredHours(restaurantId, structuredHours, actor.id, actor.email);

    realtimeService.broadcastToOwnerRoom(restaurantId, 'hours_updated', { structuredHours: updated.structuredHours });
    liveDiscoveryService.purgeCache();
    if (typeof updated.latitude === 'number' && typeof updated.longitude === 'number') {
      const cellId = liveDiscoveryService.computeGeoCell(updated.latitude, updated.longitude).cellId;
      realtimeService.broadcastToCell(cellId, 'restaurant_hours_changed', { restaurantId: updated.id });
    }

    return res.json({ success: true, restaurant: updated, structuredHours: updated.structuredHours });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update hours.';
    return res.status(400).json({ error: message });
  }
});

// Update live status (accepting_bookings, busy, closed_today) & wait time
app.put('/api/owner/restaurants/:restaurantId/live-status', requireRestaurantAccess('manage_live_status'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const liveStatus = req.body.liveStatus;
    const waitTimeMinutes =
      typeof req.body.waitTimeMinutes === 'number'
        ? req.body.waitTimeMinutes
        : (typeof req.body.waitMinutes === 'number' ? req.body.waitMinutes : 0);

    const valid = ['accepting_bookings', 'busy', 'closed_today'];
    if (!valid.includes(liveStatus)) {
      return res.status(400).json({ error: `Invalid liveStatus. Allowed: ${valid.join(', ')}` });
    }

    const updated = db.updateRestaurantLiveStatus(
      restaurantId,
      liveStatus,
      typeof waitTimeMinutes === 'number' ? waitTimeMinutes : 0,
      actor.id,
      actor.email
    );

    realtimeService.broadcastToOwnerRoom(restaurantId, 'live_status_changed', {
      liveStatus: updated.liveStatus,
      waitTimeMinutes: updated.busyWaitMinutes || updated.waitTimeMinutes || 0
    });

    liveDiscoveryService.purgeCache();
    if (typeof updated.latitude === 'number' && typeof updated.longitude === 'number') {
      const cellId = liveDiscoveryService.computeGeoCell(updated.latitude, updated.longitude).cellId;
      realtimeService.broadcastToCell(cellId, 'restaurant_status_changed', {
        restaurantId: updated.id,
        liveStatus: updated.liveStatus,
        busyWaitMinutes: updated.busyWaitMinutes
      });
    }

    return res.json({
      success: true,
      restaurant: updated,
      liveStatus: updated.liveStatus,
      waitTimeMinutes: updated.busyWaitMinutes || updated.waitTimeMinutes || 0
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update live status.';
    return res.status(400).json({ error: message });
  }
});

// Dishes / Menu Management (M1, M2)
app.get('/api/owner/restaurants/:restaurantId/dishes', requireRestaurantAccess(), (req: Request, res: Response) => {
  try {
    const restaurantId = (req as any).restaurantId as string;
    const dishes = dishService.getDishesByRestaurant(restaurantId);
    return res.json(dishes);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve dishes.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/owner/restaurants/:restaurantId/dishes', requireRestaurantAccess('manage_menu'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const { name, category, price, isVeg, spiceLevel, allergens, description, isSignature, photoUrl } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({ error: 'Dish name is required.' });
    }

    // Content safety
    const nameCheck = checkContentSafety(name);
    if (!nameCheck.safe) return res.status(400).json({ error: nameCheck.reason });
    if (description) {
      const descCheck = checkContentSafety(description);
      if (!descCheck.safe) return res.status(400).json({ error: descCheck.reason });
    }

    const dish = dishService.upsertDish({
      restaurantId,
      name: name.trim(),
      category: category || 'main',
      price: typeof price === 'number' ? price : 200,
      isVeg: isVeg !== undefined ? Boolean(isVeg) : true,
      spiceLevel: spiceLevel || 'medium',
      dietaryTags: Array.isArray(allergens) ? allergens : [],
      description: description || '',
      isSignature: Boolean(isSignature),
      photoUrl
    });

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'create_dish',
      entityType: 'dish',
      entityId: dish.id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    realtimeService.broadcastToOwnerRoom(restaurantId, 'dish_created', { dish });
    return res.status(201).json({ success: true, dish });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create dish.';
    return res.status(400).json({ error: message });
  }
});

app.put('/api/owner/restaurants/:restaurantId/dishes/:dishId', requireRestaurantAccess('manage_menu'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const dishId = req.params.dishId;
    const { name, category, price, isVeg, spiceLevel, allergens, description, isSignature, photoUrl } = req.body;

    if (name) {
      const nameCheck = checkContentSafety(name);
      if (!nameCheck.safe) return res.status(400).json({ error: nameCheck.reason });
    }
    if (description) {
      const descCheck = checkContentSafety(description);
      if (!descCheck.safe) return res.status(400).json({ error: descCheck.reason });
    }

    const existingDish = dishService.getDishesByRestaurant(restaurantId).find((d) => d.id === dishId);
    const dish = dishService.upsertDish({
      id: dishId,
      restaurantId,
      name: name || existingDish?.name || 'Dish',
      category: category || existingDish?.category || 'main',
      price: price !== undefined ? price : (existingDish?.price || 200),
      isVeg: isVeg !== undefined ? isVeg : (existingDish?.isVeg ?? true),
      spiceLevel: spiceLevel || existingDish?.spiceLevel || 'medium',
      dietaryTags: allergens || existingDish?.dietaryTags || [],
      description: description !== undefined ? description : (existingDish?.description || ''),
      isSignature: isSignature !== undefined ? isSignature : (existingDish?.isSignature || false),
      photoUrl: photoUrl !== undefined ? photoUrl : existingDish?.photoUrl
    });

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'update_dish',
      entityType: 'dish',
      entityId: dishId,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    realtimeService.broadcastToOwnerRoom(restaurantId, 'dish_updated', { dish });
    return res.json({ success: true, dish });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update dish.';
    return res.status(400).json({ error: message });
  }
});

app.delete('/api/owner/restaurants/:restaurantId/dishes/:dishId', requireRestaurantAccess('manage_menu'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const dishId = req.params.dishId;

    const ok = dishService.deleteDish(restaurantId, dishId);
    if (!ok) {
      return res.status(404).json({ error: 'Dish not found or does not belong to this restaurant.' });
    }

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'delete_dish',
      entityType: 'dish',
      entityId: dishId,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    realtimeService.broadcastToOwnerRoom(restaurantId, 'dish_deleted', { dishId });
    return res.json({ success: true, deletedDishId: dishId });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete dish.';
    return res.status(400).json({ error: message });
  }
});

// CSV Menu Import & Export (M2)
app.post('/api/owner/restaurants/:restaurantId/dishes/csv-import', requireRestaurantAccess('manage_menu'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const rawCsv = req.body.csvText || req.body.csvContent || req.body.csv;

    if (!rawCsv || typeof rawCsv !== 'string') {
      return res.status(400).json({ error: 'Missing csvText in request body.' });
    }

    const lines = rawCsv.split(/\r?\n/).map((l: string) => l.trim()).filter((l: string) => l.length > 0);
    if (lines.length <= 1) {
      return res.status(400).json({ error: 'CSV file contains no data rows.' });
    }

    // Expecting columns: name,category,price,isVeg,spiceLevel,allergens,description
    const headers = lines[0].toLowerCase().split(',').map((h) => h.trim());
    const nameIdx = headers.indexOf('name');
    const catIdx = headers.indexOf('category');
    const priceIdx = headers.indexOf('price');
    const vegIdx = headers.indexOf('isveg');
    const spiceIdx = headers.indexOf('spicelevel');
    const descIdx = headers.indexOf('description');

    if (nameIdx === -1) {
      return res.status(400).json({ error: 'CSV must contain a "name" column header.' });
    }

    const createdDishes: Dish[] = [];
    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(',').map((p) => p.trim());
      const name = parts[nameIdx];
      if (!name) continue;

      const category = (catIdx !== -1 && parts[catIdx]) ? parts[catIdx] : 'main';
      const price = (priceIdx !== -1 && !isNaN(Number(parts[priceIdx]))) ? Number(parts[priceIdx]) : 250;
      const isVeg = (vegIdx !== -1) ? (parts[vegIdx].toLowerCase() === 'true' || parts[vegIdx].toLowerCase() === 'yes' || parts[vegIdx] === '1') : true;
      const spiceLevel = (spiceIdx !== -1 && parts[spiceIdx]) ? parts[spiceIdx] as any : 'medium';
      const description = (descIdx !== -1 && parts[descIdx]) ? parts[descIdx] : '';

      const d = dishService.upsertDish({
        restaurantId,
        name,
        category,
        price,
        isVeg,
        spiceLevel,
        description
      });
      createdDishes.push(d);
    }

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'csv_import_dishes',
      entityType: 'menu',
      entityId: restaurantId,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success',
      after: { count: createdDishes.length }
    });

    realtimeService.broadcastToOwnerRoom(restaurantId, 'dishes_imported', { count: createdDishes.length });
    return res.json({ success: true, importedCount: createdDishes.length, dishes: createdDishes });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to import CSV menu.';
    return res.status(400).json({ error: message });
  }
});

app.get('/api/owner/restaurants/:restaurantId/dishes/csv-export', requireRestaurantAccess('manage_menu'), (req: Request, res: Response) => {
  try {
    const restaurantId = (req as any).restaurantId as string;
    const dishes = dishService.getDishesByRestaurant(restaurantId);

    const header = 'id,name,category,price,currency,isVeg,spiceLevel,isSignature,description\n';
    const rows = dishes.map((d) => {
      const escapedName = `"${(d.name || '').replace(/"/g, '""')}"`;
      const escapedDesc = `"${(d.description || '').replace(/"/g, '""')}"`;
      return `${d.id},${escapedName},${d.category},${d.price},${d.currency},${d.isVeg},${d.spiceLevel},${d.isSignature},${escapedDesc}`;
    }).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${restaurantId}-menu.csv"`);
    return res.send(header + rows);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to export menu CSV.';
    return res.status(500).json({ error: message });
  }
});

// Tables Management (R1, R2)
app.get('/api/owner/restaurants/:restaurantId/tables', requireRestaurantAccess('manage_tables'), (req: Request, res: Response) => {
  try {
    const restaurantId = (req as any).restaurantId as string;
    const tables = db.getRestaurantTables(restaurantId);
    return res.json(tables);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve tables.';
    return res.status(500).json({ error: message });
  }
});

app.put('/api/owner/restaurants/:restaurantId/tables', requireRestaurantAccess('manage_tables'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const { tables } = req.body;

    if (!Array.isArray(tables)) {
      return res.status(400).json({ error: 'Expected tables array in request body.' });
    }

    const saved = db.saveRestaurantTables(restaurantId, tables, actor.id, actor.email);

    realtimeService.broadcastToOwnerRoom(restaurantId, 'tables_updated', { tables: saved });
    return res.json({ success: true, tables: saved });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update tables.';
    return res.status(400).json({ error: message });
  }
});

// Booking Settings (R2, R3)
app.get('/api/owner/restaurants/:restaurantId/booking-settings', requireRestaurantAccess('manage_reservations'), (req: Request, res: Response) => {
  try {
    const restaurantId = (req as any).restaurantId as string;
    const settings = db.getBookingSettings(restaurantId);
    return res.json(settings);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve booking settings.';
    return res.status(500).json({ error: message });
  }
});

app.put('/api/owner/restaurants/:restaurantId/booking-settings', requireRestaurantAccess('manage_settings'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const saved = db.saveBookingSettings(restaurantId, req.body, actor.id, actor.email);

    realtimeService.broadcastToOwnerRoom(restaurantId, 'booking_settings_updated', { settings: saved });
    return res.json({ success: true, settings: saved, bookingSettings: saved });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update booking settings.';
    return res.status(400).json({ error: message });
  }
});

// Reservations Management (R1-R7)
app.get('/api/owner/restaurants/:restaurantId/reservations', requireRestaurantAccess('manage_reservations'), (req: Request, res: Response) => {
  try {
    const restaurantId = (req as any).restaurantId as string;
    const status = req.query.status as string | undefined;
    const date = req.query.date as string | undefined;

    const reservations = db.getOwnerReservations(restaurantId, { status, date });

    // Group plan arrival headcounts & privacy protection (R5, R6)
    const enriched = reservations.map((resItem) => {
      // Mask phone numbers older than 24 hours or past visits (R5)
      const createdMs = new Date((resItem as any).createdAt || resItem.bookedAt || resItem.date || 0).getTime();
      const isPast24h = (Date.now() - createdMs) > 24 * 3600 * 1000;
      const isPastStatus = resItem.status === 'completed' || resItem.status === 'cancelled';
      const guestPhone = (isPast24h || isPastStatus) ? db.maskGuestPhone(resItem.guestPhone, resItem.date || (resItem as any).createdAt) : resItem.guestPhone;

      let groupSummary = undefined;
      if (resItem.groupPlanId) {
        const plan =
          groupPlanService.getPlanById(resItem.groupPlanId) ||
          ((db as any).data?.groupPlans || []).find((p: any) => p.id === resItem.groupPlanId);
        if (plan && Array.isArray(plan.members)) {
          const totalMembers = plan.members.length;
          const arrived = plan.members.filter((m: any) => m.hasArrived || m.status === 'arrived').length;
          const dietarySummary = Array.from(new Set(plan.members.flatMap((m: any) => m.dietary || [])));
          groupSummary = {
            totalMembers,
            arrivedMembers: arrived,
            onTheWayMembers: Math.max(0, totalMembers - arrived),
            dietarySummary
          };
        }
      }
      return {
        ...resItem,
        guestPhone,
        groupSummary
      };
    });

    return res.json(enriched);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve reservations.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/owner/restaurants/:restaurantId/reservations', requireRestaurantAccess('manage_reservations'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurant = (req as any).restaurant as Restaurant;
    const restaurantId = (req as any).restaurantId as string;
    const { guestName, guestPhone, guestEmail, partySize, date, timeSlot, tableId, specialRequests } = req.body;

    if (!guestName || !date || !timeSlot || !partySize) {
      return res.status(400).json({ error: 'Guest name, date, timeSlot, and partySize are required.' });
    }

    // Check blackout dates
    const settings = db.getBookingSettings(restaurantId);
    if (settings.blackoutDates && settings.blackoutDates.includes(date)) {
      return res.status(400).json({ error: 'Reservations are not accepted on this date (blackout date).' });
    }

    // Double-booking check if table assigned
    if (tableId) {
      const existing = db.getOwnerReservations(restaurantId, { date });
      const doubleBooked = existing.some(
        (r) => r.assignedTableId === tableId && r.timeSlot === timeSlot && r.status !== 'cancelled'
      );
      if (doubleBooked) {
        return res.status(409).json({ error: 'The selected table is already reserved for this time slot.' });
      }
    }

    const newRes = db.createReservation(actor.id, {
      reservationId: `res-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      confirmationCode: `CONF-${Date.now().toString(36).toUpperCase()}`,
      restaurantId,
      restaurantName: restaurant?.name || 'Restaurant',
      date,
      timeSlot,
      partySize: Number(partySize),
      status: 'confirmed',
      guestName,
      guestPhone,
      guestEmail: guestEmail || actor.email,
      seatingPreference: 'indoor',
      assignedTableId: tableId,
      specialRequests,
      bookedAt: new Date().toISOString(),
      tableNumber: tableId || 'T1',
      instructions: 'Please arrive on time.'
    });

    realtimeService.broadcastToOwnerRoom(restaurantId, 'reservation_created', { reservation: newRes });
    return res.status(201).json({ success: true, reservation: newRes });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create reservation.';
    return res.status(400).json({ error: message });
  }
});

app.put(['/api/owner/restaurants/:restaurantId/reservations/:reservationId', '/api/owner/restaurants/:restaurantId/reservations/:reservationId/status'], requireRestaurantAccess('manage_reservations'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const reservationId = req.params.reservationId;
    const { status, notes, assignedTableId } = req.body;

    const valid = ['confirmed', 'cancelled', 'seated', 'completed', 'no_show'];
    if (!valid.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${valid.join(', ')}` });
    }

    const updated = db.updateOwnerReservationStatus(restaurantId, reservationId, status, notes, assignedTableId);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'update_reservation_status',
      entityType: 'reservation',
      entityId: reservationId,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success',
      after: { status, assignedTableId }
    });

    realtimeService.broadcastToOwnerRoom(restaurantId, 'reservation_status_updated', {
      reservationId,
      status,
      assignedTableId,
      notes
    });

    return res.json({ success: true, reservation: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update reservation.';
    if (message.includes('not found')) {
      return res.status(404).json({ error: message });
    }
    return res.status(400).json({ error: message });
  }
});

// Waitlist Management Desk (R4)
app.get('/api/owner/restaurants/:restaurantId/waitlist', requireRestaurantAccess('manage_reservations'), (req: Request, res: Response) => {
  try {
    const restaurantId = (req as any).restaurantId as string;
    const waitlist = db.getRestaurantWaitlist(restaurantId);
    return res.json(waitlist);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve waitlist.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/owner/restaurants/:restaurantId/waitlist', requireRestaurantAccess('manage_reservations'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const { guestName, partySize, phone, notes } = req.body;

    if (!guestName || !partySize) {
      return res.status(400).json({ error: 'Guest name and party size are required.' });
    }

    const entry = db.addWaitlistEntry({
      id: `wl-${Date.now()}`,
      restaurantId,
      guestName,
      guestPhone: phone || '',
      partySize: Number(partySize),
      estimatedWaitMinutes: 15,
      status: 'waiting',
      joinedAt: new Date().toISOString(),
      notes
    }, actor.id, actor.email);

    realtimeService.broadcastToOwnerRoom(restaurantId, 'waitlist_updated', { entry });
    return res.status(201).json({ success: true, entry });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to add to waitlist.';
    return res.status(400).json({ error: message });
  }
});

app.put(['/api/owner/restaurants/:restaurantId/waitlist/:entryId', '/api/owner/restaurants/:restaurantId/waitlist/:entryId/status'], requireRestaurantAccess('manage_reservations'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const entryId = req.params.entryId;
    const { status } = req.body;

    const valid = ['waiting', 'notified', 'seated', 'cancelled'];
    if (!valid.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${valid.join(', ')}` });
    }

    const updated = db.updateWaitlistStatus(restaurantId, entryId, status, actor.id, actor.email);
    if (!updated) {
      return res.status(404).json({ error: 'Waitlist entry not found.' });
    }

    realtimeService.broadcastToOwnerRoom(restaurantId, 'waitlist_updated', { entry: updated });
    return res.json({ success: true, entry: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update waitlist.';
    return res.status(400).json({ error: message });
  }
});

// Reviews & Reputation (V1, V2)
app.get('/api/owner/restaurants/:restaurantId/reviews', requireRestaurantAccess('manage_reviews'), (req: Request, res: Response) => {
  try {
    const restaurantId = (req as any).restaurantId as string;
    const reviews = db.getReviewsByRestaurant(restaurantId);
    return res.json(reviews);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve reviews.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/owner/restaurants/:restaurantId/reviews/:reviewId/reply', requireRestaurantAccess('manage_reviews'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const reviewId = req.params.reviewId;
    const { text } = req.body;

    if (!text || typeof text !== 'string' || text.trim().length < 3) {
      return res.status(400).json({ error: 'Reply text must be at least 3 characters.' });
    }

    // Content safety check
    const check = checkContentSafety(text);
    if (!check.safe) {
      return res.status(400).json({ error: check.reason || 'Reply contains prohibited content.' });
    }

    const result = db.addReviewOwnerReply(restaurantId, reviewId, actor.id, actor.name, text.trim());

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'reply_to_review',
      entityType: 'review',
      entityId: reviewId,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    realtimeService.broadcastToOwnerRoom(restaurantId, 'review_replied', { reviewId, reply: result.review.ownerReply });
    return res.json({ success: true, ...result, reply: result.review.ownerReply });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to reply to review.';
    if (message.includes('not found')) {
      return res.status(404).json({ error: message });
    }
    return res.status(400).json({ error: message });
  }
});

app.post('/api/owner/restaurants/:restaurantId/reviews/:reviewId/flag', requireRestaurantAccess('manage_reviews'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const reviewId = req.params.reviewId;
    const { reason, notes } = req.body;

    if (!reason) {
      return res.status(400).json({ error: 'Reason for flagging review is required.' });
    }

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'flag_review_for_moderation',
      entityType: 'review',
      entityId: reviewId,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success',
      after: { reason, notes, restaurantId }
    });

    return res.json({ success: true, message: 'Review flagged for moderation review.' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to flag review.';
    return res.status(400).json({ error: message });
  }
});

// Offers & Flash Deals (F1-F3)
app.get('/api/owner/restaurants/:restaurantId/offers', requireRestaurantAccess('manage_offers'), (req: Request, res: Response) => {
  try {
    const restaurantId = (req as any).restaurantId as string;
    const offers = db.getRestaurantOffers(restaurantId);
    return res.json(offers);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve offers.';
    return res.status(500).json({ error: message });
  }
});

app.post('/api/owner/restaurants/:restaurantId/offers', requireRestaurantAccess('manage_offers'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const { title, description, discountType, discountValue, minimumSpend, validFrom, validTo, promoCode, isFlashOffer, maxRedemptions } = req.body;

    const vFrom = validFrom || new Date().toISOString();
    const vTo = validTo || new Date(Date.now() + 14 * 86400 * 1000).toISOString();

    if (!title || !discountType || discountValue === undefined) {
      return res.status(400).json({ error: 'Title, discountType, and discountValue are required.' });
    }

    const offer = db.saveRestaurantOffer({
      id: `off-${Date.now()}`,
      restaurantId,
      title,
      description: description || '',
      discountType,
      discountValue: Number(discountValue),
      minimumSpend: minimumSpend ? Number(minimumSpend) : undefined,
      validFrom: vFrom,
      validTo: vTo,
      promoCode,
      isFlashOffer: Boolean(isFlashOffer),
      maxRedemptions: maxRedemptions ? Number(maxRedemptions) : undefined,
      status: 'active'
    }, actor.id, actor.email);

    realtimeService.broadcastToOwnerRoom(restaurantId, 'offer_created', { offer });
    return res.status(201).json({ success: true, offer });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create offer.';
    return res.status(400).json({ error: message });
  }
});

app.put('/api/owner/restaurants/:restaurantId/offers/:offerId', requireRestaurantAccess('manage_offers'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const offerId = req.params.offerId;

    const offer = db.saveRestaurantOffer({
      id: offerId,
      restaurantId,
      ...req.body
    }, actor.id, actor.email);

    realtimeService.broadcastToOwnerRoom(restaurantId, 'offer_updated', { offer });
    return res.json({ success: true, offer });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update offer.';
    return res.status(400).json({ error: message });
  }
});

app.delete('/api/owner/restaurants/:restaurantId/offers/:offerId', requireRestaurantAccess('manage_offers'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const offerId = req.params.offerId;

    const ok = db.deleteRestaurantOffer(restaurantId, offerId, actor.id, actor.email);
    if (!ok) {
      return res.status(404).json({ error: 'Offer not found.' });
    }

    realtimeService.broadcastToOwnerRoom(restaurantId, 'offer_deleted', { offerId });
    return res.json({ success: true, deletedOfferId: offerId });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete offer.';
    return res.status(400).json({ error: message });
  }
});

// Flash Offer Preview & Immediate Broadcast (F2)
app.post('/api/owner/restaurants/:restaurantId/offers/flash', requireRestaurantAccess('manage_offers'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurant = (req as any).restaurant as Restaurant;
    const restaurantId = (req as any).restaurantId as string;
    const { title, discountPercent, validHours, radiusKm, broadcast } = req.body;

    const discount = Number(discountPercent) || 20;
    const hours = Number(validHours) || 2;
    const radius = Number(radiusKm) || 3;

    // Estimate active diners within radius
    const now = Date.now();
    const validUntil = new Date(now + hours * 3600 * 1000).toISOString();

    // Aggregate reach calculation based on recent active sessions
    const activeSessions = db.getActiveSessionsCount();
    const estimatedReach = Math.max(12, Math.round(activeSessions * 0.4 * (radius / 5)));

    if (!broadcast) {
      // Just preview
      return res.json({
        preview: true,
        estimatedReach,
        validUntil,
        radiusKm: radius,
        discountPercent: discount
      });
    }

    // Save flash offer
    const offer = db.saveRestaurantOffer({
      id: `flash-${Date.now()}`,
      restaurantId,
      title: title || `${discount}% Flash Special!`,
      description: `Limited time ${discount}% off valid for next ${hours} hours.`,
      discountType: 'percentage',
      discountValue: discount,
      validFrom: new Date(now).toISOString(),
      validTo: validUntil,
      isFlashOffer: true,
      status: 'active'
    }, actor.id, actor.email);

    // Broadcast flash alert to owner room and geo discovery
    realtimeService.broadcastToOwnerRoom(restaurantId, 'flash_offer_broadcasted', { offer, estimatedReach });
    if (typeof restaurant.latitude === 'number' && typeof restaurant.longitude === 'number') {
      const cellId = liveDiscoveryService.computeGeoCell(restaurant.latitude, restaurant.longitude).cellId;
      realtimeService.broadcastToCell(cellId, 'flash_offer', {
        restaurantId,
        restaurantName: restaurant.name,
        offer
      });
    }

    return res.json({ success: true, offer, estimatedReach });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to trigger flash offer.';
    return res.status(400).json({ error: message });
  }
});

// Privacy-Safe Analytics (N1-N3)
app.get('/api/owner/restaurants/:restaurantId/analytics', requireRestaurantAccess('view_analytics'), (req: Request, res: Response) => {
  try {
    const restaurantId = (req as any).restaurantId as string;
    const days = req.query.days ? parseInt(req.query.days as string, 10) : 30;

    const analytics = db.getDetailedOwnerAnalytics(restaurantId, days);

    // K-Anonymity rule (N2): Area benchmark is hidden if fewer than 5 comparable restaurants
    const allRestaurants = db.getRestaurants();
    const localComparables = allRestaurants.filter((r) => r.id !== restaurantId);
    if (localComparables.length >= 5) {
      // Return benchmark safely
      const avgRating = localComparables.reduce((acc, r) => acc + (r.rating || 4), 0) / localComparables.length;
      analytics.benchmark = {
        sampleSize: localComparables.length,
        areaAverageRating: Math.round(avgRating * 10) / 10,
        areaConversionRate: 8.5
      };
    } else {
      analytics.benchmark = {
        sampleSize: localComparables.length,
        areaAverageRating: null,
        areaConversionRate: null,
        message: 'Benchmark requires at least 5 local competitors to protect privacy.'
      };
    }

    return res.json(analytics);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load analytics.';
    return res.status(500).json({ error: message });
  }
});

app.get('/api/owner/restaurants/:restaurantId/analytics/export', requireRestaurantAccess('view_analytics'), (req: Request, res: Response) => {
  try {
    const restaurantId = (req as any).restaurantId as string;
    const analytics = db.getDetailedOwnerAnalytics(restaurantId, 30);

    let csv = 'Metric,Value\n';
    csv += `Views,${analytics.funnel.views}\n`;
    csv += `Clicks,${analytics.funnel.clicks}\n`;
    csv += `Bookings,${analytics.funnel.bookings}\n`;
    csv += `Conversion Rate,${analytics.funnel.conversionRate}%\n`;
    csv += `Revenue Generated,${analytics.financials.estimatedRevenue}\n`;
    csv += `Average Order Value,${analytics.financials.averageOrderValue}\n`;

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${restaurantId}-analytics.csv"`);
    return res.send(csv);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to export analytics CSV.';
    return res.status(500).json({ error: message });
  }
});

// First-party event tracking (N1)
app.post('/api/owner/restaurants/:restaurantId/events', (req: Request, res: Response) => {
  try {
    const restaurantId = req.params.restaurantId;
    const { eventType, metadata } = req.body;

    const validEvents = ['view_menu', 'view_photos', 'click_reserve', 'click_directions', 'share'];
    if (!validEvents.includes(eventType)) {
      return res.status(400).json({ error: `Invalid eventType. Allowed: ${validEvents.join(', ')}` });
    }

    const authenticatedUser = getAuthenticatedUser(req);

    db.recordAnalyticsEvent({
      id: `evt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      restaurantId,
      eventType,
      userId: authenticatedUser?.id,
      timestamp: new Date().toISOString(),
      metadata
    });

    return res.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to record event.';
    return res.status(400).json({ error: message });
  }
});

// Staff Management (O3)
app.get('/api/owner/restaurants/:restaurantId/staff', requireRestaurantAccess('manage_staff'), (req: Request, res: Response) => {
  try {
    const restaurantId = (req as any).restaurantId as string;
    const staff = db.getRestaurantStaff(restaurantId);
    const invites = db.getStaffInvites(restaurantId);
    return res.json({ staff, invites });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve staff.';
    return res.status(500).json({ error: message });
  }
});

app.post(['/api/owner/restaurants/:restaurantId/staff', '/api/owner/restaurants/:restaurantId/staff/invite'], requireRestaurantAccess('manage_staff'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurant = (req as any).restaurant as Restaurant;
    const restaurantId = (req as any).restaurantId as string;
    const { email, role, permissions } = req.body;

    if (!email || !role) {
      return res.status(400).json({ error: 'Email and role are required.' });
    }

    const inviteObj: StaffInvite = {
      id: `inv-${Date.now()}`,
      restaurantId,
      restaurantName: restaurant?.name || 'Restaurant',
      email: email.toLowerCase().trim(),
      role,
      permissions: permissions || ['manage_reservations'],
      token: crypto.randomBytes(24).toString('hex'),
      invitedBy: actor.id,
      expiresAt: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
      status: 'pending'
    };

    const invite = db.createStaffInvite(inviteObj, actor.id, actor.email);
    return res.status(201).json({ success: true, invite });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to invite staff member.';
    return res.status(400).json({ error: message });
  }
});

app.delete('/api/owner/restaurants/:restaurantId/staff/:staffId', requireRestaurantAccess('manage_staff'), (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = (req as any).restaurantId as string;
    const staffId = req.params.staffId;

    const ok = db.removeRestaurantStaff(restaurantId, staffId, actor.id, actor.email);
    if (!ok) {
      return res.status(400).json({ error: 'Cannot remove staff member. Restaurant must retain at least one owner.' });
    }

    return res.json({ success: true, removedStaffId: staffId });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to remove staff member.';
    return res.status(400).json({ error: message });
  }
});

// Accept Staff Invitation (O3)
app.post('/api/owner/staff/accept-invite', requireAuth, (req: Request, res: Response) => {
  try {
    const user = (req as any).user as User;
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ error: 'Invitation token is required.' });
    }

    const membership = db.acceptStaffInvite(token, user.id, user.name, user.email);

    return res.json({ success: true, staff: membership });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to accept invitation.';
    return res.status(400).json({ error: message });
  }
});

// Admin Restaurant Ownership Transfer & Revocation (O2)
app.post('/api/admin/restaurants/:restaurantId/transfer-owner', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = req.params.restaurantId;
    const { targetUserId } = req.body;

    if (!targetUserId) {
      return res.status(400).json({ error: 'targetUserId is required.' });
    }

    const targetUser = db.getUserById(targetUserId);
    if (!targetUser) {
      return res.status(404).json({ error: 'Target user not found.' });
    }

    // Update target user to restaurant_owner role and assign restaurant
    db.assignRestaurantOwner(restaurantId, targetUserId);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'transfer_restaurant_ownership',
      entityType: 'restaurant',
      entityId: restaurantId,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success',
      after: { newOwnerId: targetUserId }
    });

    return res.json({ success: true, restaurantId, newOwnerId: targetUserId });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to transfer ownership.';
    return res.status(400).json({ error: message });
  }
});

app.post('/api/admin/restaurants/:restaurantId/revoke-owner', adminRateLimiter, requireAdmin, (req: Request, res: Response) => {
  try {
    const actor = (req as any).user as User;
    const restaurantId = req.params.restaurantId;

    db.revokeRestaurantOwnership(restaurantId);

    db.logAudit({
      actorId: actor.id,
      actorEmail: actor.email,
      action: 'revoke_restaurant_ownership',
      entityType: 'restaurant',
      entityId: restaurantId,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      result: 'success'
    });

    return res.json({ success: true, restaurantId, revoked: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to revoke ownership.';
    return res.status(400).json({ error: message });
  }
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
        watch: isHmrDisabled ? null : {
          ignored: [
            '**/data/**',
            '**/*.json',
            '**/test/**',
            '**/*.md',
            '**/*.log',
            '**/.git/**',
            '**/node_modules/**',
            '**/.gemini/**',
            '**/.system_generated/**'
          ]
        },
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
    if (process.env.NODE_ENV !== 'test') {
      notificationScheduler.start(60000);
      mealSchedulerService.start(5 * 60 * 1000);
      liveWarmupWorker.start();
    }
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
