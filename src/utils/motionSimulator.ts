/**
 * Motion simulator for live restaurant discovery QA and desk testing (P4).
 * Generates realistic trajectory updates along a gentle loop around an anchor coordinate.
 */

export type SimulationMode = 'off' | 'walking' | 'driving';

export interface SimulatedPosition {
  lat: number;
  lng: number;
  speedKmh: number;
  heading: number;
  accuracy: number;
}

export class MotionSimulator {
  private mode: SimulationMode = 'off';
  private timer: NodeJS.Timeout | null = null;
  private anchor: { lat: number; lng: number } = { lat: 12.9352, lng: 77.6245 }; // Default Koramangala
  private currentOffsetMeters = { x: 0, y: 0 };
  private angleRad = 0;
  private listeners = new Set<(pos: SimulatedPosition) => void>();

  public setAnchor(lat: number, lng: number): void {
    this.anchor = { lat, lng };
    this.currentOffsetMeters = { x: 0, y: 0 };
    this.angleRad = 0;
  }

  public setMode(mode: SimulationMode): void {
    if (this.mode === mode) return;
    this.mode = mode;

    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }

    if (mode === 'off') {
      return;
    }

    // Walking: 4 km/h = ~1.1 m/s; update every 2.5s = ~2.75m per tick
    // Driving: 30 km/h = ~8.3 m/s; update every 2.0s = ~16.6m per tick
    const speedKmh = mode === 'walking' ? 4 : 30;
    const intervalMs = mode === 'walking' ? 2500 : 2000;
    const stepMeters = (speedKmh * 1000 / 3600) * (intervalMs / 1000);

    this.timer = setInterval(() => {
      // Step along a smooth oval loop
      this.angleRad += (mode === 'walking' ? 0.05 : 0.12);
      const radiusMeters = mode === 'walking' ? 400 : 1800;

      this.currentOffsetMeters.x = Math.cos(this.angleRad) * radiusMeters;
      this.currentOffsetMeters.y = Math.sin(this.angleRad) * (radiusMeters * 0.75);

      const latRad = (this.anchor.lat * Math.PI) / 180;
      const dLat = this.currentOffsetMeters.y / 110574;
      const dLng = this.currentOffsetMeters.x / (111320 * Math.cos(latRad));

      const simulatedLat = this.anchor.lat + dLat;
      const simulatedLng = this.anchor.lng + dLng;
      const heading = (this.angleRad * 180 / Math.PI + 90) % 360;

      const pos: SimulatedPosition = {
        lat: Number(simulatedLat.toFixed(6)),
        lng: Number(simulatedLng.toFixed(6)),
        speedKmh,
        heading,
        accuracy: mode === 'walking' ? 12 : 25
      };

      for (const listener of this.listeners) {
        listener(pos);
      }
    }, intervalMs);
  }

  public getMode(): SimulationMode {
    return this.mode;
  }

  public subscribe(callback: (pos: SimulatedPosition) => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  public destroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.listeners.clear();
  }
}

export const motionSimulator = new MotionSimulator();
