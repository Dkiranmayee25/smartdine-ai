import type { Request, Response, NextFunction } from 'express';
import { db } from '../db.js';
import type { StaffPermission } from '../types.js';

export type Role = 'guest' | 'user' | 'restaurant_owner' | 'admin';

export type Action =
  | 'review:create'
  | 'review:read'
  | 'review:update'
  | 'review:delete'
  | 'review:reply'
  | 'reservation:create'
  | 'reservation:read'
  | 'reservation:cancel'
  | 'reservation:update_status'
  | 'restaurant:claim'
  | 'restaurant:edit'
  | 'restaurant:analytics'
  | 'restaurant:claim_approve'
  | 'favourite:manage'
  | 'history:manage'
  | 'notification:manage'
  | 'preferences:manage'
  | 'admin:access'
  | 'ai:chat';

export interface AuthUser {
  id: string;
  email: string;
  role?: Role;
  isEmailVerified?: boolean;
  claimedRestaurantId?: string;
  status?: 'active' | 'suspended';
  [key: string]: any;
}

/**
 * Central permission check.
 * Evaluates whether a user context (or guest) can perform `action` on optional `resource`.
 */
export function can(user: AuthUser | null | undefined, action: Action, resource?: any): boolean {
  if (user?.status === 'suspended') {
    return false;
  }

  // Admin has global access to all actions
  if (user?.role === 'admin') {
    return true;
  }

  const role: Role = user?.role || 'guest';

  switch (action) {
    case 'ai:chat':
    case 'review:read':
      return true;

    case 'review:create':
    case 'reservation:create':
      return (role === 'user' || role === 'restaurant_owner') && user?.isEmailVerified !== false;

    case 'review:update':
    case 'review:delete':
      if (!user) return false;
      if (!resource) return false;
      return resource.userId === user.id;

    case 'review:reply':
      if (role !== 'restaurant_owner') return false;
      if (!user?.claimedRestaurantId) return false;
      const targetRestId = resource?.restaurantId || resource?.id;
      return user.claimedRestaurantId === targetRestId;

    case 'reservation:read':
    case 'reservation:cancel':
      if (!user) return false;
      if (!resource) return false;
      if (resource.userId === user.id) return true;
      if (role === 'restaurant_owner' && user.claimedRestaurantId === resource.restaurantId) return true;
      return false;

    case 'reservation:update_status':
      if (role !== 'restaurant_owner') return false;
      if (!user?.claimedRestaurantId) return false;
      return user.claimedRestaurantId === (resource?.restaurantId || resource?.id);

    case 'restaurant:claim':
      return !!user; // Any authenticated user can submit a claim request

    case 'restaurant:edit':
    case 'restaurant:analytics':
      if (role !== 'restaurant_owner') return false;
      if (!user?.claimedRestaurantId) return false;
      const restId = resource?.id || resource?.restaurantId || (typeof resource === 'string' ? resource : undefined);
      return restId ? user.claimedRestaurantId === restId : true;

    case 'restaurant:claim_approve':
    case 'admin:access':
      return false; // only admin (handled above)

    case 'favourite:manage':
    case 'history:manage':
    case 'notification:manage':
    case 'preferences:manage':
      if (!user) return false;
      if (resource?.userId && resource.userId !== user.id) return false;
      return true;

    default:
      return false;
  }
}

/**
 * Middleware: Requires an authenticated user session.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = (req as any).user as AuthUser | undefined;
  if (!user || !user.id) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'Account suspended. Contact support.' });
    return;
  }
  next();
}

/**
 * Middleware: Requires the user to have one of the specified roles.
 */
export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = (req as any).user as AuthUser | undefined;
    if (!user || !user.id) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({ error: 'Account suspended.' });
      return;
    }
    const currentRole: Role = user.role || 'user';
    if (!roles.includes(currentRole)) {
      res.status(403).json({ error: 'Forbidden: Insufficient privileges.' });
      return;
    }
    next();
  };
}

/**
 * Middleware: Requires ownership of a resource.
 * If user does not own the resource, returns HTTP 404 (NOT 403) to prevent IDOR existence leakage.
 */
export function requireOwnership(
  getResource: (req: Request) => { userId?: string } | null | undefined | Promise<{ userId?: string } | null | undefined>
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const user = (req as any).user as AuthUser | undefined;
    if (!user || !user.id) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({ error: 'Account suspended.' });
      return;
    }
    if (user.role === 'admin') {
      return next();
    }

    try {
      const resource = await Promise.resolve(getResource(req));
      if (!resource || resource.userId !== user.id) {
        // Return 404 to avoid leaking existence of another user's resource
        res.status(404).json({ error: 'Resource not found.' });
        return;
      }
      next();
    } catch {
      res.status(404).json({ error: 'Resource not found.' });
    }
  };
}

/**
 * Middleware: Checks permission via central `can()` evaluator.
 */
export function requirePermission(
  action: Action,
  getResource?: (req: Request) => any | Promise<any>
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const user = (req as any).user as AuthUser | undefined;
    if (!user && action !== 'review:read' && action !== 'ai:chat') {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (user?.status === 'suspended') {
      res.status(403).json({ error: 'Account suspended.' });
      return;
    }

    let resource: any = undefined;
    if (getResource) {
      try {
        resource = await Promise.resolve(getResource(req));
      } catch {
        res.status(404).json({ error: 'Resource not found.' });
        return;
      }
      if (!resource) {
        res.status(404).json({ error: 'Resource not found.' });
        return;
      }
    }

    const permitted = can(user, action, resource);
    if (!permitted) {
      // If resource ownership mismatch, return 404 to avoid leaking existence
      if (resource && resource.userId && user && resource.userId !== user.id) {
        res.status(404).json({ error: 'Resource not found.' });
        return;
      }
      // If restaurant owner mismatch, return 404 for restaurant resource
      if (user?.role === 'restaurant_owner' && resource?.restaurantId && user.claimedRestaurantId !== resource.restaurantId) {
        res.status(404).json({ error: 'Resource not found.' });
        return;
      }
      res.status(403).json({ error: 'Forbidden: You do not have permission to perform this action.' });
      return;
    }

    next();
  };
}

/**
 * Tenant isolation middleware:
 * Verifies the caller is an owner or staff member of the target restaurant.
 * If the restaurant doesn't exist OR the user does not have access to it,
 * returns HTTP 404 (NOT 403) to prevent IDOR existence leakage.
 * If the user is staff but lacks the specific required permission, returns HTTP 403.
 */
export function requireRestaurantAccess(requiredPermission?: StaffPermission) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = (req as any).user as AuthUser | undefined;
    if (!user || !user.id) {
      res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
      return;
    }
    if (user.status === 'suspended') {
      res.status(403).json({ error: 'Account suspended. Contact support.' });
      return;
    }

    const restaurantId =
      req.params.restaurantId ||
      req.params.id ||
      (req.query.restaurantId as string) ||
      (req.body && req.body.restaurantId);

    if (!restaurantId || typeof restaurantId !== 'string') {
      res.status(400).json({ error: 'Restaurant identifier is required.' });
      return;
    }

    const check = db.checkUserRestaurantPermission(user.id, restaurantId, requiredPermission);
    if (!check) {
      // Not found or user has no association with this venue -> 404 IDOR prevention
      res.status(404).json({ error: 'Restaurant not found.' });
      return;
    }

    if (!check.allowed) {
      // User is staff of this venue, but lacks this specific permission
      res.status(403).json({ error: 'Forbidden: You do not have permission to perform this action.' });
      return;
    }

    (req as any).restaurantId = restaurantId;
    (req as any).restaurant = check.restaurant;
    (req as any).staffRole = check.role;
    next();
  };
}
