import { Response } from 'express';
import { RealtimeEventType, RealtimeEventPayload } from '../types.js';
import { db } from '../db.js';

interface SSEClient {
  id: string;
  userId: string;
  sessionId: string;
  res: Response;
  connectedAt: number;
  lastActive: number;
  planId?: string;
  guestToken?: string;
}

export class RealtimeService {
  // Map of userId -> Set of SSEClient connections (supporting multi-tab / multi-device)
  private clients: Map<string, Set<SSEClient>> = new Map();
  // Map of planId -> Set of SSEClient connections (for plan-scoped SSE events, including guests)
  private planClients: Map<string, Set<SSEClient>> = new Map();
  // Map of cellId -> Set of SSEClient connections (for geo-cell public topics R1)
  private cellClients: Map<string, Set<SSEClient>> = new Map();
  private clientCells: Map<SSEClient, Set<string>> = new Map();
  // Map of restaurantId -> Set of SSEClient connections (for owner:{restaurantId} room L2)
  private ownerClients: Map<string, Set<SSEClient>> = new Map();
  private clientRestaurants: Map<SSEClient, Set<string>> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.startHeartbeat();
  }

  private startHeartbeat(): void {
    if (this.heartbeatInterval) return;
    this.heartbeatInterval = setInterval(() => {
      this.sendHeartbeat();
    }, 25000); // 25s keepalive heartbeat
    this.heartbeatInterval.unref?.();
  }

  private sendHeartbeat(): void {
    for (const [userId, clientSet] of this.clients.entries()) {
      for (const client of clientSet) {
        try {
          client.res.write(': ping\n\n');
        } catch {
          this.removeClient(client);
        }
      }
    }
  }

  public registerClient(params: {
    userId: string;
    sessionId: string;
    res: Response;
    lastEventId?: string;
    planId?: string;
    guestToken?: string;
  }): SSEClient {
    const { userId, sessionId, res, lastEventId, planId, guestToken } = params;

    // Headers for SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable buffering on reverse proxies like Nginx
    res.flushHeaders?.();

    const client: SSEClient = {
      id: `conn_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      userId,
      sessionId,
      res,
      connectedAt: Date.now(),
      lastActive: Date.now(),
      planId,
      guestToken
    };

    if (!this.clients.has(userId)) {
      this.clients.set(userId, new Set());
    }
    this.clients.get(userId)!.add(client);

    if (planId) {
      if (!this.planClients.has(planId)) {
        this.planClients.set(planId, new Set());
      }
      this.planClients.get(planId)!.add(client);
    }

    // Initial greeting
    res.write(`event: ping\ndata: ${JSON.stringify({ message: 'connected', timestamp: new Date().toISOString() })}\n\n`);

    // Replay missed notifications if lastEventId is supplied
    if (lastEventId) {
      try {
        const missed = db.getNotificationsSince(userId, lastEventId);
        for (const notif of missed) {
          res.write(`id: ${notif.id}\nevent: notification.new\ndata: ${JSON.stringify(notif)}\n\n`);
        }
      } catch (e) {
        console.warn('[Realtime] Failed to replay missed events:', e);
      }
    }

    // Clean up when client disconnects
    res.on('close', () => {
      this.removeClient(client);
    });

    return client;
  }

  public removeClient(client: SSEClient): void {
    const userClients = this.clients.get(client.userId);
    if (userClients) {
      userClients.delete(client);
      if (userClients.size === 0) {
        this.clients.delete(client.userId);
      }
    }
    if (client.planId) {
      const pClients = this.planClients.get(client.planId);
      if (pClients) {
        pClients.delete(client);
        if (pClients.size === 0) {
          this.planClients.delete(client.planId);
        }
      }
    }
    const subscribedCells = this.clientCells.get(client);
    if (subscribedCells) {
      for (const cellId of subscribedCells) {
        const cSet = this.cellClients.get(cellId);
        if (cSet) {
          cSet.delete(client);
          if (cSet.size === 0) {
            this.cellClients.delete(cellId);
          }
        }
      }
      this.clientCells.delete(client);
    }
    const subscribedRests = this.clientRestaurants.get(client);
    if (subscribedRests) {
      for (const restId of subscribedRests) {
        const rSet = this.ownerClients.get(restId);
        if (rSet) {
          rSet.delete(client);
          if (rSet.size === 0) {
            this.ownerClients.delete(restId);
          }
        }
      }
      this.clientRestaurants.delete(client);
    }
  }

  public subscribeClientToOwnerRoom(client: SSEClient, restaurantId: string): void {
    if (!this.ownerClients.has(restaurantId)) {
      this.ownerClients.set(restaurantId, new Set());
    }
    this.ownerClients.get(restaurantId)!.add(client);
    if (!this.clientRestaurants.has(client)) {
      this.clientRestaurants.set(client, new Set());
    }
    this.clientRestaurants.get(client)!.add(restaurantId);
  }

  public broadcastToOwnerRoom<T = any>(
    restaurantId: string,
    eventType: string,
    data: T
  ): void {
    const clients = this.ownerClients.get(restaurantId);
    if (!clients || clients.size === 0) return;

    const message = `event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of Array.from(clients)) {
      try {
        client.res.write(message);
        client.lastActive = Date.now();
      } catch {
        this.removeClient(client);
      }
    }
  }

  public subscribeClientToCell(client: SSEClient, cellId: string): void {
    if (!this.cellClients.has(cellId)) {
      this.cellClients.set(cellId, new Set());
    }
    this.cellClients.get(cellId)!.add(client);
    if (!this.clientCells.has(client)) {
      this.clientCells.set(client, new Set());
    }
    this.clientCells.get(client)!.add(cellId);
  }

  public unsubscribeClientFromCell(client: SSEClient, cellId: string): void {
    const clients = this.cellClients.get(cellId);
    if (clients) {
      clients.delete(client);
      if (clients.size === 0) {
        this.cellClients.delete(cellId);
      }
    }
    const cells = this.clientCells.get(client);
    if (cells) {
      cells.delete(cellId);
    }
  }

  public subscribeUserToCells(userId: string, cellIds: string[]): void {
    const clients = this.clients.get(userId);
    if (!clients) return;
    for (const client of clients) {
      const capped = cellIds.slice(0, 9);
      for (const cellId of capped) {
        this.subscribeClientToCell(client, cellId);
      }
    }
  }

  public broadcastToCell<T = any>(cellId: string, eventType: string, data: T, eventId?: string): boolean {
    const clients = this.cellClients.get(cellId);
    if (!clients || clients.size === 0) return false;
    const message = `${eventId ? `id: ${eventId}\n` : ''}event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;
    let delivered = false;
    for (const client of Array.from(clients)) {
      try {
        client.res.write(message);
        client.lastActive = Date.now();
        delivered = true;
      } catch {
        this.removeClient(client);
      }
    }
    return delivered;
  }

  public getActiveCellCount(): number {
    return this.cellClients.size;
  }

  public sendToPlan<T = any>(
    planId: string,
    eventType: RealtimeEventType | string,
    data: T,
    eventId?: string
  ): boolean {
    const pClients = this.planClients.get(planId);
    const message = `${eventId ? `id: ${eventId}\n` : ''}event: ${eventType}\ndata: ${JSON.stringify(data)}\n\n`;

    let delivered = false;
    if (pClients && pClients.size > 0) {
      for (const client of Array.from(pClients)) {
        try {
          client.res.write(message);
          client.lastActive = Date.now();
          delivered = true;
        } catch {
          this.removeClient(client);
        }
      }
    }
    return delivered;
  }

  public hasActiveConnection(userId: string): boolean {
    const set = this.clients.get(userId);
    return Boolean(set && set.size > 0);
  }

  public getActiveConnectionCount(userId?: string): number {
    if (userId) {
      return this.clients.get(userId)?.size || 0;
    }
    let total = 0;
    for (const set of this.clients.values()) {
      total += set.size;
    }
    return total;
  }

  public sendToUser<T = any>(
    userId: string,
    eventType: RealtimeEventType,
    data: T,
    eventId?: string
  ): boolean {
    const userClients = this.clients.get(userId);
    if (!userClients || userClients.size === 0) {
      return false;
    }

    const payload: RealtimeEventPayload<T> = {
      type: eventType,
      userId,
      timestamp: new Date().toISOString(),
      eventId,
      data
    };

    const message = `${eventId ? `id: ${eventId}\n` : ''}event: ${eventType}\ndata: ${JSON.stringify(payload.data)}\n\n`;

    let delivered = false;
    for (const client of userClients) {
      try {
        client.res.write(message);
        client.lastActive = Date.now();
        delivered = true;
      } catch {
        this.removeClient(client);
      }
    }
    return delivered;
  }

  public closeUserSessions(userId: string, targetSessionId?: string): void {
    const userClients = this.clients.get(userId);
    if (!userClients) return;

    for (const client of Array.from(userClients)) {
      if (!targetSessionId || client.sessionId === targetSessionId) {
        try {
          const payload = { message: 'Session revoked. Please sign in again.' };
          client.res.write(`event: session.revoked\ndata: ${JSON.stringify(payload)}\n\n`);
          client.res.end();
        } catch {}
        this.removeClient(client);
      }
    }
  }

  public broadcast<T = any>(eventType: RealtimeEventType, data: T): void {
    for (const userId of this.clients.keys()) {
      this.sendToUser(userId, eventType, data);
    }
  }

  public destroy(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    for (const clientSet of this.clients.values()) {
      for (const client of clientSet) {
        try {
          client.res.end();
        } catch {}
      }
    }
    this.clients.clear();
  }
}

export const realtimeService = new RealtimeService();
