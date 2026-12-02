import { db } from '../db.js';
import { liveDiscoveryService } from './liveDiscoveryService.js';

export class LiveWarmupWorker {
  private timer: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;

  // Major popular commercial hubs in core operational cities
  private popularLocations = [
    { name: 'Koramangala, Bengaluru', lat: 12.9352, lng: 77.6245 },
    { name: 'Indiranagar, Bengaluru', lat: 12.9784, lng: 77.6408 },
    { name: 'HSR Layout, Bengaluru', lat: 12.9121, lng: 77.6446 },
    { name: 'Connaught Place, Delhi', lat: 28.6315, lng: 77.2167 },
    { name: 'Bandra West, Mumbai', lat: 19.0596, lng: 72.8295 }
  ];

  public start(): void {
    if (this.timer) return;
    // Initial warmup after 10s delay to allow graceful server startup
    setTimeout(() => this.runWarmupCycle(), 10000);

    // Runs every 15 minutes, checks if meal time or budget allows
    this.timer = setInterval(() => {
      this.runWarmupCycle();
    }, 15 * 60 * 1000);
    this.timer.unref?.();
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public async runWarmupCycle(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;

    try {
      const settings = db.getSettings();
      const config = settings.liveDiscoveryConfig;
      if (!config || !config.enabled || config.forceCatalogueOnly) {
        return;
      }

      // Respect daily budget limit: do not warm up if budget is over 75% consumed
      if (config.dailyBudgetCalls > 0 && (config.callsToday / config.dailyBudgetCalls) > 0.75) {
        return;
      }

      // Check current hour in IST for peak meal time awareness (Lunch 12-14, Dinner 19-22)
      const now = new Date();
      const currentHour = now.getHours();
      const isMealTime = (currentHour >= 12 && currentHour <= 14) || (currentHour >= 19 && currentHour <= 22);

      // Select top 2 locations during normal hours, top 4 during meal times
      const countToWarm = isMealTime ? 4 : 2;
      const targets = this.popularLocations.slice(0, countToWarm);

      for (const loc of targets) {
        const { cellId, centerLat, centerLng } = liveDiscoveryService.computeGeoCell(loc.lat, loc.lng);
        await liveDiscoveryService.getRestaurantsForCell(cellId, centerLat, centerLng, 3.0);
      }
    } catch (err) {
      console.warn('[LiveWarmupWorker] Warmup cycle warning:', err);
    } finally {
      this.isRunning = false;
    }
  }
}

export const liveWarmupWorker = new LiveWarmupWorker();
