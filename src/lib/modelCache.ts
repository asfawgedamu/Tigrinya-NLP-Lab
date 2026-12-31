// Lightweight IndexedDB cache + SHA-256 integrity verifier for static browser ML models.
// Cached entries are keyed by (key, expectedSha256), so any new model build invalidates
// old bytes automatically and avoids redundant multi-megabyte downloads on repeat visits.

const DB_NAME = 'tdi-model-cache-v1';
const STORE_NAME = 'artifacts';

interface CachedArtifact {
  key: string;
  sha256: string;
  bytes: ArrayBuffer;
  savedAt: number;
}

export async function sha256Hex(buf: ArrayBuffer): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null; // plain-http LAN contexts omit crypto.subtle
  const digest = await subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readCached(key: string, expectedSha256: string): Promise<ArrayBuffer | null> {
  if (!expectedSha256) return null;
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        const record = req.result as CachedArtifact | undefined;
        if (record && record.sha256 === expectedSha256 && record.bytes instanceof ArrayBuffer) {
          resolve(record.bytes);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeCached(key: string, sha256: string, bytes: ArrayBuffer): Promise<void> {
  if (!sha256) return;
  const db = await openCacheDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const record: CachedArtifact = { key, sha256, bytes, savedAt: Date.now() };
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

/**
 * Load a JSON model file using IndexedDB caching when the build-time SHA-256 matches.
 * Always verifies the SHA-256 digest before parsing (when Web Crypto is available).
 */
export async function loadVerifiedJsonModel<T>(
  key: string,
  url: string,
  expectedSha256: string,
  label: string,
): Promise<T> {
  const cachedBytes = await readCached(key, expectedSha256);
  if (cachedBytes) {
    const hash = await sha256Hex(cachedBytes);
    if (!hash || hash === expectedSha256) {
      return JSON.parse(new TextDecoder().decode(cachedBytes)) as T;
    }
  }

  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${label} download failed (HTTP ${res.status})`);
  const buf = await res.arrayBuffer();
  const hash = await sha256Hex(buf);
  if (expectedSha256 && hash && hash !== expectedSha256) {
    throw new Error(`${label} failed its integrity check`);
  }

  if (expectedSha256) {
    // Best-effort cache write; never blocks inference
    void writeCached(key, expectedSha256, buf);
  }
  return JSON.parse(new TextDecoder().decode(buf)) as T;
}
