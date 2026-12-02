/**
 * Lightweight IndexedDB and LocalStorage offline cache for Live Nearby Discovery (C2).
 * Provides instantaneous stale-while-revalidate data retrieval.
 */

const DB_NAME = 'smartdine_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'live_nearby_cache';

interface CacheEntry<T> {
  key: string;
  data: T;
  timestamp: number;
}

const memoryFallbackCache = new Map<string, CacheEntry<any>>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function getIDBDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }

  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = window.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = (e.target as IDBOpenDBRequest).result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          console.warn('[OfflineCache] IndexedDB open error, falling back to localStorage');
          resolve(null);
        };
      } catch (e) {
        console.warn('[OfflineCache] IndexedDB initialization failed:', e);
        resolve(null);
      }
    });
  }

  return dbPromise;
}

export async function getLiveCache<T>(key: string): Promise<{ data: T; timestamp: number } | null> {
  const db = await getIDBDatabase();
  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => {
          if (req.result) {
            resolve({ data: req.result.data, timestamp: req.result.timestamp });
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  // LocalStorage Fallback
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(`sd_cache_${key}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        return { data: parsed.data, timestamp: parsed.timestamp };
      }
    } catch {}
  }

  // In-memory fallback
  const mem = memoryFallbackCache.get(key);
  if (mem) {
    return { data: mem.data, timestamp: mem.timestamp };
  }

  return null;
}

export async function setLiveCache<T>(key: string, data: T): Promise<void> {
  const db = await getIDBDatabase();
  const entry: CacheEntry<T> = { key, data, timestamp: Date.now() };

  if (db) {
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(entry);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  // LocalStorage Fallback
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(`sd_cache_${key}`, JSON.stringify(entry));
    } catch {}
  }

  memoryFallbackCache.set(key, entry);
}

export async function clearLiveCache(): Promise<void> {
  const db = await getIDBDatabase();
  if (db) {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
    } catch {}
  }

  if (typeof localStorage !== 'undefined') {
    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith('sd_cache_')) {
          localStorage.removeItem(k);
        }
      }
    } catch {}
  }

  memoryFallbackCache.clear();
}
